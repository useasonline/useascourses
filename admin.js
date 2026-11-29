/**
 * useas - Admin Portal Application Script (admin.js)
 * Complete Admin Authentication, Profile/Photo/Password Editor, Course CRUD, Lesson Manager, & Student List.
 */

document.addEventListener('DOMContentLoaded', () => {
    // Admin Auth Gate Elements
    const adminLoginGate = document.getElementById('adminLoginGate');
    const adminLoginForm = document.getElementById('adminLoginForm');
    const adminLoginEmailInput = document.getElementById('adminLoginEmailInput');
    const adminLoginPasswordInput = document.getElementById('adminLoginPasswordInput');
    const adminLoginError = document.getElementById('adminLoginError');
    const adminMainContent = document.getElementById('adminMainContent');
    const adminLogoutBtn = document.getElementById('adminLogoutBtn');

    // Admin Profile & Settings Elements
    const openAdminSettingsBtn = document.getElementById('openAdminSettingsBtn');
    const adminSettingsModal = document.getElementById('adminSettingsModal');
    const closeAdminSettingsBtn = document.getElementById('closeAdminSettingsBtn');
    const cancelAdminSettingsBtn = document.getElementById('cancelAdminSettingsBtn');
    const adminSettingsForm = document.getElementById('adminSettingsForm');
    const adminEmailSettingInput = document.getElementById('adminEmailSettingInput');
    const adminNameSettingInput = document.getElementById('adminNameSettingInput');
    const adminNewPasswordInput = document.getElementById('adminNewPasswordInput');
    const adminConfirmPasswordInput = document.getElementById('adminConfirmPasswordInput');
    const adminPhotoFileInput = document.getElementById('adminPhotoFileInput');
    const adminPhotoUrlInput = document.getElementById('adminPhotoUrlInput');
    const removeAdminPhotoBtn = document.getElementById('removeAdminPhotoBtn');

    // Dashboard Stats Elements
    const statTotalCourses = document.getElementById('statTotalCourses');
    const statTotalLessons = document.getElementById('statTotalLessons');
    const statTotalCategories = document.getElementById('statTotalCategories');
    const statTotalRegistrations = document.getElementById('statTotalRegistrations');
    const statActiveSessions = document.getElementById('statActiveSessions');
    const adminCoursesTableBody = document.getElementById('adminCoursesTableBody');
    const adminRegistrationsTableBody = document.getElementById('adminRegistrationsTableBody');
    const adminRegSearchInput = document.getElementById('adminRegSearchInput');
    const adminSessionsTableBody = document.getElementById('adminSessionsTableBody');
    const adminSessionSearchInput = document.getElementById('adminSessionSearchInput');

    // Buttons & View Switcher Tabs
    const openAddCourseBtn = document.getElementById('openAddCourseBtn');
    const resetDemoBtn = document.getElementById('resetDemoBtn');
    const directSyncBadge = document.getElementById('directSyncBadge');
    const tabMasterControlBtn = document.getElementById('tabMasterControlBtn');
    const tabAllCoursesBtn = document.getElementById('tabAllCoursesBtn');
    const tabRegistrationsBtn = document.getElementById('tabRegistrationsBtn');
    const tabSessionsBtn = document.getElementById('tabSessionsBtn');
    const adminOverviewSection = document.getElementById('adminOverviewSection');
    const adminCoursesSection = document.getElementById('adminCoursesSection');
    const adminRegistrationsSection = document.getElementById('adminRegistrationsSection');
    const adminSessionsSection = document.getElementById('adminSessionsSection');
    const tabCoursesCount = document.getElementById('tabCoursesCount');
    const tabRegistrationsCount = document.getElementById('tabRegistrationsCount');
    const tabSessionsCount = document.getElementById('tabSessionsCount');

    // Course Modal Elements
    const courseModal = document.getElementById('courseModal');
    const courseModalTitle = document.getElementById('courseModalTitle');
    const closeCourseModalBtn = document.getElementById('closeCourseModalBtn');
    const cancelCourseBtn = document.getElementById('cancelCourseBtn');
    const courseForm = document.getElementById('courseForm');
    const courseIdInput = document.getElementById('courseIdInput');
    const courseTitleInput = document.getElementById('courseTitleInput');
    const courseCategoryInput = document.getElementById('courseCategoryInput');
    const courseLevelInput = document.getElementById('courseLevelInput');
    const courseThumbInput = document.getElementById('courseThumbInput');
    const courseDescInput = document.getElementById('courseDescInput');
    const courseIsTopInput = document.getElementById('courseIsTopInput');
    const courseIsScrollingInput = document.getElementById('courseIsScrollingInput');
    const courseIsPublishedInput = document.getElementById('courseIsPublishedInput');

    // Admin Abhyas Lookup Elements
    const adminAbhyasLookupForm = document.getElementById('adminAbhyasLookupForm');
    const adminAbhyasSucInput = document.getElementById('adminAbhyasSucInput');
    const adminAbhyasFetchBtn = document.getElementById('adminAbhyasFetchBtn');
    const adminAbhyasErrorBox = document.getElementById('adminAbhyasErrorBox');
    const adminAbhyasResultCard = document.getElementById('adminAbhyasResultCard');
    const adminAbhyasName = document.getElementById('adminAbhyasName');
    const adminAbhyasSuc = document.getElementById('adminAbhyasSuc');
    const adminAbhyasEmail = document.getElementById('adminAbhyasEmail');
    const adminAbhyasGroup = document.getElementById('adminAbhyasGroup');

    // Lessons Modal Elements
    const lessonsModal = document.getElementById('lessonsModal');
    const manageCourseTitle = document.getElementById('manageCourseTitle');
    const manageCourseCategory = document.getElementById('manageCourseCategory');
    const closeLessonsModalBtn = document.getElementById('closeLessonsModalBtn');
    const lessonForm = document.getElementById('lessonForm');
    const lessonIdInput = document.getElementById('lessonIdInput');
    const lessonTitleInput = document.getElementById('lessonTitleInput');
    const lessonUrlInput = document.getElementById('lessonUrlInput');
    const lessonDurationInput = document.getElementById('lessonDurationInput');
    const lessonDescInput = document.getElementById('lessonDescInput');
    const previewBtn = document.getElementById('previewBtn');
    const videoPreviewWrap = document.getElementById('videoPreviewWrap');
    const previewIframe = document.getElementById('previewIframe');
    const lessonsTableContainer = document.getElementById('lessonsTableContainer');

    // Toast Container
    const toastContainer = document.getElementById('toastContainer');

    // State
    let activeManagingCourseId = null;
    let regSearchQuery = '';
    let sessionSearchQuery = '';
    let activeAdminTab = 'overview';
    let tempAdminPhotoData = '';
    let groupedAccountsCache = [];
    let activeConfirmCallback = null;
    const DEFAULT_COURSE_THUMB = 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#312e81"/><stop offset="55%" stop-color="#4f46e5"/><stop offset="100%" stop-color="#7c3aed"/></linearGradient></defs><rect width="800" height="450" fill="url(#g)"/><circle cx="670" cy="95" r="110" fill="rgba(255,255,255,0.08)"/><circle cx="130" cy="370" r="130" fill="rgba(56,189,248,0.12)"/><rect x="330" y="150" width="140" height="96" rx="18" fill="rgba(255,255,255,0.18)"/><polygon points="386,174 386,222 426,198" fill="#ffffff"/><text x="400" y="292" text-anchor="middle" fill="#ffffff" font-family="Arial,sans-serif" font-size="28" font-weight="700">useas Course Studio</text></svg>');
    const COMPILER_BASE_URL = 'https://saisandeep647.github.io/compiler/';

    function escapeAttr(val) {
        return String(val == null ? '' : val).replace(/[&<>"']/g, ch => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        }[ch]));
    }

    function normalizeCourseThumbUrl(rawUrl) {
        if (window.UseasStore && typeof window.UseasStore.normalizeImageUrl === 'function') {
            return window.UseasStore.normalizeImageUrl(rawUrl);
        }
        return String(rawUrl || '').trim();
    }

    function compressImageFileToDataUrl(file, maxW = 800, maxH = 450, quality = 0.82) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onerror = () => reject(new Error('Could not read file'));
            reader.onload = (ev) => {
                const rawDataUrl = ev.target && ev.target.result ? String(ev.target.result) : '';
                if (!rawDataUrl) return reject(new Error('Empty file'));
                if (file.type === 'image/svg+xml' || file.type === 'image/gif') {
                    return resolve(rawDataUrl);
                }
                const img = new Image();
                img.onerror = () => resolve(rawDataUrl);
                img.onload = () => {
                    try {
                        let curW = img.naturalWidth || img.width || maxW;
                        let curH = img.naturalHeight || img.height || maxH;
                        const initScale = Math.min(1, maxW / curW, maxH / curH);
                        curW = Math.max(1, Math.round(curW * initScale));
                        curH = Math.max(1, Math.round(curH * initScale));

                        const encodeAt = (w, h, q) => {
                            const canvas = document.createElement('canvas');
                            canvas.width = w;
                            canvas.height = h;
                            const ctx = canvas.getContext('2d');
                            ctx.fillStyle = '#ffffff';
                            ctx.fillRect(0, 0, w, h);
                            ctx.drawImage(img, 0, 0, w, h);
                            return canvas.toDataURL('image/jpeg', q);
                        };

                        let q = quality;
                        let out = encodeAt(curW, curH, q);
                        while (out.length > 175000 && q > 0.45) {
                            q -= 0.12;
                            out = encodeAt(curW, curH, q);
                        }
                        if (out.length > 175000) {
                            curW = Math.max(320, Math.round(curW * 0.72));
                            curH = Math.max(180, Math.round(curH * 0.72));
                            out = encodeAt(curW, curH, 0.65);
                        }
                        resolve(out || rawDataUrl);
                    } catch (e) {
                        resolve(rawDataUrl);
                    }
                };
                img.src = rawDataUrl;
            };
            reader.readAsDataURL(file);
        });
    }

    const adminCloudThumbCache = new Map();

    function hydrateAdminCloudThumbImages(rootEl) {
        if (!rootEl || !window.UseasFirebase || typeof window.UseasFirebase.getCourseImageFromCloud !== 'function') return;
        rootEl.querySelectorAll('img[data-cloud-img-id]').forEach(img => {
            const imgId = img.getAttribute('data-cloud-img-id');
            if (!imgId) return;
            if (adminCloudThumbCache.has(imgId)) {
                img.src = adminCloudThumbCache.get(imgId);
                img.removeAttribute('data-cloud-img-id');
                return;
            }
            window.UseasFirebase.getCourseImageFromCloud(imgId).then(dataUrl => {
                if (dataUrl) {
                    adminCloudThumbCache.set(imgId, dataUrl);
                    img.src = dataUrl;
                }
                img.removeAttribute('data-cloud-img-id');
            }).catch(() => {});
        });
    }

    function updateCourseThumbPreview(rawUrl) {
        const previewImg = document.getElementById('courseThumbPreview');
        const statusText = document.getElementById('courseThumbStatusText');
        const clearBtn = document.getElementById('courseThumbClearBtn');
        const normalized = normalizeCourseThumbUrl(rawUrl);

        if (clearBtn) {
            clearBtn.style.display = normalized ? 'inline-flex' : 'none';
        }
        if (!previewImg) return;

        if (!normalized) {
            previewImg.onerror = null;
            previewImg.onload = null;
            previewImg.src = DEFAULT_COURSE_THUMB;
            if (statusText) {
                statusText.style.color = 'var(--text-muted)';
                statusText.textContent = 'Default studio card will be used unless you upload an image or paste an image URL.';
            }
            return;
        }

        if (normalized.startsWith('firestore-img://')) {
            const imgId = normalized.slice('firestore-img://'.length);
            if (adminCloudThumbCache.has(imgId)) {
                previewImg.src = adminCloudThumbCache.get(imgId);
                if (statusText) {
                    statusText.style.color = '#059669';
                    statusText.textContent = 'Cloud image loaded and ready across all devices.';
                }
                return;
            }
            previewImg.src = DEFAULT_COURSE_THUMB;
            if (statusText) {
                statusText.style.color = 'var(--text-muted)';
                statusText.textContent = 'Loading cloud thumbnail from Firestore...';
            }
            if (window.UseasFirebase && typeof window.UseasFirebase.getCourseImageFromCloud === 'function') {
                window.UseasFirebase.getCourseImageFromCloud(imgId).then(dataUrl => {
                    if (dataUrl) {
                        adminCloudThumbCache.set(imgId, dataUrl);
                        previewImg.src = dataUrl;
                        if (statusText) {
                            statusText.style.color = '#059669';
                            statusText.textContent = 'Cloud image loaded and ready across all devices.';
                        }
                    }
                }).catch(() => {});
            }
            return;
        }

        previewImg.onload = () => {
            if (statusText) {
                statusText.style.color = '#059669';
                statusText.textContent = 'Image loaded and ready to display across all devices and student accounts.';
            }
        };
        previewImg.onerror = () => {
            previewImg.onerror = null;
            previewImg.src = DEFAULT_COURSE_THUMB;
            if (statusText) {
                statusText.style.color = '#dc2626';
                statusText.textContent = 'Could not load that URL directly — upload an image from your device or paste a direct image URL.';
            }
        };
        previewImg.src = normalized;
    }

    function openAdminConfirm({ title = 'Confirm Action', message = 'Are you sure?', confirmText = 'Delete', onConfirm }) {
        const modal = document.getElementById('adminConfirmModal');
        const titleEl = document.getElementById('adminConfirmTitle');
        const msgEl = document.getElementById('adminConfirmMessage');
        const okBtn = document.getElementById('adminConfirmOkBtn');
        if (!modal) {
            if (typeof onConfirm === 'function') onConfirm();
            return;
        }
        if (titleEl) titleEl.textContent = title;
        if (msgEl) msgEl.textContent = message;
        if (okBtn) okBtn.textContent = confirmText;
        activeConfirmCallback = onConfirm || null;
        modal.classList.add('active');
    }

    function closeAdminConfirm() {
        const modal = document.getElementById('adminConfirmModal');
        if (modal) modal.classList.remove('active');
        activeConfirmCallback = null;
    }

    const adminConfirmCancelBtn = document.getElementById('adminConfirmCancelBtn');
    const adminConfirmOkBtn = document.getElementById('adminConfirmOkBtn');
    const adminConfirmModal = document.getElementById('adminConfirmModal');
    if (adminConfirmCancelBtn) adminConfirmCancelBtn.addEventListener('click', closeAdminConfirm);
    if (adminConfirmOkBtn) {
        adminConfirmOkBtn.addEventListener('click', () => {
            const cb = activeConfirmCallback;
            closeAdminConfirm();
            if (typeof cb === 'function') cb();
        });
    }
    if (adminConfirmModal) {
        adminConfirmModal.addEventListener('click', (e) => {
            if (e.target === adminConfirmModal) closeAdminConfirm();
        });
    }

    // Initialize Admin Console
    initAdminAuth();
    initAdmin();

    function initAdminAuth() {
        checkAdminSession();

        if (window.UseasStore && typeof window.UseasStore.ready === 'function') {
            Promise.race([
                window.UseasStore.ready(),
                new Promise(resolve => setTimeout(resolve, 3500))
            ]).then(() => {
                checkAdminSession();
                renderAdminDashboard();
                renderAdminRegistrations();
                renderAdminSessions();
                renderAbhyasLoginPublishBar();
                renderSucFieldControlBar();
            });
        }

        window.addEventListener('admin-auth-changed', () => {
            checkAdminSession();
            renderAdminDashboard();
            renderAdminRegistrations();
            renderAdminSessions();
            renderAbhyasLoginPublishBar();
            renderSucFieldControlBar();
        });

        window.addEventListener('cloud-sync-error', (e) => {
            const msg = (e && e.detail && e.detail.message) ? e.detail.message : 'Cloud sync failed.';
            showToast(msg, 'danger');
        });

        const adminLoginPasswordToggle = document.getElementById('adminLoginPasswordToggle');
        if (adminLoginPasswordToggle && adminLoginPasswordInput) {
            adminLoginPasswordToggle.addEventListener('click', () => {
                const isPwd = adminLoginPasswordInput.type === 'password';
                adminLoginPasswordInput.type = isPwd ? 'text' : 'password';
                const icon = adminLoginPasswordToggle.querySelector('i');
                if (icon) icon.className = isPwd ? 'fa-solid fa-eye-slash' : 'fa-solid fa-eye';
            });
        }

        const handleAdminLoginSubmit = async (e) => {
            if (e) e.preventDefault();
            if (adminLoginError) {
                adminLoginError.style.display = 'none';
                adminLoginError.textContent = '';
            }

            if (!window.UseasStore || typeof window.UseasStore.verifyAdminLogin !== 'function') {
                if (adminLoginError) {
                    adminLoginError.textContent = 'Store module failed to load. Please refresh the page.';
                    adminLoginError.style.display = 'block';
                }
                return;
            }

            const emailOrName = adminLoginEmailInput ? adminLoginEmailInput.value.trim() : '';
            const password = adminLoginPasswordInput ? adminLoginPasswordInput.value : '';

            if (!emailOrName || !password) {
                if (adminLoginError) {
                    adminLoginError.textContent = 'Please enter both Superadmin Email and Password.';
                    adminLoginError.style.display = 'block';
                }
                return;
            }

            const adminLoginSubmitBtn = document.getElementById('adminLoginSubmitBtn');
            const prevHtml = adminLoginSubmitBtn ? adminLoginSubmitBtn.innerHTML : '';
            if (adminLoginSubmitBtn) {
                adminLoginSubmitBtn.disabled = true;
                adminLoginSubmitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Signing In...';
            }

            try {
                const result = await window.UseasStore.verifyAdminLogin(emailOrName, password);
                if (result && result.success) {
                    if (adminLoginForm) adminLoginForm.reset();
                    checkAdminSession();
                    renderAdminDashboard();
                    renderAdminRegistrations();
                    renderAdminSessions();
                    if (window.SuperAdminPortal && typeof window.SuperAdminPortal.render === 'function') {
                        window.SuperAdminPortal.render();
                    }
                    showToast('Welcome to the Superadmin Portal!', 'success');
                } else {
                    if (adminLoginError) {
                        adminLoginError.textContent = (result && result.error) || 'Invalid Superadmin Email or Password.';
                        adminLoginError.style.display = 'block';
                    }
                }
            } catch (err) {
                if (adminLoginError) {
                    adminLoginError.textContent = (err && err.message) || 'Superadmin login failed.';
                    adminLoginError.style.display = 'block';
                }
            } finally {
                if (adminLoginSubmitBtn) {
                    adminLoginSubmitBtn.disabled = false;
                    adminLoginSubmitBtn.innerHTML = prevHtml;
                }
            }
        };

        if (adminLoginForm) {
            adminLoginForm.addEventListener('submit', handleAdminLoginSubmit);
        }

        const adminLoginSubmitBtn = document.getElementById('adminLoginSubmitBtn');
        if (adminLoginSubmitBtn) {
            adminLoginSubmitBtn.addEventListener('click', (e) => {
                e.preventDefault();
                handleAdminLoginSubmit(e);
            });
        }

        const adminGoogleLoginBtn = document.getElementById('adminGoogleLoginBtn');
        if (adminGoogleLoginBtn) {
            adminGoogleLoginBtn.addEventListener('click', async () => {
                if (adminLoginError) {
                    adminLoginError.style.display = 'none';
                    adminLoginError.textContent = '';
                }
                if (!window.UseasStore || typeof window.UseasStore.signInAdminWithGoogle !== 'function') return;
                const prevHtml = adminGoogleLoginBtn.innerHTML;
                adminGoogleLoginBtn.disabled = true;
                adminGoogleLoginBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Connecting Google...';
                try {
                    const result = await window.UseasStore.signInAdminWithGoogle();
                    if (result && result.success) {
                        checkAdminSession();
                        renderAdminDashboard();
                        renderAdminRegistrations();
                        renderAdminSessions();
                        if (window.SuperAdminPortal && typeof window.SuperAdminPortal.render === 'function') {
                            window.SuperAdminPortal.render();
                        }
                        showToast('Welcome to the Superadmin Portal!', 'success');
                    } else if (adminLoginError) {
                        adminLoginError.textContent = (result && result.error) || 'Google Sign-In failed.';
                        adminLoginError.style.display = 'block';
                    }
                } catch (err) {
                    if (adminLoginError) {
                        adminLoginError.textContent = (err && err.message) || 'Google Sign-In failed.';
                        adminLoginError.style.display = 'block';
                    }
                } finally {
                    adminGoogleLoginBtn.disabled = false;
                    adminGoogleLoginBtn.innerHTML = prevHtml;
                }
            });
        }

        if (adminLogoutBtn) {
            adminLogoutBtn.addEventListener('click', async () => {
                if (window.UseasStore) await window.UseasStore.logoutAdmin();
                checkAdminSession();
                showToast('Superadmin session locked.', 'info');
            });
        }
    }

    function checkAdminSession() {
        const isAuth = window.UseasStore.isAdminAuthenticated();
        if (isAuth) {
            if (adminLoginGate) {
                adminLoginGate.classList.remove('active');
                adminLoginGate.style.display = 'none';
            }
            if (adminMainContent) adminMainContent.style.display = 'block';
            updateAdminHeaderProfile();
        } else {
            if (adminLoginGate) {
                adminLoginGate.style.display = 'flex';
                adminLoginGate.classList.add('active');
            }
            if (adminMainContent) adminMainContent.style.display = 'none';
        }
    }

    function updateAdminHeaderProfile() {
        const profile = window.UseasStore.getAdminProfile();
        const navAdminPhoto = document.getElementById('navAdminPhoto');
        const navAdminAvatarFallback = document.getElementById('navAdminAvatarFallback');
        const navAdminNameText = document.getElementById('navAdminNameText');

        const displayName = profile.name || profile.email || 'Admin';
        const initial = displayName.charAt(0).toUpperCase();

        if (navAdminNameText) navAdminNameText.textContent = displayName;
        if (navAdminAvatarFallback) navAdminAvatarFallback.textContent = initial;

        if (profile.photo && navAdminPhoto) {
            navAdminPhoto.src = profile.photo;
            navAdminPhoto.style.display = 'block';
            if (navAdminAvatarFallback) navAdminAvatarFallback.style.display = 'none';
        } else {
            if (navAdminPhoto) navAdminPhoto.style.display = 'none';
            if (navAdminAvatarFallback) navAdminAvatarFallback.style.display = 'flex';
        }
    }

    function renderAbhyasLoginPublishBar() {
        const btn = document.getElementById('adminToggleAbhyasLoginBtn');
        const statusText = document.getElementById('adminAbhyasLoginStatusText');
        const isPublished = Boolean(
            window.UseasStore &&
            typeof window.UseasStore.getSiteSettings === 'function' &&
            window.UseasStore.getSiteSettings().showAbhyasLogin
        );

        if (statusText) {
            statusText.textContent = isPublished
                ? 'Published — "Login with Abhyas SUC" button is currently visible to customers.'
                : 'Hidden — "Login with Abhyas SUC" button is hidden from customers. Click Publish to show it.';
        }

        if (btn) {
            if (isPublished) {
                btn.className = 'btn btn-success btn-sm';
                btn.innerHTML = '<i class="fa-solid fa-eye"></i> Published to Customer (Click to Hide)';
            } else {
                btn.className = 'btn btn-primary btn-sm';
                btn.innerHTML = '<i class="fa-solid fa-globe"></i> Publish to Customer';
            }
        }
    }

    function renderSucFieldControlBar() {
        const btn = document.getElementById('adminToggleSucFieldBtn');
        const statusText = document.getElementById('adminSucFieldStatusText');
        const isVisible = Boolean(
            window.UseasStore &&
            typeof window.UseasStore.getSiteSettings === 'function' &&
            window.UseasStore.getSiteSettings().showStudentSucField
        );

        if (statusText) {
            statusText.textContent = isVisible
                ? 'Visible — Student SUC Code field is currently shown on Login, Sign Up & Course Registration forms.'
                : 'Hidden — Students log in with Email or Student Name & Password. Click Show to enable SUC Code input.';
        }

        if (btn) {
            if (isVisible) {
                btn.className = 'btn btn-success btn-sm';
                btn.innerHTML = '<i class="fa-solid fa-eye-slash"></i> SUC Code Visible (Click to Hide)';
            } else {
                btn.className = 'btn btn-primary btn-sm';
                btn.innerHTML = '<i class="fa-solid fa-eye"></i> Show SUC Code on Login';
            }
        }
    }

    function renderMasterControlRoom() {
        if (window.SuperAdminPortal && typeof window.SuperAdminPortal.render === 'function') {
            window.SuperAdminPortal.render();
        }
    }

    function initAdmin() {
        renderAdminDashboard();
        renderAdminRegistrations();
        renderAdminSessions();
        renderAbhyasLoginPublishBar();
        renderSucFieldControlBar();
        setupAdminEventListeners();
        setupAdminSettingsHandlers();

        if (window.SuperAdminPortal && typeof window.SuperAdminPortal.init === 'function') {
            window.SuperAdminPortal.init({
                mountEl: document.getElementById('superAdminPortalMount'),
                store: window.UseasStore,
                actions: {
                    defaultCourseThumb: DEFAULT_COURSE_THUMB,
                    normalizeThumb: normalizeCourseThumbUrl,
                    formatRelativeTime,
                    getGroupedAccounts: () => {
                        groupedAccountsCache = buildGroupedStudentAccounts();
                        return groupedAccountsCache;
                    },
                    onAddCourse: openAddCourseModal,
                    onEditCourse: openEditCourseModal,
                    onManageLessons: openManageVideosModal,
                    onDeleteCourse: handleCourseDelete,
                    onToggleCourseFlag: (courseId, flag) => {
                        if (!window.UseasStore) return;
                        const course = window.UseasStore.getCourseById(courseId);
                        if (!course) return;
                        let nextState;
                        if (flag === 'isPublished') {
                            nextState = !(course.isPublished !== false);
                            window.UseasStore.updateCourseDisplayFlags(courseId, { isPublished: nextState });
                            showToast(nextState ? `"${course.title}" published to users.` : `"${course.title}" hidden from user portal.`, nextState ? 'success' : 'info');
                        } else if (flag === 'isTop') {
                            nextState = !course.isTop;
                            window.UseasStore.updateCourseDisplayFlags(courseId, { isTop: nextState });
                            showToast(nextState ? `"${course.title}" pinned to Top Courses.` : `"${course.title}" removed from Top Courses.`, 'success');
                        } else if (flag === 'isScrolling') {
                            nextState = !(course.isScrolling !== false);
                            window.UseasStore.updateCourseDisplayFlags(courseId, { isScrolling: nextState });
                            showToast(nextState ? `"${course.title}" added to Scrolling Banner.` : `"${course.title}" removed from Scrolling Banner.`, 'info');
                        }
                        renderAdminDashboard();
                    },
                    onAddUser: openAddStudentModal,
                    onEditUser: openEditStudentModal,
                    onInspectUserCourses: openStudentCoursesModal,
                    onDeleteUser: (accountKey) => {
                        const account = groupedAccountsCache.find(a => a.accountKey === accountKey);
                        if (!account || !window.UseasStore) return;
                        openAdminConfirm({
                            title: 'Delete Student Account',
                            message: `Delete student account "${account.fullName}" and all ${account.courses.length} registered course record(s)?`,
                            confirmText: 'Delete Account',
                            onConfirm: async () => {
                                await window.UseasStore.deleteStudentAccount({
                                    studentId: account.studentId,
                                    sucCode: account.sucCode,
                                    email: account.email
                                });
                                renderAdminRegistrations();
                                showToast(`Student account "${account.fullName}" deleted.`, 'danger');
                            }
                        });
                    },
                    onRevokeSession: ({ sessionId, userName, deviceLabel }) => {
                        if (!window.UseasStore) return;
                        openAdminConfirm({
                            title: 'Disconnect Device Session',
                            message: `Log out "${userName}" from "${deviceLabel}" immediately?`,
                            confirmText: 'Disconnect',
                            onConfirm: async () => {
                                await window.UseasStore.revokeStudentSession({ sessionId });
                                renderAdminSessions();
                                renderAdminRegistrations();
                                showToast(`Disconnected "${userName}" (${deviceLabel}).`, 'info');
                            }
                        });
                    },
                    onRevokeAllForUser: ({ studentId, userName }) => {
                        if (!window.UseasStore || !studentId) return;
                        openAdminConfirm({
                            title: 'Disconnect All Devices',
                            message: `Disconnect all active devices for "${userName}"?`,
                            confirmText: 'Disconnect All',
                            onConfirm: async () => {
                                await window.UseasStore.revokeStudentSession({ studentId });
                                renderAdminSessions();
                                renderAdminRegistrations();
                                showToast(`Disconnected all devices for "${userName}".`, 'info');
                            }
                        });
                    },
                    onClearInactiveSessions: async () => {
                        if (!window.UseasStore || typeof window.UseasStore.revokeStudentSession !== 'function') return;
                        await window.UseasStore.revokeStudentSession({ clearInactive: true });
                        renderAdminSessions();
                        renderAdminRegistrations();
                        showToast('Cleared inactive device sessions.', 'info');
                    },
                    onSyncNow: async (btnEl) => {
                        const prev = btnEl ? btnEl.innerHTML : '';
                        if (btnEl) {
                            btnEl.disabled = true;
                            btnEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Syncing...';
                        }
                        try {
                            if (window.UseasStore && typeof window.UseasStore.syncFromServer === 'function') {
                                await window.UseasStore.syncFromServer(true);
                            }
                            renderAdminDashboard();
                            renderAdminRegistrations();
                            renderAdminSessions();
                            showToast('All courses, users & live devices synced!', 'success');
                        } finally {
                            if (btnEl) {
                                btnEl.disabled = false;
                                btnEl.innerHTML = prev;
                            }
                        }
                    }
                }
            });
        }

        window.addEventListener('courses-updated', () => renderAdminDashboard());
        window.addEventListener('registrations-updated', () => renderAdminRegistrations());
        window.addEventListener('student-auth-changed', () => {
            renderAdminRegistrations();
            renderAdminSessions();
        });
        window.addEventListener('sessions-updated', () => {
            renderAdminSessions();
            renderAdminRegistrations();
        });
        window.addEventListener('admin-profile-updated', () => updateAdminHeaderProfile());
        window.addEventListener('site-settings-updated', () => {
            renderAbhyasLoginPublishBar();
            renderSucFieldControlBar();
        });

        if (directSyncBadge) {
            directSyncBadge.addEventListener('click', async () => {
                const prevHtml = directSyncBadge.innerHTML;
                directSyncBadge.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> <span>Syncing...</span>';
                try {
                    if (window.UseasStore && typeof window.UseasStore.syncFromServer === 'function') {
                        await window.UseasStore.syncFromServer(true);
                    }
                    renderAdminDashboard();
                    renderAdminRegistrations();
                    renderAdminSessions();
                    showToast('All courses, photos, accounts & live sessions synced!', 'success');
                } finally {
                    directSyncBadge.innerHTML = prevHtml;
                }
            });
        }

        const adminToggleAbhyasLoginBtn = document.getElementById('adminToggleAbhyasLoginBtn');
        if (adminToggleAbhyasLoginBtn) {
            adminToggleAbhyasLoginBtn.addEventListener('click', async () => {
                if (!window.UseasStore || typeof window.UseasStore.getSiteSettings !== 'function') return;
                const current = Boolean(window.UseasStore.getSiteSettings().showAbhyasLogin);
                const nextState = !current;
                await window.UseasStore.updateSiteSettings({ showAbhyasLogin: nextState });
                renderAbhyasLoginPublishBar();
                showToast(
                    nextState
                        ? 'Abhyas Login button published to Customer Portal!'
                        : 'Abhyas Login button hidden from Customer Portal.',
                    nextState ? 'success' : 'info'
                );
            });
        }

        const adminToggleSucFieldBtn = document.getElementById('adminToggleSucFieldBtn');
        if (adminToggleSucFieldBtn) {
            adminToggleSucFieldBtn.addEventListener('click', async () => {
                if (!window.UseasStore || typeof window.UseasStore.getSiteSettings !== 'function') return;
                const current = Boolean(window.UseasStore.getSiteSettings().showStudentSucField);
                const nextState = !current;
                await window.UseasStore.updateSiteSettings({ showStudentSucField: nextState });
                renderSucFieldControlBar();
                showToast(
                    nextState
                        ? 'Student SUC Code field is now visible on Login & Sign Up pages.'
                        : 'Student SUC Code field hidden. Students use Email & Password.',
                    nextState ? 'success' : 'info'
                );
            });
        }

        if (adminRegSearchInput) {
            adminRegSearchInput.addEventListener('input', (e) => {
                regSearchQuery = e.target.value.toLowerCase().trim();
                renderAdminRegistrations();
            });
        }

        if (adminSessionSearchInput) {
            adminSessionSearchInput.addEventListener('input', (e) => {
                sessionSearchQuery = e.target.value.toLowerCase().trim();
                renderAdminSessions();
            });
        }

        const clearInactiveSessionsBtn = document.getElementById('clearInactiveSessionsBtn');
        if (clearInactiveSessionsBtn) {
            clearInactiveSessionsBtn.addEventListener('click', async () => {
                if (!window.UseasStore || typeof window.UseasStore.revokeStudentSession !== 'function') return;
                await window.UseasStore.revokeStudentSession({ clearInactive: true });
                renderAdminSessions();
                renderAdminRegistrations();
                showToast('Cleared inactive device sessions.', 'info');
            });
        }

        const refreshSessionsBtn = document.getElementById('refreshSessionsBtn');
        if (refreshSessionsBtn) {
            refreshSessionsBtn.addEventListener('click', async () => {
                if (window.UseasStore && typeof window.UseasStore.syncFromServer === 'function') {
                    await window.UseasStore.syncFromServer(true);
                }
                renderAdminSessions();
                renderAdminRegistrations();
                showToast('Live device sessions refreshed.', 'success');
            });
        }

        if (tabMasterControlBtn) {
            tabMasterControlBtn.addEventListener('click', () => switchAdminView('overview'));
        }
        if (tabAllCoursesBtn) {
            tabAllCoursesBtn.addEventListener('click', () => switchAdminView('courses'));
        }
        if (tabRegistrationsBtn) {
            tabRegistrationsBtn.addEventListener('click', () => switchAdminView('registrations'));
        }
        if (tabSessionsBtn) {
            tabSessionsBtn.addEventListener('click', () => switchAdminView('sessions'));
        }
        switchAdminView('overview');
    }

    function switchAdminView(tabName) {
        activeAdminTab = (tabName === 'courses' || tabName === 'registrations' || tabName === 'sessions') ? tabName : 'overview';
        const showOverview = activeAdminTab === 'overview';
        const showCourses = activeAdminTab === 'courses';
        const showRegistrations = activeAdminTab === 'registrations';
        const showSessions = activeAdminTab === 'sessions';

        if (adminOverviewSection) adminOverviewSection.style.display = showOverview ? 'block' : 'none';
        if (adminCoursesSection) adminCoursesSection.style.display = showCourses ? 'block' : 'none';
        if (adminRegistrationsSection) adminRegistrationsSection.style.display = showRegistrations ? 'block' : 'none';
        if (adminSessionsSection) adminSessionsSection.style.display = showSessions ? 'block' : 'none';

        if (tabMasterControlBtn) {
            tabMasterControlBtn.classList.toggle('active', showOverview);
            tabMasterControlBtn.setAttribute('aria-selected', showOverview ? 'true' : 'false');
        }
        if (tabAllCoursesBtn) {
            tabAllCoursesBtn.classList.toggle('active', showCourses);
            tabAllCoursesBtn.setAttribute('aria-selected', showCourses ? 'true' : 'false');
        }
        if (tabRegistrationsBtn) {
            tabRegistrationsBtn.classList.toggle('active', showRegistrations);
            tabRegistrationsBtn.setAttribute('aria-selected', showRegistrations ? 'true' : 'false');
        }
        if (tabSessionsBtn) {
            tabSessionsBtn.classList.toggle('active', showSessions);
            tabSessionsBtn.setAttribute('aria-selected', showSessions ? 'true' : 'false');
        }

        if (showOverview) {
            renderMasterControlRoom();
        } else if (showRegistrations) {
            renderAdminRegistrations();
        } else if (showSessions) {
            renderAdminSessions();
        }
    }

    function setupAdminSettingsHandlers() {
        const updatePhotoPreview = (photoSrc, nameText) => {
            const previewImg = document.getElementById('settingsAdminPhotoPreview');
            const fallbackDiv = document.getElementById('settingsAdminAvatarFallback');
            const initial = (nameText || 'A').trim().charAt(0).toUpperCase();

            if (fallbackDiv) fallbackDiv.textContent = initial;

            if (photoSrc) {
                if (previewImg) {
                    previewImg.src = photoSrc;
                    previewImg.style.display = 'block';
                }
                if (fallbackDiv) fallbackDiv.style.display = 'none';
                if (removeAdminPhotoBtn) removeAdminPhotoBtn.style.display = 'inline-flex';
            } else {
                if (previewImg) {
                    previewImg.src = '';
                    previewImg.style.display = 'none';
                }
                if (fallbackDiv) fallbackDiv.style.display = 'flex';
                if (removeAdminPhotoBtn) removeAdminPhotoBtn.style.display = 'none';
            }
        };

        if (openAdminSettingsBtn) {
            openAdminSettingsBtn.addEventListener('click', () => {
                const profile = window.UseasStore.getAdminProfile();
                adminEmailSettingInput.value = profile.email || 'ssrsdevelopers@gmail.com';
                adminNameSettingInput.value = profile.name || 'Superadmin';
                adminNewPasswordInput.value = '';
                adminConfirmPasswordInput.value = '';
                tempAdminPhotoData = profile.photo || '';
                adminPhotoUrlInput.value = (profile.photo && !profile.photo.startsWith('data:')) ? profile.photo : '';
                updatePhotoPreview(tempAdminPhotoData, profile.name || profile.email);

                adminSettingsModal.classList.add('active');
                document.body.style.overflow = 'hidden';
            });
        }

        const closeSettings = () => {
            adminSettingsModal.classList.remove('active');
            document.body.style.overflow = 'auto';
        };

        if (closeAdminSettingsBtn) closeAdminSettingsBtn.addEventListener('click', closeSettings);
        if (cancelAdminSettingsBtn) cancelAdminSettingsBtn.addEventListener('click', closeSettings);

        if (adminSettingsModal) {
            adminSettingsModal.addEventListener('click', (e) => {
                if (e.target === adminSettingsModal) closeSettings();
            });
        }

        if (adminPhotoFileInput) {
            adminPhotoFileInput.addEventListener('change', async (e) => {
                const file = e.target.files[0];
                if (!file) return;
                try {
                    const dataUrl = await compressImageFileToDataUrl(file, 400, 400, 0.85);
                    const finalUrl = (window.UseasStore && typeof window.UseasStore.uploadImageDataUrl === 'function')
                        ? await window.UseasStore.uploadImageDataUrl(dataUrl, file.name)
                        : dataUrl;
                    tempAdminPhotoData = finalUrl;
                    adminPhotoUrlInput.value = finalUrl.startsWith('/') ? finalUrl : '';
                    updatePhotoPreview(tempAdminPhotoData, adminNameSettingInput.value);
                } catch (err) {
                    showToast('Could not read selected photo.', 'danger');
                }
            });
        }

        if (adminPhotoUrlInput) {
            adminPhotoUrlInput.addEventListener('input', (e) => {
                const val = e.target.value.trim();
                tempAdminPhotoData = val;
                updatePhotoPreview(tempAdminPhotoData, adminNameSettingInput.value);
            });
        }

        if (removeAdminPhotoBtn) {
            removeAdminPhotoBtn.addEventListener('click', () => {
                tempAdminPhotoData = '';
                adminPhotoUrlInput.value = '';
                adminPhotoFileInput.value = '';
                updatePhotoPreview('', adminNameSettingInput.value);
            });
        }

        if (adminSettingsForm) {
            adminSettingsForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const newEmail = adminEmailSettingInput.value.trim();
                const newName = adminNameSettingInput.value.trim();
                const newPass = adminNewPasswordInput.value;
                const confirmPass = adminConfirmPasswordInput.value;

                if (!newEmail || !newName) {
                    showToast('Admin email and display name are required.', 'danger');
                    return;
                }

                if (newPass || confirmPass) {
                    if (newPass.length < 6) {
                        showToast('Password must be at least 6 characters long.', 'danger');
                        return;
                    }
                    if (newPass !== confirmPass) {
                        showToast('New passwords do not match!', 'danger');
                        return;
                    }
                }

                const res = await window.UseasStore.updateAdminProfile({
                    email: newEmail,
                    name: newName,
                    password: newPass || undefined,
                    photo: tempAdminPhotoData
                });
                if (res && res.error) {
                    showToast(res.error, 'danger');
                    return;
                }

                updateAdminHeaderProfile();
                closeSettings();
                showToast('Superadmin profile saved to cloud!', 'success');
            });
        }
    }

    function setupAdminEventListeners() {
        if (openAddCourseBtn) {
            openAddCourseBtn.addEventListener('click', openAddCourseModal);
        }

        if (resetDemoBtn) {
            resetDemoBtn.addEventListener('click', () => {
                openAdminConfirm({
                    title: 'Clear All Courses',
                    message: 'Are you sure you want to clear all courses and student progress? This cannot be undone.',
                    confirmText: 'Clear All',
                    onConfirm: async () => {
                        await window.UseasStore.resetToDefault();
                        renderAdminDashboard();
                        renderAdminRegistrations();
                        showToast('All courses cleared from Firestore.', 'danger');
                    }
                });
            });
        }

        if (closeCourseModalBtn) closeCourseModalBtn.addEventListener('click', closeCourseModal);
        if (cancelCourseBtn) cancelCourseBtn.addEventListener('click', closeCourseModal);

        if (courseModal) {
            courseModal.addEventListener('click', (e) => {
                if (e.target === courseModal) closeCourseModal();
            });
        }

        // Course Thumbnail Upload + Clear + Live Preview
        const courseThumbUploadBtn = document.getElementById('courseThumbUploadBtn');
        const courseThumbFileInput = document.getElementById('courseThumbFileInput');
        const courseThumbClearBtn = document.getElementById('courseThumbClearBtn');

        if (courseThumbUploadBtn && courseThumbFileInput) {
            courseThumbUploadBtn.addEventListener('click', () => courseThumbFileInput.click());
            courseThumbFileInput.addEventListener('change', async (e) => {
                const file = e.target.files && e.target.files[0];
                if (!file) return;
                courseThumbUploadBtn.disabled = true;
                courseThumbUploadBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Uploading...';
                try {
                    const dataUrl = await compressImageFileToDataUrl(file, 960, 540, 0.85);
                    const finalUrl = (window.UseasStore && typeof window.UseasStore.uploadImageDataUrl === 'function')
                        ? await window.UseasStore.uploadImageDataUrl(dataUrl, file.name)
                        : dataUrl;
                    if (courseThumbInput) courseThumbInput.value = finalUrl;
                    updateCourseThumbPreview(finalUrl);
                    showToast('Course thumbnail uploaded and ready to save!', 'success');
                } catch (err) {
                    showToast('Failed to process selected image file.', 'danger');
                } finally {
                    courseThumbUploadBtn.disabled = false;
                    courseThumbUploadBtn.innerHTML = '<i class="fa-solid fa-cloud-arrow-up"></i> Upload Image';
                    courseThumbFileInput.value = '';
                }
            });
        }

        if (courseThumbClearBtn) {
            courseThumbClearBtn.addEventListener('click', () => {
                if (courseThumbInput) courseThumbInput.value = '';
                updateCourseThumbPreview('');
            });
        }

        if (courseThumbInput) {
            courseThumbInput.addEventListener('input', (e) => {
                updateCourseThumbPreview(e.target.value);
            });
        }

        // Course Form Submit & Direct Button Click Fallback
        if (courseForm) {
            courseForm.addEventListener('submit', handleCourseSubmit);
            const saveCourseSubmitBtn = courseForm.querySelector('button[type="submit"]');
            if (saveCourseSubmitBtn) {
                saveCourseSubmitBtn.addEventListener('click', (e) => {
                    if (courseForm.checkValidity()) {
                        e.preventDefault();
                        handleCourseSubmit(e);
                    }
                });
            }
        }

        if (closeLessonsModalBtn) {
            closeLessonsModalBtn.addEventListener('click', closeLessonsModal);
        }

        if (lessonsModal) {
            lessonsModal.addEventListener('click', (e) => {
                if (e.target === lessonsModal) closeLessonsModal();
            });
        }

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                closeCourseModal();
                closeLessonsModal();
                closeStudentCoursesModal();
                closeEditStudentModal();
                closeAddStudentModal();
                closeAdminConfirm();
                if (adminSettingsModal) adminSettingsModal.classList.remove('active');
            }
        });

        if (lessonForm) {
            lessonForm.addEventListener('submit', handleLessonSubmit);
        }

        if (previewBtn) {
            previewBtn.addEventListener('click', handleVideoPreview);
        }

        const bulkAddLinksBtn = document.getElementById('bulkAddLinksBtn');
        if (bulkAddLinksBtn) {
            bulkAddLinksBtn.addEventListener('click', handleBulkVideoLinksUpload);
        }

        const adminLessonSearchInput = document.getElementById('adminLessonSearchInput');
        if (adminLessonSearchInput) {
            adminLessonSearchInput.addEventListener('input', (e) => {
                adminLessonSearchQuery = (e.target.value || '').trim().toLowerCase();
                adminLessonRenderLimit = ADMIN_LESSON_BATCH_SIZE;
                if (activeManagingCourseId && window.UseasStore) {
                    const course = window.UseasStore.getCourseById(activeManagingCourseId);
                    if (course) renderLessonsTable(course);
                }
            });
        }

        if (adminAbhyasLookupForm) {
            adminAbhyasLookupForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                if (adminAbhyasErrorBox) {
                    adminAbhyasErrorBox.style.display = 'none';
                    adminAbhyasErrorBox.textContent = '';
                }
                const digitsOnly = (adminAbhyasSucInput ? adminAbhyasSucInput.value : '').replace(/\D/g, '');
                if (digitsOnly.length < 10) {
                    if (adminAbhyasErrorBox) {
                        adminAbhyasErrorBox.textContent = 'Please enter a valid 10-digit Abhyas SUC number.';
                        adminAbhyasErrorBox.style.display = 'block';
                    }
                    return;
                }
                const sucCode = digitsOnly.slice(-10);
                if (adminAbhyasSucInput) adminAbhyasSucInput.value = sucCode;

                if (adminAbhyasFetchBtn) {
                    adminAbhyasFetchBtn.disabled = true;
                    adminAbhyasFetchBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Fetching...';
                }

                try {
                    let s = null;
                    let errorMsg = '';

                    try {
                        const response = await fetch(`/api/abhyas/student/${encodeURIComponent(sucCode)}`);
                        const contentType = response.headers.get('content-type') || '';
                        if (contentType.includes('application/json')) {
                            const json = await response.json();
                            if (response.ok && json.status === 'success' && json.data) {
                                s = json.data;
                            } else if (response.status === 404 || response.status === 400) {
                                errorMsg = json.message || '';
                            }
                        }
                    } catch (proxyErr) {}

                    if (!s && !errorMsg) {
                        const fetchDirect = async (url) => {
                            try {
                                const r = await fetch(url, { method: 'GET', headers: { Accept: 'application/json' } });
                                if (!r.ok) return null;
                                return await r.json();
                            } catch (err) {
                                return null;
                            }
                        };
                        const [regPayload, msPayload] = await Promise.all([
                            fetchDirect(`https://analysis.aditya.ac.in/aep/api/studentreg/getbyid/${encodeURIComponent(sucCode)}`),
                            fetchDirect(`https://touchstone.aditya.ac.in/degree/v23/touchstoneapi/milestones/${encodeURIComponent(sucCode)}`)
                        ]);

                        let name = '';
                        let suc = '';
                        let email = '';
                        let group = '';

                        const regRec = Array.isArray(regPayload) ? regPayload[0] : (regPayload && typeof regPayload === 'object' ? regPayload : null);
                        if (regRec) {
                            const info = Array.isArray(regRec.studentinfo) && regRec.studentinfo[0] ? regRec.studentinfo[0] : {};
                            name = String(info.student_name || regRec.studentname || regRec.student_name || regRec.name || '').trim();
                            suc = String(info.student_no || regRec.suc || regRec.student_no || '').trim();
                            email = String(info.email || regRec.studentemail || regRec.email || '').trim().toLowerCase();
                            group = String(info.section_name || info.section || regRec.section_name || regRec.section || info.group || regRec.group || info.course_name || '').trim();
                        }

                        const msRec = Array.isArray(msPayload) ? msPayload[0] : (msPayload && typeof msPayload === 'object' ? msPayload : null);
                        if (msRec) {
                            if (!name) name = String(msRec.studentname || msRec.student_name || msRec.name || '').trim();
                            if (!suc) suc = String(msRec.suc || msRec.student_no || '').trim();
                            if (!email) email = String(msRec.studentemail || msRec.email || '').trim().toLowerCase();
                            if (!group) group = String(msRec.section || msRec.section_name || msRec.group || '').trim();
                        }

                        if (name || suc || email || group) {
                            s = { name, sucCode: suc || sucCode, email, group };
                        }
                    }

                    if (s) {
                        if (adminAbhyasName) adminAbhyasName.textContent = s.name || 'N/A';
                        if (adminAbhyasSuc) adminAbhyasSuc.textContent = s.sucCode || sucCode;
                        if (adminAbhyasEmail) adminAbhyasEmail.textContent = s.email || 'Not provided';
                        if (adminAbhyasGroup) adminAbhyasGroup.textContent = s.group || 'N/A';
                        if (adminAbhyasResultCard) adminAbhyasResultCard.style.display = 'grid';

                        if (window.UseasStore && typeof window.UseasStore.loginOrRegisterAbhyasStudent === 'function') {
                            await window.UseasStore.loginOrRegisterAbhyasStudent({
                                name: s.name || 'Abhyas Student',
                                email: s.email || '',
                                group: s.group || '',
                                sucCode: s.sucCode || sucCode,
                                silentSession: true
                            });
                            renderAdminRegistrations();
                        }
                    } else {
                        if (adminAbhyasResultCard) adminAbhyasResultCard.style.display = 'none';
                        if (adminAbhyasErrorBox) {
                            adminAbhyasErrorBox.textContent = errorMsg || `No student record found for SUC Code ${sucCode}.`;
                            adminAbhyasErrorBox.style.display = 'block';
                        }
                    }
                } catch (err) {
                    if (adminAbhyasResultCard) adminAbhyasResultCard.style.display = 'none';
                    if (adminAbhyasErrorBox) {
                        adminAbhyasErrorBox.textContent = 'Unable to reach student lookup service right now.';
                        adminAbhyasErrorBox.style.display = 'block';
                    }
                } finally {
                    if (adminAbhyasFetchBtn) {
                        adminAbhyasFetchBtn.disabled = false;
                        adminAbhyasFetchBtn.innerHTML = '<i class="fa-solid fa-search"></i> Fetch Details';
                    }
                }
            });
        }

        if (adminCoursesTableBody) {
            adminCoursesTableBody.addEventListener('click', (e) => {
                const togglePublishBtn = e.target.closest('.toggle-publish-btn');
                if (togglePublishBtn) {
                    const courseId = togglePublishBtn.getAttribute('data-id');
                    const course = window.UseasStore ? window.UseasStore.getCourseById(courseId) : null;
                    if (course && window.UseasStore) {
                        const currentlyPublished = course.isPublished !== false;
                        const nextState = !currentlyPublished;
                        window.UseasStore.updateCourseDisplayFlags(courseId, { isPublished: nextState });
                        renderAdminDashboard();
                        showToast(
                            nextState ? `"${course.title}" published to users (synced live).` : `"${course.title}" unpublished from user portal.`,
                            nextState ? 'success' : 'info'
                        );
                    }
                    return;
                }

                const toggleTopBtn = e.target.closest('.toggle-top-btn');
                if (toggleTopBtn) {
                    const courseId = toggleTopBtn.getAttribute('data-id');
                    const course = window.UseasStore ? window.UseasStore.getCourseById(courseId) : null;
                    if (course && window.UseasStore) {
                        const nextState = !course.isTop;
                        window.UseasStore.updateCourseDisplayFlags(courseId, { isTop: nextState });
                        renderAdminDashboard();
                        showToast(
                            nextState ? `"${course.title}" pinned to Top Courses.` : `"${course.title}" removed from Top Courses.`,
                            'success'
                        );
                    }
                    return;
                }

                const toggleScrollBtn = e.target.closest('.toggle-scroll-btn');
                if (toggleScrollBtn) {
                    const courseId = toggleScrollBtn.getAttribute('data-id');
                    const course = window.UseasStore ? window.UseasStore.getCourseById(courseId) : null;
                    if (course && window.UseasStore) {
                        const currentlyScrolling = course.isScrolling !== false;
                        const nextState = !currentlyScrolling;
                        window.UseasStore.updateCourseDisplayFlags(courseId, { isScrolling: nextState });
                        renderAdminDashboard();
                        showToast(
                            nextState ? `"${course.title}" added to Scrolling Banner.` : `"${course.title}" hidden from Scrolling Banner.`,
                            'info'
                        );
                    }
                    return;
                }

                const manageBtn = e.target.closest('.manage-lessons-btn');
                if (manageBtn) {
                    const courseId = manageBtn.getAttribute('data-id');
                    openManageVideosModal(courseId);
                    return;
                }

                const editBtn = e.target.closest('.edit-course-btn');
                if (editBtn) {
                    const courseId = editBtn.getAttribute('data-id');
                    openEditCourseModal(courseId);
                    return;
                }

                const deleteBtn = e.target.closest('.delete-course-btn');
                if (deleteBtn) {
                    const courseId = deleteBtn.getAttribute('data-id');
                    handleCourseDelete(courseId);
                    return;
                }
            });
        }

        if (adminRegistrationsTableBody) {
            adminRegistrationsTableBody.addEventListener('click', (e) => {
                const coursesBtn = e.target.closest('.open-student-courses-btn');
                if (coursesBtn) {
                    const key = coursesBtn.getAttribute('data-account-key') || '';
                    openStudentCoursesModal(key);
                    return;
                }

                const editStudentBtn = e.target.closest('.edit-student-btn');
                if (editStudentBtn) {
                    const key = editStudentBtn.getAttribute('data-account-key') || '';
                    openEditStudentModal(key);
                    return;
                }

                const delStudentBtn = e.target.closest('.delete-student-btn');
                if (!delStudentBtn || !window.UseasStore) return;

                const key = delStudentBtn.getAttribute('data-account-key') || '';
                const account = groupedAccountsCache.find(a => a.accountKey === key);
                const studentId = delStudentBtn.getAttribute('data-student-id') || (account && account.studentId) || '';
                const sucCode = delStudentBtn.getAttribute('data-suc') || (account && account.sucCode) || '';
                const email = delStudentBtn.getAttribute('data-email') || (account && account.email) || '';
                const studentName = delStudentBtn.getAttribute('data-name') || (account && account.fullName) || 'this student';

                openAdminConfirm({
                    title: 'Delete Student Account',
                    message: `Delete student account "${studentName}" and all ${account ? account.courses.length : ''} registered course record(s)?`,
                    confirmText: 'Delete Account',
                    onConfirm: async () => {
                        await window.UseasStore.deleteStudentAccount({ studentId, sucCode, email });
                        renderAdminRegistrations();
                        showToast(`Student account "${studentName}" deleted.`, 'danger');
                    }
                });
            });
        }

        // Student Courses Modal & Edit Student Modal listeners
        const studentCoursesModal = document.getElementById('studentCoursesModal');
        const closeStudentCoursesModalBtn = document.getElementById('closeStudentCoursesModalBtn');
        const doneStudentCoursesModalBtn = document.getElementById('doneStudentCoursesModalBtn');
        if (closeStudentCoursesModalBtn) closeStudentCoursesModalBtn.addEventListener('click', closeStudentCoursesModal);
        if (doneStudentCoursesModalBtn) doneStudentCoursesModalBtn.addEventListener('click', closeStudentCoursesModal);
        if (studentCoursesModal) {
            studentCoursesModal.addEventListener('click', (e) => {
                if (e.target === studentCoursesModal) closeStudentCoursesModal();
            });
        }

        const editStudentModal = document.getElementById('editStudentModal');
        const closeEditStudentModalBtn = document.getElementById('closeEditStudentModalBtn');
        const cancelEditStudentBtn = document.getElementById('cancelEditStudentBtn');
        const editStudentForm = document.getElementById('editStudentForm');
        if (closeEditStudentModalBtn) closeEditStudentModalBtn.addEventListener('click', closeEditStudentModal);
        if (cancelEditStudentBtn) cancelEditStudentBtn.addEventListener('click', closeEditStudentModal);
        if (editStudentModal) {
            editStudentModal.addEventListener('click', (e) => {
                if (e.target === editStudentModal) closeEditStudentModal();
            });
        }
        if (editStudentForm) {
            editStudentForm.addEventListener('submit', handleEditStudentSubmit);
        }

        const openAddStudentModalBtn = document.getElementById('openAddStudentModalBtn');
        const addStudentModal = document.getElementById('addStudentModal');
        const closeAddStudentModalBtn = document.getElementById('closeAddStudentModalBtn');
        const cancelAddStudentBtn = document.getElementById('cancelAddStudentBtn');
        const addStudentForm = document.getElementById('addStudentForm');
        if (openAddStudentModalBtn) openAddStudentModalBtn.addEventListener('click', openAddStudentModal);
        if (closeAddStudentModalBtn) closeAddStudentModalBtn.addEventListener('click', closeAddStudentModal);
        if (cancelAddStudentBtn) cancelAddStudentBtn.addEventListener('click', closeAddStudentModal);
        if (addStudentModal) {
            addStudentModal.addEventListener('click', (e) => {
                if (e.target === addStudentModal) closeAddStudentModal();
            });
        }
        if (addStudentForm) {
            addStudentForm.addEventListener('submit', handleAddStudentSubmit);
        }

        if (adminSessionsTableBody) {
            adminSessionsTableBody.addEventListener('click', (e) => {
                const revokeBtn = e.target.closest('.revoke-session-btn');
                if (!revokeBtn || !window.UseasStore) return;
                const sessionId = revokeBtn.getAttribute('data-session-id') || '';
                const userName = revokeBtn.getAttribute('data-user-name') || 'this user';
                const deviceLabel = revokeBtn.getAttribute('data-device') || 'device';
                openAdminConfirm({
                    title: 'Disconnect Device Session',
                    message: `Log out "${userName}" from "${deviceLabel}" immediately?`,
                    confirmText: 'Disconnect',
                    onConfirm: async () => {
                        await window.UseasStore.revokeStudentSession({ sessionId });
                        renderAdminSessions();
                        renderAdminRegistrations();
                        showToast(`Disconnected "${userName}" (${deviceLabel}).`, 'info');
                    }
                });
            });
        }
    }

    function renderAdminDashboard() {
        const courses = window.UseasStore ? window.UseasStore.getCourses() : [];

        const totalCourses = courses.length;
        let totalLessons = 0;
        const categoriesSet = new Set();

        courses.forEach(c => {
            if (c.lessons) totalLessons += c.lessons.length;
            if (c.category) categoriesSet.add(c.category);
        });

        if (statTotalCourses) statTotalCourses.textContent = totalCourses;
        if (tabCoursesCount) tabCoursesCount.textContent = totalCourses;
        if (statTotalLessons) statTotalLessons.textContent = totalLessons;
        if (statTotalCategories) statTotalCategories.textContent = categoriesSet.size;
        renderMasterControlRoom();

        if (!adminCoursesTableBody) return;

        if (courses.length === 0) {
            adminCoursesTableBody.innerHTML = `
                <tr>
                    <td colspan="7" class="empty-state" style="padding: 2rem;">
                        <i class="fa-solid fa-folder-open" style="font-size: 2rem; margin-bottom: 0.5rem;"></i>
                        <p>No courses found. Click "+ Add New Course" to get started.</p>
                    </td>
                </tr>
            `;
            return;
        }

        adminCoursesTableBody.innerHTML = courses.map(course => {
            const lessonCount = course.lessons ? course.lessons.length : 0;
            const isTop = Boolean(course.isTop);
            const isScrolling = course.isScrolling !== false;
            const isPublished = course.isPublished !== false;
            const rawThumb = normalizeCourseThumbUrl(course.thumbnail) || '';
            const isCloudImg = rawThumb.startsWith('firestore-img://');
            const cloudId = isCloudImg ? rawThumb.slice('firestore-img://'.length) : '';
            const thumbSrc = isCloudImg ? (adminCloudThumbCache.get(cloudId) || DEFAULT_COURSE_THUMB) : (rawThumb || DEFAULT_COURSE_THUMB);
            const cloudAttr = (isCloudImg && !adminCloudThumbCache.has(cloudId)) ? ` data-cloud-img-id="${escapeAttr(cloudId)}"` : '';

            return `
                <tr>
                    <td>
                        <img src="${escapeAttr(thumbSrc)}"${cloudAttr} alt="${escapeAttr(course.title)}" class="table-thumb" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='${DEFAULT_COURSE_THUMB}'">
                    </td>
                    <td>
                        <strong style="color: var(--text-main); font-weight: 600;">${course.title}</strong>
                        <div style="font-size: 0.78rem; color: var(--text-dim); text-overflow: ellipsis; overflow: hidden; max-width: 260px; white-space: nowrap;">
                            ${course.description}
                        </div>
                    </td>
                    <td>
                        <span class="badge-category" style="position: static; white-space: nowrap;">${course.category || 'General'}</span>
                    </td>
                    <td><span style="color: var(--text-muted); white-space: nowrap;">${course.level || 'All Levels'}</span></td>
                    <td>
                        <span class="btn-sm" style="background: rgba(99, 102, 241, 0.1); color: var(--primary-dark); border: 1px solid rgba(99, 102, 241, 0.2); white-space: nowrap; display: inline-flex; align-items: center; gap: 0.35rem;">
                            <i class="fa-solid fa-video"></i> ${lessonCount} Lessons
                        </span>
                    </td>
                    <td>
                        <div class="admin-display-toggles">
                            <button type="button" class="admin-flag-btn toggle-publish-btn ${isPublished ? 'active-publish' : ''}" data-id="${course.id}" title="Publish or unpublish this course for users">
                                <i class="fa-solid fa-globe"></i> ${isPublished ? 'Published' : 'Publish'}
                            </button>
                            <button type="button" class="admin-flag-btn toggle-top-btn ${isTop ? 'active-top' : ''}" data-id="${course.id}" title="Toggle Top Course placement">
                                <i class="fa-solid fa-fire"></i> ${isTop ? 'Top On' : 'Set Top'}
                            </button>
                            <button type="button" class="admin-flag-btn toggle-scroll-btn ${isScrolling ? 'active-scroll' : ''}" data-id="${course.id}" title="Toggle Scrolling Banner visibility">
                                <i class="fa-solid fa-film"></i> ${isScrolling ? 'Scroll On' : 'Scroll Off'}
                            </button>
                        </div>
                    </td>
                    <td>
                        <div style="display: flex; gap: 0.4rem;">
                            <button class="btn btn-secondary btn-sm manage-lessons-btn" data-id="${course.id}" title="Add/Edit Lessons">
                                <i class="fa-solid fa-list-check"></i> Lessons
                            </button>
                            <button class="btn btn-secondary btn-sm edit-course-btn" data-id="${course.id}" title="Edit Course Details">
                                <i class="fa-solid fa-pen"></i>
                            </button>
                            <button class="btn btn-danger btn-sm delete-course-btn" data-id="${course.id}" title="Delete Course">
                                <i class="fa-solid fa-trash-can"></i>
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');
        hydrateAdminCloudThumbImages(adminCoursesTableBody);
    }

    function buildGroupedStudentAccounts() {
        const regs = window.UseasStore ? window.UseasStore.getCourseRegistrations() : [];
        const students = window.UseasStore ? window.UseasStore.getStudents() : [];
        const accounts = [];

        const findMatchingAccount = (sucCode, email, studentId) => {
            const normSuc = String(sucCode || '').trim().toUpperCase();
            const normEmail = String(email || '').trim().toLowerCase();
            const normId = String(studentId || '').trim();
            return accounts.find(acc =>
                (normId && acc.studentId && acc.studentId === normId) ||
                (normSuc && normSuc !== 'N/A' && acc.sucCode && acc.sucCode.toUpperCase() === normSuc) ||
                (normEmail && normEmail !== 'n/a' && acc.email && acc.email.toLowerCase() === normEmail)
            );
        };

        students.forEach((st, idx) => {
            const existing = findMatchingAccount(st.sucCode, st.email, st.id);
            if (existing) {
                existing.fullName = existing.fullName || st.fullName || 'Student';
                existing.sucCode = existing.sucCode || st.sucCode || '';
                existing.email = existing.email || st.email || '';
                existing.collegeName = existing.collegeName || st.collegeName || '';
                existing.presentStudy = existing.presentStudy || st.presentStudy || st.group || '';
                existing.studentId = existing.studentId || st.id || '';
                return;
            }
            const key = `acc_${st.id || st.sucCode || st.email || idx}`;
            accounts.push({
                accountKey: key,
                studentId: st.id || '',
                fullName: st.fullName || 'Student',
                sucCode: (st.sucCode || '').trim(),
                collegeName: st.collegeName || 'Portal Account',
                email: (st.email || '').trim(),
                presentStudy: st.presentStudy || st.group || 'Student Member',
                createdAt: st.createdAt || Date.now(),
                courses: []
            });
        });

        regs.forEach((reg, idx) => {
            if (!reg) return;
            let acc = findMatchingAccount(reg.sucCode, reg.email, reg.studentId);
            if (!acc) {
                const key = `acc_${reg.studentId || reg.sucCode || reg.email || ('r' + idx)}`;
                acc = {
                    accountKey: key,
                    studentId: reg.studentId || '',
                    fullName: reg.fullName || 'Student',
                    sucCode: (reg.sucCode || '').trim(),
                    collegeName: reg.collegeName || 'Portal Account',
                    email: (reg.email || '').trim(),
                    presentStudy: reg.presentStudy || 'Student Member',
                    createdAt: reg.registeredAt || Date.now(),
                    courses: []
                };
                accounts.push(acc);
            } else {
                if (reg.fullName && (!acc.fullName || acc.fullName === 'Student')) acc.fullName = reg.fullName;
                if (reg.sucCode && !acc.sucCode) acc.sucCode = reg.sucCode;
                if (reg.email && !acc.email) acc.email = reg.email;
                if (reg.collegeName && (!acc.collegeName || acc.collegeName === 'Portal Account')) acc.collegeName = reg.collegeName;
                if (reg.presentStudy && (!acc.presentStudy || acc.presentStudy === 'Student Member')) acc.presentStudy = reg.presentStudy;
            }

            if (reg.courseId || reg.courseTitle) {
                const alreadyAdded = acc.courses.some(c =>
                    (reg.id && c.registrationId === reg.id) ||
                    (reg.courseId && c.courseId === reg.courseId)
                );
                if (!alreadyAdded) {
                    acc.courses.push({
                        registrationId: reg.id || '',
                        courseId: reg.courseId || '',
                        courseTitle: reg.courseTitle || 'Course',
                        registeredAt: reg.registeredAt || Date.now()
                    });
                }
            }
        });

        return accounts;
    }

    function renderAdminRegistrations() {
        const groupedAccounts = buildGroupedStudentAccounts();
        groupedAccountsCache = groupedAccounts;

        if (statTotalRegistrations) {
            statTotalRegistrations.textContent = groupedAccounts.length;
        }
        if (tabRegistrationsCount) {
            tabRegistrationsCount.textContent = groupedAccounts.length;
        }
        renderMasterControlRoom();

        if (!adminRegistrationsTableBody) return;

        const sessions = (window.UseasStore && typeof window.UseasStore.getSessions === 'function')
            ? window.UseasStore.getSessions()
            : [];

        const getActiveSessionsForAcc = (acc) => sessions.filter(s =>
            s && (
                (acc.studentId && s.studentId && s.studentId === acc.studentId) ||
                (acc.email && s.email && s.email.toLowerCase() === acc.email.toLowerCase()) ||
                (acc.sucCode && s.sucCode && s.sucCode.toUpperCase() === acc.sucCode.toUpperCase())
            )
        );

        const filteredAccounts = groupedAccounts.filter(acc => {
            if (!regSearchQuery) return true;
            const courseTitles = acc.courses.map(c => c.courseTitle || '').join(' ').toLowerCase();
            return (acc.fullName || '').toLowerCase().includes(regSearchQuery) ||
                   (acc.sucCode || '').toLowerCase().includes(regSearchQuery) ||
                   (acc.collegeName || '').toLowerCase().includes(regSearchQuery) ||
                   (acc.email || '').toLowerCase().includes(regSearchQuery) ||
                   (acc.presentStudy || '').toLowerCase().includes(regSearchQuery) ||
                   courseTitles.includes(regSearchQuery);
        });

        if (filteredAccounts.length === 0) {
            adminRegistrationsTableBody.innerHTML = `
                <tr>
                    <td colspan="8" class="empty-state" style="padding: 2rem; text-align: center;">
                        <i class="fa-solid fa-folder-open" style="font-size: 2rem; margin-bottom: 0.5rem; color: var(--text-dim);"></i>
                        <p>No student users or course registrations found yet.</p>
                    </td>
                </tr>
            `;
            return;
        }

        const esc = (val) => String(val || '').replace(/[&<>"']/g, ch => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        }[ch]));

        adminRegistrationsTableBody.innerHTML = filteredAccounts.map(acc => {
            const cCount = acc.courses.length;
            const firstCourse = cCount > 0 ? acc.courses[0].courseTitle : 'No Course Yet';
            const badgeText = cCount === 0
                ? '0 Courses'
                : `${cCount} ${cCount === 1 ? 'Course' : 'Courses'}`;

            const accSessions = getActiveSessionsForAcc(acc);
            const activeCount = accSessions.length;
            const liveBadgeHtml = activeCount > 0
                ? `<span class="session-status-badge online" title="${esc(accSessions.map(s => s.deviceLabel).join(', '))}"><span class="session-dot"></span> Online (${activeCount} ${activeCount === 1 ? 'device' : 'devices'})</span>`
                : `<span class="session-status-badge offline">Offline</span>`;

            return `
                <tr>
                    <td>
                        <strong style="color: var(--text-main); font-weight: 700;">${esc(acc.fullName || 'N/A')}</strong>
                    </td>
                    <td>
                        <span class="admin-suc-pill">${esc(acc.sucCode || 'N/A')}</span>
                    </td>
                    <td><span style="font-size: 0.84rem;">${esc(acc.collegeName || 'N/A')}</span></td>
                    <td><a href="mailto:${esc(acc.email)}" style="color: var(--primary); font-weight: 600; font-size: 0.84rem; text-decoration: none;">${esc(acc.email || 'N/A')}</a></td>
                    <td><span style="font-size: 0.83rem; color: var(--text-muted);">${esc(acc.presentStudy || 'N/A')}</span></td>
                    <td>${liveBadgeHtml}</td>
                    <td>
                        <button type="button"
                            class="student-courses-badge open-student-courses-btn ${cCount === 0 ? 'empty' : ''}"
                            data-account-key="${esc(acc.accountKey)}"
                            title="Click to view all registered courses for ${esc(acc.fullName)}">
                            <span class="courses-count-pill"><i class="fa-solid fa-layer-group"></i> ${badgeText}</span>
                            <span class="courses-preview-text">${esc(firstCourse)}${cCount > 1 ? ` +${cCount - 1}` : ''}</span>
                        </button>
                    </td>
                    <td style="text-align: right; white-space: nowrap;">
                        <div style="display: inline-flex; gap: 0.35rem; justify-content: flex-end;">
                            <button type="button"
                                class="btn btn-secondary btn-sm edit-student-btn"
                                data-account-key="${esc(acc.accountKey)}"
                                title="Edit Student Account">
                                <i class="fa-solid fa-pen"></i> Edit
                            </button>
                            <button type="button"
                                class="btn btn-danger btn-sm delete-student-btn"
                                data-account-key="${esc(acc.accountKey)}"
                                data-student-id="${esc(acc.studentId || '')}"
                                data-suc="${esc(acc.sucCode || '')}"
                                data-email="${esc(acc.email || '')}"
                                data-name="${esc(acc.fullName || 'this student')}"
                                title="Delete Student Account">
                                <i class="fa-solid fa-trash-can"></i> Delete
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');
    }

    function formatRelativeTime(ts) {
        if (!ts) return 'Just now';
        const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
        if (diffSec < 15) return 'Just now';
        if (diffSec < 60) return `${diffSec}s ago`;
        const diffMin = Math.floor(diffSec / 60);
        if (diffMin < 60) return `${diffMin}m ago`;
        const diffHr = Math.floor(diffMin / 60);
        if (diffHr < 24) return `${diffHr}h ago`;
        return new Date(ts).toLocaleDateString();
    }

    function renderAdminSessions() {
        const sessions = (window.UseasStore && typeof window.UseasStore.getSessions === 'function')
            ? window.UseasStore.getSessions()
            : [];

        if (statActiveSessions) statActiveSessions.textContent = sessions.length;
        if (tabSessionsCount) tabSessionsCount.textContent = sessions.length;
        renderMasterControlRoom();
        if (!adminSessionsTableBody) return;

        // Count how many devices each account currently holds
        const accountDeviceCounts = new Map();
        sessions.forEach(s => {
            if (!s) return;
            const acctKey = s.studentId || (s.email ? s.email.toLowerCase() : '') || (s.sucCode ? s.sucCode.toUpperCase() : '') || s.sessionId;
            accountDeviceCounts.set(acctKey, (accountDeviceCounts.get(acctKey) || 0) + 1);
        });

        const filtered = sessions.filter(s => {
            if (!s) return false;
            if (!sessionSearchQuery) return true;
            return (s.fullName || '').toLowerCase().includes(sessionSearchQuery) ||
                (s.email || '').toLowerCase().includes(sessionSearchQuery) ||
                (s.sucCode || '').toLowerCase().includes(sessionSearchQuery) ||
                (s.deviceLabel || '').toLowerCase().includes(sessionSearchQuery);
        });

        if (filtered.length === 0) {
            adminSessionsTableBody.innerHTML = `
                <tr>
                    <td colspan="5" class="empty-state" style="padding: 2rem; text-align: center;">
                        <i class="fa-solid fa-laptop" style="font-size: 2rem; margin-bottom: 0.5rem; color: var(--text-dim);"></i>
                        <p>No active logged-in devices yet. When students log in on any phone or computer, their accounts and devices appear here live.</p>
                    </td>
                </tr>
            `;
            return;
        }

        const esc = (val) => String(val || '').replace(/[&<>"']/g, ch => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        }[ch]));

        const now = Date.now();
        adminSessionsTableBody.innerHTML = filtered.map(s => {
            const acctKey = s.studentId || (s.email ? s.email.toLowerCase() : '') || (s.sucCode ? s.sucCode.toUpperCase() : '') || s.sessionId;
            const devCount = accountDeviceCounts.get(acctKey) || 1;
            const isOnline = (now - (s.lastSeenAt || s.loginAt || 0)) <= 90000;
            const loginTimeStr = s.loginAt ? new Date(s.loginAt).toLocaleString(undefined, {
                month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
            }) : 'N/A';

            return `
                <tr>
                    <td>
                        <div style="display: flex; flex-direction: column; gap: 0.15rem;">
                            <div style="display: flex; align-items: center; gap: 0.45rem; flex-wrap: wrap;">
                                <strong style="color: var(--text-main); font-weight: 700;">${esc(s.fullName || 'Student')}</strong>
                                ${devCount > 1 ? `<span class="multi-device-pill"><i class="fa-solid fa-devices"></i> ${devCount} Devices</span>` : ''}
                            </div>
                            <span style="font-size: 0.8rem; color: var(--primary); font-weight: 600;">${esc(s.email || s.sucCode || 'Portal Account')}</span>
                        </div>
                    </td>
                    <td>
                        <div style="font-weight: 700; font-size: 0.85rem; color: var(--text-main);">
                            <i class="fa-solid fa-desktop" style="color: var(--primary); margin-right: 0.3rem;"></i> ${esc(s.deviceLabel || 'Web Browser')}
                        </div>
                        <div style="font-size: 0.74rem; color: var(--text-dim);">Session: ${esc((s.sessionId || '').slice(0, 14))}</div>
                    </td>
                    <td>
                        <span class="session-status-badge ${isOnline ? 'online' : 'idle'}">
                            <span class="session-dot"></span>
                            ${isOnline ? 'Active Now' : 'Idle'}
                        </span>
                    </td>
                    <td>
                        <div style="font-size: 0.82rem; font-weight: 600; color: var(--text-main);">Logged in: ${esc(loginTimeStr)}</div>
                        <div style="font-size: 0.75rem; color: var(--text-muted);">Last active: ${esc(formatRelativeTime(s.lastSeenAt || s.loginAt))}</div>
                    </td>
                    <td style="text-align: right; white-space: nowrap;">
                        <button type="button"
                            class="btn btn-danger btn-sm revoke-session-btn"
                            data-session-id="${esc(s.sessionId || '')}"
                            data-user-name="${esc(s.fullName || 'this student')}"
                            data-device="${esc(s.deviceLabel || 'device')}"
                            title="Force sign out this device">
                            <i class="fa-solid fa-power-off"></i> Disconnect
                        </button>
                    </td>
                </tr>
            `;
        }).join('');
    }

    let activeViewingAccountKey = null;

    function openStudentCoursesModal(accountKey) {
        const account = groupedAccountsCache.find(a => a.accountKey === accountKey);
        if (!account) return;
        activeViewingAccountKey = accountKey;

        const modal = document.getElementById('studentCoursesModal');
        const nameEl = document.getElementById('studentCoursesModalName');
        const metaEl = document.getElementById('studentCoursesModalMeta');
        const listWrap = document.getElementById('studentCoursesListWrap');
        const editBtn = document.getElementById('modalEditStudentBtn');
        const delBtn = document.getElementById('modalDeleteStudentBtn');

        const esc = (val) => String(val || '').replace(/[&<>"']/g, ch => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        }[ch]));

        if (nameEl) nameEl.textContent = `${account.fullName || 'Student'} (${account.courses.length} ${account.courses.length === 1 ? 'Course' : 'Courses'})`;
        if (metaEl) metaEl.textContent = [account.sucCode ? `SUC: ${account.sucCode}` : '', account.email, account.collegeName, account.presentStudy].filter(Boolean).join(' · ');

        const allProgress = window.UseasStore ? window.UseasStore.getAllProgress() : {};
        const allCourses = window.UseasStore ? window.UseasStore.getCourses() : [];

        if (listWrap) {
            if (account.courses.length === 0) {
                listWrap.innerHTML = `
                    <div style="text-align: center; padding: 1.5rem; background: #f8fafc; border-radius: 12px; color: var(--text-muted); font-size: 0.88rem;">
                        This student account has not registered for any courses yet.
                    </div>
                `;
            } else {
                listWrap.innerHTML = account.courses.map((c, i) => {
                    const courseObj = allCourses.find(item => item.id === c.courseId);
                    const totalLessons = courseObj && Array.isArray(courseObj.lessons) ? courseObj.lessons.length : 0;
                    const pKey = account.studentId ? `${account.studentId}_${c.courseId}` : c.courseId;
                    const pRec = allProgress[pKey] || allProgress[c.courseId];
                    const completedLen = (pRec && Array.isArray(pRec.completedLessons)) ? pRec.completedLessons.length : 0;
                    const pct = totalLessons > 0 ? Math.min(100, Math.round((completedLen / totalLessons) * 100)) : 0;
                    const dateStr = c.registeredAt ? new Date(c.registeredAt).toLocaleDateString(undefined, {
                        year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
                    }) : 'N/A';

                    return `
                        <div class="student-course-item-card">
                            <div style="min-width: 0; flex: 1;">
                                <div style="display: flex; align-items: center; gap: 0.45rem; flex-wrap: wrap;">
                                    <span style="font-size: 0.72rem; font-weight: 800; color: var(--primary-dark); background: rgba(99,102,241,0.1); padding: 0.12rem 0.5rem; border-radius: 999px;">#${i + 1}</span>
                                    <strong style="font-size: 0.94rem; color: var(--text-main);">${esc(c.courseTitle || 'Course')}</strong>
                                </div>
                                <div style="font-size: 0.78rem; color: var(--text-muted); margin-top: 0.25rem;">
                                    <i class="fa-regular fa-calendar"></i> Registered: ${esc(dateStr)}
                                    ${totalLessons > 0 ? ` · <strong style="color: var(--primary-dark);">${pct}% Progress</strong> (${completedLen}/${totalLessons} lessons)` : ''}
                                </div>
                            </div>
                            <button type="button"
                                class="btn btn-danger btn-sm remove-single-reg-btn"
                                data-reg-id="${esc(c.registrationId)}"
                                data-course-id="${esc(c.courseId)}"
                                data-course-title="${esc(c.courseTitle)}"
                                title="Remove this course registration">
                                <i class="fa-solid fa-xmark"></i> Remove
                            </button>
                        </div>
                    `;
                }).join('');

                listWrap.querySelectorAll('.remove-single-reg-btn').forEach(btn => {
                    btn.addEventListener('click', () => {
                        const regId = btn.getAttribute('data-reg-id') || '';
                        const courseId = btn.getAttribute('data-course-id') || '';
                        const courseTitle = btn.getAttribute('data-course-title') || 'this course';
                        openAdminConfirm({
                            title: 'Remove Course Registration',
                            message: `Remove "${courseTitle}" from ${account.fullName}'s registered courses?`,
                            confirmText: 'Remove Course',
                            onConfirm: async () => {
                                await window.UseasStore.removeCourseRegistration(regId, courseId, {
                                    studentId: account.studentId,
                                    sucCode: account.sucCode,
                                    email: account.email
                                });
                                renderAdminRegistrations();
                                openStudentCoursesModal(account.accountKey);
                                showToast(`Removed "${courseTitle}" registration.`, 'info');
                            }
                        });
                    });
                });
            }
        }

        if (editBtn) {
            editBtn.onclick = () => {
                closeStudentCoursesModal();
                openEditStudentModal(account.accountKey);
            };
        }

        if (delBtn) {
            delBtn.onclick = () => {
                openAdminConfirm({
                    title: 'Delete Student Account',
                    message: `Delete student account "${account.fullName}" and all registered courses?`,
                    confirmText: 'Delete Account',
                    onConfirm: async () => {
                        await window.UseasStore.deleteStudentAccount({
                            studentId: account.studentId,
                            sucCode: account.sucCode,
                            email: account.email
                        });
                        closeStudentCoursesModal();
                        renderAdminRegistrations();
                        showToast(`Student account "${account.fullName}" deleted.`, 'danger');
                    }
                });
            };
        }

        if (modal) {
            modal.classList.add('active');
            document.body.style.overflow = 'hidden';
        }
    }

    function closeStudentCoursesModal() {
        const modal = document.getElementById('studentCoursesModal');
        if (modal) modal.classList.remove('active');
        activeViewingAccountKey = null;
        document.body.style.overflow = 'auto';
    }

    function openEditStudentModal(accountKey) {
        const account = groupedAccountsCache.find(a => a.accountKey === accountKey);
        if (!account) return;
        const modal = document.getElementById('editStudentModal');
        document.getElementById('editStudentOrigId').value = account.studentId || '';
        document.getElementById('editStudentOrigSuc').value = account.sucCode || '';
        document.getElementById('editStudentOrigEmail').value = account.email || '';
        document.getElementById('editStudentNameInput').value = account.fullName || '';
        document.getElementById('editStudentSucInput').value = account.sucCode || '';
        document.getElementById('editStudentGroupInput').value = account.presentStudy || '';
        document.getElementById('editStudentEmailInput').value = account.email || '';
        document.getElementById('editStudentCollegeInput').value = account.collegeName || '';
        document.getElementById('editStudentPasswordInput').value = '';

        if (modal) {
            modal.classList.add('active');
            document.body.style.overflow = 'hidden';
        }
    }

    function closeEditStudentModal() {
        const modal = document.getElementById('editStudentModal');
        if (modal) modal.classList.remove('active');
        document.body.style.overflow = 'auto';
    }

    async function handleEditStudentSubmit(e) {
        e.preventDefault();
        if (!window.UseasStore) return;
        const origId = document.getElementById('editStudentOrigId').value;
        const origSuc = document.getElementById('editStudentOrigSuc').value;
        const origEmail = document.getElementById('editStudentOrigEmail').value;

        const fullName = document.getElementById('editStudentNameInput').value.trim();
        const sucCode = document.getElementById('editStudentSucInput').value.trim();
        const presentStudy = document.getElementById('editStudentGroupInput').value.trim();
        const email = document.getElementById('editStudentEmailInput').value.trim();
        const collegeName = document.getElementById('editStudentCollegeInput').value.trim();
        const password = document.getElementById('editStudentPasswordInput').value;

        if (!fullName) {
            showToast('Student full name is required.', 'danger');
            return;
        }

        await window.UseasStore.updateStudentAccount(
            { studentId: origId, sucCode: origSuc, email: origEmail },
            { fullName, sucCode, email, collegeName, presentStudy }
        );

        if (password && password.trim() !== '' && email && typeof window.UseasStore.sendStudentPasswordReset === 'function') {
            await window.UseasStore.sendStudentPasswordReset(email);
            showToast(`Profile updated & password reset link emailed to ${email}.`, 'success');
        } else {
            showToast(`Student account "${fullName}" updated in Firestore!`, 'success');
        }

        closeEditStudentModal();
        renderAdminRegistrations();
    }

    function openAddStudentModal() {
        const form = document.getElementById('addStudentForm');
        if (form) form.reset();
        const modal = document.getElementById('addStudentModal');
        if (modal) {
            modal.classList.add('active');
            document.body.style.overflow = 'hidden';
        }
    }

    function closeAddStudentModal() {
        const modal = document.getElementById('addStudentModal');
        if (modal) modal.classList.remove('active');
        document.body.style.overflow = 'auto';
    }

    async function handleAddStudentSubmit(e) {
        e.preventDefault();
        if (!window.UseasStore || typeof window.UseasStore.createStudentByAdmin !== 'function') return;

        const fullName = document.getElementById('addStudentNameInput').value.trim();
        const sucCode = document.getElementById('addStudentSucInput').value.trim();
        const presentStudy = document.getElementById('addStudentGroupInput').value.trim();
        const email = document.getElementById('addStudentEmailInput').value.trim();
        const collegeName = document.getElementById('addStudentCollegeInput').value.trim();
        const password = document.getElementById('addStudentPasswordInput').value;

        const form = document.getElementById('addStudentForm');
        const submitBtn = form ? form.querySelector('button[type="submit"]') : null;
        const prevHtml = submitBtn ? submitBtn.innerHTML : '';
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Creating...';
        }

        try {
            const res = await window.UseasStore.createStudentByAdmin({
                fullName,
                sucCode,
                email,
                collegeName,
                presentStudy,
                password
            });

            if (res && res.error) {
                showToast(res.error, 'danger');
                return;
            }

            closeAddStudentModal();
            renderAdminRegistrations();
            showToast(`User account "${fullName}" created and synced to Firebase!`, 'success');
        } catch (err) {
            showToast((err && err.message) || 'Failed to create student account.', 'danger');
        } finally {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.innerHTML = prevHtml;
            }
        }
    }

    function openAddCourseModal() {
        courseForm.reset();
        courseIdInput.value = '';
        if (courseIsTopInput) courseIsTopInput.checked = false;
        if (courseIsScrollingInput) courseIsScrollingInput.checked = true;
        if (courseIsPublishedInput) courseIsPublishedInput.checked = true;
        const initialVideoGroup = document.getElementById('initialVideoGroup');
        const initialVideoUrlInput = document.getElementById('initialVideoUrlInput');
        if (initialVideoGroup) initialVideoGroup.style.display = 'block';
        if (initialVideoUrlInput) initialVideoUrlInput.value = '';

        updateCourseThumbPreview('');
        courseModalTitle.textContent = 'Add New Course';
        courseModal.classList.add('active');
        document.body.style.overflow = 'hidden';
    }

    function openEditCourseModal(courseId) {
        const course = window.UseasStore.getCourseById(courseId);
        if (!course) return;

        courseIdInput.value = course.id;
        courseTitleInput.value = course.title || '';
        courseCategoryInput.value = course.category || '';
        courseLevelInput.value = course.level || 'All Levels';
        const isDefaultSvg = typeof course.thumbnail === 'string' && course.thumbnail.startsWith('data:image/svg+xml');
        courseThumbInput.value = isDefaultSvg ? '' : (course.thumbnail || '');
        courseDescInput.value = course.description || '';
        if (courseIsTopInput) courseIsTopInput.checked = Boolean(course.isTop);
        if (courseIsScrollingInput) courseIsScrollingInput.checked = course.isScrolling !== false;
        if (courseIsPublishedInput) courseIsPublishedInput.checked = course.isPublished !== false;

        const initialVideoGroup = document.getElementById('initialVideoGroup');
        if (initialVideoGroup) initialVideoGroup.style.display = 'none';

        updateCourseThumbPreview(course.thumbnail || '');
        courseModalTitle.textContent = 'Edit Course Details';
        courseModal.classList.add('active');
        document.body.style.overflow = 'hidden';
    }

    function closeCourseModal() {
        courseModal.classList.remove('active');
        document.body.style.overflow = 'auto';
    }

    function handleCourseSubmit(e) {
        if (e) e.preventDefault();

        const titleVal = courseTitleInput ? courseTitleInput.value.trim() : '';
        const categoryVal = courseCategoryInput ? courseCategoryInput.value.trim() : '';
        const descVal = courseDescInput ? courseDescInput.value.trim() : '';

        if (!titleVal || !categoryVal || !descVal) {
            showToast('Please fill in Course Title, Category, and Description.', 'danger');
            return;
        }

        const isNewCourse = !courseIdInput.value;
        const targetCourseId = courseIdInput.value || ('course-' + Date.now());
        const initialVideoUrlInput = document.getElementById('initialVideoUrlInput');
        const initialVideoUrl = initialVideoUrlInput ? initialVideoUrlInput.value.trim() : '';

        let resolvedThumb = normalizeCourseThumbUrl(courseThumbInput ? courseThumbInput.value : '');
        if (!resolvedThumb && initialVideoUrl && window.UseasStore) {
            const parsedInitial = window.UseasStore.parseVideoInput(initialVideoUrl);
            if (parsedInitial && parsedInitial.source === 'youtube' && parsedInitial.videoId) {
                resolvedThumb = `https://img.youtube.com/vi/${parsedInitial.videoId}/hqdefault.jpg`;
            }
        }
        if (!resolvedThumb && !isNewCourse && window.UseasStore) {
            const existingCourse = window.UseasStore.getCourseById(targetCourseId);
            if (existingCourse && existingCourse.thumbnail) {
                resolvedThumb = existingCourse.thumbnail;
            }
        }

        const coursePayload = {
            id: targetCourseId,
            title: titleVal,
            category: categoryVal,
            level: courseLevelInput ? courseLevelInput.value : 'All Levels',
            isTop: courseIsTopInput ? Boolean(courseIsTopInput.checked) : false,
            isScrolling: courseIsScrollingInput ? Boolean(courseIsScrollingInput.checked) : true,
            isPublished: courseIsPublishedInput ? Boolean(courseIsPublishedInput.checked) : true,
            thumbnail: resolvedThumb || DEFAULT_COURSE_THUMB,
            description: descVal
        };

        let invalidInitialVideo = false;
        if (isNewCourse && initialVideoUrl && window.UseasStore) {
            const parsed = window.UseasStore.parseVideoInput(initialVideoUrl);
            if (parsed && parsed.source) {
                coursePayload.lessons = [{
                    id: 'les-' + Date.now(),
                    type: 'video',
                    title: '1. ' + coursePayload.title + ' - Lesson 1',
                    videoSource: parsed.source,
                    videoUrl: parsed.videoUrl,
                    videoId: parsed.videoId,
                    duration: '10 mins',
                    description: 'Initial video lesson.',
                    textContent: '',
                    examData: null
                }];
            } else {
                invalidInitialVideo = true;
            }
        }

        if (window.UseasStore) {
            window.UseasStore.saveCourse(coursePayload);
        }

        if (invalidInitialVideo) {
            showToast('Course saved, but video URL format was invalid.', 'warning');
        }

        closeCourseModal();
        renderAdminDashboard();

        if (isNewCourse) {
            showToast('Course & video saved to cloud! Opening Lesson Manager...', 'success');
            setTimeout(() => {
                openManageVideosModal(targetCourseId);
            }, 250);
        } else {
            showToast('Course details updated & saved to cloud!', 'success');
        }
    }

    function handleCourseDelete(courseId) {
        const course = window.UseasStore.getCourseById(courseId);
        if (!course) return;

        openAdminConfirm({
            title: 'Delete Course',
            message: `Are you sure you want to delete "${course.title}"? This cannot be undone.`,
            confirmText: 'Delete Course',
            onConfirm: () => {
                window.UseasStore.deleteCourse(courseId);
                renderAdminDashboard();
                showToast('Course deleted.', 'danger');
            }
        });
    }

    let currentLessonType = 'video';
    let currentExamQuestions = [];

    const typeButtons = document.querySelectorAll('.lesson-type-btn');
    const videoGroup = document.getElementById('videoFieldsGroup');
    const textGroup = document.getElementById('textFieldsGroup');
    const examGroup = document.getElementById('examFieldsGroup');
    const lessonTypeInput = document.getElementById('lessonTypeInput');
    const lessonTextInput = document.getElementById('lessonTextInput');
    const examInstructionsInput = document.getElementById('examInstructionsInput');
    const addQuestionBtn = document.getElementById('addQuestionBtn');
    const questionsContainer = document.getElementById('questionsContainer');
    const examModeInput = document.getElementById('examModeInput');
    const examPassPctInput = document.getElementById('examPassPctInput');
    const examCompilerLangInput = document.getElementById('examCompilerLangInput');
    const examUseCompilerInput = document.getElementById('examUseCompilerInput');
    const examCompilerUrlInput = document.getElementById('examCompilerUrlInput');
    const examCompilerTestLink = document.getElementById('examCompilerTestLink');
    const examCodingPromptInput = document.getElementById('examCodingPromptInput');
    const examTxtUploadInput = document.getElementById('examTxtUploadInput');
    const downloadSampleTxtBtn = document.getElementById('downloadSampleTxtBtn');

    function syncCompilerUrlFromLang() {
        const lang = (examCompilerLangInput && examCompilerLangInput.value) || 'python';
        const autoUrl = `${COMPILER_BASE_URL}#${lang}`;
        if (examCompilerUrlInput) {
            const cur = (examCompilerUrlInput.value || '').trim();
            if (!cur || cur.startsWith(COMPILER_BASE_URL)) {
                examCompilerUrlInput.value = autoUrl;
            }
        }
        if (examCompilerTestLink) {
            examCompilerTestLink.href = autoUrl;
        }
    }

    if (examCompilerLangInput) {
        examCompilerLangInput.addEventListener('change', syncCompilerUrlFromLang);
    }

    if (examModeInput) {
        examModeInput.addEventListener('change', () => {
            const mode = examModeInput.value;
            if (examUseCompilerInput) {
                examUseCompilerInput.checked = mode !== 'mcq';
            }
        });
    }

    if (examCompilerUrlInput) {
        examCompilerUrlInput.addEventListener('input', () => {
            if (examCompilerTestLink && examCompilerUrlInput.value.trim()) {
                examCompilerTestLink.href = examCompilerUrlInput.value.trim();
            }
        });
    }

    function parseQuestionsTxt(rawText) {
        const text = String(rawText || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
        const lines = text.split('\n');
        const parsed = [];
        let current = null;
        let inCodeFence = false;
        let codeLines = [];
        let promptLines = [];

        const flushQuestion = () => {
            if (!current) return;
            const qText = promptLines.join('\n').trim();
            if (!current.question && qText) current.question = qText;
            if (!current.codeSnippet && codeLines.length > 0) {
                current.codeSnippet = codeLines.join('\n').trimEnd();
            }
            if (current.question || current.codeSnippet || current.options.some(Boolean)) {
                parsed.push({
                    id: 'q-' + Date.now() + '-' + Math.floor(Math.random() * 10000),
                    question: current.question || 'Inspect the code and choose the correct answer:',
                    codeSnippet: current.codeSnippet || '',
                    options: current.options.slice(0, 4).map(o => o || ''),
                    correctAnswer: current.correctAnswer >= 0 ? current.correctAnswer : 0
                });
            }
            current = null;
            inCodeFence = false;
            codeLines = [];
            promptLines = [];
        };

        const startNewQuestion = (initialPrompt) => {
            flushQuestion();
            current = {
                question: (initialPrompt || '').trim(),
                codeSnippet: '',
                options: ['', '', '', ''],
                correctAnswer: 0
            };
        };

        for (let i = 0; i < lines.length; i++) {
            const rawLine = lines[i];
            const trimmed = rawLine.trim();

            if (trimmed.startsWith('```')) {
                if (!current) startNewQuestion('');
                inCodeFence = !inCodeFence;
                continue;
            }

            if (inCodeFence) {
                codeLines.push(rawLine);
                continue;
            }

            // Question header: Q1: ..., Q1. ..., 1. ..., 1) ...
            const qMatch = trimmed.match(/^(?:Q(?:uestion)?\s*\d+\s*[:.)-]|\d+\s*[.)])\s*(.*)$/i);
            if (qMatch && !/^[A-D]\s*[.):]/i.test(trimmed)) {
                startNewQuestion(qMatch[1]);
                continue;
            }

            // Option line: *A) ..., A) ..., A. ..., (A) ...
            const optMatch = trimmed.match(/^(\*?)\s*(?:\(([A-Da-d])\)|([A-Da-d])\s*[.):-])\s*(.+)$/);
            if (optMatch && current) {
                const isStarred = optMatch[1] === '*';
                const letter = (optMatch[2] || optMatch[3]).toUpperCase();
                const optIdx = letter.charCodeAt(0) - 65;
                if (optIdx >= 0 && optIdx < 4) {
                    current.options[optIdx] = optMatch[4].trim();
                    if (isStarred) current.correctAnswer = optIdx;
                }
                continue;
            }

            // Answer line: Answer: B, Ans: A, Correct: 2
            const ansMatch = trimmed.match(/^(?:Answer|Ans|Correct(?:\s*Answer)?)\s*[:=-]\s*([A-Da-d1-4])/i);
            if (ansMatch && current) {
                const token = ansMatch[1].toUpperCase();
                if (/[A-D]/.test(token)) {
                    current.correctAnswer = token.charCodeAt(0) - 65;
                } else if (/[1-4]/.test(token)) {
                    current.correctAnswer = parseInt(token, 10) - 1;
                }
                continue;
            }

            if (!current) {
                if (trimmed) startNewQuestion(trimmed);
                continue;
            }

            // If line is indented or looks like code after question prompt (before options), capture into codeLines
            const hasStartedOptions = current.options.some(Boolean);
            if (!hasStartedOptions && trimmed) {
                if (/^(?:\s{2,}|\t)/.test(rawLine) || /^(?:def |class |for |while |if |elif |else:|print\(|import |from |public |int |#include|console\.log|function |let |const |var |SELECT )/i.test(trimmed)) {
                    codeLines.push(rawLine);
                } else {
                    promptLines.push(trimmed);
                }
            }
        }

        flushQuestion();
        return parsed;
    }

    if (examTxtUploadInput) {
        examTxtUploadInput.addEventListener('change', (e) => {
            const file = e.target.files && e.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = (ev) => {
                const imported = parseQuestionsTxt(ev.target.result || '');
                if (imported.length === 0) {
                    showToast('Could not find valid questions in the .txt file. Check the sample format.', 'warning');
                } else {
                    currentExamQuestions = currentExamQuestions.concat(imported);
                    renderQuestionsBuilder();
                    showToast(`Imported ${imported.length} question${imported.length > 1 ? 's' : ''} from ${file.name}!`, 'success');
                }
                examTxtUploadInput.value = '';
            };
            reader.readAsText(file);
        });
    }

    if (downloadSampleTxtBtn) {
        downloadSampleTxtBtn.addEventListener('click', () => {
            const sampleTxt = [
                'Q1: What will the following Python code output?',
                '```',
                'nums = [2, 4, 6]',
                'print(sum(nums) // len(nums))',
                '```',
                'A) 12',
                'B) 4',
                'C) 3',
                'D) Error',
                'Answer: B',
                '',
                'Q2: Which output is produced by this loop?',
                '```',
                'for i in range(1, 4):',
                '    print(i * 2, end=" ")',
                '```',
                'A) 2 4 6',
                'B) 1 2 3',
                'C) 2 4 6 8',
                'D) 0 2 4',
                'Answer: A'
            ].join('\n');
            const blob = new Blob([sampleTxt], { type: 'text/plain;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'sample_code_mcq_questions.txt';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        });
    }

    function setLessonType(type) {
        currentLessonType = type || 'video';
        if (lessonTypeInput) lessonTypeInput.value = currentLessonType;

        typeButtons.forEach(btn => {
            if (btn.getAttribute('data-type') === currentLessonType) {
                btn.classList.add('active');
                btn.style.background = 'var(--primary)';
                btn.style.color = '#fff';
            } else {
                btn.classList.remove('active');
                btn.style.background = 'transparent';
                btn.style.color = 'var(--text-main)';
            }
        });

        if (videoGroup) videoGroup.style.display = (currentLessonType === 'video') ? 'block' : 'none';
        if (textGroup) textGroup.style.display = (currentLessonType === 'text') ? 'block' : 'none';
        if (examGroup) examGroup.style.display = (currentLessonType === 'test') ? 'block' : 'none';
        if (previewBtn) previewBtn.style.display = (currentLessonType === 'video') ? 'inline-flex' : 'none';
    }

    typeButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            setLessonType(btn.getAttribute('data-type'));
        });
    });

    if (addQuestionBtn) {
        addQuestionBtn.addEventListener('click', () => {
            currentExamQuestions.push({
                id: 'q-' + Date.now() + '-' + Math.floor(Math.random()*100),
                question: '',
                codeSnippet: '',
                options: ['', '', '', ''],
                correctAnswer: 0
            });
            renderQuestionsBuilder();
        });
    }

    function renderQuestionsBuilder() {
        if (!questionsContainer) return;
        if (currentExamQuestions.length === 0) {
            questionsContainer.innerHTML = `
                <div style="font-size: 0.82rem; color: var(--text-dim); text-align: center; padding: 0.75rem;">
                    No MCQ questions added yet. Click "+ Add Question", upload a .txt file, or use Compiler-Only mode.
                </div>
            `;
            return;
        }

        const escAttr = (val) => String(val || '').replace(/[&<>"']/g, ch => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        }[ch]));

        questionsContainer.innerHTML = currentExamQuestions.map((q, idx) => `
            <div style="background: #fff; border: 1px solid var(--border-color); border-radius: var(--radius-sm); padding: 0.85rem; font-size: 0.85rem;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
                    <strong style="color: var(--primary-dark);">Question ${idx + 1}</strong>
                    <button type="button" class="btn btn-danger btn-sm remove-q-btn" data-q-idx="${idx}" style="padding: 0.15rem 0.4rem; font-size: 0.75rem;">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </div>
                <textarea class="form-control q-title-input" data-q-idx="${idx}" rows="2" placeholder="Enter question prompt..." style="margin-bottom: 0.45rem; font-size: 0.85rem; min-height: 52px; padding: 0.45rem 0.65rem;">${escAttr(q.question || '')}</textarea>
                <textarea class="form-control q-code-input" data-q-idx="${idx}" rows="2" placeholder="Optional code snippet for this question (shown in formatted code block)..." style="margin-bottom: 0.55rem; font-family: monospace; font-size: 0.8rem; min-height: 52px; padding: 0.45rem 0.65rem; background: #0f172a; color: #e2e8f0; border-color: #334155;">${escAttr(q.codeSnippet || '')}</textarea>
                
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 0.4rem;">
                    ${[0, 1, 2, 3].map(optIdx => `
                        <div style="display: flex; align-items: center; gap: 0.3rem;">
                            <input type="radio" name="correct_q_${idx}" data-q-idx="${idx}" value="${optIdx}" ${q.correctAnswer === optIdx ? 'checked' : ''}>
                            <input type="text" class="form-control q-opt-input" data-q-idx="${idx}" data-opt-idx="${optIdx}" placeholder="Option ${String.fromCharCode(65 + optIdx)}" value="${escAttr((q.options && q.options[optIdx]) || '')}" style="font-size: 0.8rem; padding: 0.25rem 0.5rem;">
                        </div>
                    `).join('')}
                </div>
            </div>
        `).join('');

        questionsContainer.querySelectorAll('.q-title-input').forEach(input => {
            input.addEventListener('input', (e) => {
                const idx = parseInt(e.target.getAttribute('data-q-idx'), 10);
                if (currentExamQuestions[idx]) currentExamQuestions[idx].question = e.target.value;
            });
        });

        questionsContainer.querySelectorAll('.q-code-input').forEach(input => {
            input.addEventListener('input', (e) => {
                const idx = parseInt(e.target.getAttribute('data-q-idx'), 10);
                if (currentExamQuestions[idx]) currentExamQuestions[idx].codeSnippet = e.target.value;
            });
        });

        questionsContainer.querySelectorAll('.q-opt-input').forEach(input => {
            input.addEventListener('input', (e) => {
                const idx = parseInt(e.target.getAttribute('data-q-idx'), 10);
                const optIdx = parseInt(e.target.getAttribute('data-opt-idx'), 10);
                if (currentExamQuestions[idx]) {
                    if (!currentExamQuestions[idx].options) currentExamQuestions[idx].options = ['', '', '', ''];
                    currentExamQuestions[idx].options[optIdx] = e.target.value;
                }
            });
        });

        questionsContainer.querySelectorAll('input[type="radio"]').forEach(radio => {
            radio.addEventListener('change', (e) => {
                const idx = parseInt(e.target.getAttribute('data-q-idx'), 10);
                const val = parseInt(e.target.value, 10);
                if (currentExamQuestions[idx]) currentExamQuestions[idx].correctAnswer = val;
            });
        });

        questionsContainer.querySelectorAll('.remove-q-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const idx = parseInt(btn.getAttribute('data-q-idx'), 10);
                currentExamQuestions.splice(idx, 1);
                renderQuestionsBuilder();
            });
        });
    }

    let adminLessonSearchQuery = '';
    let adminLessonRenderLimit = 100;
    const ADMIN_LESSON_BATCH_SIZE = 100;

    function resetExamFieldsToDefaults(courseCategory = '') {
        const guessedLang = /python/i.test(courseCategory) ? 'python'
            : /java\b/i.test(courseCategory) ? 'java'
            : /c\+\+/i.test(courseCategory) ? 'cpp'
            : /javascript|web/i.test(courseCategory) ? 'javascript'
            : 'python';
        if (examModeInput) examModeInput.value = 'combined';
        if (examPassPctInput) examPassPctInput.value = '60';
        if (examCompilerLangInput) examCompilerLangInput.value = guessedLang;
        if (examUseCompilerInput) examUseCompilerInput.checked = true;
        if (examCompilerUrlInput) examCompilerUrlInput.value = `${COMPILER_BASE_URL}#${guessedLang}`;
        if (examCompilerTestLink) examCompilerTestLink.href = `${COMPILER_BASE_URL}#${guessedLang}`;
        if (examCodingPromptInput) examCodingPromptInput.value = '';
    }

    function openManageVideosModal(courseId) {
        activeManagingCourseId = courseId;
        const course = window.UseasStore.getCourseById(courseId);
        if (!course) return;

        manageCourseTitle.textContent = course.title;
        manageCourseCategory.textContent = course.category || 'General';

        lessonForm.reset();
        lessonIdInput.value = '';
        currentExamQuestions = [];
        resetExamFieldsToDefaults(`${course.title || ''} ${course.category || ''}`);
        setLessonType('video');
        renderQuestionsBuilder();

        adminLessonSearchQuery = '';
        adminLessonRenderLimit = ADMIN_LESSON_BATCH_SIZE;
        const adminLessonSearchEl = document.getElementById('adminLessonSearchInput');
        if (adminLessonSearchEl) adminLessonSearchEl.value = '';
        const bulkInputEl = document.getElementById('bulkVideoLinksInput');
        if (bulkInputEl) bulkInputEl.value = '';

        if (videoPreviewWrap) videoPreviewWrap.style.display = 'none';
        if (previewIframe) previewIframe.src = '';

        renderLessonsTable(course);
        lessonsModal.classList.add('active');
        document.body.style.overflow = 'hidden';
    }

    function closeLessonsModal() {
        lessonsModal.classList.remove('active');
        if (previewIframe) previewIframe.src = '';
        activeManagingCourseId = null;
        document.body.style.overflow = 'auto';
        renderAdminDashboard();
    }

    function handleBulkVideoLinksUpload() {
        if (!activeManagingCourseId || !window.UseasStore) return;
        const bulkInput = document.getElementById('bulkVideoLinksInput');
        const prefixInput = document.getElementById('bulkTitlePrefixInput');
        const durationInput = document.getElementById('bulkDurationInput');
        const rawText = bulkInput ? bulkInput.value : '';

        const lines = rawText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
        if (lines.length === 0) {
            showToast('Paste at least one video URL (one per line).', 'warning');
            return;
        }

        const titlePrefix = (prefixInput && prefixInput.value.trim()) || 'Video Lesson';
        const duration = (durationInput && durationInput.value.trim()) || '10 mins';

        const items = lines.map(line => {
            const pipeIdx = line.indexOf('|');
            if (pipeIdx > 0) {
                const maybeTitle = line.slice(0, pipeIdx).trim();
                const maybeUrl = line.slice(pipeIdx + 1).trim();
                return { title: maybeTitle, videoUrl: maybeUrl, duration, titlePrefix };
            }
            return { videoUrl: line, duration, titlePrefix };
        });

        const result = window.UseasStore.saveLessonsBulk(activeManagingCourseId, items);
        if (result.addedCount === 0) {
            showToast('No valid video URLs found. Check link formatting.', 'danger');
            return;
        }

        if (bulkInput) bulkInput.value = '';
        const updatedCourse = window.UseasStore.getCourseById(activeManagingCourseId);
        renderLessonsTable(updatedCourse);

        let msg = `Added ${result.addedCount} video lesson${result.addedCount > 1 ? 's' : ''}!`;
        if (result.skippedCount > 0) msg += ` (${result.skippedCount} invalid skipped)`;
        showToast(msg, 'success');
    }

    function renderLessonsTable(course) {
        if (!lessonsTableContainer) return;

        const lessons = course.lessons || [];
        const headingEl = document.getElementById('lessonsSequenceHeading');
        if (headingEl) {
            headingEl.textContent = `Course Lessons & Steps Sequence (${lessons.length})`;
        }

        if (lessons.length === 0) {
            lessonsTableContainer.innerHTML = `
                <div style="text-align: center; padding: 1.5rem; color: var(--text-dim); background: rgba(99,102,241,0.03); border-radius: var(--radius-md);">
                    No content steps added to this course yet. Use the form above to add your first lesson step!
                </div>
            `;
            return;
        }

        const filteredEntries = [];
        for (let i = 0; i < lessons.length; i++) {
            const les = lessons[i];
            if (!adminLessonSearchQuery || String(les.title || '').toLowerCase().includes(adminLessonSearchQuery) || String(i + 1) === adminLessonSearchQuery) {
                filteredEntries.push({ les, idx: i });
            }
        }

        if (filteredEntries.length === 0) {
            const safeQuery = String(adminLessonSearchQuery || '').replace(/[&<>"']/g, ch => ({
                '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
            }[ch]));
            lessonsTableContainer.innerHTML = `
                <div style="text-align: center; padding: 1.5rem; color: var(--text-dim);">
                    No lessons match "${safeQuery}".
                </div>
            `;
            return;
        }

        const visibleEntries = filteredEntries.slice(0, adminLessonRenderLimit);
        const remainingCount = filteredEntries.length - visibleEntries.length;

        lessonsTableContainer.innerHTML = `
            <table class="custom-table" style="font-size: 0.85rem;">
                <thead>
                    <tr>
                        <th>#</th>
                        <th>Step Title</th>
                        <th>Type</th>
                        <th>Content / Details</th>
                        <th>Duration</th>
                        <th>Action</th>
                    </tr>
                </thead>
                <tbody>
                    ${visibleEntries.map(({ les, idx }) => {
                        const type = les.type || 'video';
                        let typeBadge = '';
                        let detailsHtml = '';

                        if (type === 'video') {
                            const srcType = les.videoSource || (window.UseasStore ? window.UseasStore.detectVideoSource(les.videoUrl || les.videoId) : 'youtube');
                            if (srcType === 'direct') {
                                typeBadge = `<span style="background: rgba(16,185,129,0.12); color: #059669; font-weight:700; padding:0.15rem 0.5rem; border-radius:4px; font-size:0.75rem;"><i class="fa-solid fa-shield-halved"></i> Ad-Free Video</span>`;
                                detailsHtml = `<code style="color: #059669; background: rgba(16,185,129,0.1); padding: 0.15rem 0.4rem; border-radius: 4px;">Direct MP4/Stream</code>`;
                            } else if (srcType === 'vimeo') {
                                typeBadge = `<span style="background: rgba(2,132,199,0.12); color: var(--accent-cyan); font-weight:700; padding:0.15rem 0.5rem; border-radius:4px; font-size:0.75rem;"><i class="fa-solid fa-shield-halved"></i> Vimeo (Ad-Free)</span>`;
                                detailsHtml = `<code style="color: var(--primary-dark); background: rgba(99,102,241,0.1); padding: 0.15rem 0.4rem; border-radius: 4px;">Vimeo: ${les.videoId || 'N/A'}</code>`;
                            } else {
                                typeBadge = `<span style="background: rgba(2,132,199,0.12); color: var(--accent-cyan); font-weight:700; padding:0.15rem 0.5rem; border-radius:4px; font-size:0.75rem;"><i class="fa-solid fa-video"></i> YouTube</span>`;
                                detailsHtml = `<code style="color: var(--primary-dark); background: rgba(99,102,241,0.1); padding: 0.15rem 0.4rem; border-radius: 4px;">YT: ${les.videoId || 'N/A'}</code>`;
                            }
                        } else if (type === 'text') {
                            typeBadge = `<span style="background: rgba(16,185,129,0.12); color: var(--accent-green); font-weight:700; padding:0.15rem 0.5rem; border-radius:4px; font-size:0.75rem;"><i class="fa-solid fa-file-lines"></i> Article</span>`;
                            detailsHtml = `<span style="color: var(--text-muted); font-size:0.8rem;">Text Page (${(les.textContent || '').length} chars)</span>`;
                        } else if (type === 'test') {
                            const ed = les.examData || {};
                            const qCount = Array.isArray(ed.questions) ? ed.questions.length : 0;
                            const compilerTag = ed.useCompiler ? ` · ${(ed.compilerLanguage || 'python').toUpperCase()} Compiler` : '';
                            typeBadge = `<span style="background: rgba(168,85,247,0.12); color: var(--secondary); font-weight:700; padding:0.15rem 0.5rem; border-radius:4px; font-size:0.75rem;"><i class="fa-solid fa-clipboard-check"></i> Proctored Exam</span>`;
                            detailsHtml = `<span style="color: var(--secondary); font-weight:600; font-size:0.8rem;">${qCount} Questions${compilerTag}</span>`;
                        }

                        return `
                            <tr>
                                <td><strong>Step ${idx + 1}</strong></td>
                                <td>
                                    <strong style="color: var(--text-main);">${les.title}</strong>
                                </td>
                                <td>${typeBadge}</td>
                                <td>${detailsHtml}</td>
                                <td>${les.duration || 'N/A'}</td>
                                <td>
                                    <div style="display: flex; gap: 0.3rem;">
                                        <button class="btn btn-secondary btn-sm edit-lesson-btn" data-lesson-id="${les.id}" title="Edit Lesson Step">
                                            <i class="fa-solid fa-pen"></i>
                                        </button>
                                        <button class="btn btn-danger btn-sm delete-lesson-btn" data-lesson-id="${les.id}" title="Delete Lesson Step">
                                            <i class="fa-solid fa-trash"></i>
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        `;
                    }).join('')}
                </tbody>
            </table>
            ${remainingCount > 0 ? `
                <div style="padding: 0.85rem; text-align: center; border-top: 1px solid #f1f5f9; background: #f8fafc;">
                    <button type="button" id="adminLoadMoreLessonsBtn" class="btn btn-secondary btn-sm">
                        Showing ${visibleEntries.length} of ${filteredEntries.length} · Load Next ${Math.min(ADMIN_LESSON_BATCH_SIZE, remainingCount)}
                    </button>
                </div>
            ` : ''}
        `;
    }

    if (lessonsTableContainer) {
        lessonsTableContainer.addEventListener('click', (e) => {
            const loadMoreBtn = e.target.closest('#adminLoadMoreLessonsBtn');
            if (loadMoreBtn) {
                adminLessonRenderLimit += ADMIN_LESSON_BATCH_SIZE;
                const course = window.UseasStore.getCourseById(activeManagingCourseId);
                if (course) renderLessonsTable(course);
                return;
            }
            const editBtn = e.target.closest('.edit-lesson-btn');
            if (editBtn) {
                const lessonId = editBtn.getAttribute('data-lesson-id');
                const course = window.UseasStore.getCourseById(activeManagingCourseId);
                const lesson = course && (course.lessons || []).find(l => l.id === lessonId);
                if (lesson) {
                    lessonIdInput.value = lesson.id;
                    lessonTitleInput.value = lesson.title || '';
                    lessonDurationInput.value = lesson.duration || '';
                    lessonDescInput.value = lesson.description || '';
                    
                    const type = lesson.type || 'video';
                    setLessonType(type);

                    if (type === 'video') {
                        lessonUrlInput.value = lesson.videoUrl || lesson.videoId || '';
                        if (previewBtn) previewBtn.click();
                    } else if (type === 'text') {
                        if (lessonTextInput) lessonTextInput.value = lesson.textContent || '';
                    } else if (type === 'test') {
                        const ed = lesson.examData || {};
                        const lang = ed.compilerLanguage || 'python';
                        if (examModeInput) examModeInput.value = ed.examMode || (ed.useCompiler ? 'combined' : 'mcq');
                        if (examPassPctInput) examPassPctInput.value = ed.passPercentage || 60;
                        if (examCompilerLangInput) examCompilerLangInput.value = lang;
                        if (examUseCompilerInput) examUseCompilerInput.checked = Boolean(ed.useCompiler);
                        if (examCompilerUrlInput) examCompilerUrlInput.value = ed.compilerUrl || `${COMPILER_BASE_URL}#${lang}`;
                        if (examCompilerTestLink) examCompilerTestLink.href = ed.compilerUrl || `${COMPILER_BASE_URL}#${lang}`;
                        if (examCodingPromptInput) examCodingPromptInput.value = ed.codingPrompt || '';
                        if (examInstructionsInput) examInstructionsInput.value = ed.instructions || '';
                        currentExamQuestions = Array.isArray(ed.questions) ? JSON.parse(JSON.stringify(ed.questions)) : [];
                        renderQuestionsBuilder();
                    }
                }
                return;
            }

            const deleteBtn = e.target.closest('.delete-lesson-btn');
            if (deleteBtn) {
                const lessonId = deleteBtn.getAttribute('data-lesson-id');
                window.UseasStore.deleteLesson(activeManagingCourseId, lessonId);
                const updatedCourse = window.UseasStore.getCourseById(activeManagingCourseId);
                renderLessonsTable(updatedCourse);
                showToast('Lesson step removed.', 'danger');
                return;
            }
        });
    }

    function handleLessonSubmit(e) {
        e.preventDefault();
        if (!activeManagingCourseId) return;

        const type = currentLessonType || 'video';
        const isEditing = Boolean(lessonIdInput.value);

        let lessonPayload = {
            id: lessonIdInput.value || undefined,
            type: type,
            title: lessonTitleInput.value.trim(),
            duration: lessonDurationInput.value.trim() || '10 mins',
            description: lessonDescInput.value.trim()
        };

        if (type === 'video') {
            const videoUrl = lessonUrlInput.value.trim();
            const parsed = window.UseasStore.parseVideoInput(videoUrl);
            if (!parsed || !parsed.source) {
                showToast('Please enter a valid Direct MP4/WebM URL, Vimeo URL, or YouTube URL/ID.', 'danger');
                return;
            }
            lessonPayload.videoSource = parsed.source;
            lessonPayload.videoUrl = parsed.videoUrl;
            lessonPayload.videoId = parsed.videoId;
        } else if (type === 'text') {
            const textContent = lessonTextInput ? lessonTextInput.value.trim() : '';
            if (!textContent) {
                showToast('Please enter article content for text page.', 'danger');
                return;
            }
            lessonPayload.textContent = textContent;
        } else if (type === 'test') {
            const instructions = examInstructionsInput ? examInstructionsInput.value.trim() : '';
            const examMode = examModeInput ? examModeInput.value : 'combined';
            const passPct = examPassPctInput ? Math.max(1, Math.min(100, parseInt(examPassPctInput.value, 10) || 60)) : 60;
            const compilerLanguage = examCompilerLangInput ? examCompilerLangInput.value : 'python';
            const useCompiler = examUseCompilerInput ? Boolean(examUseCompilerInput.checked && examMode !== 'mcq') : false;
            const compilerUrl = (examCompilerUrlInput && examCompilerUrlInput.value.trim()) || `${COMPILER_BASE_URL}#${compilerLanguage}`;
            const codingPrompt = examCodingPromptInput ? examCodingPromptInput.value.trim() : '';

            lessonPayload.examData = {
                durationMins: parseInt(lessonPayload.duration, 10) || 15,
                passPercentage: passPct,
                examMode: examMode,
                useCompiler: useCompiler,
                compilerLanguage: compilerLanguage,
                compilerUrl: compilerUrl,
                codingPrompt: codingPrompt,
                instructions: instructions || 'No cheating allowed. Camera & microphone MUST be on. Switching tabs is strictly monitored.',
                questions: currentExamQuestions
            };
        }

        window.UseasStore.saveLesson(activeManagingCourseId, lessonPayload);
        
        const activeCourse = window.UseasStore.getCourseById(activeManagingCourseId);
        lessonForm.reset();
        lessonIdInput.value = '';
        currentExamQuestions = [];
        resetExamFieldsToDefaults(activeCourse ? `${activeCourse.title || ''} ${activeCourse.category || ''}` : '');
        setLessonType('video');
        renderQuestionsBuilder();

        if (videoPreviewWrap) videoPreviewWrap.style.display = 'none';
        const previewDirectVideo = document.getElementById('previewDirectVideo');
        if (previewDirectVideo) {
            previewDirectVideo.pause();
            previewDirectVideo.removeAttribute('src');
        }
        if (previewIframe) previewIframe.src = '';

        const updatedCourse = window.UseasStore.getCourseById(activeManagingCourseId);
        renderLessonsTable(updatedCourse);
        showToast(isEditing ? 'Lesson step updated!' : 'New lesson step saved to course!', 'success');
    }

    function handleVideoPreview() {
        const videoUrl = lessonUrlInput.value.trim();
        const parsed = window.UseasStore.parseVideoInput(videoUrl);

        if (!parsed || !parsed.source) {
            showToast('Please enter a valid MP4/WebM URL, Vimeo URL, or YouTube URL first.', 'warning');
            return;
        }

        const previewDirectVideo = document.getElementById('previewDirectVideo');
        const previewLabel = document.getElementById('videoPreviewLabel');

        if (parsed.source === 'direct') {
            if (previewIframe) {
                previewIframe.src = '';
                previewIframe.style.display = 'none';
            }
            if (previewDirectVideo) {
                previewDirectVideo.src = parsed.videoUrl;
                previewDirectVideo.style.display = 'block';
            }
            if (previewLabel) previewLabel.innerHTML = '<i class="fa-solid fa-shield-halved" style="color: var(--accent-green);"></i> Ad-Free Direct Video Preview:';
        } else if (parsed.source === 'vimeo') {
            if (previewDirectVideo) {
                previewDirectVideo.pause();
                previewDirectVideo.style.display = 'none';
            }
            if (previewIframe) {
                previewIframe.style.display = 'block';
                previewIframe.src = `https://player.vimeo.com/video/${parsed.videoId}?dnt=1&title=0&byline=0&portrait=0`;
            }
            if (previewLabel) previewLabel.innerHTML = '<i class="fa-solid fa-shield-halved" style="color: var(--accent-green);"></i> Ad-Free Vimeo Preview:';
        } else {
            if (previewDirectVideo) {
                previewDirectVideo.pause();
                previewDirectVideo.style.display = 'none';
            }
            if (previewIframe) {
                previewIframe.style.display = 'block';
                previewIframe.src = `https://www.youtube-nocookie.com/embed/${parsed.videoId}?rel=0&modestbranding=1&showinfo=0&iv_load_policy=3&cc_load_policy=0&playsinline=1`;
            }
            if (previewLabel) previewLabel.innerHTML = '<i class="fa-solid fa-eye"></i> YouTube Privacy-Enhanced Preview:';
        }
        videoPreviewWrap.style.display = 'block';
    }

    function showToast(message, type = 'info') {
        if (!toastContainer) return;

        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        
        let iconClass = 'fa-circle-info';
        if (type === 'success') iconClass = 'fa-circle-check';
        else if (type === 'warning') iconClass = 'fa-triangle-exclamation';
        else if (type === 'danger' || type === 'error') iconClass = 'fa-circle-xmark';

        toast.innerHTML = `
            <div class="toast-icon-wrapper">
                <i class="fa-solid ${iconClass}"></i>
            </div>
            <span>${message}</span>
        `;

        toastContainer.appendChild(toast);

        setTimeout(() => {
            toast.classList.add('toast-hiding');
            setTimeout(() => toast.remove(), 300);
        }, 3200);
    }
});
