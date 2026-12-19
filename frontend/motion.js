/**
 * DecodeFood GSAP + Fluid Spring Motion Engine (frontend/motion.js)
 *
 * Uses GSAP 3 (`window.gsap`) with graceful fallback when offline:
 * - GSAP magnetic cursor pull (`gsap.quickTo`) & click-to-boing die-cut stickers
 * - GSAP smooth 3D card tilt + cursor spotlight tracking
 * - GSAP choreographed page-load hero timeline & self-drawing SVG scribble
 * - GSAP Result Dossier master sequence:
 *     1. Instant 0ms conflict alert + tactile GSAP horizontal attention shake
 *     2. Synchronized radial SVG arc + linear bar + numeral tween + rubber-stamp slam
 *     3. Staggered Ingredient & Nutrient Quantity vs. Safe Limit progress bars
 *        with live counting amounts, safe-limit pin pop, and interactive hover/tap zoom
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

    const hasGsap = () => typeof window.gsap !== 'undefined';

    const syncTabVisibility = () => {
        document.documentElement.classList.toggle('is-tab-hidden', document.hidden);
    };
    document.addEventListener('visibilitychange', syncTabVisibility);
    syncTabVisibility();

    const easeOutExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
    const lerp = (a, b, t) => a + (b - a) * t;

    const COLOR_LOW  = [236, 55, 80];  // #EC3750
    const COLOR_MID  = [255, 140, 55]; // #FF8C37
    const COLOR_GOOD = [19, 138, 82];  // #138A52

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

    // 1. GSAP Page-Load Hero Choreography
    const initHeroLoadStagger = () => {
        if (prefersReducedMotion()) return;

        const heroTargets = document.querySelectorAll('[data-hero-stagger]');
        if (hasGsap() && heroTargets.length) {
            const gsap = window.gsap;
            const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });

            tl.fromTo(
                heroTargets,
                { opacity: 0, y: 18, scale: 0.98 },
                { opacity: 1, y: 0, scale: 1, duration: 0.62, stagger: 0.065, clearProps: 'transform,opacity,scale' }
            );

            const stickers = document.querySelectorAll('.diecut-sticker');
            if (stickers.length) {
                gsap.fromTo(
                    stickers,
                    { scale: 0.7, opacity: 0 },
                    { scale: 1, opacity: 1, duration: 0.55, stagger: 0.07, ease: 'back.out(2.2)', clearProps: 'scale,opacity' }
                );
            }

            const miniScanner = document.querySelector('.mini-scanner-art');
            if (miniScanner) {
                gsap.fromTo(
                    miniScanner,
                    { y: 16, rotation: 7, opacity: 0 },
                    { y: 0, rotation: 1.5, opacity: 1, duration: 0.7, delay: 0.18, ease: 'back.out(1.8)', clearProps: 'opacity' }
                );
            }
            return;
        }

        // Fallback CSS stagger if GSAP CDN hasn't loaded
        heroTargets.forEach((el, idx) => {
            el.style.setProperty('--stagger-i', String(Math.min(idx, 4)));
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

    // 2. GSAP Interactive Magnetics & Click-to-Boing Stickers (`gsap.quickTo`)
    const initGsapMagnetics = (root = document) => {
        if (prefersReducedMotion() || !hasGsap()) return;
        const gsap = window.gsap;

        // Interactive click/hover boing on die-cut stickers & DF logo stamp
        root.querySelectorAll('.diecut-sticker, .brand-logo-stamp').forEach((sticker) => {
            if (sticker.dataset.gsapSticker === 'true') return;
            sticker.dataset.gsapSticker = 'true';
            sticker.style.cursor = 'pointer';

            sticker.addEventListener('click', () => {
                if (prefersReducedMotion()) return;
                gsap.fromTo(
                    sticker,
                    { scale: 0.85, rotation: gsap.utils.random(-14, 14) },
                    { scale: 1, rotation: gsap.utils.random(-4, 4), duration: 0.65, ease: 'elastic.out(1.1, 0.35)' }
                );
            });
        });

        if (!finePointerMQ.matches) return;

        // Magnetic cursor attraction on primary buttons, sample chips, Diet Journal pill, and My Diet trigger
        const magneticSelectors = '.btn-primary, .btn-secondary, .sample-chip, .diet-trigger-btn, .hc-pill-flag, .view-profile-pill-btn, .journal-edit-btn, .journal-back-btn';
        root.querySelectorAll(magneticSelectors).forEach((btn) => {
            if (btn.dataset.gsapMagnetic === 'true') return;
            btn.dataset.gsapMagnetic = 'true';

            const strength = btn.classList.contains('sample-chip') || btn.classList.contains('hc-pill-flag') ? 0.24 : 0.14;
            const xTo = gsap.quickTo(btn, 'x', { duration: 0.32, ease: 'power3.out' });
            const yTo = gsap.quickTo(btn, 'y', { duration: 0.32, ease: 'power3.out' });

            btn.addEventListener('pointermove', (e) => {
                if (prefersReducedMotion() || btn.disabled) return;
                const rect = btn.getBoundingClientRect();
                const dx = (e.clientX - (rect.left + rect.width / 2)) * strength;
                const dy = (e.clientY - (rect.top + rect.height / 2)) * strength;
                xTo(dx);
                yTo(dy);
            });

            btn.addEventListener('pointerleave', () => {
                gsap.to(btn, { x: 0, y: 0, duration: 0.55, ease: 'elastic.out(1, 0.45)', overwrite: 'auto' });
            });
        });
    };

    // 3. GSAP 3D Surface Tilt & Cursor Spotlight (`gsap.quickTo`)
    const initInteractiveTilt = (root = document) => {
        if (prefersReducedMotion() || !finePointerMQ.matches) return;

        root.querySelectorAll('.tilt-surface').forEach((card) => {
            if (card.dataset.tiltBound === 'true') return;
            card.dataset.tiltBound = 'true';

            const maxDeg = Number(card.dataset.tiltMax || 3.5);

            if (hasGsap()) {
                const gsap = window.gsap;
                gsap.set(card, { transformPerspective: 950 });
                const rxTo = gsap.quickTo(card, 'rotationX', { duration: 0.38, ease: 'power3.out' });
                const ryTo = gsap.quickTo(card, 'rotationY', { duration: 0.38, ease: 'power3.out' });

                card.addEventListener('pointermove', (e) => {
                    if (prefersReducedMotion()) return;
                    const rect = card.getBoundingClientRect();
                    const px = (e.clientX - rect.left) / Math.max(1, rect.width);
                    const py = (e.clientY - rect.top) / Math.max(1, rect.height);
                    card.style.setProperty('--spot-x', `${(px * 100).toFixed(1)}%`);
                    card.style.setProperty('--spot-y', `${(py * 100).toFixed(1)}%`);
                    rxTo((0.5 - py) * 2 * maxDeg);
                    ryTo((px - 0.5) * 2 * maxDeg);
                });

                card.addEventListener('pointerleave', () => {
                    gsap.to(card, { rotationX: 0, rotationY: 0, duration: 0.65, ease: 'elastic.out(1, 0.5)', overwrite: 'auto' });
                });
                return;
            }

            // Non-GSAP rAF fallback
            let targetRX = 0, targetRY = 0, currentRX = 0, currentRY = 0, rafId = null, hovering = false;
            const step = () => {
                currentRX = lerp(currentRX, targetRX, 0.16);
                currentRY = lerp(currentRY, targetRY, 0.16);
                if (!hovering && Math.abs(currentRX) < 0.04 && Math.abs(currentRY) < 0.04) {
                    card.style.removeProperty('transform');
                    rafId = null;
                    return;
                }
                card.style.transform = `perspective(950px) rotateX(${currentRX.toFixed(2)}deg) rotateY(${currentRY.toFixed(2)}deg)`;
                rafId = requestAnimationFrame(step);
            };
            card.addEventListener('pointerenter', () => { hovering = true; });
            card.addEventListener('pointermove', (e) => {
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
                hovering = false; targetRX = 0; targetRY = 0;
                if (!rafId) rafId = requestAnimationFrame(step);
            });
        });
    };

    // 4. Once-Only Scroll Reveals (GSAP-powered when available)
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
                            const el = entry.target;
                            el.classList.add('is-revealed');
                            if (hasGsap()) {
                                const idx = Number(el.style.getPropertyValue('--reveal-i') || 0);
                                window.gsap.fromTo(
                                    el,
                                    { y: 16, opacity: 0, scale: 0.97 },
                                    { y: 0, opacity: 1, scale: 1, duration: 0.55, delay: idx * 0.07, ease: 'back.out(1.5)', clearProps: 'transform' }
                                );
                            }
                            obs.unobserve(el);
                        }
                    });
                },
                { threshold: 0.1, rootMargin: '0px 0px -20px 0px' }
            );
        }

        items.forEach((el) => revealObserver.observe(el));
    };

    // 5. Smart Sticky Header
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

        window.addEventListener('scroll', () => {
            if (!ticking) {
                window.requestAnimationFrame(updateHeader);
                ticking = true;
            }
        }, { passive: true });

        header.addEventListener('focusin', () => header.classList.remove('nav-hidden'));
    };

    // 6. View Transitions Wrapper + Apple-Fluid Modal Depth & View Morphs
    const animateModalBackdropDepth = (isOpen) => {
        if (prefersReducedMotion() || !hasGsap()) return;
        const shell = document.querySelector('.page-shell');
        if (!shell) return;
        if (isOpen) {
            window.gsap.to(shell, {
                scale: 0.986,
                opacity: 0.92,
                duration: 0.42,
                ease: 'expo.out',
                transformOrigin: 'center top',
                overwrite: 'auto',
            });
        } else {
            window.gsap.to(shell, {
                scale: 1,
                opacity: 1,
                duration: 0.42,
                ease: 'expo.out',
                overwrite: 'auto',
                onComplete: () => {
                    window.gsap.set(shell, { clearProps: 'transform,opacity,transformOrigin' });
                },
            });
        }
    };

    const morphBetweenViews = (hideEl, showEl, onBeforeShow = null) => {
        if (!showEl) return;
        if (prefersReducedMotion() || !hasGsap()) {
            if (hideEl) hideEl.hidden = true;
            showEl.hidden = false;
            if (typeof onBeforeShow === 'function') onBeforeShow();
            window.scrollTo({ top: 0, behavior: 'auto' });
            return;
        }

        const gsap = window.gsap;
        const revealNext = () => {
            if (hideEl) {
                hideEl.hidden = true;
                gsap.set(hideEl, { clearProps: 'transform,opacity' });
            }
            showEl.hidden = false;
            if (typeof onBeforeShow === 'function') onBeforeShow();
            initGsapMagnetics(showEl);
            window.scrollTo({ top: 0, behavior: 'smooth' });
            gsap.fromTo(
                showEl,
                { opacity: 0, y: 16, scale: 0.99 },
                { opacity: 1, y: 0, scale: 1, duration: 0.56, ease: 'expo.out', clearProps: 'transform,opacity' }
            );
        };

        if (hideEl && !hideEl.hidden) {
            gsap.to(hideEl, {
                opacity: 0,
                y: -10,
                scale: 0.99,
                duration: 0.22,
                ease: 'power2.inOut',
                onComplete: revealNext,
            });
        } else {
            revealNext();
        }
    };

    const transitionStage = (containerEl, domMutateFn) => {
        if (prefersReducedMotion() || document.hidden) {
            domMutateFn();
            return Promise.resolve();
        }
        if (typeof document.startViewTransition === 'function') {
            try {
                const vt = document.startViewTransition(() => domMutateFn());
                vt.ready?.catch(() => {});
                vt.finished?.catch(() => {});
                return vt.updateCallbackDone.catch(() => {});
            } catch {
                // fallback below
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

    // 7. Rotating Analyzing Status Steps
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

    // 8. GSAP Physics Confetti Sparkles for High Scores (>= 75)
    const spawnScoreSparkles = (burstContainer) => {
        if (!burstContainer || prefersReducedMotion() || document.hidden) return;
        const palette = ['#EC3750', '#FF8C37', '#F7C948', '#24B47E', '#338EDA'];
        const count = 14;
        burstContainer.innerHTML = '';

        for (let i = 0; i < count; i++) {
            const angle = (Math.PI * 2 * i) / count + (i % 2 === 0 ? 0.14 : -0.14);
            const dist = 60 + (i % 3) * 20;
            const tx = Math.round(Math.cos(angle) * dist);
            const ty = Math.round(Math.sin(angle) * dist);
            const rot = Math.round((i * 53) % 220);

            const dot = document.createElement('span');
            dot.className = 'sparkle-dot';
            dot.style.backgroundColor = palette[i % palette.length];

            if (hasGsap()) {
                dot.style.animation = 'none';
                burstContainer.appendChild(dot);
                window.gsap.fromTo(
                    dot,
                    { x: 0, y: 0, scale: 0.3, rotation: 0, opacity: 1 },
                    { x: tx, y: ty, scale: 1.15, rotation: rot, opacity: 0, duration: 0.85, delay: 0.25, ease: 'power3.out' }
                );
            } else {
                dot.style.setProperty('--tx', `${tx}px`);
                dot.style.setProperty('--ty', `${ty}px`);
                dot.style.setProperty('--rot', `${rot}deg`);
                burstContainer.appendChild(dot);
            }
        }
        setTimeout(() => { if (burstContainer) burstContainer.innerHTML = ''; }, 1300);
    };

    // 9. GSAP Synchronized Score Gauge + Quantity vs. Safe-Limit Progress Bars
    let activeScoreTween = null;
    const RING_CIRCUMFERENCE = 339.292;

    const animateQuantityGauges = (root = document) => {
        const cards = root.querySelectorAll('.q-gauge-card');
        if (!cards.length) return;

        cards.forEach((card, idx) => {
            const barFill    = card.querySelector('.q-bar-fill');
            const safeMarker = card.querySelector('.q-safe-marker');
            const safeFlag   = card.querySelector('.q-safe-flag');
            const foodPill   = card.querySelector('.q-food-pill');
            const numSpan    = card.querySelector('.q-live-amount');

            const targetRatio = Math.max(0.02, Math.min(1, Number(card.dataset.fillRatio || 0)));
            const targetAmt   = Number(card.dataset.amount || 0);
            const decimals    = Number.isInteger(targetAmt) ? 0 : (String(targetAmt).split('.')[1]?.length || 1);

            if (prefersReducedMotion() || document.hidden) {
                if (barFill) barFill.style.transform = `scaleX(${targetRatio})`;
                if (numSpan) numSpan.textContent = targetAmt.toFixed(decimals);
                return;
            }

            if (hasGsap()) {
                const gsap = window.gsap;
                const delay = 0.14 + idx * 0.075;

                gsap.fromTo(
                    card,
                    { opacity: 0, y: 14 },
                    { opacity: 1, y: 0, duration: 0.48, delay, ease: 'power3.out', clearProps: 'transform,opacity' }
                );

                if (barFill) {
                    gsap.fromTo(
                        barFill,
                        { scaleX: 0 },
                        { scaleX: targetRatio, duration: 0.85, delay: delay + 0.06, ease: 'power3.out' }
                    );
                }

                if (safeMarker) {
                    gsap.fromTo(
                        safeMarker,
                        { xPercent: -50, scale: 0.5, opacity: 0 },
                        { xPercent: -50, scale: 1, opacity: 1, duration: 0.45, delay: delay + 0.22, ease: 'back.out(2.2)' }
                    );
                }

                if (numSpan) {
                    if (window.DecodeCountUp) {
                        window.DecodeCountUp.mount(numSpan, {
                            from: 0,
                            to: targetAmt,
                            decimals,
                            mode: 'roll',
                            easing: 'spring',
                            duration: 0.85,
                            delay: delay + 0.06,
                            replayOnHover: true,
                            hoverTarget: card,
                        });
                    } else {
                        const proxy = { v: 0 };
                        gsap.to(proxy, {
                            v: targetAmt,
                            duration: 0.8,
                            delay: delay + 0.06,
                            ease: 'power3.out',
                            onUpdate: () => {
                                numSpan.textContent = proxy.v.toFixed(decimals);
                            },
                        });
                    }
                }

                // Interactive GSAP hover & tap emphasis on each gauge card!
                card.addEventListener('pointerenter', () => {
                    if (prefersReducedMotion()) return;
                    gsap.to(card, { y: -3, x: -2, boxShadow: '6px 6px 0px #171C26', duration: 0.22, ease: 'power2.out' });
                    if (safeFlag) gsap.to(safeFlag, { scale: 1.12, y: -2, duration: 0.25, ease: 'back.out(2)' });
                    if (foodPill) gsap.to(foodPill, { scale: 1.06, duration: 0.22, ease: 'back.out(2)' });
                });

                card.addEventListener('pointerleave', () => {
                    if (prefersReducedMotion()) return;
                    gsap.to(card, { y: 0, x: 0, boxShadow: '3px 3px 0px #171C26', duration: 0.3, ease: 'power2.out' });
                    if (safeFlag) gsap.to(safeFlag, { scale: 1, y: 0, duration: 0.25, ease: 'power2.out' });
                    if (foodPill) gsap.to(foodPill, { scale: 1, duration: 0.25, ease: 'power2.out' });
                });

                card.addEventListener('click', () => {
                    if (prefersReducedMotion() || !barFill) return;
                    gsap.fromTo(
                        barFill,
                        { scaleX: Math.max(0.02, targetRatio * 0.82) },
                        { scaleX: targetRatio, duration: 0.55, ease: 'elastic.out(1, 0.45)' }
                    );
                });
            } else {
                if (barFill) barFill.style.transform = `scaleX(${targetRatio})`;
                if (numSpan) numSpan.textContent = targetAmt.toFixed(decimals);
            }
        });
    };

    const animateScoreMonolith = (numeralEl, barFillEl, targetScore, ringEl = null, burstEl = null, rootEl = document) => {
        if (activeScoreTween) {
            if (typeof activeScoreTween.stop === 'function') activeScoreTween.stop();
            else if (typeof activeScoreTween.kill === 'function') activeScoreTween.kill();
            else cancelAnimationFrame(activeScoreTween);
            activeScoreTween = null;
        }
        if (!numeralEl || !barFillEl) return;

        const cleanTarget = Math.max(0, Math.min(100, Math.round(Number(targetScore) || 0)));
        const targetScale = Math.max(0.04, cleanTarget / 100);
        const targetDashOffset = RING_CIRCUMFERENCE * (1 - cleanTarget / 100);

        if (prefersReducedMotion() || document.hidden) {
            numeralEl.textContent = String(cleanTarget);
            barFillEl.style.transform = `scaleX(${targetScale})`;
            if (ringEl) ringEl.style.strokeDashoffset = String(targetDashOffset);
            animateQuantityGauges(rootEl);
            return;
        }

        // Immediate tactile GSAP alert shake on conflict banner (stays 100% opaque at 0ms!)
        if (hasGsap()) {
            const gsap = window.gsap;
            const conflictBanner = rootEl.querySelector('.conflict-banner');
            if (conflictBanner) {
                gsap.fromTo(
                    conflictBanner,
                    { x: -6 },
                    { x: 0, duration: 0.42, ease: 'elastic.out(1.4, 0.3)', clearProps: 'transform' }
                );
            }

            const stampWord = rootEl.querySelector('.score-tier-word');
            if (stampWord) {
                stampWord.classList.remove('stamp-animate');
                gsap.fromTo(
                    stampWord,
                    { scale: 1.45, rotation: -12, opacity: 0 },
                    { scale: 1, rotation: -2, opacity: 1, duration: 0.52, delay: 0.36, ease: 'back.out(2.4)' }
                );
            }

            if (cleanTarget >= 75 && burstEl) {
                spawnScoreSparkles(burstEl);
            }

            barFillEl.style.transform = 'scaleX(0.02)';
            if (ringEl) ringEl.style.strokeDashoffset = String(RING_CIRCUMFERENCE);

            if (window.DecodeCountUp) {
                const hoverBox = numeralEl.closest('.score-monolith') || numeralEl;
                activeScoreTween = window.DecodeCountUp.mount(numeralEl, {
                    from: 0,
                    to: cleanTarget,
                    mode: 'roll',
                    easing: 'spring',
                    duration: 0.95,
                    replayOnHover: true,
                    hoverTarget: hoverBox,
                    onUpdateProgress: (_p, liveVal) => {
                        const clampedVal = Math.max(0, Math.min(100, liveVal));
                        const cur = Math.round(clampedVal);
                        const ratio = cleanTarget > 0 ? Math.min(1, Math.max(0, clampedVal / cleanTarget)) : 0;
                        const liveScale = Math.max(0.02, targetScale * ratio);
                        const liveOffset = RING_CIRCUMFERENCE - (RING_CIRCUMFERENCE - targetDashOffset) * ratio;
                        const liveColor = interpolateScoreColor(cur);

                        numeralEl.style.color = liveColor;
                        barFillEl.style.transform = `scaleX(${liveScale.toFixed(4)})`;
                        barFillEl.style.backgroundColor = liveColor;
                        if (ringEl) {
                            ringEl.style.strokeDashoffset = liveOffset.toFixed(2);
                            ringEl.style.stroke = liveColor;
                        }
                    },
                    onEnd: () => {
                        numeralEl.style.removeProperty('color');
                        barFillEl.style.transform = `scaleX(${targetScale})`;
                        barFillEl.style.removeProperty('background-color');
                        if (ringEl) {
                            ringEl.style.strokeDashoffset = targetDashOffset.toFixed(2);
                            ringEl.style.removeProperty('stroke');
                        }
                    },
                });
            } else {
                numeralEl.textContent = '0';
                const proxy = { val: 0 };
                activeScoreTween = gsap.to(proxy, {
                    val: cleanTarget,
                    duration: 0.82,
                    ease: 'power3.out',
                    onUpdate: () => {
                        const cur = Math.round(proxy.val);
                        const ratio = proxy.val / Math.max(1, cleanTarget);
                        const liveScale = Math.max(0.02, targetScale * ratio);
                        const liveOffset = RING_CIRCUMFERENCE - (RING_CIRCUMFERENCE - targetDashOffset) * ratio;
                        const liveColor = interpolateScoreColor(cur);

                        numeralEl.textContent = String(cur);
                        numeralEl.style.color = liveColor;
                        barFillEl.style.transform = `scaleX(${liveScale.toFixed(4)})`;
                        barFillEl.style.backgroundColor = liveColor;
                        if (ringEl) {
                            ringEl.style.strokeDashoffset = liveOffset.toFixed(2);
                            ringEl.style.stroke = liveColor;
                        }
                    },
                    onComplete: () => {
                        activeScoreTween = null;
                        numeralEl.textContent = String(cleanTarget);
                        numeralEl.style.removeProperty('color');
                        barFillEl.style.transform = `scaleX(${targetScale})`;
                        barFillEl.style.removeProperty('background-color');
                        if (ringEl) {
                            ringEl.style.strokeDashoffset = targetDashOffset.toFixed(2);
                            ringEl.style.removeProperty('stroke');
                        }
                    },
                });
            }

            animateQuantityGauges(rootEl);
            initGsapMagnetics(rootEl);
            return;
        }

        // Fallback rAF counter if GSAP CDN unavailable
        const durationMs = 680;
        const startTime = performance.now();
        const tick = (now) => {
            const p = Math.min(1, (now - startTime) / durationMs);
            const e = easeOutExpo(p);
            const cur = Math.round(cleanTarget * e);
            numeralEl.textContent = String(cur);
            barFillEl.style.transform = `scaleX(${Math.max(0.02, targetScale * e).toFixed(4)})`;
            if (ringEl) {
                ringEl.style.strokeDashoffset = (RING_CIRCUMFERENCE - (RING_CIRCUMFERENCE - targetDashOffset) * e).toFixed(2);
            }
            if (p < 1) activeScoreTween = requestAnimationFrame(tick);
            else activeScoreTween = null;
        };
        activeScoreTween = requestAnimationFrame(tick);
        animateQuantityGauges(rootEl);
    };

    // 10. Smooth Collapsible <details> Accordions
    const enhanceDisclosures = (root = document) => {
        root.querySelectorAll('details.js-smooth-disclosure').forEach((details) => {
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
                        if (!details.classList.contains('is-open')) details.open = false;
                    };
                    grid.addEventListener('transitionend', onEnd);
                }
            });
        });
    };

    document.addEventListener('DOMContentLoaded', () => {
        initHeroLoadStagger();
        initGsapMagnetics(document);
        initInteractiveTilt(document);
        observeScrollReveals(document);
        initSmartHeader();
        enhanceDisclosures(document);
    });

    window.DecodeMotion = {
        prefersReducedMotion,
        initGsapMagnetics,
        initInteractiveTilt,
        observeScrollReveals,
        transitionStage,
        animateModalBackdropDepth,
        morphBetweenViews,
        startStatusRotator,
        stopStatusRotator,
        animateScoreMonolith,
        animateQuantityGauges,
        enhanceDisclosures,
    };
})();
