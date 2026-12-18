"""
Deterministic dietary rules & heuristic scoring engine for FoodDecoder (Phase 2).

Responsibilities:
1. Detect hard allergen conflicts, "may contain" / cross-contamination trace warnings,
   diet violations, and user-specified avoided ingredients against the ingredient list
   and declared allergens.
2. Compute deterministic score caps when conflicts exist (enforced regardless of what the LLM says):
   - Hard allergen conflict: cap score at 15 / 100
   - Hard diet violation or explicit avoid-ingredient hit: cap score at 25 / 100
   - Cross-contamination / "may contain" allergen trace warning: cap score at 45 / 100
3. Provide a full rules-only fallback analysis (0–100 score, breakdown, verdict, concerns,
   benefits, and personalized explanation) when all AI models are unavailable.
"""

from __future__ import annotations

import re
from typing import Any, Dict, List, Literal, Optional, Tuple

from pydantic import BaseModel, Field

ConflictSeverity = Literal["hard", "trace"]
ConflictCategory = Literal["allergy", "diet", "avoid"]


class UserProfile(BaseModel):
    allergies: List[str] = Field(default_factory=list, max_length=25)
    diets: List[str] = Field(default_factory=list, max_length=20)
    avoid_ingredients: List[str] = Field(default_factory=list, max_length=50)
    goals: List[str] = Field(default_factory=list, max_length=20)


class ConflictItem(BaseModel):
    category: ConflictCategory
    rule: str
    matched_term: str
    severity: ConflictSeverity = "hard"
    message: str


class ScoreBreakdownItem(BaseModel):
    label: str
    impact: int  # positive, negative, or cap delta
    note: str


ALLERGEN_PATTERNS: Dict[str, Tuple[str, List[str]]] = {
    "peanut": (
        "Peanut",
        [r"\bpeanuts?\b", r"\bgroundnuts?\b", r"\barachis\b"],
    ),
    "tree_nut": (
        "Tree Nut",
        [
            r"\balmonds?\b", r"\bcashews?\b", r"\bwalnuts?\b", r"\bpecans?\b",
            r"\bpistachios?\b", r"\bhazelnuts?\b", r"\bfilberts?\b", r"\bmacadamias?\b",
            r"\bbrazil\s+nuts?\b", r"\bpine\s+nuts?\b", r"\btree\s+nuts?\b", r"\bpraline\b",
        ],
    ),
    "milk": (
        "Milk / Dairy",
        [
            r"\bmilk\b", r"\bdairy\b", r"\bwhey\b", r"\bcasein(?:ate)?\b",
            r"\blactose\b", r"\blactalbumin\b", r"\bbutter(?:milk|fat)?\b",
            r"\bcheese\b", r"\bcream\b", r"\byogurt\b", r"\byoghurt\b", r"\bghee\b",
            r"\bskim\s+milk\b", r"\bmilk\s+solids?\b",
        ],
    ),
    "egg": (
        "Egg",
        [r"\beggs?\b", r"\balbumin\b", r"\bovalbumin\b", r"\blysozyme\b", r"\bmayonnaise\b", r"\begg\s+white\b", r"\begg\s+yolk\b"],
    ),
    "gluten": (
        "Gluten / Wheat",
        [
            r"\bwheat\b", r"\bgluten\b", r"\bbarley\b", r"\brye\b", r"\bmalt\b",
            r"\bspelt\b", r"\bsemolina\b", r"\bdurum\b", r"\btriticale\b",
            r"\bfarina\b", r"\bcouscous\b", r"\bseitan\b", r"\bmaida\b", r"\batta\b",
        ],
    ),
    "soy": (
        "Soy",
        [r"\bsoy\b", r"\bsoya\b", r"\bsoybeans?\b", r"\bedamame\b", r"\btofu\b", r"\btempeh\b", r"\bmiso\b", r"\bsoy\s+lecithin\b"],
    ),
    "shellfish": (
        "Shellfish",
        [
            r"\bshellfish\b", r"\bshrimps?\b", r"\bprawns?\b", r"\bcrabs?\b",
            r"\blobsters?\b", r"\bcrayfish\b", r"\bkrill\b", r"\bclams?\b",
            r"\bmussels?\b", r"\boysters?\b", r"\bscallops?\b", r"\bcrustaceans?\b", r"\bmolluscs?\b",
        ],
    ),
    "fish": (
        "Fish",
        [
            r"\bfish\b", r"\banchov(?:y|ies)\b", r"\bsalmon\b", r"\btuna\b",
            r"\bcod\b", r"\bsardines?\b", r"\bmackerel\b", r"\btilapia\b", r"\bfish\s+sauce\b", r"\bfish\s+oil\b",
        ],
    ),
    "sesame": (
        "Sesame",
        [r"\bsesame\b", r"\btahini\b", r"\bgingelly\b", r"\btil\b"],
    ),
    "mustard": (
        "Mustard",
        [r"\bmustard\b"],
    ),
    "sulfites": (
        "Sulfites",
        [
            r"\bsulfites?\b", r"\bsulphites?\b", r"\bsulfur\s+dioxide\b",
            r"\bsulphur\s+dioxide\b", r"\bmetabisulfite\b", r"\bmetabisulphite\b",
            r"\be22[0-8]\b", r"\bins\s*22[0-8]\b",
        ],
    ),
}

MEAT_SEAFOOD_TERMS = [
    r"\bbeef\b", r"\bpork\b", r"\bchicken\b", r"\bturkey\b", r"\blamb\b",
    r"\bmutton\b", r"\bmeat\b", r"\bbacon\b", r"\bham\b", r"\bgelatin(?:e)?\b",
    r"\blard\b", r"\btallow\b", r"\banchov(?:y|ies)\b", r"\bfish\b",
    r"\bshrimps?\b", r"\bprawns?\b", r"\bshellfish\b", r"\bcarmine\b", r"\bcochineal\b", r"\be120\b",
]

SUGAR_TERMS = [
    r"\bsugar\b", r"\bsucrose\b", r"\bglucose\b", r"\bfructose\b",
    r"\bhigh\s+fructose\s+corn\s+syrup\b", r"\bcorn\s+syrup\b", r"\bmaltodextrin\b",
    r"\bdextrose\b", r"\binvert\s+sugar\b", r"\bjaggery\b", r"\bhoney\b",
    r"\bagave\b", r"\bmaltose\b", r"\bliquid\s+glucose\b",
]

ULTRA_PROCESSED_MARKERS = [
    (r"\bmaltodextrin\b", "Contains maltodextrin (fast-spiking refined starch)"),
    (r"\bhigh\s+fructose\s+corn\s+syrup\b", "Contains high-fructose corn syrup"),
    (r"\bhydrogenated\b|\binteresterified\b", "Contains hydrogenated / modified fats"),
    (r"\bpalm\s+oil\b|\bpalmolein\b", "Uses palm oil / palmolein (high in saturated fat)"),
    (r"\bartificial\s+flavou?r", "Uses artificial flavouring"),
    (r"\bsodium\s+nitrite\b|\bsodium\s+nitrate\b|\be25[01]\b|\bins\s*25[01]\b", "Contains nitrite/nitrate preservatives"),
    (r"\bsodium\s+benzoate\b|\be211\b|\bins\s*211\b", "Contains sodium benzoate preservative"),
    (r"\bmonosodium\s+glutamate\b|\bmsg\b|\bins\s*621\b|\be621\b", "Contains added MSG / flavour enhancer (INS 621)"),
    (r"\btartrazine\b|\bsunset\s+yellow\b|\ballura\s+red\b|\be102\b|\be110\b|\be129\b", "Contains synthetic food dyes"),
    (r"\bcarrageenan\b|\bpolysorbate\b|\bcarboxymethyl\b", "Contains industrial emulsifiers/thickeners"),
]

WHOLE_FOOD_BENEFIT_MARKERS = [
    (r"\bwhole\s*grain\b|\bwhole\s+wheat\b|\boats?\b|\bmillets?\b|\bragi\b|\bquinoa\b|\bbrown\s+rice\b", "Includes whole grains for sustained energy and fiber"),
    (r"\balmonds?\b|\bwalnuts?\b|\bchia\b|\bflax\s*seeds?\b|\bpumpkin\s+seeds?\b|\bsunflower\s+seeds?\b", "Contains nutrient-dense nuts or seeds"),
    (r"\blentils?\b|\bchickpeas?\b|\bpea\s+protein\b|\bwhey\s+protein\b|\bsoy\s+protein\b", "Provides plant or dairy protein sources"),
    (r"\bdietary\s+fib(?:er|re)\b|\binulin\b|\bpsyllium\b", "Contains dietary fiber sources"),
    (r"\bturmeric\b|\bginger\b|\bcinnamon\b|\bgreen\s+tea\b|\bcocoa\b|\bcacao\b", "Contains antioxidant-rich whole spices or botanicals"),
    (r"\bolive\s+oil\b", "Uses heart-friendly olive oil"),
]

DIET_RULES: Dict[str, Tuple[str, List[str]]] = {
    "vegan": (
        "Vegan",
        MEAT_SEAFOOD_TERMS
        + ALLERGEN_PATTERNS["milk"][1]
        + ALLERGEN_PATTERNS["egg"][1]
        + [r"\bhoney\b", r"\bbeeswax\b", r"\bshellac\b", r"\blanolin\b"],
    ),
    "vegetarian": (
        "Vegetarian",
        MEAT_SEAFOOD_TERMS + [r"\brennet\b"],
    ),
    "jain": (
        "Jain",
        MEAT_SEAFOOD_TERMS
        + ALLERGEN_PATTERNS["egg"][1]
        + [
            r"\bonions?\b", r"\bgarlic\b", r"\bpotato(?:es)?\b", r"\bginger\b",
            r"\bcarrots?\b", r"\bradish\b", r"\bbeetroot\b", r"\btapioca\b",
            r"\bturnip\b", r"\bsweet\s+potato\b", r"\bhoney\b", r"\byeast\b", r"\bmushrooms?\b",
        ],
    ),
    "halal": (
        "Halal",
        [
            r"\bpork\b", r"\bbacon\b", r"\bham\b", r"\blard\b", r"\bpork\s+gelatin\b",
            r"\balcohol\b", r"\bethanol\b", r"\bwine\b", r"\bbeer\b", r"\brum\b", r"\bbrandy\b", r"\bcarmine\b",
        ],
    ),
    "kosher": (
        "Kosher",
        [
            r"\bpork\b", r"\bbacon\b", r"\bham\b", r"\blard\b",
        ]
        + ALLERGEN_PATTERNS["shellfish"][1],
    ),
    "keto": (
        "Keto",
        SUGAR_TERMS
        + [r"\bwheat\s+flour\b", r"\brice\s+flour\b", r"\bcorn\s+starch\b", r"\bpotato\s+starch\b", r"\bmaida\b"],
    ),
    "diabetic_friendly": (
        "Diabetic-Friendly",
        [
            r"\bsugar\b", r"\bhigh\s+fructose\s+corn\s+syrup\b", r"\bcorn\s+syrup\b",
            r"\bliquid\s+glucose\b", r"\bmaltodextrin\b", r"\bdextrose\b", r"\binvert\s+sugar\b", r"\bjaggery\b",
        ],
    ),
    "low_sodium": (
        "Low-Sodium",
        [r"\bmonosodium\s+glutamate\b", r"\bsodium\s+benzoate\b", r"\bsodium\s+nitrite\b", r"\bbrine\b"],
    ),
    "gluten_free": (
        "Gluten-Free",
        ALLERGEN_PATTERNS["gluten"][1],
    ),
}

TRACE_SECTION_RE = re.compile(
    r"(?:may\s+contain(?:\s+traces\s+of)?|traces\s+of|produced\s+in\s+a\s+facility[^.;\n]*|"
    r"manufactured\s+(?:on|in)\s+(?:shared\s+)?equipment[^.;\n]*|processed\s+in\s+a\s+plant[^.;\n]*)"
    r"([^.\n;]*)",
    re.IGNORECASE,
)

PLANT_MILK_EXCEPTIONS_RE = re.compile(
    r"\b(?:coconut|almond|soy|soya|oat|rice|cashew|hemp)\s+(?:milk|cream|butter)\b|\bcocoa\s+butter\b|\bpeanut\s+butter\b|\bshea\s+butter\b|\bcream\s+of\s+tartar\b|\blactic\s+acid\b",
    re.IGNORECASE,
)
GLUTEN_FREE_EXCEPTION_RE = re.compile(r"\bgluten[\s-]+free\b|\bbuckwheat\b", re.IGNORECASE)


def _split_main_and_trace_text(ingredients_text: str, allergens_text: str = "") -> Tuple[str, str]:
    combined = f"{ingredients_text or ''}\n"
    trace_chunks: List[str] = []

    for match in TRACE_SECTION_RE.finditer(combined):
        trace_chunks.append(match.group(0))

    main_body = TRACE_SECTION_RE.sub(" ", combined)
    if allergens_text:
        # Check if declared allergens explicitly say "may contain"
        if re.search(r"may\s+contain|traces", allergens_text, re.IGNORECASE):
            trace_chunks.append(allergens_text)
        else:
            main_body = f"{main_body}\nDeclared allergens: {allergens_text}"

    return main_body, " ; ".join(trace_chunks)


def _prepare_text_for_key(key: str, text: str) -> str:
    cleaned = text
    if key in ("milk", "vegan"):
        cleaned = PLANT_MILK_EXCEPTIONS_RE.sub(" ", cleaned)
    if key in ("gluten", "gluten_free"):
        cleaned = GLUTEN_FREE_EXCEPTION_RE.sub(" ", cleaned)
    return cleaned


def _find_first_match(patterns: List[str], text: str) -> Optional[str]:
    for pat in patterns:
        m = re.search(pat, text, re.IGNORECASE)
        if m:
            return m.group(0).strip()
    return None


def evaluate_profile_rules(
    ingredients_text: str,
    allergens_text: str = "",
    nutrition: Optional[Dict[str, Any]] = None,
    profile: Optional[UserProfile] = None,
) -> Dict[str, Any]:
    """
    Deterministically check the user's dietary profile against ingredients, allergens,
    and optional nutrition facts.
    Returns:
      - conflicts: list[ConflictItem]
      - score_cap: Optional[int] (0-100 ceiling enforced on final score)
      - cap_reason: Optional[str]
    """
    if not profile:
        return {"conflicts": [], "score_cap": None, "cap_reason": None}

    main_text, trace_text = _split_main_and_trace_text(ingredients_text, allergens_text)
    conflicts: List[ConflictItem] = []

    # 1. Allergies (check main ingredients first -> hard conflict; else trace text -> trace warning)
    for raw_key in profile.allergies:
        key = raw_key.strip().lower().replace("-", "_").replace(" ", "_")
        if key in ALLERGEN_PATTERNS:
            label, patterns = ALLERGEN_PATTERNS[key]
        else:
            label = raw_key.strip().title()
            if not label:
                continue
            patterns = [rf"\b{re.escape(raw_key.strip())}s?\b"]

        prepped_main = _prepare_text_for_key(key, main_text)
        hit_main = _find_first_match(patterns, prepped_main)
        if hit_main:
            conflicts.append(
                ConflictItem(
                    category="allergy",
                    rule=label,
                    matched_term=hit_main,
                    severity="hard",
                    message=f"Contains {label.lower()} ({hit_main}) — conflicts with your {label} allergy.",
                )
            )
            continue

        prepped_trace = _prepare_text_for_key(key, trace_text)
        hit_trace = _find_first_match(patterns, prepped_trace)
        if hit_trace:
            conflicts.append(
                ConflictItem(
                    category="allergy",
                    rule=label,
                    matched_term=hit_trace,
                    severity="trace",
                    message=f"Cross-contamination warning: label notes possible traces / 'may contain' {hit_trace} ({label} allergy).",
                )
            )

    # 2. Diets
    for raw_diet in profile.diets:
        dkey = raw_diet.strip().lower().replace("-", "_").replace(" ", "_")
        if dkey not in DIET_RULES:
            continue
        dlabel, dpatterns = DIET_RULES[dkey]
        prepped_main = _prepare_text_for_key(dkey, main_text)
        hit_diet = _find_first_match(dpatterns, prepped_main)
        if hit_diet:
            conflicts.append(
                ConflictItem(
                    category="diet",
                    rule=dlabel,
                    matched_term=hit_diet,
                    severity="hard",
                    message=f"Not {dlabel}: contains '{hit_diet}'.",
                )
            )
        elif nutrition and dkey == "low_sodium":
            salt = nutrition.get("salt_100g")
            if isinstance(salt, (int, float)) and salt > 1.5:
                conflicts.append(
                    ConflictItem(
                        category="diet",
                        rule=dlabel,
                        matched_term=f"{salt}g salt/100g",
                        severity="hard",
                        message=f"High salt ({salt}g per 100g) conflicts with your Low-Sodium diet.",
                    )
                )
        elif nutrition and dkey in ("keto", "diabetic_friendly"):
            sugars = nutrition.get("sugars_100g")
            if isinstance(sugars, (int, float)) and sugars > 10.0:
                conflicts.append(
                    ConflictItem(
                        category="diet",
                        rule=dlabel,
                        matched_term=f"{sugars}g sugars/100g",
                        severity="hard",
                        message=f"High sugar ({sugars}g per 100g) conflicts with your {dlabel} diet.",
                    )
                )

    # 3. Free-text ingredients to avoid
    for raw_avoid in profile.avoid_ingredients:
        term = raw_avoid.strip()
        if len(term) < 2:
            continue
        pattern = rf"\b{re.escape(term)}s?\b"
        m = re.search(pattern, main_text, re.IGNORECASE)
        if m:
            matched = m.group(0)
            conflicts.append(
                ConflictItem(
                    category="avoid",
                    rule=term,
                    matched_term=matched,
                    severity="hard",
                    message=f"Contains '{matched}', which is on your ingredients-to-avoid list.",
                )
            )

    # Determine strictest score cap
    score_cap: Optional[int] = None
    cap_reason: Optional[str] = None

    has_hard_allergy = any(c.category == "allergy" and c.severity == "hard" for c in conflicts)
    has_hard_diet_or_avoid = any(c.category in ("diet", "avoid") and c.severity == "hard" for c in conflicts)
    has_trace_allergy = any(c.severity == "trace" for c in conflicts)

    if has_hard_allergy:
        score_cap = 15
        cap_reason = "Capped at 15/100 due to a direct allergen match in your profile."
    elif has_hard_diet_or_avoid:
        score_cap = 25
        cap_reason = "Capped at 25/100 due to a diet or avoided-ingredient conflict."
    elif has_trace_allergy:
        score_cap = 45
        cap_reason = "Capped at 45/100 due to a 'may contain' / cross-contamination allergen warning."

    return {
        "conflicts": conflicts,
        "score_cap": score_cap,
        "cap_reason": cap_reason,
    }


def split_ingredients_heuristic(ingredients_text: str) -> List[str]:
    if not ingredients_text:
        return []
    parts = [p.strip(" .\n\t") for p in re.split(r",(?![^(]*\))|;|\n", ingredients_text)]
    return [p for p in parts if len(p) >= 2][:60]


def build_rules_only_fallback(
    ingredients_text: str,
    allergens_text: str = "",
    nutrition: Optional[Dict[str, Any]] = None,
    profile: Optional[UserProfile] = None,
) -> Dict[str, Any]:
    """
    Deterministic fallback scoring (0-100) when both primary and fallback LLMs fail.
    Clearly flags `ai_unavailable: True` so the UI informs the user.
    """
    rule_eval = evaluate_profile_rules(ingredients_text, allergens_text, nutrition, profile)
    conflicts: List[ConflictItem] = rule_eval["conflicts"]
    score_cap: Optional[int] = rule_eval["score_cap"]
    cap_reason: Optional[str] = rule_eval["cap_reason"]

    score = 72
    breakdown: List[Dict[str, Any]] = [
        {"label": "Baseline score", "impact": 72, "note": "Starting point for packaged food (rules-only mode)"}
    ]
    concerns: List[str] = []
    benefits: List[str] = []

    # Check ultra-processed / additive markers
    additive_penalty = 0
    for pat, msg in ULTRA_PROCESSED_MARKERS:
        if re.search(pat, ingredients_text, re.IGNORECASE):
            concerns.append(msg)
            additive_penalty -= 8
    if additive_penalty:
        additive_penalty = max(-32, additive_penalty)
        score += additive_penalty
        breakdown.append(
            {
                "label": "Additives & processing markers",
                "impact": additive_penalty,
                "note": f"Detected {len(concerns)} processing/additive marker(s)",
            }
        )

    # Check sugar presence (especially if user has less_sugar goal)
    goals_set = {g.strip().lower().replace("-", "_").replace(" ", "_") for g in (profile.goals if profile else [])}
    sugar_hits = [pat for pat in SUGAR_TERMS if re.search(pat, ingredients_text, re.IGNORECASE)]
    if sugar_hits:
        sugar_pen = -12 if "less_sugar" in goals_set else -7
        score += sugar_pen
        concerns.append("Contains added/refined sugar sources")
        breakdown.append(
            {
                "label": "Added sugars",
                "impact": sugar_pen,
                "note": "Extra weight applied for your 'Less Sugar' goal" if "less_sugar" in goals_set else "Added sugar detected in ingredient list",
            }
        )

    if "less_processed" in goals_set and len(split_ingredients_heuristic(ingredients_text)) > 12:
        score -= 8
        breakdown.append(
            {
                "label": "Long ingredient list",
                "impact": -8,
                "note": "12+ ingredients penalized for your 'Less Processed' goal",
            }
        )

    # Whole-food benefits
    benefit_bonus = 0
    for pat, bmsg in WHOLE_FOOD_BENEFIT_MARKERS:
        if re.search(pat, ingredients_text, re.IGNORECASE):
            benefits.append(bmsg)
            benefit_bonus += 6
    if benefit_bonus:
        benefit_bonus = min(18, benefit_bonus)
        score += benefit_bonus
        breakdown.append(
            {
                "label": "Whole-food ingredients",
                "impact": benefit_bonus,
                "note": "Positive whole-grain, protein, spice, or seed markers",
            }
        )

    # Nutrition adjustments if present
    if nutrition:
        prot = nutrition.get("proteins_100g")
        if isinstance(prot, (int, float)) and prot >= 10:
            bonus = 10 if "high_protein" in goals_set else 6
            score += bonus
            benefits.append(f"Good protein content ({prot}g per 100g)")
            breakdown.append({"label": "Protein content", "impact": bonus, "note": f"{prot}g protein / 100g"})
        salt = nutrition.get("salt_100g")
        if isinstance(salt, (int, float)) and salt > 1.5:
            score -= 8
            concerns.append(f"High salt content ({salt}g per 100g)")
            breakdown.append({"label": "High sodium/salt", "impact": -8, "note": f"{salt}g salt / 100g"})

    score = max(0, min(100, score))

    if score_cap is not None and score > score_cap:
        delta = score_cap - score
        score = score_cap
        breakdown.append(
            {
                "label": "Profile safety cap",
                "impact": delta,
                "note": cap_reason or f"Score capped at {score_cap}/100 due to profile conflict",
            }
        )

    if conflicts:
        verdict = "Conflicts with your dietary profile — review warnings carefully before consuming."
    elif score >= 75:
        verdict = "Relatively clean ingredient list with few red-flag additives."
    elif score >= 50:
        verdict = "Moderately processed packaged food — fine occasionally, check additives."
    else:
        verdict = "Heavily processed or additive-dense formula — consume mindfully."

    has_profile = bool(
        profile and (profile.allergies or profile.diets or profile.avoid_ingredients or profile.goals)
    )
    if conflicts:
        why_for_you = f"Flagged {len(conflicts)} conflict(s) against your saved profile. {cap_reason or ''}".strip()
    elif has_profile:
        why_for_you = "No direct conflicts found against your saved allergies, diets, or avoid list (evaluated via deterministic rules while AI was offline)."
    else:
        why_for_you = "Scored using deterministic ingredient rules because live AI analysis was temporarily unavailable."

    return {
        "score": score,
        "verdict": verdict,
        "why_for_you": why_for_you,
        "conflicts": [c.model_dump() for c in conflicts],
        "concerns": concerns,
        "benefits": benefits,
        "ingredients_list": split_ingredients_heuristic(ingredients_text),
        "score_breakdown": breakdown,
        "score_capped": score_cap is not None,
        "score_cap_reason": cap_reason,
        "ai_unavailable": True,
        # Backwards-compatible keys
        "healthScore": max(1, round(score / 10)),
        "healthsum": verdict,
        "issuesList": concerns,
        "benefitsList": benefits,
        "ingredientsList": split_ingredients_heuristic(ingredients_text),
    }
