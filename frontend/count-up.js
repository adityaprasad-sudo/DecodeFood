/**
 * React Bits <CountUp /> — Exact Vanilla JS + SVG Motion-Blur Odometer Port
 *
 * Supports all React Bits CountUp features without needing a React build step:
 * - `mode: 'roll'` (odometer spinning digit strips with velocity-driven SVG
 *   `<feGaussianBlur>` vertical motion blur and staggered columns)
 * - `mode: 'count'` (rapid tabular numeral swap)
 * - `easing: 'spring' | 'expo' | 'easeOut' | 'linear'`
 * - `format: 'standard' | 'compact'`, `decimals`, `separator`, `prefix`, `suffix`
 * - `replayOnHover: true`, `trigger: 'view' | 'load'`, and SR-only accessible text.
 */
(() => {
    const CELL = 1.2;
    const STAGGER = 0.07;
    const UNITS = [
        [1e12, 'T'],
        [1e9, 'B'],
        [1e6, 'M'],
        [1e3, 'K'],
    ];

    let uidCounter = 0;

    const clamp01 = (value) => Math.min(1, Math.max(0, value));
    const smooth = (edge0, edge1, value) => {
        const t = clamp01((value - edge0) / (edge1 - edge0));
        return t * t * (3 - 2 * t);
    };
    const mod10 = (value) => ((value % 10) + 10) % 10;

    // Cubic-bezier(0.33, 1, 0.68, 1) solver matching motion/react cubicBezier
    const cubicBezierEaseOut = (t) => 1 - Math.pow(1 - clamp01(t), 3);

    const makeSpring = (overshoot) => {
        const log = Math.log(Math.min(0.5, Math.max(0.001, overshoot)));
        const zeta = -log / Math.sqrt(Math.PI * Math.PI + log * log);
        const damped = Math.PI / 0.52;
        const natural = damped / Math.sqrt(1 - zeta * zeta);
        const raw = (t) =>
            1 -
            Math.exp(-zeta * natural * t) *
                (Math.cos(damped * t) + ((zeta * natural) / damped) * Math.sin(damped * t));
        const residual = 1 - raw(1);
        return (t) => (t >= 1 ? 1 : raw(t) + residual * t * t * t);
    };

    const EASINGS = {
        linear: (t) => t,
        easeOut: cubicBezierEaseOut,
        expo: (t) => (t >= 1 ? 1 : (1 - Math.pow(2, -10 * t)) / (1 - Math.pow(2, -10))),
        spring: makeSpring(0.06),
    };

    const getDecimalPlaces = (num) => {
        const [coefficient, exponent = '0'] = Number(num).toString().split('e');
        const fraction = coefficient.split('.')[1] ?? '';
        return Math.min(100, Math.max(0, fraction.length - Number(exponent)));
    };

    const unitFor = (value) => UNITS.find(([size]) => Math.abs(value) >= size * 0.9995) || [1, ''];

    const scaleFor = (value, compact, decimals, places) => {
        if (!compact) return { size: 1, label: '', digits: places };
        const [size, label] = unitFor(value);
        const digits = decimals ?? (label ? (Math.abs(value) / size < 100 ? 1 : 0) : places);
        return { size, label, digits };
    };

    const splitNumber = (value, digits, size, decimals) => {
        const scaled = Math.abs(value) / size;
        const fixed = scaled.toFixed(decimals ?? Math.min(digits, getDecimalPlaces(scaled)));
        const [intPart, frac = ''] = fixed.split('.');
        return { negative: value < 0 && Number(fixed) !== 0, int: intPart, frac: frac.padEnd(digits, '0') };
    };

    const group = (intStr, separator) =>
        separator ? intStr.replace(/\B(?=(\d{3})+(?!\d))/g, separator) : intStr;

    const buildRoll = (a, b, spin, { compact, decimals, places, separator }) => {
        const { size, label, digits } = scaleFor(b, compact, decimals, places);
        const pa = splitNumber(a, digits, size, decimals);
        const pb = splitNumber(b, digits, size, decimals);
        const length = Math.max(pa.int.length, pb.int.length);
        const slots = [];
        const columns = [];
        if (pa.negative || pb.negative) slots.push({ char: '-', enter: !pa.negative, leave: !pb.negative });

        const digitAt = (parts, place) => {
            if (place < 0) return Number(parts.frac[-place - 1]);
            const index = parts.int.length - 1 - place;
            return index >= 0 ? Number(parts.int[index]) : null;
        };

        for (let place = length - 1; place >= -digits; place--) {
            if (place === -1) slots.push({ char: '.' });
            const start = digitAt(pa, place);
            const end = digitAt(pb, place);
            const column = {
                slot: slots.length,
                index: columns.length,
                place,
                from: start ?? 0,
                to: end ?? 0,
                enter: start === null,
                leave: end === null,
            };
            slots.push(column);
            columns.push(column);
            if (separator && place > 0 && place % 3 === 0) {
                slots.push({ char: separator, follow: column.index });
            }
        }

        const up = spin || b >= a;
        columns.forEach((column, index) => {
            const rank = columns.length - 1 - index;
            const base = up ? mod10(column.to - column.from) : -mod10(column.from - column.to);
            const turns = spin
                ? Math.max(1, 3 - rank)
                : Math.min(Math.floor(Math.abs(b - a) / (size * Math.pow(10, column.place + 1))), Math.max(0, 3 - rank));
            column.delta = base + (up ? 10 : -10) * turns;
        });

        return { slots, columns, label };
    };

    const isReducedMotion = () =>
        (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false) ||
        document.documentElement.classList.contains('force-reduced-motion');

    function mountCountUp(targetEl, opts = {}) {
        if (!targetEl) return null;

        const to = Number(opts.to ?? 0);
        const from = Number(opts.from ?? 0);
        const direction = opts.direction || 'up';
        const delay = Math.max(0, Number(opts.delay ?? 0));
        const duration = Math.max(0, Number(opts.duration ?? 1.0));
        const separator = opts.separator ?? '';
        const prefix = opts.prefix ?? '';
        const suffix = opts.suffix ?? '';
        const mode = opts.mode || 'roll';
        const easingName = opts.easing || 'spring';
        const decimals = opts.decimals;
        const compact = opts.format === 'compact';
        const trigger = opts.trigger || 'load';
        const replayOnHover = opts.replayOnHover ?? true;
        const onUpdateProgress = opts.onUpdateProgress;
        const onStart = opts.onStart;
        const onEnd = opts.onEnd;

        const startValue = direction === 'down' ? to : from;
        const endValue = direction === 'down' ? from : to;
        const places = decimals ?? Math.max(getDecimalPlaces(from), getDecimalPlaces(to));
        const uid = `cu-${++uidCounter}`;

        const formatValue = (latest) => {
            const { size, label, digits } = scaleFor(latest, compact, decimals, places);
            const parts = splitNumber(latest, digits, size, decimals);
            const body = `${parts.negative ? '-' : ''}${group(parts.int, separator)}${parts.frac ? `.${parts.frac}` : ''}`;
            return `${prefix}${body}${label}${suffix}`;
        };

        targetEl.style.fontVariantNumeric = 'tabular-nums';
        if (opts.className) targetEl.classList.add(...opts.className.split(' ').filter(Boolean));

        let currentValue = startValue;
        let running = false;
        let started = false;
        let rafId = 0;
        let delayTimer = 0;

        const runPlay = (a, b, spin, waitDelay) => {
            cancelAnimationFrame(rafId);
            clearTimeout(delayTimer);
            running = true;

            const total = duration;
            const ease = EASINGS[easingName] || EASINGS.easeOut;
            const finalText = formatValue(b);

            if (mode !== 'roll') {
                targetEl.textContent = formatValue(a);
                const finishCount = () => {
                    currentValue = b;
                    targetEl.textContent = finalText;
                    if (typeof onUpdateProgress === 'function') onUpdateProgress(1, b);
                    running = false;
                    if (typeof onEnd === 'function') onEnd();
                };
                if (isReducedMotion() || total <= 0) {
                    finishCount();
                    return;
                }
                const launch = () => {
                    if (typeof onStart === 'function') onStart();
                    const t0 = performance.now();
                    const step = (now) => {
                        const elapsed = (now - t0) / 1000;
                        if (elapsed >= total) {
                            finishCount();
                            return;
                        }
                        const p = clamp01(elapsed / total);
                        const e = ease(p);
                        const val = a + (b - a) * e;
                        currentValue = val;
                        targetEl.textContent = formatValue(val);
                        if (typeof onUpdateProgress === 'function') onUpdateProgress(e, val);
                        rafId = requestAnimationFrame(step);
                    };
                    rafId = requestAnimationFrame(step);
                };
                if (waitDelay && delay > 0) delayTimer = setTimeout(launch, delay * 1000);
                else launch();
                return;
            }

            // Odometer Roll Mode with SVG Vertical Motion Blur
            const model = buildRoll(a, b, spin, { compact, decimals, places, separator });
            targetEl.innerHTML = '';

            const visualWrap = document.createElement('span');
            visualWrap.setAttribute('aria-hidden', 'true');
            visualWrap.style.cssText = 'display:inline-flex;white-space:pre;user-select:none;align-items:center;';

            const applySlotStyle = (el) => {
                el.style.display = 'inline-block';
                el.style.height = `${CELL}em`;
                el.style.lineHeight = `${CELL}em`;
            };

            if (prefix) {
                const preEl = document.createElement('span');
                applySlotStyle(preEl);
                preEl.textContent = prefix;
                visualWrap.appendChild(preEl);
            }

            const slotNodes = [];
            model.slots.forEach((slot) => {
                const hidden =
                    slot.char !== undefined
                        ? slot.enter || (slot.follow !== undefined && model.columns[slot.follow].enter)
                        : slot.enter;

                const box = document.createElement('span');
                applySlotStyle(box);
                box.style.overflow = 'hidden';
                if (hidden) {
                    box.style.width = '0px';
                    box.style.opacity = '0';
                }

                if (slot.char !== undefined) {
                    box.textContent = slot.char;
                } else {
                    box.style.position = 'relative';
                    const strip = document.createElement('span');
                    strip.style.cssText = `display:flex;flex-direction:column;transform:translateY(${-CELL}em);will-change:transform;`;
                    [-1, 0, 1, 2].forEach((offset) => {
                        const cellSpan = document.createElement('span');
                        cellSpan.style.height = `${CELL}em`;
                        cellSpan.textContent = String(mod10(slot.from + offset));
                        strip.appendChild(cellSpan);
                    });
                    box.appendChild(strip);
                }

                slotNodes.push(box);
                visualWrap.appendChild(box);
            });

            if (model.label) {
                const lblEl = document.createElement('span');
                applySlotStyle(lblEl);
                lblEl.textContent = model.label;
                visualWrap.appendChild(lblEl);
            }
            if (suffix) {
                const sufEl = document.createElement('span');
                applySlotStyle(sufEl);
                sufEl.textContent = suffix;
                visualWrap.appendChild(sufEl);
            }

            const srSpan = document.createElement('span');
            srSpan.style.cssText =
                'position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0;';
            srSpan.textContent = finalText;

            const svgNS = 'http://www.w3.org/2000/svg';
            const svg = document.createElementNS(svgNS, 'svg');
            svg.setAttribute('aria-hidden', 'true');
            svg.setAttribute('width', '0');
            svg.setAttribute('height', '0');
            svg.style.position = 'absolute';
            const defs = document.createElementNS(svgNS, 'defs');

            const filterNodes = [];
            model.columns.forEach((col) => {
                const filter = document.createElementNS(svgNS, 'filter');
                filter.setAttribute('id', `${uid}-${col.index}`);
                filter.setAttribute('x', '-20%');
                filter.setAttribute('y', '-50%');
                filter.setAttribute('width', '140%');
                filter.setAttribute('height', '200%');
                filter.setAttribute('colorInterpolationFilters', 'sRGB');
                const blur = document.createElementNS(svgNS, 'feGaussianBlur');
                blur.setAttribute('stdDeviation', '0 0');
                filter.appendChild(blur);
                defs.appendChild(filter);
                filterNodes[col.index] = blur;
            });
            svg.appendChild(defs);

            targetEl.appendChild(visualWrap);
            targetEl.appendChild(srSpan);
            targetEl.appendChild(svg);

            const fontSize = parseFloat(getComputedStyle(targetEl).fontSize) || 16;
            const cellPx = CELL * fontSize;
            const layout = model.columns;
            const stagger = layout.length > 1 ? Math.min(STAGGER, (total * 0.4) / (layout.length - 1)) : 0;
            const span = Math.max(0.001, total - stagger * (layout.length - 1));

            const columns = layout.map((column) => {
                const box = slotNodes[column.slot];
                const strip = box?.firstChild;
                return {
                    ...column,
                    box,
                    strip,
                    blur: filterNodes[column.index],
                    cells: strip ? Array.from(strip.childNodes, (node) => node.firstChild) : [],
                    width: box ? box.scrollWidth : 0,
                    ease:
                        easingName === 'spring'
                            ? makeSpring(Math.min(0.12, Math.max(0.01, 0.35 / Math.max(1, Math.abs(column.delta)))))
                            : ease,
                    base: Math.floor(column.from),
                    sigma: 0,
                    presence: column.enter ? 0 : 1,
                };
            });

            const marks = model.slots
                .map((slot, index) => ({ ...slot, node: slotNodes[index] }))
                .filter((slot) => slot.char !== undefined && slot.node && (slot.enter || slot.leave || slot.follow !== undefined))
                .map((slot) => ({ ...slot, width: slot.node.scrollWidth }));

            const fade = (node, width, presence, settled) => {
                if (!node) return;
                node.style.width = settled ? '' : `${(presence * width).toFixed(2)}px`;
                node.style.opacity = settled ? '' : presence.toFixed(3);
            };

            const renderAt = (t) => {
                columns.forEach((column, index) => {
                    if (!column.strip) return;
                    const u = clamp01((t - index * stagger) / span);
                    const pos = column.from + column.delta * column.ease(u);
                    const base = Math.floor(pos);
                    if (base !== column.base) {
                        column.base = base;
                        column.cells.forEach((node, offset) => {
                            if (node) node.nodeValue = String(mod10(base + offset - 1));
                        });
                    }
                    column.strip.style.transform = `translateY(${(-(1 + pos - base) * CELL).toFixed(4)}em)`;

                    const u0 = Math.max(0, u - 0.004);
                    const u1 = Math.min(1, u + 0.004);
                    const speed =
                        u1 > u0
                            ? (Math.abs(column.delta) * Math.abs(column.ease(u1) - column.ease(u0))) / (u1 - u0) / span
                            : 0;
                    const sigma = u > 0 && u < 1 ? Math.min(cellPx * 0.05, (speed * cellPx) / 600) : 0;
                    if (Math.abs(sigma - column.sigma) > 0.05 || (sigma === 0 && column.sigma !== 0)) {
                        column.sigma = sigma;
                        if (sigma > 0.2 && column.blur) {
                            column.blur.setAttribute('stdDeviation', `0 ${sigma.toFixed(2)}`);
                            column.strip.style.filter = `url(#${uid}-${index})`;
                        } else {
                            column.strip.style.filter = '';
                        }
                    }

                    if (column.enter || column.leave) {
                        column.presence = column.enter ? smooth(0, 0.45, u) : 1 - smooth(0.55, 1, u);
                        fade(column.box, column.width, column.presence, column.enter && u >= 1);
                    }
                });

                const overall = total > 0 ? clamp01(t / total) : 1;
                marks.forEach((mark) => {
                    if (mark.follow !== undefined) {
                        const column = columns[mark.follow];
                        if (column && (column.enter || column.leave)) {
                            fade(mark.node, mark.width, column.presence, column.enter && column.presence >= 1);
                        }
                    } else {
                        const presence = mark.enter ? smooth(0, 0.3, overall) : 1 - smooth(0.7, 1, overall);
                        fade(mark.node, mark.width, presence, Boolean(mark.enter) && overall >= 1);
                    }
                });

                const easedOverall = ease(overall);
                currentValue = a + (b - a) * easedOverall;
                if (typeof onUpdateProgress === 'function') onUpdateProgress(easedOverall, currentValue);
            };

            const finishRoll = () => {
                renderAt(total + 1);
                columns.forEach((col) => {
                    if (col.strip) {
                        col.strip.style.filter = '';
                        col.strip.style.removeProperty('will-change');
                    }
                });
                currentValue = b;
                running = false;
                if (typeof onEnd === 'function') onEnd();
            };

            if (isReducedMotion() || total <= 0) {
                finishRoll();
                return;
            }

            const launchRoll = () => {
                if (typeof onStart === 'function') onStart();
                const t0 = performance.now();
                const tick = (now) => {
                    const elapsed = (now - t0) / 1000;
                    if (elapsed >= total) {
                        finishRoll();
                        return;
                    }
                    renderAt(elapsed);
                    rafId = requestAnimationFrame(tick);
                };
                rafId = requestAnimationFrame(tick);
            };

            if (waitDelay && delay > 0) delayTimer = setTimeout(launchRoll, delay * 1000);
            else launchRoll();
        };

        const startInitial = () => {
            if (started) return;
            started = true;
            runPlay(startValue, endValue, false, true);
        };

        if (trigger === 'view' && typeof IntersectionObserver !== 'undefined') {
            targetEl.textContent = formatValue(startValue);
            const io = new IntersectionObserver(
                (entries, obs) => {
                    if (entries.some((e) => e.isIntersecting)) {
                        obs.disconnect();
                        startInitial();
                    }
                },
                { threshold: 0.15 }
            );
            io.observe(targetEl);
        } else {
            startInitial();
        }

        if (replayOnHover) {
            const hoverTarget = opts.hoverTarget || targetEl;
            hoverTarget.addEventListener('pointerenter', () => {
                if (running || !started || isReducedMotion()) return;
                if (mode === 'roll') {
                    runPlay(currentValue, endValue, true, false);
                } else {
                    runPlay(startValue, endValue, false, false);
                }
            });
        }

        return {
            replay() {
                if (!running) runPlay(startValue, endValue, mode === 'roll', false);
            },
            stop() {
                cancelAnimationFrame(rafId);
                clearTimeout(delayTimer);
                running = false;
            },
        };
    }

    window.DecodeCountUp = { mount: mountCountUp };
})();
