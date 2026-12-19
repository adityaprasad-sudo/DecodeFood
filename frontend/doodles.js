/**
 * Reusable Hand-Drawn SVG Food & Kitchen Illustrations (frontend/doodles.js)
 *
 * Style rules:
 * - Imperfect wobbly ink outlines via shared SVG <filter id="dfWobbleInk">
 *   (feTurbulence + feDisplacementMap) + open stroke ends + varied stroke widths.
 * - Gouache / watercolor fills slightly offset (`translate(1.8, 1.6)`) from ink
 *   outlines (print misregistration) with blush dots, seeds, and speckles.
 * - Strictly uses DecodeFood theme tokens & tints (#171C26 ink, #EC3750 / #FFD8DF,
 *   #FF8C37 / #FFE6CF, #F7C948 / #FFF4C7, #138A52 / #24B47E / #D5F5E3, #338EDA / #DCEEFF).
 * - Diet-aware selector (`selectDoodlesForProfile`) excludes incompatible items
 *   (e.g., egg on vegan/jain/egg-allergy; bread/noodles on celiac/gluten/keto).
 */
(() => {
    const INK = '#171C26';

    // Shared SVG Filter Definitions (injected once into the profile scene)
    const sharedSvgDefs = () => `
        <svg width="0" height="0" style="position:absolute;pointer-events:none;" aria-hidden="true">
            <defs>
                <filter id="dfWobbleInk" x="-15%" y="-15%" width="130%" height="130%">
                    <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="7" result="noise"/>
                    <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.65" xChannelSelector="R" yChannelSelector="G"/>
                </filter>
                <filter id="dfChartWobble" x="-10%" y="-10%" width="120%" height="120%">
                    <feTurbulence type="turbulence" baseFrequency="0.035" numOctaves="2" seed="11" result="turb"/>
                    <feDisplacementMap in="SourceGraphic" in2="turb" scale="1.35" xChannelSelector="R" yChannelSelector="G"/>
                </filter>
            </defs>
        </svg>
    `;

    const wrapSvg = (inner, size = 54, cls = 'df-doodle-svg') => `
        <svg class="${cls}" viewBox="0 0 64 64" width="${size}" height="${size}" fill="none" aria-hidden="true" focusable="false">
            <g filter="url(#dfWobbleInk)">
                ${inner}
            </g>
        </svg>
    `;

    // 18 Hand-Drawn Miniature Food & Kitchen Illustrations
    const DOODLES = {
        apple: {
            tags: ['fruit', 'plant'],
            svg: () => wrapSvg(`
                <path transform="translate(2,1.8)" d="M32 19 C20 17, 13 26, 15 39 C17 50, 26 55, 32 52 C38 55, 48 50, 50 38 C52 25, 43 17, 32 19 Z" fill="#FFD8DF"/>
                <circle cx="24" cy="34" r="3.2" fill="#EC3750" opacity="0.35"/>
                <path d="M31 19 C20 17, 13 26, 15 39 C17 50, 25 54, 31.5 51.5 M33 51.8 C39 54.5, 48 49.5, 50 38 C51.5 25, 43 17, 33 19" stroke="${INK}" stroke-width="2.1" stroke-linecap="round"/>
                <path d="M32 19 C32 13, 35 10, 38 9" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>
                <path transform="translate(1,1)" d="M34 14 C39 10, 45 12, 43 17 C40 19, 36 17, 34 14 Z" fill="#D5F5E3" stroke="${INK}" stroke-width="1.7"/>
                <circle cx="22" cy="28" r="1.1" fill="${INK}"/>
            `),
        },
        avocado: {
            tags: ['plant', 'keto', 'healthy_fat'],
            svg: () => wrapSvg(`
                <path transform="translate(2,1.5)" d="M32 11 C23 11, 17 26, 17 39 C17 50, 24 56, 32 56 C40 56, 47 50, 47 39 C47 26, 41 11, 32 11 Z" fill="#D5F5E3"/>
                <path transform="translate(1.5,1.5)" d="M32 16 C26 16, 21 28, 21 39 C21 47, 26 51, 32 51 C38 51, 43 47, 43 39 C43 28, 38 16, 32 16 Z" fill="#FFF4C7"/>
                <circle transform="translate(1.6,1.4)" cx="32" cy="39" r="7.5" fill="#FFE6CF"/>
                <path d="M32 11 C23 11, 17 26, 17 39 C17 50, 24 55, 32 55 C40 55, 47 50, 47 39 C47 26, 41 11, 32 11" stroke="${INK}" stroke-width="2.1" stroke-linecap="round"/>
                <circle cx="32" cy="39" r="7.2" stroke="${INK}" stroke-width="2" stroke-dasharray="36 4"/>
                <circle cx="30" cy="37" r="1.4" fill="${INK}"/>
            `),
        },
        carrot: {
            tags: ['plant', 'veg', 'root'],
            excludeDiets: ['jain'],
            svg: () => wrapSvg(`
                <path transform="translate(2,1.6)" d="M24 22 L40 22 L33 54 C32.5 56, 31 56, 30.5 54 Z" fill="#FFE6CF"/>
                <path transform="translate(1.5,1.5)" d="M26 23 L38 23 L32.5 51 Z" fill="#FF8C37" opacity="0.55"/>
                <path d="M24 22 C29 20.5, 35 20.5, 40 22 L33 53.5 C32.4 55.5, 31.2 55.5, 30.5 53.5 L24.5 24" stroke="${INK}" stroke-width="2.1" stroke-linecap="round"/>
                <path d="M32 20 C30 14, 26 11, 24 10 M32 20 C32 13, 33 9, 34 8 M32 20 C35 14, 39 12, 41 11" stroke="#138A52" stroke-width="2.2" stroke-linecap="round"/>
                <path d="M28 30 L33 30 M30 38 L35 38 M29 45 L32 45" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>
            `),
        },
        broccoli: {
            tags: ['plant', 'veg', 'keto'],
            svg: () => wrapSvg(`
                <path transform="translate(2,2)" d="M28 35 L36 35 L35 52 L29 52 Z" fill="#FFF4C7"/>
                <circle transform="translate(2,1.5)" cx="23" cy="27" r="9" fill="#D5F5E3"/>
                <circle transform="translate(2,1.5)" cx="33" cy="22" r="10" fill="#24B47E" opacity="0.45"/>
                <circle transform="translate(2,1.5)" cx="41" cy="28" r="8.5" fill="#D5F5E3"/>
                <path d="M16 30 C13 24, 18 17, 25 19 C27 13, 37 12, 40 19 C47 19, 50 27, 45 32 C42 35, 37 35, 35 34 L35 51 L29 51 L29 34 C24 35, 18 34, 16 30" stroke="${INK}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
                <circle cx="25" cy="24" r="1" fill="${INK}"/><circle cx="35" cy="21" r="1.1" fill="${INK}"/>
            `),
        },
        strawberry: {
            tags: ['fruit', 'plant'],
            svg: () => wrapSvg(`
                <path transform="translate(2,1.8)" d="M20 24 C20 18, 44 18, 44 24 C45 36, 37 51, 32 53 C27 51, 19 36, 20 24 Z" fill="#FFD8DF"/>
                <path transform="translate(1,1)" d="M23 26 C23 21, 41 21, 41 26 C41 35, 36 47, 32 49 C28 47, 23 35, 23 26 Z" fill="#EC3750" opacity="0.38"/>
                <path d="M20 24 C20 18.5, 44 18.5, 44 24 C45 36, 37 51, 32 52.5 C27 51, 19 36, 20.3 25.5" stroke="${INK}" stroke-width="2.1" stroke-linecap="round"/>
                <path d="M24 19 L32 23 L40 19 M28 16 L32 21 L36 16" stroke="#138A52" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
                <circle cx="27" cy="31" r="1" fill="${INK}"/><circle cx="36" cy="30" r="1" fill="${INK}"/>
                <circle cx="31" cy="38" r="1" fill="${INK}"/><circle cx="33" cy="45" r="1" fill="${INK}"/>
            `),
        },
        lemon: {
            tags: ['fruit', 'plant', 'keto'],
            svg: () => wrapSvg(`
                <circle transform="translate(2,1.8)" cx="32" cy="32" r="18" fill="#FFF4C7"/>
                <circle transform="translate(1.5,1.5)" cx="32" cy="32" r="13.5" fill="#F7C948" opacity="0.45"/>
                <path d="M49 28 C51 38, 43 49, 32 50 C21 50, 13 41, 14 31 C15 20, 24 13, 35 14 C42 15, 47 20, 48.5 25" stroke="${INK}" stroke-width="2.1" stroke-linecap="round"/>
                <circle cx="32" cy="32" r="13" stroke="${INK}" stroke-width="1.5" stroke-dasharray="22 3"/>
                <path d="M32 19 L32 45 M19 32 L45 32 M23 23 L41 41 M41 23 L23 41" stroke="${INK}" stroke-width="1.3" stroke-linecap="round"/>
            `),
        },
        egg: {
            tags: ['protein', 'keto'],
            excludeDiets: ['vegan', 'jain'],
            excludeAllergies: ['egg'],
            svg: () => wrapSvg(`
                <path transform="translate(2,1.8)" d="M16 33 C14 22, 24 14, 35 16 C46 17, 52 26, 49 37 C47 47, 36 52, 26 49 C18 47, 17 40, 16 33 Z" fill="#FFFFFF"/>
                <circle transform="translate(2,1.6)" cx="33" cy="33" r="8.5" fill="#F7C948"/>
                <circle cx="31" cy="31" r="2.2" fill="#FFF4C7"/>
                <path d="M16 33 C14 22, 24 14, 35 16 C46 17, 52 26, 49 37 C47 47, 36 52, 26 49 C19 47, 17 41, 16.3 35" stroke="${INK}" stroke-width="2.1" stroke-linecap="round"/>
                <circle cx="33" cy="33" r="8.2" stroke="${INK}" stroke-width="1.9"/>
                <circle cx="25" cy="40" r="1.5" fill="#FFD8DF"/><circle cx="41" cy="40" r="1.5" fill="#FFD8DF"/>
            `),
        },
        bread: {
            tags: ['grain'],
            excludeDiets: ['gluten_free', 'keto'],
            excludeAllergies: ['gluten'],
            excludeDiseases: ['celiac'],
            svg: () => wrapSvg(`
                <path transform="translate(2,1.8)" d="M17 26 C14 19, 22 14, 32 15 C42 14, 50 19, 47 26 L46 49 C46 51, 18 51, 18 49 Z" fill="#FFE6CF"/>
                <path transform="translate(1.2,1.2)" d="M21 27 C19 22, 25 18, 32 19 C39 18, 45 22, 43 27 L42 46 L22 46 Z" fill="#FFF4C7"/>
                <path d="M17 26 C14 19, 22 14, 32 15 C42 14, 50 19, 47 26 L46 48.5 C46 50.5, 18 50.5, 18 48.5 L17.2 28" stroke="${INK}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
                <circle cx="27" cy="31" r="1.1" fill="${INK}"/><circle cx="36" cy="35" r="1" fill="${INK}"/><circle cx="29" cy="40" r="1.1" fill="${INK}"/>
            `),
        },
        tomato: {
            tags: ['plant', 'veg'],
            svg: () => wrapSvg(`
                <ellipse transform="translate(2,1.8)" cx="32" cy="35" rx="17" ry="15" fill="#FFD8DF"/>
                <ellipse transform="translate(1.2,1.2)" cx="32" cy="35" rx="13" ry="11.5" fill="#EC3750" opacity="0.4"/>
                <path d="M48.5 33 C50 42, 42 50, 32 50 C21 50, 14 42, 15 34 C16 25, 23 20, 32 20 C40 20, 47 24, 48.2 30" stroke="${INK}" stroke-width="2.1" stroke-linecap="round"/>
                <path d="M26 21 L32 24 L38 21 M32 16 L32 23" stroke="#138A52" stroke-width="2.2" stroke-linecap="round"/>
                <path d="M22 30 C23 27, 26 25, 28 25" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round"/>
            `),
        },
        noodles: {
            tags: ['comfort'],
            excludeDiets: ['keto', 'gluten_free'],
            excludeAllergies: ['gluten'],
            excludeDiseases: ['celiac'],
            svg: () => wrapSvg(`
                <path transform="translate(2,1.8)" d="M13 31 L51 31 C50 44, 42 51, 32 51 C22 51, 14 44, 13 31 Z" fill="#DCEEFF"/>
                <path d="M18 30 C21 24, 26 24, 29 30 C32 24, 37 24, 40 30 C42 26, 45 26, 47 30" stroke="#F7C948" stroke-width="3" stroke-linecap="round"/>
                <path d="M13 31 L51 31 C50 44, 42 51, 32 51 C22 51, 14 44, 13 31 Z" stroke="${INK}" stroke-width="2.1" stroke-linejoin="round"/>
                <path d="M24 51 L40 51" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>
                <path d="M24 18 C23 15, 25 13, 24 10 M33 17 C32 14, 34 12, 33 9 M41 19 C40 16, 42 14, 41 11" stroke="${INK}" stroke-width="1.5" stroke-linecap="round" opacity="0.65"/>
            `),
        },
        teacup: {
            tags: ['calm', 'universal'],
            svg: () => wrapSvg(`
                <path transform="translate(2,1.8)" d="M16 27 L44 27 L41 45 C40 49, 20 49, 19 45 Z" fill="#DCEEFF"/>
                <path d="M16 27 L44 27 L41 45 C40 49, 20 49, 19 45 L16.3 29" stroke="${INK}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M44 30 C50 30, 51 39, 43 40" stroke="${INK}" stroke-width="2.1" stroke-linecap="round"/>
                <path d="M13 49 L47 49" stroke="${INK}" stroke-width="2.1" stroke-linecap="round"/>
                <path d="M26 21 C25 18, 27 15, 26 12 M34 21 C33 18, 35 15, 34 12" stroke="#FF8C37" stroke-width="1.7" stroke-linecap="round"/>
            `),
        },
        whisk: {
            tags: ['kitchen', 'universal'],
            svg: () => wrapSvg(`
                <path transform="translate(1.6,1.6)" d="M18 47 L29 36 L33 40 L22 51 Z" fill="#FFE6CF"/>
                <path d="M18 47 L29 36 L32 39 L21 50 Z" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
                <path d="M30 35 C36 21, 48 13, 49 18 C50 23, 39 33, 31 38" stroke="${INK}" stroke-width="1.7" stroke-linecap="round"/>
                <path d="M31 36 C41 26, 51 20, 47 15 C43 11, 35 23, 30 35" stroke="${INK}" stroke-width="1.7" stroke-linecap="round"/>
            `),
        },
        spoon: {
            tags: ['kitchen', 'universal'],
            svg: () => wrapSvg(`
                <ellipse transform="translate(1.8,1.6) rotate(-38 41 22)" cx="41" cy="22" rx="8" ry="11" fill="#FFE6CF"/>
                <path d="M16 49 L35 29" stroke="${INK}" stroke-width="3.4" stroke-linecap="round"/>
                <path d="M16 49 L35 29" stroke="#FF8C37" stroke-width="1.5" stroke-linecap="round"/>
                <ellipse transform="rotate(-38 41 22)" cx="41" cy="22" rx="7.6" ry="10.8" stroke="${INK}" stroke-width="2.1"/>
            `),
        },
        herbs: {
            tags: ['plant', 'universal', 'keto'],
            svg: () => wrapSvg(`
                <path d="M19 50 C25 39, 34 26, 44 14" stroke="${INK}" stroke-width="2.1" stroke-linecap="round"/>
                <path transform="translate(1.4,1.2)" d="M26 38 C19 36, 18 29, 25 31 Z M33 29 C26 26, 26 19, 33 22 Z M38 22 C33 17, 35 11, 41 15 Z" fill="#D5F5E3"/>
                <path transform="translate(1.4,1.2)" d="M28 40 C35 42, 38 36, 31 34 Z M35 31 C42 33, 45 26, 38 25 Z" fill="#24B47E" opacity="0.45"/>
                <path d="M26 38 C19 36, 18 29, 25 31 M33 29 C26 26, 26 19, 33 22 M28 40 C35 42, 38 36, 31 34 M35 31 C42 33, 45 26, 38 25" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>
            `),
        },
        leaves: {
            tags: ['plant', 'universal'],
            svg: () => wrapSvg(`
                <path transform="translate(2,1.6)" d="M17 45 C16 27, 29 15, 47 16 C46 34, 34 46, 17 45 Z" fill="#D5F5E3"/>
                <path d="M17 45 C16 27, 29 15, 47 16 C46 34, 34 46, 18.5 45" stroke="${INK}" stroke-width="2.1" stroke-linecap="round"/>
                <path d="M15 47 C25 36, 35 26, 45 18" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>
                <path d="M27 35 L25 27 M34 28 L41 29" stroke="${INK}" stroke-width="1.5" stroke-linecap="round"/>
            `),
        },
        oliveOil: {
            tags: ['healthy_fat', 'plant', 'keto'],
            svg: () => wrapSvg(`
                <path transform="translate(2,1.8)" d="M27 16 L37 16 L38 24 L44 31 L44 51 L20 51 L20 31 L26 24 Z" fill="#FFF4C7"/>
                <rect transform="translate(1.5,1.5)" x="23" y="34" width="18" height="11" rx="2" fill="#D5F5E3"/>
                <path d="M28 16 L36 16 L37 24 L44 31 L44 50.5 L20 50.5 L20 31 L27 24 L28 18" stroke="${INK}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M29 12 L35 12 L35 16 L29 16 Z" fill="#FFE6CF" stroke="${INK}" stroke-width="1.8"/>
                <circle cx="32" cy="39.5" r="2.6" fill="#24B47E" stroke="${INK}" stroke-width="1.4"/>
            `),
        },
        berries: {
            tags: ['fruit', 'plant', 'keto'],
            svg: () => wrapSvg(`
                <circle transform="translate(1.8,1.5)" cx="25" cy="36" r="8.5" fill="#DCEEFF"/>
                <circle transform="translate(1.8,1.5)" cx="39" cy="37" r="7.8" fill="#DCEEFF"/>
                <circle transform="translate(1.8,1.5)" cx="32" cy="25" r="8" fill="#338EDA" opacity="0.38"/>
                <circle cx="25" cy="36" r="8.2" stroke="${INK}" stroke-width="2"/>
                <circle cx="39" cy="37" r="7.5" stroke="${INK}" stroke-width="2"/>
                <circle cx="32" cy="25" r="7.8" stroke="${INK}" stroke-width="2"/>
                <path d="M30 22 L34 22 M32 20 L32 24" stroke="${INK}" stroke-width="1.4" stroke-linecap="round"/>
            `),
        },
        sparkle: {
            tags: ['sparkle', 'universal'],
            svg: () => wrapSvg(`
                <path transform="translate(1.5,1.5)" d="M32 11 Q34 29 51 32 Q34 35 32 53 Q30 35 13 32 Q30 29 32 11 Z" fill="#FFF4C7"/>
                <path d="M32 11 Q34 29 51 32 Q34 35 32 53 Q30 35 13 32 Q30 29 32 11 Z" stroke="${INK}" stroke-width="1.9" stroke-linejoin="round"/>
                <circle cx="47" cy="17" r="2" fill="#FF8C37"/>
                <circle cx="17" cy="46" r="1.6" fill="#24B47E"/>
            `, 42),
        },
    };

    // Inline UI Doodles for Journal Cards, Empty States, and Edit Button
    const UI_ICONS = {
        pencil: () => wrapSvg(`
            <path transform="translate(1.4,1.4)" d="M14 50 L20 35 L43 12 L52 21 L29 44 Z" fill="#FFF4C7"/>
            <path d="M14 50 L20 35 L43 12 L52 21 L29 44 L14 50 Z" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
            <path d="M38 17 L47 26 M20 35 L29 44" stroke="${INK}" stroke-width="1.8"/>
            <path d="M14 50 L18 48" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
        `, 20, 'df-inline-doodle'),

        emptyPlate: () => wrapSvg(`
            <ellipse transform="translate(2,1.8)" cx="32" cy="36" rx="22" ry="14" fill="#FFF4C7"/>
            <ellipse cx="32" cy="36" rx="22" ry="14" stroke="${INK}" stroke-width="2.1"/>
            <ellipse cx="32" cy="36" rx="14" ry="8.5" stroke="${INK}" stroke-width="1.5" stroke-dasharray="14 3"/>
            <path d="M27 34 C28 32, 30 32, 31 34 M34 34 C35 32, 37 32, 38 34" stroke="${INK}" stroke-width="1.7" stroke-linecap="round"/>
            <path d="M29 39 C31 41, 34 41, 36 39" stroke="${INK}" stroke-width="1.7" stroke-linecap="round"/>
            <circle cx="25" cy="37" r="1.6" fill="#FFD8DF"/><circle cx="39.5" cy="37" r="1.6" fill="#FFD8DF"/>
        `, 48, 'df-inline-doodle'),

        heartCare: () => wrapSvg(`
            <path transform="translate(1.8,1.6)" d="M32 51 C32 51, 12 38, 13 23 C14 15, 23 12, 32 21 C41 12, 50 15, 51 23 C52 38, 32 51, 32 51 Z" fill="#FFD8DF"/>
            <path d="M32 51 C32 51, 12 38, 13 23 C14 15, 23 12, 32 21 C41 12, 50 15, 51 23 C52 38, 32 51, 32 51 Z" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
            <path d="M21 31 L27 31 L30 25 L34 37 L37 31 L43 31" stroke="#EC3750" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
        `, 26, 'df-inline-doodle'),

        stampLeaf: () => wrapSvg(`
            <circle transform="translate(1.6,1.6)" cx="32" cy="32" r="21" fill="#D5F5E3"/>
            <circle cx="32" cy="32" r="21" stroke="${INK}" stroke-width="2.1" stroke-dasharray="18 3"/>
            <path d="M22 41 C22 27, 31 20, 43 21 C42 34, 34 42, 22 41 Z" fill="#24B47E" opacity="0.4" stroke="${INK}" stroke-width="2"/>
            <path d="M21 42 L41 23" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>
        `, 26, 'df-inline-doodle'),

        shieldAlert: () => wrapSvg(`
            <path transform="translate(1.8,1.6)" d="M32 10 L50 17 L48 35 C46 45, 38 52, 32 55 C26 52, 18 45, 16 35 L14 17 Z" fill="#FFE6CF"/>
            <path d="M32 10 L50 17 L48 35 C46 45, 38 52, 32 55 C26 52, 18 45, 16 35 L14 17 Z" stroke="${INK}" stroke-width="2.1" stroke-linejoin="round"/>
            <path d="M32 22 L32 36" stroke="#EC3750" stroke-width="2.8" stroke-linecap="round"/>
            <circle cx="32" cy="43" r="2" fill="#EC3750"/>
        `, 26, 'df-inline-doodle'),

        chartPie: () => wrapSvg(`
            <circle transform="translate(1.8,1.6)" cx="32" cy="32" r="20" fill="#FFF4C7"/>
            <path transform="translate(1.8,1.6)" d="M32 32 L32 12 A20 20 0 0 1 51 38 Z" fill="#D5F5E3"/>
            <circle cx="32" cy="32" r="20" stroke="${INK}" stroke-width="2.1"/>
            <path d="M32 12 L32 32 L50 38" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>
        `, 26, 'df-inline-doodle'),
    };

    function selectDoodlesForProfile(profile = {}, targetCount = 16) {
        const diets = new Set((profile.diets || []).map((x) => x.toLowerCase()));
        const allergies = new Set((profile.allergies || []).map((x) => x.toLowerCase()));
        const diseases = new Set((profile.diseases || []).map((x) => x.toLowerCase()));

        const compatibleKeys = Object.keys(DOODLES).filter((key) => {
            const item = DOODLES[key];
            if (item.excludeDiets?.some((d) => diets.has(d))) return false;
            if (item.excludeAllergies?.some((a) => allergies.has(a))) return false;
            if (item.excludeDiseases?.some((c) => diseases.has(c))) return false;
            return true;
        });

        const pool = compatibleKeys.length >= 6 ? compatibleKeys : Object.keys(DOODLES);
        const chosen = [];
        for (let i = 0; i < targetCount; i++) {
            const key = pool[i % pool.length];
            chosen.push({ key, svg: DOODLES[key].svg() });
        }
        return chosen;
    }

    window.DecodeDoodles = {
        sharedSvgDefs,
        DOODLES,
        UI_ICONS,
        selectDoodlesForProfile,
    };
})();
