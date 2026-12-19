document.addEventListener('DOMContentLoaded', () => {
    const isLocalHost = ['localhost', '127.0.0.1'].includes(window.location.hostname);
    const API_BASE = window.FOODDECODER_API_BASE || (
        isLocalHost
            ? 'http://127.0.0.1:7860'
            : 'https://ambitiouspotato-backendforfooddecoder.hf.space'
    );

    const BACKEND_IMAGE_API   = `${API_BASE}/analyze`;
    const BACKEND_TEXT_API    = `${API_BASE}/analyzetext`;
    const BACKEND_PRODUCTS    = `${API_BASE}/products`;
    const BACKEND_OCR_API     = `${API_BASE}/products/extract-ingredients`;
    const MAX_UPLOAD_BYTES    = 5 * 1024 * 1024;
    const PROFILE_STORAGE_KEY = 'decodefood_dietary_profile_v1';

    const ALLERGY_OPTIONS = [
        { id: 'peanut',    label: 'Peanut' },
        { id: 'tree_nut',  label: 'Tree Nut' },
        { id: 'milk',      label: 'Milk / Dairy' },
        { id: 'egg',       label: 'Egg' },
        { id: 'gluten',    label: 'Gluten / Wheat' },
        { id: 'soy',       label: 'Soy' },
        { id: 'shellfish', label: 'Shellfish' },
        { id: 'fish',      label: 'Fish' },
        { id: 'sesame',    label: 'Sesame' },
        { id: 'mustard',   label: 'Mustard' },
        { id: 'sulfites',  label: 'Sulfites' },
    ];

    const DISEASE_OPTIONS = [
        { id: 'diabetes',     label: 'Diabetes' },
        { id: 'hypertension', label: 'Hypertension / High BP' },
        { id: 'celiac',       label: 'Celiac Disease' },
        { id: 'pcos',         label: 'PCOS / Insulin Resistance' },
        { id: 'cholesterol',  label: 'High Cholesterol / Heart' },
        { id: 'ckd',          label: 'Kidney-Friendly (CKD)' },
        { id: 'ibs',          label: 'IBS / Low-FODMAP' },
        { id: 'gerd',         label: 'GERD / Acid Reflux' },
        { id: 'gout',         label: 'Gout (Low-Purine)' },
    ];

    const DIET_OPTIONS = [
        { id: 'vegetarian',        label: 'Vegetarian' },
        { id: 'vegan',             label: 'Vegan' },
        { id: 'jain',              label: 'Jain' },
        { id: 'halal',             label: 'Halal' },
        { id: 'kosher',            label: 'Kosher' },
        { id: 'keto',              label: 'Keto' },
        { id: 'low_sodium',        label: 'Low-Sodium' },
        { id: 'diabetic_friendly', label: 'Diabetic-Friendly' },
        { id: 'gluten_free',       label: 'Gluten-Free' },
    ];

    const GOAL_OPTIONS = [
        { id: 'less_sugar',      label: 'Less Sugar' },
        { id: 'less_processed',  label: 'Less Processed' },
        { id: 'high_protein',    label: 'High Protein' },
        { id: 'low_calorie',     label: 'Lower Calorie' },
        { id: 'high_fiber',      label: 'More Fiber' },
        { id: 'clean_additives', label: 'Fewer Additives' },
    ];

    // --- Mobile Menu Toggle ---
    const navToggle = document.getElementById('navToggle');
    const navLinks  = document.getElementById('navLinks');
    if (navToggle && navLinks) {
        navToggle.addEventListener('click', () => {
            const isOpen = navLinks.classList.toggle('open');
            navToggle.setAttribute('aria-expanded', String(isOpen));
        });
        navLinks.querySelectorAll('a').forEach(link => {
            link.addEventListener('click', () => {
                navLinks.classList.remove('open');
                navToggle.setAttribute('aria-expanded', 'false');
            });
        });
    }

    // --- Keyboard activation for file-input labels ---
    const makeLabelKeyboardAccessible = (labelId, inputId) => {
        const lbl = document.getElementById(labelId);
        const inp = document.getElementById(inputId);
        if (lbl && inp) {
            lbl.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    inp.click();
                }
            });
        }
    };
    makeLabelKeyboardAccessible('photoUploadLabel', 'imageInput');
    makeLabelKeyboardAccessible('importPrefsLabel', 'importPrefsInput');

    // --- Offline state tracking ---
    const offlineBanner = document.getElementById('networkOfflineBanner');
    const syncNetworkBanner = () => {
        if (offlineBanner) {
            offlineBanner.hidden = navigator.onLine;
        }
    };
    window.addEventListener('online', syncNetworkBanner);
    window.addEventListener('offline', syncNetworkBanner);
    syncNetworkBanner();

    // --- HTML Escaping & Text Formatting ---
    const escapeHTML = (value) => {
        return String(value ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    };

    const formatProse = (text) => {
        if (!text) return 'No summary provided.';
        return escapeHTML(text)
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
            .replace(/\*(.*?)\*/g, '<em>$1</em>');
    };

    // --- Dietary Profile Store (localStorage) ---
    const emptyProfile = () => ({
        name: '',
        allergies: [],
        diseases: [],
        diets: [],
        avoid_ingredients: [],
        goals: [],
        likes: [],
    });

    const sanitizeShortText = (val, maxLen = 60) =>
        String(val ?? '').replace(/<[^>]*>/g, '').trim().slice(0, maxLen);

    const sanitizeStringArray = (arr, maxItems = 40, maxLen = 80) => {
        if (!Array.isArray(arr)) return [];
        const out = [];
        for (const raw of arr) {
            const cleaned = String(raw ?? '').replace(/<[^>]*>/g, '').trim().slice(0, maxLen);
            if (cleaned && !out.includes(cleaned)) out.push(cleaned);
            if (out.length >= maxItems) break;
        }
        return out;
    };

    const hasStoredProfileRecord = () => {
        try {
            return localStorage.getItem(PROFILE_STORAGE_KEY) !== null;
        } catch {
            return false;
        }
    };

    const loadProfile = () => {
        try {
            const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
            if (!raw) return emptyProfile();
            const parsed = JSON.parse(raw);
            return {
                name: sanitizeShortText(parsed.name, 60),
                allergies: sanitizeStringArray(parsed.allergies, 25, 60),
                diseases: sanitizeStringArray(parsed.diseases, 20, 60),
                diets: sanitizeStringArray(parsed.diets, 20, 60),
                avoid_ingredients: sanitizeStringArray(parsed.avoid_ingredients, 50, 80),
                goals: sanitizeStringArray(parsed.goals, 20, 60),
                likes: sanitizeStringArray(parsed.likes, 30, 60),
            };
        } catch {
            return emptyProfile();
        }
    };

    const countProfileRules = (p) => (
        (p.allergies?.length || 0) +
        (p.diseases?.length || 0) +
        (p.diets?.length || 0) +
        (p.avoid_ingredients?.length || 0) +
        (p.goals?.length || 0)
    );

    const optionLabelById = (options, id) => {
        const hit = options.find(o => o.id === id);
        return hit ? hit.label : id;
    };

    let lastInspectedProduct = null;

    const updateProfileIndicators = (profile = loadProfile(), animateBadge = false) => {
        const navCount = document.getElementById('navPrefCount');
        const heroSummary = document.getElementById('heroPrefSummary');
        const viewNavBtn = document.getElementById('viewSavedProfileNavBtn');
        const viewRailBtn = document.getElementById('viewSavedProfileRailBtn');
        const railTagsList = document.getElementById('railProfileTagsList');
        const total = countProfileRules(profile);
        const savedExists = hasStoredProfileRecord();

        if (navCount) {
            const prevText = navCount.textContent;
            navCount.textContent = String(total);
            navCount.hidden = total === 0;
            if (animateBadge && total > 0 && prevText !== String(total)) {
                navCount.classList.remove('badge-updated');
                void navCount.offsetWidth;
                navCount.classList.add('badge-updated');
            }
        }
        if (heroSummary) {
            if (total === 0) {
                heroSummary.textContent = profile.name
                    ? `${profile.name} · Flexible baseline (no restrictions)`
                    : 'No restrictions set — general scoring';
            } else {
                const segments = [];
                if (profile.allergies.length) segments.push(`${profile.allergies.length} allerg${profile.allergies.length === 1 ? 'y' : 'ies'}`);
                if (profile.diseases.length) segments.push(`${profile.diseases.length} condition${profile.diseases.length === 1 ? '' : 's'}`);
                if (profile.diets.length) segments.push(`${profile.diets.length} diet${profile.diets.length === 1 ? '' : 's'}`);
                if (profile.avoid_ingredients.length) segments.push(`${profile.avoid_ingredients.length} avoided`);
                if (profile.goals.length) segments.push(`${profile.goals.length} goal${profile.goals.length === 1 ? '' : 's'}`);
                heroSummary.textContent = segments.join(' · ');
            }
        }

        // Persistent post-save Diet Profile buttons (header pill + full-summary rail card)
        if (viewNavBtn) {
            viewNavBtn.hidden = !savedExists;
            const span = viewNavBtn.querySelector('span');
            if (span) {
                span.textContent = profile.name ? `★ ${profile.name}’s Diet` : '★ Diet Journal';
            }
        }
        if (viewRailBtn) {
            viewRailBtn.hidden = !savedExists;
        }
        if (railTagsList && savedExists) {
            const pillHTML = [];
            (profile.allergies || []).forEach(id => {
                pillHTML.push(`<span class="rail-mini-tag t-allergy">Allergy: ${escapeHTML(optionLabelById(ALLERGY_OPTIONS, id))}</span>`);
            });
            (profile.diseases || []).forEach(id => {
                pillHTML.push(`<span class="rail-mini-tag t-disease">${escapeHTML(optionLabelById(DISEASE_OPTIONS, id))}</span>`);
            });
            (profile.diets || []).forEach(id => {
                pillHTML.push(`<span class="rail-mini-tag t-diet">${escapeHTML(optionLabelById(DIET_OPTIONS, id))}</span>`);
            });
            (profile.goals || []).forEach(id => {
                pillHTML.push(`<span class="rail-mini-tag t-goal">${escapeHTML(optionLabelById(GOAL_OPTIONS, id))}</span>`);
            });
            (profile.avoid_ingredients || []).forEach(term => {
                pillHTML.push(`<span class="rail-mini-tag t-avoid">Avoid: ${escapeHTML(term)}</span>`);
            });
            if (pillHTML.length === 0) {
                pillHTML.push(`<span class="rail-mini-tag t-goal">Flexible Baseline · Click to view nourishment plan</span>`);
            }
            railTagsList.innerHTML = pillHTML.join('');
        }
    };

    const saveProfileToStorage = (profile) => {
        const clean = {
            name: sanitizeShortText(profile.name, 60),
            allergies: sanitizeStringArray(profile.allergies, 25, 60),
            diseases: sanitizeStringArray(profile.diseases, 20, 60),
            diets: sanitizeStringArray(profile.diets, 20, 60),
            avoid_ingredients: sanitizeStringArray(profile.avoid_ingredients, 50, 80),
            goals: sanitizeStringArray(profile.goals, 20, 60),
            likes: sanitizeStringArray(profile.likes, 30, 60),
        };
        localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(clean));
        updateProfileIndicators(clean, true);
        return clean;
    };

    // --- Accessible Modal Management (Focus Restore & Escape Key) ---
    let lastFocusedBeforeModal = null;

    const openOverlayModal = (overlayEl, focusSelector) => {
        if (!overlayEl) return;
        lastFocusedBeforeModal = document.activeElement;
        overlayEl.classList.add('open');
        overlayEl.setAttribute('aria-hidden', 'false');
        window.DecodeMotion?.animateModalBackdropDepth?.(true);
        const sheet = overlayEl.querySelector('.modal-sheet');
        if (sheet) sheet.scrollTop = 0;
        const target = overlayEl.querySelector(focusSelector) || overlayEl.querySelector('button');
        if (target) setTimeout(() => target.focus({ preventScroll: true }), 20);
    };

    const closeOverlayModal = (overlayEl) => {
        if (!overlayEl || !overlayEl.classList.contains('open')) return;
        overlayEl.classList.remove('open');
        overlayEl.setAttribute('aria-hidden', 'true');
        if (!document.querySelector('.modal-overlay.open')) {
            window.DecodeMotion?.animateModalBackdropDepth?.(false);
        }
        if (lastFocusedBeforeModal && typeof lastFocusedBeforeModal.focus === 'function') {
            lastFocusedBeforeModal.focus();
        }
    };

    // --- Dietary Profile Modal & Storybook Journal Wiring ---
    const prefsModal             = document.getElementById('prefsModal');
    const openPrefsNavBtn        = document.getElementById('openPrefsNavBtn');
    const openPrefsHeroBtn       = document.getElementById('openPrefsHeroBtn');
    const viewSavedProfileNavBtn = document.getElementById('viewSavedProfileNavBtn');
    const viewSavedProfileRailBtn = document.getElementById('viewSavedProfileRailBtn');
    const workbenchGridEl        = document.querySelector('.workbench-grid');
    const storybookProfileViewEl = document.getElementById('storybookProfileView');
    const closePrefsBtn          = document.getElementById('closePrefsBtn');
    const profileNameInputEl     = document.getElementById('profileNameInput');
    const allergyChipsEl         = document.getElementById('allergyChips');
    const diseaseChipsEl         = document.getElementById('diseaseChips');
    const dietChipsEl            = document.getElementById('dietChips');
    const goalChipsEl            = document.getElementById('goalChips');
    const avoidInputEl           = document.getElementById('avoidIngredientsInput');
    const likedFoodsInputEl      = document.getElementById('likedFoodsInput');
    const prefsStatusEl          = document.getElementById('prefsStatusMsg');
    const savePrefsBtn           = document.getElementById('savePrefsBtn');
    const exportPrefsBtn         = document.getElementById('exportPrefsBtn');
    const importPrefsInput       = document.getElementById('importPrefsInput');
    const clearPrefsBtn          = document.getElementById('clearPrefsBtn');

    let draftProfile = loadProfile();
    let feedbackHideTimer = null;

    const setPrefsFeedback = (msg, isError = false) => {
        if (!prefsStatusEl) return;
        if (feedbackHideTimer) {
            clearTimeout(feedbackHideTimer);
            feedbackHideTimer = null;
        }
        if (!msg) {
            prefsStatusEl.classList.remove('is-visible', 'is-error');
            return;
        }
        prefsStatusEl.textContent = msg;
        prefsStatusEl.classList.toggle('is-error', isError);
        prefsStatusEl.classList.add('is-visible');
        if (!isError) {
            feedbackHideTimer = setTimeout(() => {
                prefsStatusEl.classList.remove('is-visible');
            }, 2400);
        }
    };

    const renderToggleChips = (container, options, selectedList, extraClass = '') => {
        if (!container) return;
        container.innerHTML = '';
        options.forEach(opt => {
            const btn = document.createElement('button');
            btn.type = 'button';
            const active = selectedList.includes(opt.id);
            btn.className = `toggle-chip ${extraClass}`.trim();
            btn.setAttribute('aria-pressed', String(active));
            btn.textContent = opt.label;
            btn.addEventListener('click', () => {
                const idx = selectedList.indexOf(opt.id);
                if (idx >= 0) selectedList.splice(idx, 1);
                else selectedList.push(opt.id);
                btn.setAttribute('aria-pressed', String(selectedList.includes(opt.id)));
                btn.classList.remove('just-toggled');
                void btn.offsetWidth;
                btn.classList.add('just-toggled');
                setPrefsFeedback('');
            });
            container.appendChild(btn);
        });
    };

    const populatePrefsSheet = (profile) => {
        draftProfile = {
            name: profile.name || '',
            allergies: [...(profile.allergies || [])],
            diseases: [...(profile.diseases || [])],
            diets: [...(profile.diets || [])],
            avoid_ingredients: [...(profile.avoid_ingredients || [])],
            goals: [...(profile.goals || [])],
            likes: [...(profile.likes || [])],
        };
        if (profileNameInputEl) profileNameInputEl.value = draftProfile.name;
        renderToggleChips(allergyChipsEl, ALLERGY_OPTIONS, draftProfile.allergies, 'allergy-variant');
        renderToggleChips(diseaseChipsEl, DISEASE_OPTIONS, draftProfile.diseases, 'disease-variant');
        renderToggleChips(dietChipsEl, DIET_OPTIONS, draftProfile.diets);
        renderToggleChips(goalChipsEl, GOAL_OPTIONS, draftProfile.goals);
        if (avoidInputEl) {
            avoidInputEl.value = draftProfile.avoid_ingredients.join(', ');
        }
        if (likedFoodsInputEl) {
            likedFoodsInputEl.value = draftProfile.likes.join(', ');
        }
        setPrefsFeedback('');
    };

    const collectCommaList = (inputEl) => {
        if (!inputEl) return [];
        return inputEl.value
            .split(',')
            .map(s => s.trim())
            .filter(s => s.length >= 2);
    };

    const syncDraftFromTextInputs = () => {
        draftProfile.name = profileNameInputEl ? profileNameInputEl.value.trim() : '';
        draftProfile.avoid_ingredients = collectCommaList(avoidInputEl);
        draftProfile.likes = collectCommaList(likedFoodsInputEl);
    };

    const closeStorybookProfile = (instant = false) => {
        if (!storybookProfileViewEl || storybookProfileViewEl.hidden) return;
        if (instant || !window.DecodeMotion?.morphBetweenViews) {
            storybookProfileViewEl.hidden = true;
            if (workbenchGridEl) workbenchGridEl.hidden = false;
            return;
        }
        window.DecodeMotion.morphBetweenViews(storybookProfileViewEl, workbenchGridEl);
    };

    const openStorybookProfile = (celebrate = false) => {
        if (!storybookProfileViewEl || !window.DecodeDietJournal) return;
        const currentProfile = loadProfile();
        const mountJournal = () => {
            window.DecodeDietJournal.render(storybookProfileViewEl, currentProfile, {
                celebrate,
                onEdit: handleOpenPrefs,
                onBack: () => closeStorybookProfile(false),
            });
        };

        if (!storybookProfileViewEl.hidden) {
            mountJournal();
            return;
        }

        if (window.DecodeMotion?.morphBetweenViews) {
            window.DecodeMotion.morphBetweenViews(workbenchGridEl, storybookProfileViewEl, mountJournal);
        } else {
            if (workbenchGridEl) workbenchGridEl.hidden = true;
            storybookProfileViewEl.hidden = false;
            mountJournal();
        }
    };

    const handleOpenPrefs = () => {
        populatePrefsSheet(loadProfile());
        openOverlayModal(prefsModal, '#closePrefsBtn');
    };

    openPrefsNavBtn?.addEventListener('click', handleOpenPrefs);
    openPrefsHeroBtn?.addEventListener('click', handleOpenPrefs);
    viewSavedProfileNavBtn?.addEventListener('click', () => openStorybookProfile(false));
    viewSavedProfileRailBtn?.addEventListener('click', () => openStorybookProfile(false));

    // Clicking "Inspector" or the DecodeFood brand mark while in the Diet Journal smoothly returns to the workbench
    document.querySelectorAll('a[href="index.html"]').forEach(link => {
        link.addEventListener('click', (e) => {
            if (storybookProfileViewEl && !storybookProfileViewEl.hidden) {
                e.preventDefault();
                closeStorybookProfile(false);
            }
        });
    });

    closePrefsBtn?.addEventListener('click', () => closeOverlayModal(prefsModal));
    prefsModal?.addEventListener('click', (e) => {
        if (e.target === prefsModal) closeOverlayModal(prefsModal);
    });

    savePrefsBtn?.addEventListener('click', async () => {
        syncDraftFromTextInputs();
        saveProfileToStorage(draftProfile);
        setPrefsFeedback('Saved to browser storage.');
        setTimeout(() => {
            closeOverlayModal(prefsModal);
            openStorybookProfile(true);
            // If a product was already inspected on the dossier stage, re-score it silently in the background
            if (lastInspectedProduct) {
                analyzeProductRecord(lastInspectedProduct, { stayInJournal: true }).catch(console.error);
            }
        }, 260);
    });

    exportPrefsBtn?.addEventListener('click', () => {
        syncDraftFromTextInputs();
        const saved = saveProfileToStorage(draftProfile);
        const blobData = new Blob([JSON.stringify(saved, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blobData);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'decodefood-profile.json';
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        setPrefsFeedback('Exported decodefood-profile.json');
    });

    importPrefsInput?.addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        try {
            if (file.size > 100 * 1024) throw new Error('File exceeds 100 KB limit.');
            const parsed = JSON.parse(await file.text());
            if (!parsed || typeof parsed !== 'object') throw new Error('Malformed JSON profile.');
            const imported = saveProfileToStorage(parsed);
            populatePrefsSheet(imported);
            if (storybookProfileViewEl && !storybookProfileViewEl.hidden) {
                openStorybookProfile(false);
            }
            setPrefsFeedback('Imported and saved dietary profile.');
        } catch (err) {
            setPrefsFeedback(err.message || 'Could not parse JSON file.', true);
        } finally {
            importPrefsInput.value = '';
        }
    });

    clearPrefsBtn?.addEventListener('click', () => {
        localStorage.removeItem(PROFILE_STORAGE_KEY);
        const empty = emptyProfile();
        updateProfileIndicators(empty);
        populatePrefsSheet(empty);
        closeStorybookProfile(false);
        setPrefsFeedback('Cleared all dietary rules.');
    });

    updateProfileIndicators();

    // --- Dossier Stage Helpers (Scan Result Hero) ---
    const dossierStage       = document.getElementById('dossierStage');
    const dossierBody        = document.getElementById('dossierBody');
    const dossierHeaderLabel = document.getElementById('dossierHeaderLabel');
    const dossierMetaRight   = document.getElementById('dossierMetaRight');
    const defaultStageHTML   = dossierBody ? dossierBody.innerHTML : '';

    const motion = window.DecodeMotion || {
        prefersReducedMotion: () => false,
        initInteractiveTilt: () => {},
        observeScrollReveals: () => {},
        transitionStage: (_el, fn) => fn(),
        startStatusRotator: () => {},
        stopStatusRotator: () => {},
        animateScoreMonolith: () => {},
        enhanceDisclosures: () => {},
    };

    const scrollStageIntoViewOnMobile = () => {
        if (!dossierStage) return;
        const rect = dossierStage.getBoundingClientRect();
        if (window.innerWidth < 960 || rect.top < 40) {
            const behavior = motion.prefersReducedMotion() ? 'auto' : 'smooth';
            dossierStage.scrollIntoView({ behavior, block: 'start' });
        }
    };

    const bindSampleChips = () => {
        document.querySelectorAll('[data-sample-barcode]').forEach(chip => {
            chip.addEventListener('click', () => {
                const code = chip.getAttribute('data-sample-barcode');
                if (code) handleBarcodeLookupAndAnalyze(code);
            });
        });
    };
    bindSampleChips();

    const resetStageToFieldGuide = () => {
        motion.stopStatusRotator();
        lastInspectedProduct = null;
        motion.transitionStage(dossierBody, () => {
            if (dossierHeaderLabel) dossierHeaderLabel.textContent = 'Dossier · Ready for Inspection';
            if (dossierMetaRight) dossierMetaRight.textContent = 'Open Food Facts + Community DB';
            if (dossierBody) {
                dossierBody.innerHTML = defaultStageHTML;
                bindSampleChips();
                motion.observeScrollReveals(dossierBody);
            }
        });
    };

    const renderStageLoading = (stepsOverride = null) => {
        motion.stopStatusRotator();
        const steps = Array.isArray(stepsOverride) && stepsOverride.length
            ? stepsOverride
            : ['Looking up product', 'Reading ingredients', 'Scoring for your diet'];

        motion.transitionStage(dossierBody, () => {
            if (dossierHeaderLabel) dossierHeaderLabel.textContent = 'Dossier · Inspecting';
            if (dossierBody) {
                dossierBody.innerHTML = `
                    <div class="dossier-skeleton" role="status" aria-live="polite">
                        <div class="skeleton-status-bar">
                            <div class="rotating-status-slot">
                                <span class="rotating-status-text" id="rotatingStatusText">${escapeHTML(steps[0])}</span>
                            </div>
                            <span class="rotating-step-counter" id="rotatingStepCounter">Step 1 of ${steps.length}</span>
                        </div>

                        <div class="skel-score-grid" aria-hidden="true">
                            <div class="skel-monolith">
                                <div class="skel-bone" style="width:65%;height:12px;"></div>
                                <div class="skel-ring-bone"></div>
                                <div class="skel-bone" style="width:70%;height:18px;"></div>
                            </div>
                            <div class="skel-lines">
                                <div class="skel-bone" style="width:32%;height:12px;"></div>
                                <div class="skel-bone" style="width:94%;height:20px;"></div>
                                <div class="skel-bone" style="width:82%;height:20px;"></div>
                                <div class="skel-bone" style="width:100%;height:52px;margin-top:6px;"></div>
                            </div>
                        </div>

                        <div class="skel-two-col" aria-hidden="true">
                            <div class="skel-lines">
                                <div class="skel-bone" style="width:40%;height:12px;"></div>
                                <div class="skel-bone" style="width:100%;height:34px;"></div>
                                <div class="skel-bone" style="width:90%;height:34px;"></div>
                            </div>
                            <div class="skel-lines">
                                <div class="skel-bone" style="width:40%;height:12px;"></div>
                                <div class="skel-bone" style="width:100%;height:34px;"></div>
                                <div class="skel-bone" style="width:86%;height:34px;"></div>
                            </div>
                        </div>
                    </div>
                `;
            }

            const statusTextEl = document.getElementById('rotatingStatusText');
            const counterEl    = document.getElementById('rotatingStepCounter');
            motion.startStatusRotator(statusTextEl, counterEl, steps);
        });

        scrollStageIntoViewOnMobile();
    };

    const renderStageError = (title, message, options = {}) => {
        motion.stopStatusRotator();
        const primaryAddBtn = options.barcode
            ? `<button type="button" class="btn-primary" id="stageAddProductBtn">Add This Product (${escapeHTML(options.barcode)})</button>`
            : '';

        motion.transitionStage(dossierBody, () => {
            if (dossierHeaderLabel) {
                dossierHeaderLabel.textContent = options.barcode
                    ? `Barcode ${options.barcode} · Not Listed`
                    : 'Dossier · Inspection Halted';
            }
            if (dossierMetaRight && options.barcode) {
                dossierMetaRight.textContent = `EAN/UPC ${options.barcode}`;
            }

            if (dossierBody) {
                dossierBody.innerHTML = `
                    <div class="stage-status-panel">
                        <span class="kicker-line">${options.barcode ? 'Unlisted Barcode' : 'Notice'}</span>
                        <h2 class="status-title">${escapeHTML(title)}</h2>
                        <p class="status-copy">${escapeHTML(message)}</p>
                        <div class="status-actions">
                            ${primaryAddBtn}
                            <button type="button" class="${options.barcode ? 'btn-secondary' : 'btn-primary'}" id="stageScanRetryBtn">Open Camera Scanner</button>
                            <button type="button" class="btn-ghost" id="stageResetGuideBtn">Back to Field Guide</button>
                        </div>
                    </div>
                `;
            }

            document.getElementById('stageScanRetryBtn')?.addEventListener('click', openCameraModalAndScan);
            document.getElementById('stageResetGuideBtn')?.addEventListener('click', resetStageToFieldGuide);
            if (options.barcode) {
                document.getElementById('stageAddProductBtn')?.addEventListener('click', () => {
                    renderAddProductOnStage(options.barcode);
                });
            }
        });

        scrollStageIntoViewOnMobile();
    };

    // --- Hero Result Dossier Renderer ---
    const renderDossierReport = (analysisData, productMeta = null) => {
        motion.stopStatusRotator();
        const score = typeof analysisData.score === 'number'
            ? analysisData.score
            : Math.round(Number(analysisData.healthScore || 5) * 10);
        const verdict = analysisData.verdict || analysisData.healthsum || 'No summary provided.';
        const whyForYou = analysisData.why_for_you || '';
        const conflicts = Array.isArray(analysisData.conflicts) ? analysisData.conflicts : [];
        const concerns = (Array.isArray(analysisData.concerns) ? analysisData.concerns : (analysisData.issuesList || [])).filter(Boolean);
        const benefits = (Array.isArray(analysisData.benefits) ? analysisData.benefits : (analysisData.benefitsList || [])).filter(Boolean);
        const ingredients = (Array.isArray(analysisData.ingredients_list) ? analysisData.ingredients_list : (analysisData.ingredientsList || [])).filter(Boolean);
        const breakdown = Array.isArray(analysisData.score_breakdown) ? analysisData.score_breakdown : [];
        const quantityGauges = Array.isArray(analysisData.quantity_gauges) ? analysisData.quantity_gauges : [];
        const aiUnavailable = Boolean(analysisData.ai_unavailable);

        let tierClass = 'tier-low';
        let tierWord = 'Avoid · Conflict';
        if (score >= 70) {
            tierClass = 'tier-good';
            tierWord = 'Everyday Pick';
        } else if (score >= 45) {
            tierClass = 'tier-mid';
            tierWord = 'Occasional Use';
        }

        if (dossierHeaderLabel) {
            dossierHeaderLabel.textContent = productMeta?.barcode
                ? `Inspection Dossier · ${productMeta.barcode}`
                : 'Inspection Dossier · Label Photo';
        }
        const activeRulesCount = countProfileRules(loadProfile());
        if (dossierMetaRight) {
            dossierMetaRight.textContent = activeRulesCount > 0
                ? `Profile Active (${activeRulesCount} rule${activeRulesCount === 1 ? '' : 's'})`
                : 'General Baseline';
        }

        // Identity & Verification Stamp
        let identityHTML = '';
        if (productMeta) {
            const isCommunityUnverified = productMeta.source === 'user' && !productMeta.verified;
            const stampHTML = isCommunityUnverified
                ? `<span class="stamp-tag unverified" title="Submitted by a user and not yet verified against physical packaging">Community Added · Unverified</span>`
                : `<span class="stamp-tag verified">Open Food Facts · Verified</span>`;

            const subParts = [];
            if (productMeta.brand) subParts.push(escapeHTML(productMeta.brand));
            if (productMeta.barcode) subParts.push(`EAN ${escapeHTML(productMeta.barcode)}`);

            identityHTML = `
                <header class="result-identity">
                    <div>
                        <h2 class="result-product-name">${escapeHTML(productMeta.name || 'Scanned Product')}</h2>
                        <p class="result-product-sub">${subParts.join(' · ')}</p>
                    </div>
                    ${stampHTML}
                </header>
            `;
        } else {
            identityHTML = `
                <header class="result-identity">
                    <div>
                        <h2 class="result-product-name">Photographed Label Analysis</h2>
                        <p class="result-product-sub">Extracted directly from uploaded package image</p>
                    </div>
                    <span class="stamp-tag verified">Direct Label OCR</span>
                </header>
            `;
        }

        // 1. LOUDEST & FIRST: Profile Conflicts
        let conflictsHTML = '';
        if (conflicts.length > 0) {
            const hasHard = conflicts.some(c => c.severity !== 'trace');
            const bannerClass = hasHard ? 'conflict-banner' : 'conflict-banner trace-level';
            const bannerTitle = hasHard
                ? `Profile Conflict Detected (${conflicts.length})`
                : `Cross-Contamination / Trace Warning (${conflicts.length})`;
            const capLabel = analysisData.score_cap_reason ? escapeHTML(analysisData.score_cap_reason) : '';

            const items = conflicts.map(c => `
                <li>
                    <strong>${escapeHTML(c.rule || c.category || 'Restriction')}:</strong>
                    ${escapeHTML(c.message || '')}
                </li>
            `).join('');

            conflictsHTML = `
                <section class="${bannerClass}" role="alert">
                    <div class="conflict-banner-head">
                        <span>${bannerTitle}</span>
                        ${capLabel ? `<span class="conflict-cap-pill">Score Capped</span>` : ''}
                    </div>
                    <ul class="conflict-list">${items}</ul>
                </section>
            `;
        }

        // Offline AI Fallback Notice
        const offlineNoticeHTML = aiUnavailable
            ? `<div class="rules-fallback-notice" role="status">
                 <strong>AI Analysis Unavailable:</strong> Scored using deterministic ingredient, additive, and allergen rules only.
               </div>`
            : '';

        // 2. Score Monolith + Plain-English Verdict
        const rationaleHTML = whyForYou
            ? `<div class="personal-rationale">
                 <strong>For your profile:</strong> ${formatProse(whyForYou)}
               </div>`
            : '';

        // 3. Concerns & Benefits Columns
        const concernsListHTML = concerns.length > 0
            ? concerns.map(item => `
                <li class="finding-item">
                    <span class="finding-marker concern" aria-hidden="true">!</span>
                    <span>${escapeHTML(item)}</span>
                </li>
              `).join('')
            : `<li class="finding-item">
                 <span class="finding-marker benefit" aria-hidden="true">OK</span>
                 <span>No major red-flag additives, allergens, or hidden sugars stood out.</span>
               </li>`;

        const benefitsListHTML = benefits.length > 0
            ? benefits.map(item => `
                <li class="finding-item">
                    <span class="finding-marker benefit" aria-hidden="true">+</span>
                    <span>${escapeHTML(item)}</span>
                </li>
              `).join('')
            : `<li class="finding-item" style="color:var(--graphite);">
                 <span>No notable whole-food or nutrient benefits stood out on this panel.</span>
               </li>`;

        // 3.5 Ingredient & Nutrient Quantity vs. Safe Limit Progress Bars
        let quantityGaugesHTML = '';
        if (quantityGauges.length > 0) {
            const gaugeCardsHTML = quantityGauges.map((g) => {
                const amt = Math.max(0, Number(g.amount) || 0);
                const lim = Math.max(0.1, Number(g.safe_limit) || 10);
                const scaleMax = Math.max(amt * 1.15, lim * 1.45, Number(g.scale_max) || 1);
                const fillRatio = Math.min(1, amt / scaleMax);
                const safePct = Math.max(8, Math.min(92, (lim / scaleMax) * 100));
                const unit = g.unit || 'g';
                const kind = g.kind === 'good' ? 'good' : 'limit';

                let stateCls = 'is-ok';
                if (kind === 'limit') {
                    if (amt > lim * 1.05) stateCls = 'is-over';
                    else if (amt >= lim * 0.8) stateCls = 'is-warn';
                } else {
                    stateCls = amt >= lim ? 'is-ok' : 'is-warn';
                }

                const limitPrefix = kind === 'good' ? 'TARGET ≥' : 'SAFE ≤';
                const estTag = g.estimated
                    ? `<span class="q-est-tag" title="Estimated from ingredient ranking on label">Est.</span>`
                    : `<span class="q-est-tag" style="background:#D3F9E2;color:#0E693E;">Label</span>`;

                return `
                    <div class="q-gauge-card" data-fill-ratio="${fillRatio.toFixed(4)}" data-amount="${amt}" title="Click or hover to inspect ${escapeHTML(g.name)}">
                        <div class="q-gauge-top">
                            <div class="q-gauge-title-wrap">
                                <span class="q-gauge-name">${escapeHTML(g.name)}</span>
                                ${estTag}
                            </div>
                            <div class="q-gauge-numbers">
                                <span class="q-food-pill ${stateCls}">
                                    THIS FOOD: <span class="q-live-amount">${escapeHTML(amt)}</span>${escapeHTML(unit)}
                                </span>
                                <span class="q-limit-pill">${limitPrefix} ${escapeHTML(lim)}${escapeHTML(unit)}</span>
                            </div>
                        </div>

                        <div class="q-track-stage">
                            <div class="q-safe-marker" style="left:${safePct.toFixed(1)}%;">
                                <span class="q-safe-flag">${limitPrefix} ${escapeHTML(lim)}${escapeHTML(unit)}</span>
                                <span class="q-safe-line"></span>
                            </div>
                            <div class="q-track-outer">
                                ${kind === 'limit' ? `<div class="q-safe-zone-bg" style="width:${safePct.toFixed(1)}%;"></div>` : ''}
                                <div class="q-bar-fill ${stateCls}" style="transform:scaleX(${fillRatio.toFixed(4)});"></div>
                            </div>
                        </div>

                        <div class="q-gauge-foot">
                            <span class="q-status-verdict ${stateCls}">${escapeHTML(g.status_label || '')}</span>
                            ${g.note ? `<span class="q-note-text">${escapeHTML(g.note)}</span>` : ''}
                        </div>
                    </div>
                `;
            }).join('');

            quantityGaugesHTML = `
                <section class="quantity-gauges-section" aria-label="Ingredient and nutrient quantities compared to safe limits">
                    <div class="quantity-gauges-head">
                        <h3>Ingredient &amp; Nutrient Quantities vs. Safe Limit</h3>
                        <div class="quantity-legend" aria-hidden="true">
                            <span><span class="legend-swatch sw-safe"></span>Within Safe Limit</span>
                            <span><span class="legend-swatch sw-over"></span>Over Safe Limit</span>
                            <span><span class="legend-pin-icon"></span>Safe Limit Pin</span>
                        </div>
                    </div>
                    <div class="quantity-gauges-grid">
                        ${gaugeCardsHTML}
                    </div>
                </section>
            `;
        }

        // 4. Score Breakdown Ledger
        let ledgerHTML = '';
        if (breakdown.length > 0) {
            const rows = breakdown.map((item, idx) => {
                const imp = Number(item.impact) || 0;
                const isBase = idx === 0 && imp > 0 && /base|start|quality/i.test(item.label || '');
                const cls = isBase ? 'base' : (imp >= 0 ? 'pos' : 'neg');
                const disp = isBase ? `${imp}` : (imp > 0 ? `+${imp}` : `${imp}`);
                return `
                    <tr>
                        <td>
                            <span class="ledger-factor">${escapeHTML(item.label)}</span>
                            ${item.note ? `<span class="ledger-note">${escapeHTML(item.note)}</span>` : ''}
                        </td>
                        <td class="ledger-delta ${cls}"><span class="delta-pill">${escapeHTML(disp)}</span></td>
                    </tr>
                `;
            }).join('');

            ledgerHTML = `
                <section class="ledger-section result-stagger-item" style="--result-i:2;" aria-label="Score breakdown">
                    <h3>Score Breakdown</h3>
                    <table class="ledger-table">
                        <tbody>${rows}</tbody>
                    </table>
                </section>
            `;
        }

        // 5. Full Ingredients Disclosure (compositor-safe grid-template-rows wrapper)
        const ingredientsJoined = ingredients.length > 0
            ? ingredients.map(i => escapeHTML(i)).join(' · ')
            : 'No individual ingredients parsed.';

        const initialScale = Math.max(0.04, Math.min(1, score / 100));

        motion.transitionStage(dossierBody, () => {
            dossierBody.innerHTML = `
                <article class="result-dossier">
                    ${identityHTML}
                    ${conflictsHTML}
                    ${offlineNoticeHTML}

                    <div class="score-verdict-grid">
                        <div class="score-monolith tilt-surface" data-tilt-max="4" aria-label="Health score ${escapeHTML(score)} out of 100">
                            <div class="score-confetti-burst" id="scoreConfettiBurst" aria-hidden="true"></div>
                            <span class="score-caption">Dossier Score</span>

                            <div class="score-ring-wrap">
                                <svg class="score-ring-svg" viewBox="0 0 128 128" aria-hidden="true">
                                    <circle class="score-ring-track" cx="64" cy="64" r="54"></circle>
                                    <circle class="score-ring-progress ${tierClass}" id="liveScoreRingProgress" cx="64" cy="64" r="54"></circle>
                                </svg>
                                <div class="score-numeral-row">
                                    <span class="score-numeral ${tierClass}" id="liveScoreNumeral">${escapeHTML(score)}</span>
                                    <span class="score-denom">/ 100</span>
                                </div>
                            </div>

                            <div class="score-band-bar" aria-hidden="true">
                                <div class="score-band-fill ${tierClass}" id="liveScoreBarFill" style="transform:scaleX(${initialScale});"></div>
                            </div>
                            <div class="score-scale-ticks" aria-hidden="true"><span>0</span><span>50</span><span>100</span></div>
                            <span class="score-tier-word ${tierClass} stamp-animate">${tierWord}</span>
                        </div>

                        <div class="verdict-column result-stagger-item" style="--result-i:0;">
                            <span class="verdict-heading">Plain-English Verdict</span>
                            <p class="verdict-prose">${formatProse(verdict)}</p>
                            ${rationaleHTML}
                        </div>
                    </div>

                    ${quantityGaugesHTML}

                    <div class="findings-columns result-stagger-item" style="--result-i:1;">
                        <section class="finding-group" aria-label="Concerns">
                            <h3>Concerns (${concerns.length})</h3>
                            <ul class="finding-list">${concernsListHTML}</ul>
                        </section>
                        <section class="finding-group" aria-label="Benefits">
                            <h3>Benefits (${benefits.length})</h3>
                            <ul class="finding-list">${benefitsListHTML}</ul>
                        </section>
                    </div>

                    ${ledgerHTML}

                    <details class="ingredients-disclosure js-smooth-disclosure result-stagger-item" style="--result-i:3;">
                        <summary>
                            <span>Parsed Ingredients List (${ingredients.length})</span>
                            <span class="disclosure-trigger-icon" aria-hidden="true">+</span>
                        </summary>
                        <div class="disclosure-grid">
                            <div class="disclosure-inner">
                                <div class="ingredients-inline-text">${ingredientsJoined}</div>
                            </div>
                        </div>
                    </details>

                    <p class="dossier-disclaimer result-stagger-item" style="--result-i:4;">
                        <strong>Not medical advice:</strong> DecodeFood interprets crowdsourced and OCR label text, which can be outdated or incomplete. If you have a food allergy or medical restriction, <strong>always read the physical packaging</strong> before eating.
                    </p>

                    <div class="result-footer-actions result-stagger-item" style="--result-i:5;">
                        <button type="button" class="btn-primary" id="resultScanNextBtn">Scan Another Product</button>
                        <button type="button" class="btn-secondary" id="resultEditPrefsBtn">Adjust Dietary Profile</button>
                    </div>
                </article>
            `;

            const numeralEl = document.getElementById('liveScoreNumeral');
            const barFillEl = document.getElementById('liveScoreBarFill');
            const ringEl    = document.getElementById('liveScoreRingProgress');
            const burstEl   = document.getElementById('scoreConfettiBurst');
            motion.animateScoreMonolith(numeralEl, barFillEl, score, ringEl, burstEl, dossierBody);
            motion.enhanceDisclosures(dossierBody);
            motion.initInteractiveTilt(dossierBody);

            document.getElementById('resultScanNextBtn')?.addEventListener('click', openCameraModalAndScan);
            document.getElementById('resultEditPrefsBtn')?.addEventListener('click', handleOpenPrefs);
        });

        scrollStageIntoViewOnMobile();
    };

    // --- Add Missing Product View (Unified on Dossier Stage) ---
    const validateUploadFile = (file) => {
        if (!file.type || !file.type.startsWith('image/')) {
            return 'Please select an image file (JPEG, PNG, or WebP).';
        }
        if (file.size > MAX_UPLOAD_BYTES) {
            return 'Image exceeds the 5 MB limit. Please choose a smaller photo.';
        }
        return null;
    };

    const renderAddProductOnStage = (barcode) => {
        motion.stopStatusRotator();
        motion.transitionStage(dossierBody, () => {
            if (dossierHeaderLabel) dossierHeaderLabel.textContent = `New Community Entry · ${barcode}`;
            if (dossierMetaRight) dossierMetaRight.textContent = 'Community · Unverified';

            dossierBody.innerHTML = `
                <div class="result-dossier">
                    <header class="result-identity">
                        <div>
                            <h2 class="result-product-name">Add Missing Product</h2>
                            <p class="result-product-sub">Barcode ${escapeHTML(barcode)} · Saved for future lookups</p>
                        </div>
                        <span class="stamp-tag unverified">Community Added · Unverified</span>
                    </header>

                    <form class="dossier-form" id="addProductForm" novalidate>
                        <div class="form-alert" id="addFormError" role="alert"></div>

                        <div class="form-grid-2">
                            <div class="field-block">
                                <label for="prodNameInput">Product Name *</label>
                                <input type="text" id="prodNameInput" class="text-input" maxlength="160" placeholder="e.g. Masala Oats" required>
                            </div>
                            <div class="field-block">
                                <label for="prodBrandInput">Brand</label>
                                <input type="text" id="prodBrandInput" class="text-input" maxlength="120" placeholder="e.g. Saffola">
                            </div>
                        </div>

                        <div class="ocr-strip">
                            <span class="ocr-strip-text" id="ocrStatusText">Have the package handy? Extract the ingredients text from a photo, then review below.</span>
                            <input type="file" id="ocrPhotoInput" accept="image/*" capture="environment" hidden>
                            <label for="ocrPhotoInput" class="ocr-trigger-btn" role="button" tabindex="0" id="ocrTriggerLabel">Extract from Photo</label>
                        </div>

                        <div class="field-block">
                            <label for="prodIngredientsInput">
                                Ingredients Text *
                                <span class="field-hint">(Review &amp; edit extracted text before saving)</span>
                            </label>
                            <textarea id="prodIngredientsInput" class="text-area" maxlength="5000" placeholder="Wholegrain oats (70%), maltodextrin, iodised salt, hydrolysed peanut protein..." required></textarea>
                        </div>

                        <div class="field-block">
                            <label for="prodAllergensInput">
                                Allergens &amp; "May Contain" Statement
                                <span class="field-hint">(Optional)</span>
                            </label>
                            <input type="text" id="prodAllergensInput" class="text-input" maxlength="500" placeholder="e.g. Contains Oats, Peanuts. May contain traces of Soy.">
                        </div>

                        <details class="nutrition-disclosure js-smooth-disclosure">
                            <summary style="justify-content:space-between;">
                                <span>Optional: Nutrition Facts per 100g</span>
                                <span class="disclosure-trigger-icon" aria-hidden="true">+</span>
                            </summary>
                            <div class="disclosure-grid">
                                <div class="disclosure-inner">
                                    <div class="nutrition-4col">
                                        <div class="field-block">
                                            <label for="nutKcal">Energy (kcal)</label>
                                            <input type="number" id="nutKcal" class="text-input" min="0" max="1000" step="0.1" placeholder="kcal">
                                        </div>
                                        <div class="field-block">
                                            <label for="nutSugars">Sugars (g)</label>
                                            <input type="number" id="nutSugars" class="text-input" min="0" max="100" step="0.1" placeholder="g">
                                        </div>
                                        <div class="field-block">
                                            <label for="nutProtein">Protein (g)</label>
                                            <input type="number" id="nutProtein" class="text-input" min="0" max="100" step="0.1" placeholder="g">
                                        </div>
                                        <div class="field-block">
                                            <label for="nutSalt">Salt (g)</label>
                                            <input type="number" id="nutSalt" class="text-input" min="0" max="100" step="0.01" placeholder="g">
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </details>

                        <div class="result-footer-actions" style="margin-top:var(--sp-2);">
                            <button type="submit" class="btn-primary" id="saveProductBtn">Save &amp; Score Product</button>
                            <button type="button" class="btn-secondary" id="cancelAddProductBtn">Cancel</button>
                        </div>
                    </form>
                </div>
            `;

            motion.enhanceDisclosures(dossierBody);

            makeLabelKeyboardAccessible('ocrTriggerLabel', 'ocrPhotoInput');

        const form           = document.getElementById('addProductForm');
        const errorBox       = document.getElementById('addFormError');
        const ocrInput       = document.getElementById('ocrPhotoInput');
        const ocrStatusText  = document.getElementById('ocrStatusText');
        const ocrTriggerLbl  = document.getElementById('ocrTriggerLabel');
        const ingredientsBox = document.getElementById('prodIngredientsInput');
        const allergensBox   = document.getElementById('prodAllergensInput');
        const saveBtn        = document.getElementById('saveProductBtn');

        const showFormError = (msg) => {
            errorBox.textContent = msg;
            errorBox.classList.add('visible');
        };
        const clearFormError = () => {
            errorBox.textContent = '';
            errorBox.classList.remove('visible');
        };

        ocrInput?.addEventListener('change', async (e) => {
            const file = e.target.files[0];
            if (!file) return;
            clearFormError();

            const fileErr = validateUploadFile(file);
            if (fileErr) {
                showFormError(fileErr);
                ocrInput.value = '';
                return;
            }

            ocrStatusText.textContent = 'Extracting verbatim text from label photo...';
            ocrTriggerLbl.style.pointerEvents = 'none';
            ocrTriggerLbl.style.opacity = '0.55';

            try {
                const fd = new FormData();
                fd.append('image', file);
                const res = await fetch(BACKEND_OCR_API, { method: 'POST', body: fd });
                const body = await res.json().catch(() => ({}));
                if (!res.ok) {
                    throw new Error(body.detail || 'Could not extract text from image.');
                }
                ingredientsBox.value = body.ingredients_text || '';
                if (body.allergens && !allergensBox.value.trim()) {
                    allergensBox.value = body.allergens;
                }
                ocrStatusText.textContent = 'Text extracted. Please verify spelling and allergens below before saving.';
                ingredientsBox.focus();
            } catch (err) {
                showFormError(err.message || 'Photo OCR failed. You can type the ingredients list directly.');
                ocrStatusText.textContent = 'Extraction failed — try a sharper photo or type manually.';
            } finally {
                ocrTriggerLbl.style.pointerEvents = 'auto';
                ocrTriggerLbl.style.opacity = '1';
                ocrInput.value = '';
            }
        });

        document.getElementById('cancelAddProductBtn')?.addEventListener('click', resetStageToFieldGuide);

        form?.addEventListener('submit', async (e) => {
            e.preventDefault();
            clearFormError();

            const name            = document.getElementById('prodNameInput').value.trim();
            const brand           = document.getElementById('prodBrandInput').value.trim();
            const ingredientsText = ingredientsBox.value.trim();
            const allergens       = allergensBox.value.trim();

            if (!name) {
                showFormError('Product name is required.');
                document.getElementById('prodNameInput').focus();
                return;
            }
            if (ingredientsText.length < 3) {
                showFormError('Please enter or extract the ingredients list.');
                ingredientsBox.focus();
                return;
            }

            const parseOptFloat = (id) => {
                const raw = document.getElementById(id).value.trim();
                if (!raw) return undefined;
                const num = Number(raw);
                return Number.isFinite(num) && num >= 0 ? num : undefined;
            };

            const nutrition = {
                energy_kcal_100g: parseOptFloat('nutKcal'),
                sugars_100g:      parseOptFloat('nutSugars'),
                proteins_100g:    parseOptFloat('nutProtein'),
                salt_100g:        parseOptFloat('nutSalt'),
            };
            const hasNutrition = Object.values(nutrition).some(v => v !== undefined);

            saveBtn.disabled = true;
            saveBtn.textContent = 'Saving...';

            try {
                const saveRes = await fetch(BACKEND_PRODUCTS, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        barcode,
                        name,
                        brand,
                        ingredients_text: ingredientsText,
                        allergens,
                        nutrition: hasNutrition ? nutrition : null,
                    }),
                });
                const saveBody = await saveRes.json().catch(() => ({}));
                if (!saveRes.ok) {
                    const detail = typeof saveBody.detail === 'string'
                        ? saveBody.detail
                        : 'Could not save product. Please check your inputs.';
                    throw new Error(detail);
                }

                await analyzeProductRecord(saveBody.product);
            } catch (err) {
                saveBtn.disabled = false;
                saveBtn.textContent = 'Save & Score Product';
                showFormError(err.message || 'Failed to save product.');
            }
        });

        document.getElementById('prodNameInput')?.focus();
        });

        scrollStageIntoViewOnMobile();
    };

    // --- Backend Analysis & Lookup Calls ---
    const analyzeProductRecord = async (product, opts = {}) => {
        lastInspectedProduct = product;
        if (!opts.stayInJournal) {
            closeStorybookProfile(true);
            renderStageLoading(['Reading ingredients', 'Checking dietary rules', 'Scoring for your diet']);
        }

        const aiRes = await fetch(BACKEND_TEXT_API, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                ingredients: product.ingredients_text,
                allergens: product.allergens || '',
                nutrition: product.nutrition || null,
                profile: loadProfile(),
            }),
        });

        if (!aiRes.ok) {
            throw new Error(`Analysis service returned status ${aiRes.status}`);
        }

        const aiData = await aiRes.json();
        renderDossierReport(aiData, product);
    };

    const handleBarcodeLookupAndAnalyze = async (rawBarcode) => {
        closeStorybookProfile(true);
        const cleanBarcode = String(rawBarcode || '').trim();
        if (!/^\d{6,18}$/.test(cleanBarcode)) {
            renderStageError(
                'Invalid Barcode Digits',
                'Enter or scan a standard 6 to 18 digit food package barcode (EAN-13, EAN-8, or UPC-A).'
            );
            return;
        }

        if (!navigator.onLine) {
            renderStageError(
                'Offline — Cannot Reach Database',
                'Reconnect to the internet to look up barcode ' + cleanBarcode + '.'
            );
            return;
        }

        renderStageLoading(['Looking up product', 'Reading ingredients', 'Scoring for your diet']);

        try {
            const lookupRes = await fetch(`${BACKEND_PRODUCTS}/${encodeURIComponent(cleanBarcode)}`);
            if (lookupRes.status === 404) {
                renderStageError(
                    'Product Not Found in Database',
                    `Barcode ${cleanBarcode} isn't in our database or Open Food Facts yet. Add it once—by typing or photographing the label—and future scans will find it immediately.`,
                    { barcode: cleanBarcode }
                );
                return;
            }
            if (!lookupRes.ok) {
                throw new Error(`Lookup error (${lookupRes.status})`);
            }

            const lookupData = await lookupRes.json();
            await analyzeProductRecord(lookupData.product);
        } catch (err) {
            console.error(err);
            renderStageError(
                'Server Unreachable',
                'Could not reach the DecodeFood backend. Verify your connection (or confirm the backend server is running) and try again.'
            );
        }
    };

    // --- Label Photo Direct Analysis ---
    const imageInput = document.getElementById('imageInput');
    imageInput?.addEventListener('change', async (event) => {
        const file = event.target.files[0];
        if (!file) return;

        const fileErr = validateUploadFile(file);
        if (fileErr) {
            renderStageError('Unsupported Image File', fileErr);
            imageInput.value = '';
            return;
        }

        lastInspectedProduct = null;
        renderStageLoading(['Reading ingredients', 'Checking dietary rules', 'Scoring for your diet']);

        try {
            const formData = new FormData();
            formData.append('image', file);
            formData.append('profile', JSON.stringify(loadProfile()));

            const response = await fetch(BACKEND_IMAGE_API, { method: 'POST', body: formData });
            if (!response.ok) {
                const errBody = await response.json().catch(() => ({}));
                throw new Error(errBody.detail || `Server error (${response.status})`);
            }

            const data = await response.json();
            renderDossierReport(data, null);
        } catch (err) {
            console.error(err);
            renderStageError(
                'Could Not Read Label Photo',
                err.message || 'Make sure the ingredients text is well-lit and in focus, then try again.'
            );
        } finally {
            imageInput.value = '';
        }
    });

    // --- Inline Barcode Form on Left Rail ---
    const railBarcodeForm  = document.getElementById('railBarcodeForm');
    const railBarcodeInput = document.getElementById('railBarcodeInput');
    railBarcodeForm?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const code = railBarcodeInput.value.trim();
        if (!code) {
            railBarcodeInput.focus();
            return;
        }
        railBarcodeInput.value = '';
        await handleBarcodeLookupAndAnalyze(code);
    });

    // --- Camera Barcode Scanner Modal ---
    const scannerModal       = document.getElementById('scannerModal');
    const cameraViewport     = document.getElementById('cameraViewport');
    const openScannerBtn     = document.getElementById('openScannerBtn');
    const closeScannerBtn    = document.getElementById('closeScannerBtn');
    const scannerStatus      = document.getElementById('scannerStatus');
    const manualBarcodeForm  = document.getElementById('manualBarcodeForm');
    const manualBarcodeInput = document.getElementById('manualBarcodeInput');

    let html5QrCode = null;
    let isConfirmingScan = false;

    const resetViewportMotionClasses = () => {
        cameraViewport?.classList.remove('is-awaiting', 'is-scanning', 'is-locked');
    };

    const stopCameraSafely = async () => {
        resetViewportMotionClasses();
        if (html5QrCode && html5QrCode.isScanning) {
            try {
                await html5QrCode.stop();
            } catch (err) {
                console.warn('Camera stop warning:', err);
            }
        }
    };

    const closeCameraModal = async () => {
        isConfirmingScan = false;
        await stopCameraSafely();
        closeOverlayModal(scannerModal);
    };

    const openCameraModalAndScan = async () => {
        isConfirmingScan = false;
        await stopCameraSafely();
        openOverlayModal(scannerModal, '#closeScannerBtn');
        cameraViewport?.classList.add('is-awaiting');
        if (scannerStatus) scannerStatus.textContent = 'Requesting camera permission...';

        if (typeof Html5Qrcode === 'undefined') {
            resetViewportMotionClasses();
            if (scannerStatus) scannerStatus.textContent = 'Scanner library unavailable — enter barcode digits below.';
            return;
        }

        if (!html5QrCode) {
            html5QrCode = new Html5Qrcode('reader');
        }

        html5QrCode.start(
            { facingMode: 'environment' },
            {
                fps: 10,
                qrbox: () => {
                    const boxWidth = Math.min(280, Math.floor(window.innerWidth * 0.72));
                    return { width: boxWidth, height: 130 };
                },
            },
            async (decodedText) => {
                if (isConfirmingScan) return;
                isConfirmingScan = true;

                // Tactile barcode read confirmation: vibrate + bracket lock-in + subtle flash
                if (typeof navigator.vibrate === 'function') {
                    try { navigator.vibrate(35); } catch { /* ignore unsupported */ }
                }
                cameraViewport?.classList.remove('is-awaiting', 'is-scanning');
                cameraViewport?.classList.add('is-locked');
                if (scannerStatus) scannerStatus.textContent = `Barcode read · ${decodedText}`;

                const confirmDelay = motion.prefersReducedMotion() ? 0 : 190;
                await new Promise((resolve) => setTimeout(resolve, confirmDelay));
                await closeCameraModal();
                await handleBarcodeLookupAndAnalyze(decodedText);
            },
            () => {
                if (!isConfirmingScan) {
                    cameraViewport?.classList.remove('is-awaiting');
                    cameraViewport?.classList.add('is-scanning');
                    if (scannerStatus) scannerStatus.textContent = 'Align barcode within corner brackets';
                }
            }
        ).catch((err) => {
            console.warn('Camera start error:', err);
            resetViewportMotionClasses();
            if (scannerStatus) {
                scannerStatus.textContent = 'Camera blocked or unavailable — type digits below';
            }
            manualBarcodeInput?.focus();
        });
    };

    openScannerBtn?.addEventListener('click', openCameraModalAndScan);
    closeScannerBtn?.addEventListener('click', closeCameraModal);
    scannerModal?.addEventListener('click', (e) => {
        if (e.target === scannerModal) closeCameraModal();
    });

    manualBarcodeForm?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const code = manualBarcodeInput.value.trim();
        if (!code) return;
        manualBarcodeInput.value = '';
        await closeCameraModal();
        await handleBarcodeLookupAndAnalyze(code);
    });

    // Global Escape handler for active dialogs
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            if (scannerModal?.classList.contains('open')) {
                closeCameraModal();
            } else if (prefsModal?.classList.contains('open')) {
                closeOverlayModal(prefsModal);
            }
        }
    });
});
