# DecodeFood — Design System, Motion & Storybook Doodle Guide

This document summarizes the visual tokens, motion choreography, React Bits integrations (`<FluxLines />` & `<CountUp />`), and hand-drawn SVG doodle architecture used across DecodeFood.

---

## 1. Design Tokens (`frontend/style.css`)

All screens—including the Scanner Workbench, Dossier Result, Method/Disclaimer pages, and the **Storybook Diet Profile Journal**—use strictly the core DecodeFood token set (extended only via translucent tints/shades):

| Token | Value | Role |
|---|---|---|
| `--paper` | `#FAF8F3` | Warm cream background paper stock |
| `--sheet` | `#FFFFFF` | Elevated card & modal sheet surface |
| `--wash` | `#EFECE4` | Subtle recessed rule, track & badge wash |
| `--ink` | `#171C26` | Primary high-contrast charcoal ink & comic borders |
| `--graphite` | `#4E5664` | Secondary editorial copy & captions |
| `--hc-red` | `#EC3750` | Primary CTA, hard allergen/disease conflict accents |
| `--hc-orange` | `#FF8C37` | Caution band, disease chips & macro carbohydrate bar |
| `--hc-yellow` | `#F7C948` | Secondary CTA, scribble highlight & celebratory accents |
| `--hc-green` | `#138A52` | Everyday-pick score band & safe-limit clearance |
| `--hc-green-bright` | `#24B47E` | Live pulse indicator & macro protein ring/bar |
| `--hc-blue` | `#338EDA` | Dietary goal accents & healthy-fat macro ring/bar |
| `--font-display` | `'Fraunces', Georgia, serif` | Hand-crafted editorial & journal titles |
| `--font-body` | `'Plus Jakarta Sans', sans-serif` | Clean UI controls, chips & plain-English verdicts |
| `--font-mono` | `'IBM Plex Mono', monospace` | Barcodes, safe-limit pins, stamps & tabular numerals |

---

## 2. Motion Tokens & Choreography (`frontend/motion.css`, `frontend/motion.js`)

| Token / Curve | Value | Usage |
|---|---|---|
| `--dur-fast` | `150ms` | Chip presses, focus rings, button press states |
| `--dur-base` | `300ms` | Accordion `grid-template-rows`, View Transitions, hover lifts |
| `--dur-slow` | `600ms` | Hero entrance stagger, journal reveal |
| `--ease-fluid` | `cubic-bezier(0.16, 1, 0.3, 1)` | Apple-style snappy entrance & sheet morphs |
| `--ease-spring` | `cubic-bezier(0.34, 1.56, 0.64, 1)` | Sticker pop, toggle chips, reticle lock-in |
| GSAP `expo.out` | `duration: 0.42s–0.65s` | Modal backdrop depth recession (`scale: 0.986`) & view morphs |
| GSAP `back.out(1.8)` | `duration: 0.55s, stagger: 0.04s` | Storybook doodle pop-in sequence |

### Reduced-Motion & Tab-Visibility Guarantees
- Setting `prefers-reduced-motion: reduce` (or `?reducedMotion=1` in the URL) disables continuous ambient loops, doodle bobbing/line-boil, 3D surface tilt, parallax drift, and WebGL fluid motion, falling back to instant state updates or gentle opacity fades.
- Safety-critical allergen and disease conflict alerts (`role="alert"`) render at **0 ms** with `opacity: 1`—never gated behind stagger delays.
- Background tabs (`document.hidden`) automatically pause `<FluxLines />` frames and status timers.

---

## 3. React Bits Integrations (Vanilla JS Ports)

### `<FluxLines />` Background (`frontend/flux-lines.js`, `frontend/flux-lines.css`)
- Mounted strictly in the background on `#fluxLinesBg` (`position: fixed; inset: 0; z-index: 0; pointer-events: none; aria-hidden="true"`).
- Uses the WebGL2 GLSL dual-band noise shader (`lightMode: true`, `transparent: true`, `opacity: 0.28`, palette `['#EC3750', '#FF8C37', '#24B47E', '#338EDA']`) with passive `window` pointer magnet curl and `clickSwirl` vortex ripples so foreground UI clicks are never intercepted.

### `<CountUp />` Motion-Blur Odometer (`frontend/count-up.js`)
- Exposed as `window.DecodeCountUp.mount(element, options)`.
- Supports `mode: 'roll'` (spinning digit columns with velocity-driven SVG `<feGaussianBlur>` vertical motion blur) and `mode: 'count'`, `easing: 'spring' | 'expo' | 'easeOut' | 'linear'`, `replayOnHover: true`, and an `SR_ONLY` accessible text node.
- Active on:
  1. **Dossier Score (`0–100`)** — synchronized frame-by-frame (`onUpdateProgress`) with the radial SVG progress arc and linear band bar.
  2. **Ingredient & Nutrient Quantity vs. Safe-Limit Bars** — rolls each food's gram/kcal reading alongside GSAP bar fill and hover replay.
  3. **Diet Profile Daily Reference Targets** — rolls daily `kcal` and macro gram targets (`Protein`, `Complex Carbs`, `Healthy Fats`, `Dietary Fiber`).

### `<TechText />` Interactive CAD Headline (`frontend/tech-text.js`, `frontend/tech-text.css`)
- Mounted on `"Read the back of the pack in plain English."` inside `#heroHeading` (`#heroTechTextMount`), paired with a screen-reader-accessible `<span class="tech-text-sr">` and progressive fallback.
- Exposes `window.DecodeTechText.mount(hostEl, options)` supporting multi-line word wrapping (`multiline: true`), dashed vector silhouette letter reveals (`reveal: 'letter' | 'area'`), gliding `#EC3750` CAD selection frames with 4 corner handles, glyph `W × H` / drag `Δx, Δy` dimension labels, seeded blinking pixel specks, spring-physics draggable glyphs, and `clickKick` neighbor ripples.

---

## 4. Adding New Hand-Drawn SVG Doodles (`frontend/doodles.js`)

All Storybook Diet Profile illustrations are custom inline SVGs styled to feel hand-drawn on warm paper:
- **Wobbly Ink Outlines**: Wrapped in `filter="url(#dfPencilWobble)"` (`feTurbulence` + `feDisplacementMap`), using `stroke="#171C26"`, `stroke-width="2.3"`, `stroke-linecap="round"`, `stroke-linejoin="round"`.
- **Offset Gouache Fills**: Color `<path>` or `<ellipse>` shapes are shifted by `+2px, +2px` relative to the ink outline so the fill peeks slightly outside/inside the line work like block-printed cookbook illustrations.

### Step-by-Step: Registering a Doodle
1. Open `frontend/doodles.js` and add a new entry inside `DOODLES`:
   ```js
   pomegranate: {
       tags: ['vegan', 'vegetarian', 'cholesterol', 'diabetes', 'default'],
       svg: () => `<svg viewBox="0 0 64 64" width="54" height="54" fill="none" aria-hidden="true">
           <g filter="url(#dfPencilWobble)">
               <!-- 1. Offset gouache fill (+2px, +2px) using theme palette tints -->
               <circle cx="34" cy="36" r="17" fill="#EC3750" fill-opacity="0.32"/>
               <!-- 2. Charcoal ink outline + seed details -->
               <circle cx="32" cy="34" r="17" stroke="#171C26" stroke-width="2.3"/>
               <path d="M26 17 L28 11 L32 15 L36 11 L38 17" stroke="#171C26" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
               <circle cx="28" cy="31" r="2" fill="#EC3750"/>
               <circle cx="35" cy="35" r="2" fill="#EC3750"/>
               <circle cx="30" cy="39" r="2" fill="#EC3750"/>
           </g>
       </svg>`,
   },
   ```
2. **Tagging for Diet Affinity**:
   - Include any matching diet, goal, or disease keys in `tags` (e.g., `'vegan'`, `'keto'`, `'high_protein'`, `'diabetes'`, `'hypertension'`, `'celiac'`, `'ibs'`, `'gerd'`, `'gout'`, `'default'`).
   - If the food represents a common allergen (like eggs, dairy, fish, or tree nuts), add `excludeAllergies: ['egg']` or `excludeDiets: ['vegan']` so `selectDoodlesForProfile(profile)` automatically excludes it whenever a user has that allergy or dietary restriction!
