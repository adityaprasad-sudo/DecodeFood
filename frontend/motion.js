/**
 * DecodeFood Fluid & Spring Motion Engine (frontend/motion.js)
 *
 * Powers:
 * - Spring-interpolated 60fps 3D surface tilt + cursor spotlight sheen
 * - Synchronized 0 -> N score counter + SVG radial ring + scaleX bar + color lerp
 * - Celebratory vector sparkle burst for high scores (>= 75) & rubber-stamp slam
 * - Page-load stagger, once-only IntersectionObserver scroll reveals, smart header
 * - View Transitions API stage swaps, rotating status steps, smooth accordions
 */
(() => {
    const reducedMotionMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
    const finePointerMQ   = window.matchMedia('(hover: hover) and (pointer: fine)');

    const forcedReduced = new URLSearchParams(window.location.search).get('reducedMotion') === '1';
    if (forcedReduced) {
        document.documentElement.classList.add('force-reduced-motion');
    }
    const prefersReducedMotion = () =>
        reducedMotionMQ.matches || document.documentElement.classList.contains('force-reduced-motion');

    // Pause continuous CSS animations when tab is hidden
    const syncTabVisibility = () => {
        document.documentElement.classList.toggle('is-tab-hidden', document.hidden);
    };
    document.addEventListener('visibilitychange', syncTabVisibility);
    syncTabVisibility();

    const easeOutExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
    const lerp = (a, b, t) => a + (b - a) * t;

    // Vibrant Hack Club score band stops: Red #EC3750 -> Orange #FF8C37 -> Emerald #138A52
    const COLOR_LOW  = [236, 55, 80];
    const COLOR_MID  = [255, 140, 55];
    const COLOR_GOOD = [19, 138, 82];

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

    // 1. Page-Load Hero Stagger
    const initHeroLoadStagger = () => {
        if (prefersReducedMotion()) return;
        const heroTargets = document.querySelectorAll('[data-hero-stagger]');
        heroTargets.forEach((el, idx) => {
            const cappedIdx = Math.min(idx, 4);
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

    // 2. Damped 60fps Interactive Card Tilt & Cursor Spotlight Sheen (desktop fine-pointer only)
    const initInteractiveTilt = (root = document) => {
        if (prefersReducedMotion() || !finePointerMQ.matches) return;

        root.querySelectorAll('.tilt-surface').forEach((card) => {
            if (card.dataset.tiltBound === 'true') return;
            card.dataset.tiltBound = 'true';

            const maxDeg = Number(card.dataset.tiltMax || 3.5);
            let targetRX = 0, targetRY = 0;
            let currentRX = 0, currentRY = 0;
            let rafId = null;
            let hovering = false;

            const step = () => {
                currentRX = lerp(currentRX, targetRX, 0.16);
                currentRY = lerp(currentRY, targetRY, 0.16);

                const settled =
                    !hovering &&
                    Math.abs(currentRX) < 0.04 &&
                    Math.abs(currentRY) < 0.04;

                if (settled) {
                    card.style.removeProperty('transform');
                    card.style.removeProperty('will-change');
                    rafId = null;
                    return;
                }

                card.style.transform =
                    `perspective(950px) rotateX(${currentRX.toFixed(2)}deg) rotateY(${currentRY.toFixed(2)}deg)`;
                rafId = requestAnimationFrame(step);
            };

            card.addEventListener('pointerenter', () => {
                if (prefersReducedMotion()) return;
                hovering = true;
                card.style.willChange = 'transform';
            });

            card.addEventListener('pointermove', (e) => {
                if (prefersReducedMotion() || !hovering) return;
                const rect = card.getBoundingClientRect();
                const px = (e.clientX - rect.left) / Math.max(1, rect.width);
                const py = (e.clientY - rect.top) / Math.max(1, rect.height);

                card.style.setProperty('--spot-x', `${(px * 100).toFixed(1)}%`);
                card.style.setProperty('--spot-y', `${(py * 100).toFixed(1)}%`);

                targetRX = (0.5 - py) * 2 * maxDeg;
                targetRY = (px - 0.5) * 2 * maxDeg;

                if (!rafId) rafId = requestAnimationFrame(step);
            });

            card.addEventListener('pointerleave', () => {
                hovering = false;
                targetRX = 0;
                targetRY = 0;
                if (!rafId) rafId = requestAnimationFrame(step);
            });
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
                            obs.unobserve(entry.target);
                        }
                    });
                },
                { threshold: 0.1, rootMargin: '0px 0px -20px 0px' }
            );
        }

        items.forEach((el) => revealObserver.observe(el));
    };

    // 4. Smart Sticky Header (Hide on Scroll Down, Return on Scroll Up)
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

            if (currentY <= 80 || menuOpen || focusInside) {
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

        header.addEventListener('focusin', () => {
            header.classList.remove('nav-hidden');
        });
    };

    // 5. View Transitions API Wrapper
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

    // 6. Rotating Analyzing Status Text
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
            if (document.hidden) return;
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
        }, 1250);
    };

    // 7. Celebratory Vector Sparkle Burst for Clean High-Scoring Items (>= 75)
    const spawnScoreSparkles = (burstContainer) => {
        if (!burstContainer || prefersReducedMotion() || document.hidden) return;
        const palette = ['#EC3750', '#FF8C37', '#F7C948', '#24B47E', '#338EDA'];
        const count = 12;
        const frag = document.createDocumentFragment();

        for (let i = 0; i < count; i++) {
            const angle = (Math.PI * 2 * i) / count + (i % 2 === 0 ? 0.15 : -0.15);
            const dist = 56 + (i % 3) * 18;
            const tx = Math.round(Math.cos(angle) * dist);
            const ty = Math.round(Math.sin(angle) * dist);
            const rot = Math.round((i * 47) % 180);

            const dot = document.createElement('span');
            dot.className = 'sparkle-dot';
            dot.style.backgroundColor = palette[i % palette.length];
            dot.style.setProperty('--tx', `${tx}px`);
            dot.style.setProperty('--ty', `${ty}px`);
            dot.style.setProperty('--rot', `${rot}deg`);
            frag.appendChild(dot);
        }
        burstContainer.innerHTML = '';
        burstContainer.appendChild(frag);
        setTimeout(() => {
            if (burstContainer) burstContainer.innerHTML = '';
        }, 1200);
    };

    // 8. Result Hero Moment: Score Count-Up + Radial SVG Arc + Bar + Stamp Slam (680ms)
    let activeScoreRaf = null;
    const RING_CIRCUMFERENCE = 339.292; // 2 * Math.PI * 54

    const animateScoreMonolith = (numeralEl, barFillEl, targetScore, ringEl = null, burstEl = null) => {
        if (activeScoreRaf) {
            cancelAnimationFrame(activeScoreRaf);
            activeScoreRaf = null;
        }
        if (!numeralEl || !barFillEl) return;

        const cleanTarget = Math.max(0, Math.min(100, Math.round(Number(targetScore) || 0)));
        const targetScale = Math.max(0.04, cleanTarget / 100);
        const targetDashOffset = RING_CIRCUMFERENCE * (1 - cleanTarget / 100);

        if (prefersReducedMotion() || document.hidden) {
            numeralEl.textContent = String(cleanTarget);
            numeralEl.style.removeProperty('color');
            barFillEl.style.transform = `scaleX(${targetScale})`;
            barFillEl.style.removeProperty('background-color');
            if (ringEl) {
                ringEl.style.strokeDashoffset = String(targetDashOffset);
                ringEl.style.removeProperty('stroke');
            }
            return;
        }

        const durationMs = 680;
        const startTime = performance.now();

        barFillEl.style.willChange = 'transform, background-color';
        numeralEl.style.willChange = 'contents, color';
        if (ringEl) {
            ringEl.style.willChange = 'stroke-dashoffset, stroke';
            ringEl.style.strokeDashoffset = String(RING_CIRCUMFERENCE);
        }
        numeralEl.textContent = '0';
        barFillEl.style.transform = 'scaleX(0.02)';

        if (cleanTarget >= 75 && burstEl) {
            spawnScoreSparkles(burstEl);
        }

        const tick = (now) => {
            const elapsed = now - startTime;
            const progress = Math.min(1, elapsed / durationMs);
            const eased = easeOutExpo(progress);

            const currentVal = Math.round(cleanTarget * eased);
            const currentScale = Math.max(0.02, targetScale * eased);
            const currentOffset = RING_CIRCUMFERENCE - (RING_CIRCUMFERENCE - targetDashOffset) * eased;
            const liveColor = interpolateScoreColor(currentVal);

            numeralEl.textContent = String(currentVal);
            numeralEl.style.color = liveColor;
            barFillEl.style.transform = `scaleX(${currentScale.toFixed(4)})`;
            barFillEl.style.backgroundColor = liveColor;
            if (ringEl) {
                ringEl.style.strokeDashoffset = currentOffset.toFixed(2);
                ringEl.style.stroke = liveColor;
            }

            if (progress < 1) {
                activeScoreRaf = requestAnimationFrame(tick);
            } else {
                activeScoreRaf = null;
                numeralEl.textContent = String(cleanTarget);
                numeralEl.style.removeProperty('color');
                numeralEl.style.removeProperty('will-change');
                barFillEl.style.transform = `scaleX(${targetScale})`;
                barFillEl.style.removeProperty('background-color');
                barFillEl.style.removeProperty('will-change');
                if (ringEl) {
                    ringEl.style.strokeDashoffset = targetDashOffset.toFixed(2);
                    ringEl.style.removeProperty('stroke');
                    ringEl.style.removeProperty('will-change');
                }
            }
        };

        activeScoreRaf = requestAnimationFrame(tick);
    };

    // 9. Smooth Collapsible <details> Accordions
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

    document.addEventListener('DOMContentLoaded', () => {
        initHeroLoadStagger();
        initInteractiveTilt(document);
        observeScrollReveals(document);
        initSmartHeader();
        enhanceDisclosures(document);
    });

    window.DecodeMotion = {
        prefersReducedMotion,
        initInteractiveTilt,
        observeScrollReveals,
        transitionStage,
        startStatusRotator,
        stopStatusRotator,
        animateScoreMonolith,
        enhanceDisclosures,
    };
})();
