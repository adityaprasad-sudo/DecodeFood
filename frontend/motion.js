/**
 * DecodeFood Motion Module (frontend/motion.js)
 *
 * Intent:
 * Centralizes page-load stagger, once-only IntersectionObserver scroll reveals,
 * hide-on-scroll-down sticky navigation, View Transitions API stage swaps,
 * analyzing status rotation, smooth <details> accordions, and the synchronized
 * 0 -> N score count-up + scaleX bar + color interpolation.
 *
 * Performance & Accessibility:
 * - Honors `prefers-reduced-motion: reduce` dynamically.
 * - Pauses timers/loops when `document.hidden` is true.
 * - Applies `will-change` only during active score animation and removes it on completion.
 */
(() => {
    const reducedMotionMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
    const forcedReduced = new URLSearchParams(window.location.search).get('reducedMotion') === '1';
    if (forcedReduced) {
        document.documentElement.classList.add('force-reduced-motion');
    }
    const prefersReducedMotion = () =>
        reducedMotionMQ.matches || document.documentElement.classList.contains('force-reduced-motion');

    // 1. Pause CSS animations in background tabs to save battery/CPU
    const syncTabVisibility = () => {
        document.documentElement.classList.toggle('is-tab-hidden', document.hidden);
    };
    document.addEventListener('visibilitychange', syncTabVisibility);
    syncTabVisibility();

    // Custom ease-out curve matching --ease-out: cubic-bezier(0.16, 1, 0.3, 1)
    // Fast initial launch with a long, gentle settle — approximated closely for 60fps rAF
    const easeOutExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));

    // Editorial score band RGB stops (--danger-ink #8F2215 -> --caution-ink #7C4408 -> --accent #1F4E3B)
    const COLOR_LOW  = [143, 34, 21];   // 0..44
    const COLOR_MID  = [124, 68, 8];    // 45..69
    const COLOR_GOOD = [31, 78, 59];    // 70..100

    const lerp = (a, b, t) => a + (b - a) * t;

    const interpolateScoreColor = (val) => {
        const clamped = Math.max(0, Math.min(100, val));
        let c1, c2, localT;
        if (clamped < 45) {
            c1 = COLOR_LOW;
            c2 = COLOR_MID;
            localT = clamped / 45;
        } else if (clamped < 70) {
            c1 = COLOR_MID;
            c2 = COLOR_GOOD;
            localT = (clamped - 45) / 25;
        } else {
            c1 = COLOR_GOOD;
            c2 = COLOR_GOOD;
            localT = 1;
        }
        const r = Math.round(lerp(c1[0], c2[0], localT));
        const g = Math.round(lerp(c1[1], c2[1], localT));
        const b = Math.round(lerp(c1[2], c2[2], localT));
        return `rgb(${r}, ${g}, ${b})`;
    };

    // 2. Page Load Hero Stagger (< 800ms total: 600ms duration + max 3 * 55ms = 765ms)
    const initHeroLoadStagger = () => {
        if (prefersReducedMotion()) return;

        const heroTargets = document.querySelectorAll('[data-hero-stagger]');
        heroTargets.forEach((el, idx) => {
            const cappedIdx = Math.min(idx, 3); // Keep total sequence strictly <= 765ms
            el.style.setProperty('--stagger-i', String(cappedIdx));
            el.classList.add('load-reveal');
            el.addEventListener(
                'animationend',
                () => {
                    el.classList.remove('load-reveal');
                    el.style.removeProperty('--stagger-i');
                },
                { once: true }
            );
        });
    };

    // 3. Once-Only Scroll Reveals via IntersectionObserver
    let revealObserver = null;

    const observeScrollReveals = (root = document) => {
        const items = root.querySelectorAll('[data-reveal]:not(.is-revealed)');
        if (!items.length) return;

        if (prefersReducedMotion() || typeof IntersectionObserver === 'undefined') {
            items.forEach((el) => el.classList.add('is-revealed'));
            return;
        }

        document.documentElement.classList.add('js-motion');

        if (!revealObserver) {
            revealObserver = new IntersectionObserver(
                (entries, obs) => {
                    entries.forEach((entry) => {
                        if (entry.isIntersecting) {
                            entry.target.classList.add('is-revealed');
                            obs.unobserve(entry.target); // Animate once, never repeat
                        }
                    });
                },
                { threshold: 0.1, rootMargin: '0px 0px -24px 0px' }
            );
        }

        items.forEach((el) => revealObserver.observe(el));
    };

    // 4. Hide-on-Scroll-Down / Show-on-Scroll-Up Sticky Header
    const initSmartHeader = () => {
        const header = document.querySelector('.site-header');
        if (!header) return;

        let lastY = window.scrollY;
        let ticking = false;

        const updateHeader = () => {
            ticking = false;
            if (prefersReducedMotion()) {
                header.classList.remove('nav-hidden');
                return;
            }

            const currentY = window.scrollY;
            const delta = currentY - lastY;
            const menuOpen = Boolean(document.querySelector('.nav-links.open'));
            const focusInside = header.contains(document.activeElement);

            if (currentY <= 72 || menuOpen || focusInside) {
                header.classList.remove('nav-hidden');
            } else if (delta > 10) {
                header.classList.add('nav-hidden');
            } else if (delta < -8) {
                header.classList.remove('nav-hidden');
            }

            lastY = currentY;
        };

        window.addEventListener(
            'scroll',
            () => {
                if (!ticking) {
                    window.requestAnimationFrame(updateHeader);
                    ticking = true;
                }
            },
            { passive: true }
        );

        // Reveal header immediately if keyboard user tabs into it
        header.addEventListener('focusin', () => {
            header.classList.remove('nav-hidden');
        });
    };

    // 5. View Transitions API Wrapper with Graceful Crossfade Fallback
    // Note: `document.startViewTransition(cb)` invokes `cb` asynchronously after
    // snapshotting the old view, so callers either place post-DOM bindings inside
    // `domMutateFn` or await the returned promise.
    const transitionStage = (containerEl, domMutateFn) => {
        if (prefersReducedMotion() || document.hidden) {
            domMutateFn();
            return Promise.resolve();
        }

        if (typeof document.startViewTransition === 'function') {
            try {
                const vt = document.startViewTransition(() => {
                    domMutateFn();
                });
                return vt.updateCallbackDone;
            } catch {
                // Fall through to CSS fallback
            }
        }

        domMutateFn();
        if (containerEl) {
            containerEl.classList.remove('stage-fallback-enter');
            void containerEl.offsetWidth;
            containerEl.classList.add('stage-fallback-enter');
        }
        return Promise.resolve();
    };

    // 6. Rotating Analyzing Status Text (crossfades steps, pauses when tab hidden)
    let activeRotatorTimer = null;

    const stopStatusRotator = () => {
        if (activeRotatorTimer) {
            clearInterval(activeRotatorTimer);
            activeRotatorTimer = null;
        }
    };

    const startStatusRotator = (textEl, counterEl, steps) => {
        stopStatusRotator();
        if (!textEl || !Array.isArray(steps) || steps.length < 2) return;

        let idx = 0;
        activeRotatorTimer = setInterval(() => {
            if (document.hidden) return; // Pause rotation in background tabs
            if (!document.body.contains(textEl)) {
                stopStatusRotator();
                return;
            }

            idx = (idx + 1) % steps.length;
            if (prefersReducedMotion()) {
                textEl.textContent = steps[idx];
                if (counterEl) counterEl.textContent = `Step ${idx + 1} of ${steps.length}`;
                return;
            }

            textEl.classList.add('is-swapping');
            setTimeout(() => {
                if (!document.body.contains(textEl)) return;
                textEl.textContent = steps[idx];
                if (counterEl) counterEl.textContent = `Step ${idx + 1} of ${steps.length}`;
                textEl.classList.remove('is-swapping');
            }, 160);
        }, 1350);
    };

    // 7. Result Hero Moment: Score Count-Up + scaleX Bar + Color Sync (600ms)
    let activeScoreRaf = null;

    const animateScoreMonolith = (numeralEl, barFillEl, targetScore) => {
        if (activeScoreRaf) {
            cancelAnimationFrame(activeScoreRaf);
            activeScoreRaf = null;
        }
        if (!numeralEl || !barFillEl) return;

        const cleanTarget = Math.max(0, Math.min(100, Math.round(Number(targetScore) || 0)));
        const targetScale = Math.max(0.04, cleanTarget / 100);

        if (prefersReducedMotion() || document.hidden) {
            numeralEl.textContent = String(cleanTarget);
            numeralEl.style.removeProperty('color');
            barFillEl.style.transform = `scaleX(${targetScale})`;
            barFillEl.style.removeProperty('background-color');
            return;
        }

        const durationMs = 600; // Matches --dur-slow
        const startTime = performance.now();

        barFillEl.style.willChange = 'transform, background-color';
        numeralEl.style.willChange = 'contents, color';
        numeralEl.textContent = '0';
        barFillEl.style.transform = 'scaleX(0.02)';

        const tick = (now) => {
            const elapsed = now - startTime;
            const progress = Math.min(1, elapsed / durationMs);
            const eased = easeOutExpo(progress);

            const currentVal = Math.round(cleanTarget * eased);
            const currentScale = Math.max(0.02, targetScale * eased);
            const liveColor = interpolateScoreColor(currentVal);

            numeralEl.textContent = String(currentVal);
            numeralEl.style.color = liveColor;
            barFillEl.style.transform = `scaleX(${currentScale.toFixed(4)})`;
            barFillEl.style.backgroundColor = liveColor;

            if (progress < 1) {
                activeScoreRaf = requestAnimationFrame(tick);
            } else {
                activeScoreRaf = null;
                numeralEl.textContent = String(cleanTarget);
                // Hand back final color to semantic CSS tier classes and free GPU memory
                numeralEl.style.removeProperty('color');
                numeralEl.style.removeProperty('will-change');
                barFillEl.style.transform = `scaleX(${targetScale})`;
                barFillEl.style.removeProperty('background-color');
                barFillEl.style.removeProperty('will-change');
            }
        };

        activeScoreRaf = requestAnimationFrame(tick);
    };

    // 8. Smooth Collapsible <details> Accordions (grid-template-rows 0fr <-> 1fr, no height animation)
    const enhanceDisclosures = (root = document) => {
        const detailsList = root.querySelectorAll('details.js-smooth-disclosure');
        detailsList.forEach((details) => {
            if (details.dataset.motionEnhanced === 'true') return;
            details.dataset.motionEnhanced = 'true';

            const summary = details.querySelector('summary');
            const grid = details.querySelector('.disclosure-grid');
            if (!summary || !grid) return;

            if (details.open) {
                details.classList.add('is-open');
                grid.classList.add('is-expanded');
            }

            summary.addEventListener('click', (e) => {
                e.preventDefault();
                if (prefersReducedMotion()) {
                    const nextOpen = !details.open;
                    details.open = nextOpen;
                    details.classList.toggle('is-open', nextOpen);
                    grid.classList.toggle('is-expanded', nextOpen);
                    return;
                }

                if (!details.open) {
                    details.open = true;
                    // Next frame allows grid-template-rows 0fr -> 1fr transition to trigger
                    requestAnimationFrame(() => {
                        details.classList.add('is-open');
                        grid.classList.add('is-expanded');
                    });
                } else {
                    details.classList.remove('is-open');
                    grid.classList.remove('is-expanded');
                    const onEnd = (ev) => {
                        if (ev.propertyName !== 'grid-template-rows') return;
                        grid.removeEventListener('transitionend', onEnd);
                        if (!details.classList.contains('is-open')) {
                            details.open = false;
                        }
                    };
                    grid.addEventListener('transitionend', onEnd);
                }
            });
        });
    };

    // Boot shared page-level motion on DOMContentLoaded
    document.addEventListener('DOMContentLoaded', () => {
        initHeroLoadStagger();
        observeScrollReveals(document);
        initSmartHeader();
        enhanceDisclosures(document);
    });

    window.DecodeMotion = {
        prefersReducedMotion,
        observeScrollReveals,
        transitionStage,
        startStatusRotator,
        stopStatusRotator,
        animateScoreMonolith,
        enhanceDisclosures,
    };
})();
