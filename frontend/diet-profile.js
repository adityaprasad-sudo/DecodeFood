/**
 * Hand-Crafted Storybook "Diet Profile" Display Screen (frontend/diet-profile.js)
 *
 * Renders the post-save warm journal card + diet-matched animated doodle scene,
 * self-drawing hand-sketched SVG macro donut & bars, <CountUp mode="roll" />
 * odometer numbers, meal rhythm timeline, and subtle pointer/scroll parallax.
 */
(() => {
    const LABEL_MAPS = {
        allergies: {
            peanut: 'Peanuts',
            tree_nut: 'Tree Nuts',
            milk: 'Milk & Dairy',
            egg: 'Eggs',
            gluten: 'Gluten & Wheat',
            soy: 'Soy',
            shellfish: 'Shellfish',
            fish: 'Fish',
            sesame: 'Sesame',
            mustard: 'Mustard',
            sulfites: 'Sulfites',
        },
        diseases: {
            diabetes: 'Diabetes (Low-GI)',
            hypertension: 'Hypertension (Low-BP)',
            celiac: 'Celiac Disease',
            pcos: 'PCOS / Insulin Support',
            cholesterol: 'Heart & Cholesterol',
            ckd: 'Kidney-Friendly (CKD)',
            ibs: 'IBS / Low-FODMAP',
            gerd: 'GERD / Acid Reflux',
            gout: 'Gout (Low-Purine)',
        },
        diets: {
            vegetarian: 'Vegetarian',
            vegan: 'Vegan',
            jain: 'Jain',
            halal: 'Halal',
            kosher: 'Kosher',
            keto: 'Keto',
            low_sodium: 'Low-Sodium',
            diabetic_friendly: 'Diabetic-Friendly',
            gluten_free: 'Gluten-Free',
        },
        goals: {
            less_sugar: 'Cut Added Sugar',
            less_processed: 'Minimally Processed',
            high_protein: 'High Protein',
            low_calorie: 'Lighter Calorie Load',
            high_fiber: 'Fiber-Rich',
            clean_additives: 'Avoid Synthetic Additives',
        },
    };

    // Coordinate slots around the margins so doodles frame the journal card without obscuring text
    const SCATTER_SLOTS = [
        { x: '2.5%',  y: '4%',   rot: -8,  bob: -9,  dur: 6.2 },
        { x: '13%',   y: '2.5%', rot: 6,   bob: -7,  dur: 7.4 },
        { x: '84%',   y: '3%',   rot: 9,   bob: -10, dur: 6.8 },
        { x: '93%',   y: '7%',   rot: -6,  bob: -8,  dur: 5.9 },
        { x: '1.8%',  y: '22%',  rot: 5,   bob: -11, dur: 7.8 },
        { x: '93.5%', y: '24%',  rot: -9,  bob: -9,  dur: 6.4 },
        { x: '3%',    y: '41%',  rot: -5,  bob: -8,  dur: 8.1 },
        { x: '92.5%', y: '43%',  rot: 7,   bob: -10, dur: 7.1 },
        { x: '2%',    y: '60%',  rot: 8,   bob: -9,  dur: 6.6 },
        { x: '93.8%', y: '62%',  rot: -7,  bob: -8,  dur: 7.5 },
        { x: '3.2%',  y: '78%',  rot: -6,  bob: -10, dur: 6.3 },
        { x: '92%',   y: '80%',  rot: 8,   bob: -7,  dur: 8.3 },
        { x: '8%',    y: '92%',  rot: 5,   bob: -8,  dur: 6.9 },
        { x: '24%',   y: '94%',  rot: -7,  bob: -6,  dur: 7.2 },
        { x: '75%',   y: '93%',  rot: 6,   bob: -8,  dur: 6.7 },
        { x: '89%',   y: '92%',  rot: -5,  bob: -9,  dur: 7.6 },
    ];

    const escapeHTML = (val) =>
        String(val ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');

    const prettyLabel = (group, id) => {
        const map = LABEL_MAPS[group] || {};
        if (map[id]) return map[id];
        return String(id || '')
            .replace(/[_-]+/g, ' ')
            .replace(/\b\w/g, (m) => m.toUpperCase());
    };

    const isReduced = () =>
        (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false) ||
        document.documentElement.classList.contains('force-reduced-motion');

    // Derive personalized daily calorie & macro guide from goals, diets, and health conditions
    function computeDailyNourishmentTargets(profile) {
        const goals = new Set((profile.goals || []).map((x) => x.toLowerCase()));
        const diets = new Set((profile.diets || []).map((x) => x.toLowerCase()));
        const diseases = new Set((profile.diseases || []).map((x) => x.toLowerCase()));

        let kcal = 2000;
        if (goals.has('low_calorie')) kcal = 1750;
        else if (goals.has('high_protein')) kcal = 2150;

        let proteinPct = 25;
        let carbsPct   = 45;
        let fatPct     = 30;

        if (diets.has('keto')) {
            proteinPct = 25;
            carbsPct   = 10;
            fatPct     = 65;
        } else if (diseases.has('diabetes') || diseases.has('pcos') || diets.has('diabetic_friendly')) {
            proteinPct = 30;
            carbsPct   = 35;
            fatPct     = 35;
        } else if (goals.has('high_protein')) {
            proteinPct = 34;
            carbsPct   = 40;
            fatPct     = 26;
        } else if (diseases.has('ckd')) {
            proteinPct = 18;
            carbsPct   = 52;
            fatPct     = 30;
        }

        const proteinG = Math.round((kcal * (proteinPct / 100)) / 4);
        const carbsG   = Math.round((kcal * (carbsPct / 100)) / 4);
        const fatG     = Math.round((kcal * (fatPct / 100)) / 9);
        const fiberG   = goals.has('high_fiber') || diseases.has('diabetes') || diseases.has('cholesterol') ? 32 : 26;

        return { kcal, proteinPct, carbsPct, fatPct, proteinG, carbsG, fatG, fiberG };
    }

    function buildMealSchedule(profile) {
        const diseases = new Set((profile.diseases || []).map((x) => x.toLowerCase()));
        const diets = new Set((profile.diets || []).map((x) => x.toLowerCase()));
        const goals = new Set((profile.goals || []).map((x) => x.toLowerCase()));
        const D = window.DecodeDoodles?.DOODLES || {};

        const isLowGI = diseases.has('diabetes') || diseases.has('pcos') || goals.has('less_sugar');
        const isGerd  = diseases.has('gerd');
        const isKeto  = diets.has('keto');

        return [
            {
                time: '08:00 AM',
                title: 'Morning Anchor',
                doodle: D.teacup ? D.teacup.svg() : '',
                note: isLowGI
                    ? 'Savory protein + slow fiber first to keep morning glucose steady.'
                    : 'Warm hydration and whole-food energy before busy hours.',
            },
            {
                time: '01:00 PM',
                title: 'Midday Plate',
                doodle: D.broccoli ? D.broccoli.svg() : '',
                note: isKeto
                    ? 'Leafy greens, clean fats, and whole protein without hidden starches.'
                    : 'Colorful produce, complex grains or legumes, and mindful sodium.',
            },
            {
                time: '04:30 PM',
                title: 'Gentle Pick-Me-Up',
                doodle: D.apple ? D.apple.svg() : '',
                note: 'Whole fruit, seeds, or herbal tea instead of ultra-processed snack packs.',
            },
            {
                time: '07:30 PM',
                title: 'Early Supper',
                doodle: D.herbs ? D.herbs.svg() : '',
                note: isGerd
                    ? 'Light, low-acid dinner at least 3 hours before rest for reflux comfort.'
                    : 'Unhurried, freshly seasoned meal light on refined sugars and additives.',
            },
        ];
    }

    let cleanupParallax = null;

    function bindStorybookAnimations(containerEl, targets, celebrateFirstSave = false) {
        if (cleanupParallax) {
            cleanupParallax();
            cleanupParallax = null;
        }

        const reduced = isReduced();
        const gsap = window.gsap;
        const countUp = window.DecodeCountUp;

        // 1. Mount <CountUp mode="roll" /> on Calorie & Macro targets
        const kcalNode = containerEl.querySelector('#journalKcalCounter');
        if (kcalNode && countUp) {
            countUp.mount(kcalNode, {
                from: 0,
                to: targets.kcal,
                mode: 'roll',
                easing: 'spring',
                separator: ',',
                duration: 1.15,
                replayOnHover: true,
            });
        }
        containerEl.querySelectorAll('[data-macro-count]').forEach((el, idx) => {
            const val = Number(el.getAttribute('data-macro-count') || 0);
            const suffix = el.getAttribute('data-macro-suffix') || 'g';
            if (countUp) {
                countUp.mount(el, {
                    from: 0,
                    to: val,
                    mode: 'roll',
                    easing: 'spring',
                    suffix,
                    duration: 1.0,
                    delay: 0.1 + idx * 0.08,
                    replayOnHover: true,
                });
            } else {
                el.textContent = `${val}${suffix}`;
            }
        });

        // 2. Self-drawing hand-drawn SVG Donut & Macro Bars
        const donutSegs = containerEl.querySelectorAll('.js-draw-donut');
        donutSegs.forEach((seg, idx) => {
            const targetLen = Number(seg.getAttribute('data-seg-len') || 0);
            const circum = 326.7;
            if (reduced || !gsap) {
                seg.style.strokeDasharray = `${targetLen} ${circum}`;
                seg.style.strokeDashoffset = '0';
            } else {
                seg.style.strokeDasharray = `${targetLen} ${circum}`;
                gsap.fromTo(
                    seg,
                    { strokeDashoffset: targetLen },
                    { strokeDashoffset: 0, duration: 0.95, delay: 0.18 + idx * 0.14, ease: 'power3.out' }
                );
            }
        });

        containerEl.querySelectorAll('.js-draw-bar').forEach((pathEl, idx) => {
            const totalLen = pathEl.getTotalLength ? pathEl.getTotalLength() : 240;
            pathEl.style.strokeDasharray = `${totalLen}`;
            if (reduced || !gsap) {
                pathEl.style.strokeDashoffset = '0';
            } else {
                gsap.fromTo(
                    pathEl,
                    { strokeDashoffset: totalLen },
                    { strokeDashoffset: 0, duration: 0.9, delay: 0.2 + idx * 0.1, ease: 'expo.out' }
                );
            }
        });

        if (reduced || !gsap) return;

        // 3. Entry Choreography: Doodles pop in one-by-one as if drawn, journal card & subcards rise in
        const sprites = containerEl.querySelectorAll('.doodle-sprite');
        gsap.fromTo(
            sprites,
            { scale: 0, opacity: 0 },
            { scale: 1, opacity: 0.88, duration: 0.55, stagger: 0.04, ease: 'back.out(1.8)' }
        );

        const card = containerEl.querySelector('.journal-card');
        if (card) {
            gsap.fromTo(
                card,
                { y: 24, opacity: 0, rotation: -1.4 },
                { y: 0, opacity: 1, rotation: -0.45, duration: 0.65, ease: 'expo.out' }
            );
        }

        const subcards = containerEl.querySelectorAll('.journal-subcard');
        gsap.fromTo(
            subcards,
            { y: 18, opacity: 0 },
            { y: 0, opacity: 1, duration: 0.52, stagger: 0.065, delay: 0.12, ease: 'power3.out', clearProps: 'transform,opacity' }
        );

        // One-time celebratory sparkle pop right after saving preferences!
        if (celebrateFirstSave) {
            const header = containerEl.querySelector('.journal-hero-header');
            if (header) {
                const colors = ['#EC3750', '#FF8C37', '#F7C948', '#24B47E', '#338EDA'];
                for (let i = 0; i < 14; i++) {
                    const sp = document.createElement('span');
                    sp.className = 'sparkle-dot';
                    sp.style.backgroundColor = colors[i % colors.length];
                    sp.style.animation = 'none';
                    header.appendChild(sp);
                    const angle = (Math.PI * 2 * i) / 14;
                    const dist = 70 + (i % 3) * 32;
                    gsap.fromTo(
                        sp,
                        { x: 0, y: 0, scale: 0.3, opacity: 1, rotation: 0 },
                        {
                            x: Math.cos(angle) * dist * 1.6,
                            y: Math.sin(angle) * dist * 0.75,
                            scale: 1.15,
                            rotation: i * 42,
                            opacity: 0,
                            duration: 0.95,
                            delay: 0.15,
                            ease: 'power3.out',
                            onComplete: () => sp.remove(),
                        }
                    );
                }
            }
        }

        // 4. Gentle Pointer Parallax Drift on Background Doodles
        const field = containerEl.querySelector('.doodle-field');
        if (field && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
            const xTo = gsap.quickTo(field, 'x', { duration: 0.9, ease: 'power3.out' });
            const yTo = gsap.quickTo(field, 'y', { duration: 0.9, ease: 'power3.out' });
            const onMove = (e) => {
                if (document.hidden || isReduced()) return;
                const nx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * -18;
                const ny = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * -14;
                xTo(nx);
                yTo(ny);
            };
            window.addEventListener('pointermove', onMove, { passive: true });
            cleanupParallax = () => window.removeEventListener('pointermove', onMove);
        }
    }

    function render(containerEl, profile, handlers = {}) {
        if (!containerEl || !window.DecodeDoodles) return;
        const { sharedSvgDefs, UI_ICONS, selectDoodlesForProfile, DOODLES } = window.DecodeDoodles;

        const displayName = (profile.name || '').trim();
        const headingTitle = displayName
            ? `${escapeHTML(displayName)}’s Nourishment Plan`
            : 'Your Nourishment Plan';

        const chosenDoodles = selectDoodlesForProfile(profile, SCATTER_SLOTS.length);
        const doodleSpritesHTML = SCATTER_SLOTS.map((slot, idx) => {
            const item = chosenDoodles[idx];
            const boilClass = idx % 3 === 0 ? 'has-boil' : '';
            return `
                <div
                    class="doodle-sprite ${boilClass}"
                    style="--dx:${slot.x};--dy:${slot.y};--base-rot:${slot.rot}deg;--bob-y:${slot.bob}px;--bob-dur:${slot.dur}s;--bob-delay:${(idx * -0.45).toFixed(2)}s;--sway-deg:${idx % 2 === 0 ? '4deg' : '-4deg'};"
                    aria-hidden="true"
                >
                    <div class="doodle-float-inner">${item.svg}</div>
                </div>
            `;
        }).join('');

        // Card 1: Diet Type & Health Conditions (Diseases)
        const dietChips = (profile.diets || []).map(
            (d) => `<span class="storybook-chip chip-diet">${escapeHTML(prettyLabel('diets', d))}</span>`
        );
        const diseaseChips = (profile.diseases || []).map(
            (c) => `<span class="storybook-chip chip-disease">${escapeHTML(prettyLabel('diseases', c))}</span>`
        );
        const dietAndConditionHTML = (dietChips.length || diseaseChips.length)
            ? `<div class="journal-chip-wrap">${[...dietChips, ...diseaseChips].join('')}</div>`
            : `<div class="empty-doodle-state">${UI_ICONS.emptyPlate()}<span>Flexible omnivore baseline — no strict diet or medical condition selected.</span></div>`;

        // Card 2: Goals
        const goalChips = (profile.goals || []).map(
            (g) => `<span class="storybook-chip chip-goal">${escapeHTML(prettyLabel('goals', g))}</span>`
        );
        const goalsHTML = goalChips.length
            ? `<div class="journal-chip-wrap">${goalChips.join('')}</div>`
            : `<div class="empty-doodle-state">${DOODLES.sparkle.svg()}<span>Balanced everyday whole-food eating.</span></div>`;

        // Card 3: Allergies & Strict Restrictions
        const allergyChips = (profile.allergies || []).map(
            (a) => `<span class="storybook-chip chip-allergy">${escapeHTML(prettyLabel('allergies', a))}</span>`
        );
        const allergiesHTML = allergyChips.length
            ? `<div class="journal-chip-wrap">${allergyChips.join('')}</div>`
            : `<div class="empty-doodle-state">${UI_ICONS.emptyPlate()}<span>None listed — clean plate! Always check physical labels if sharing food.</span></div>`;

        // Card 4: Likes & Ingredients to Avoid
        const likesList = (profile.likes || []).map(
            (l) => `<span class="storybook-chip chip-like">♥ ${escapeHTML(l)}</span>`
        );
        const avoidList = (profile.avoid_ingredients || []).map(
            (av) => `<span class="storybook-chip chip-avoid">✕ ${escapeHTML(av)}</span>`
        );
        const likesAvoidHTML = (likesList.length || avoidList.length)
            ? `<div class="journal-chip-wrap">${[...likesList, ...avoidList].join('')}</div>`
            : `<div class="empty-doodle-state">${DOODLES.leaves.svg()}<span>Add favourite foods or ingredients to avoid (like palm oil or maltodextrin) anytime.</span></div>`;

        // Card 5: Daily Calorie & Macro Targets (Self-Drawing SVG Donut + Bars)
        const targets = computeDailyNourishmentTargets(profile);
        const circum = 326.7; // 2 * PI * 52
        const pLen = (targets.proteinPct / 100) * circum;
        const cLen = (targets.carbsPct / 100) * circum;
        const fLen = (targets.fatPct / 100) * circum;

        const makeBarSvg = (pct, strokeHex) => {
            const w = Math.max(14, Math.min(236, Math.round((pct / 100) * 236)));
            return `
                <svg class="hand-bar-svg" viewBox="0 0 244 16" preserveAspectRatio="none" aria-hidden="true">
                    <g filter="url(#dfChartWobble)">
                        <path d="M4 8 Q122 6.5 240 8" stroke="#EFECE4" stroke-width="10" stroke-linecap="round"/>
                        <path class="js-draw-bar" d="M4 8 Q${Math.round(w / 2)} 9.2 ${w} 8" stroke="${strokeHex}" stroke-width="10" stroke-linecap="round"/>
                        <path d="M3 3 L241 3.5 L240 13 L3.5 12.5 Z" stroke="#171C26" stroke-width="1.4" fill="none"/>
                    </g>
                </svg>
            `;
        };

        // Card 6: Gentle Meal Schedule Timeline
        const meals = buildMealSchedule(profile);
        const mealsHTML = meals.map((m) => `
            <div class="meal-stop">
                <div class="meal-stop-top">
                    <span class="meal-time-tag">${escapeHTML(m.time)}</span>
                    <span style="transform:scale(0.62);transform-origin:right center;height:32px;display:inline-flex;align-items:center;">${m.doodle}</span>
                </div>
                <span class="meal-title">${escapeHTML(m.title)}</span>
                <p class="meal-note">${escapeHTML(m.note)}</p>
            </div>
        `).join('');

        containerEl.innerHTML = `
            ${sharedSvgDefs()}
            <div class="doodle-field" aria-hidden="true">
                ${doodleSpritesHTML}
            </div>

            <article class="journal-card" aria-labelledby="journalMainTitle">
                <span class="washi-tape wt-tl" aria-hidden="true"></span>
                <span class="washi-tape wt-tr" aria-hidden="true"></span>

                <header class="journal-topbar">
                    <span class="embossed-stamp">★ Personal Diet Journal · Local Only</span>
                    <div class="journal-nav-actions">
                        <button type="button" class="journal-edit-btn" id="journalEditProfileBtn">
                            ${UI_ICONS.pencil()}
                            <span>Edit Profile</span>
                        </button>
                        <button type="button" class="journal-back-btn" id="journalBackToScannerBtn">
                            <span>← Back to Scanner</span>
                        </button>
                    </div>
                </header>

                <div class="journal-hero-header">
                    <h1 class="journal-hand-title" id="journalMainTitle">${headingTitle}</h1>
                    <p class="journal-subtitle">
                        Every barcode scan and label photo is checked deterministically against these rules before AI scores nutrition nuance.
                    </p>
                </div>

                <div class="journal-sections-grid">
                    <section class="journal-subcard" aria-labelledby="jSecDiet">
                        <div class="subcard-head">
                            ${UI_ICONS.heartCare()}
                            <h3 id="jSecDiet">Diet &amp; Health Conditions</h3>
                        </div>
                        ${dietAndConditionHTML}
                    </section>

                    <section class="journal-subcard" aria-labelledby="jSecGoals">
                        <div class="subcard-head">
                            ${UI_ICONS.stampLeaf()}
                            <h3 id="jSecGoals">Nourishment Goals</h3>
                        </div>
                        ${goalsHTML}
                    </section>

                    <section class="journal-subcard" aria-labelledby="jSecAllergies">
                        <div class="subcard-head">
                            ${UI_ICONS.shieldAlert()}
                            <h3 id="jSecAllergies">Allergies &amp; Hard Caps</h3>
                        </div>
                        ${allergiesHTML}
                    </section>

                    <section class="journal-subcard" aria-labelledby="jSecLikes">
                        <div class="subcard-head">
                            ${DOODLES.spoon.svg().replace('width="54" height="54"', 'width="26" height="26"')}
                            <h3 id="jSecLikes">Favourites &amp; Watchlist</h3>
                        </div>
                        ${likesAvoidHTML}
                    </section>

                    <section class="journal-subcard span-full" aria-labelledby="jSecMacros">
                        <div class="subcard-head">
                            ${UI_ICONS.chartPie()}
                            <h3 id="jSecMacros">Daily Reference Targets <span style="font-family:var(--font-mono);font-size:var(--text-xs);font-weight:600;color:var(--graphite);">(informational guide, not medical prescription)</span></h3>
                        </div>
                        <div class="macro-targets-layout">
                            <div class="hand-donut-box">
                                <svg class="hand-donut-svg" viewBox="0 0 128 128" aria-hidden="true">
                                    <g filter="url(#dfChartWobble)">
                                        <circle cx="64" cy="64" r="52" fill="none" stroke="#EFECE4" stroke-width="12"/>
                                        <circle class="js-draw-donut" data-seg-len="${pLen.toFixed(1)}" cx="64" cy="64" r="52" fill="none" stroke="#24B47E" stroke-width="12" stroke-linecap="round"/>
                                        <circle class="js-draw-donut" data-seg-len="${cLen.toFixed(1)}" cx="64" cy="64" r="52" fill="none" stroke="#FF8C37" stroke-width="12" stroke-linecap="round" transform="rotate(${(targets.proteinPct * 3.6).toFixed(1)} 64 64)"/>
                                        <circle class="js-draw-donut" data-seg-len="${fLen.toFixed(1)}" cx="64" cy="64" r="52" fill="none" stroke="#338EDA" stroke-width="12" stroke-linecap="round" transform="rotate(${((targets.proteinPct + targets.carbsPct) * 3.6).toFixed(1)} 64 64)"/>
                                    </g>
                                </svg>
                                <span class="hand-donut-kcal" id="journalKcalCounter">${targets.kcal}</span>
                                <span class="hand-donut-unit">kcal / day</span>
                            </div>

                            <div class="macro-bars-stack">
                                <div class="macro-bar-row">
                                    <div class="macro-bar-labels">
                                        <span>Protein (${targets.proteinPct}%)</span>
                                        <span class="macro-bar-grams" data-macro-count="${targets.proteinG}" data-macro-suffix="g">${targets.proteinG}g</span>
                                    </div>
                                    ${makeBarSvg(Math.min(100, targets.proteinPct * 1.8), '#24B47E')}
                                </div>
                                <div class="macro-bar-row">
                                    <div class="macro-bar-labels">
                                        <span>Complex Carbs (${targets.carbsPct}%)</span>
                                        <span class="macro-bar-grams" data-macro-count="${targets.carbsG}" data-macro-suffix="g">${targets.carbsG}g</span>
                                    </div>
                                    ${makeBarSvg(Math.min(100, targets.carbsPct * 1.45), '#FF8C37')}
                                </div>
                                <div class="macro-bar-row">
                                    <div class="macro-bar-labels">
                                        <span>Healthy Fats (${targets.fatPct}%)</span>
                                        <span class="macro-bar-grams" data-macro-count="${targets.fatG}" data-macro-suffix="g">${targets.fatG}g</span>
                                    </div>
                                    ${makeBarSvg(Math.min(100, targets.fatPct * 1.45), '#338EDA')}
                                </div>
                                <div class="macro-bar-row">
                                    <div class="macro-bar-labels">
                                        <span>Dietary Fiber Goal</span>
                                        <span class="macro-bar-grams" data-macro-count="${targets.fiberG}" data-macro-suffix="g+">${targets.fiberG}g+</span>
                                    </div>
                                    ${makeBarSvg(Math.min(100, targets.fiberG * 2.4), '#138A52')}
                                </div>
                            </div>
                        </div>
                    </section>

                    <section class="journal-subcard span-full" aria-labelledby="jSecTimeline">
                        <div class="subcard-head">
                            ${DOODLES.teacup.svg().replace('width="54" height="54"', 'width="26" height="26"')}
                            <h3 id="jSecTimeline">Gentle Daily Meal Rhythm</h3>
                        </div>
                        <div class="meal-timeline">
                            ${mealsHTML}
                        </div>
                    </section>
                </div>
            </article>
        `;

        containerEl.querySelector('#journalEditProfileBtn')?.addEventListener('click', () => {
            if (typeof handlers.onEdit === 'function') handlers.onEdit();
        });
        containerEl.querySelector('#journalBackToScannerBtn')?.addEventListener('click', () => {
            if (typeof handlers.onBack === 'function') handlers.onBack();
        });

        bindStorybookAnimations(containerEl, targets, Boolean(handlers.celebrate));
    }

    window.DecodeDietJournal = { render };
})();
