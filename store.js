/**
 * useas - Data Store & State Management Module (store.js)
 * Real-time Firebase Firestore & Firebase Auth cloud backend across all admin and student devices.
 * Zero localStorage or sessionStorage app data persistence.
 */

const DEFAULT_SITE_SETTINGS = {
    showAbhyasLogin: false,
    showStudentSucField: false,
    enableHeroScrolling: true,
    allowVideoForward: false,
    showAnotherTabNotice: true,
    playUrlsInside: true,
    allowMobileAccess: true,
    allowLaptopAccess: true,
    allowExternalSiteEmbed: true,
    portalSiteUrl: 'https://www.useas.online/',
    abhyasLoginUrl: ''
};

const DEFAULT_ADMIN_PROFILE = {
    email: 'developers.ssr.in@gmail.com',
    name: 'Superadmin',
    photo: ''
};

class StoreManager {
    constructor() {
        this.courses = [];
        this.progress = {};
        this.students = [];
        this.registrations = [];
        this.sessions = [];
        this.currentStudent = null;
        this.adminProfile = { ...DEFAULT_ADMIN_PROFILE };
        this.siteSettings = { ...DEFAULT_SITE_SETTINGS };
        this.deletedCourseIds = new Set();
        this.deletedStudentKeys = new Set();
        this.deletedRegistrationIds = new Set();
        this._adminAuthenticated = false;
        this._cachedDeviceId = '';
        this._cachedSessionId = '';
        this._sessionHeartbeatTimer = null;
        this._cloudTimestampSyncMap = new Map();
        this._cloudTimestampTimers = new Map();
        this._coursesFirstSnapResolve = null;
        this._coursesLoaded = false;
        this._handlingAuthUid = null;
        this._serverEventSource = null;

        this.readyPromise = this.setupFirebaseSync();
    }

    hasLoadedCourses() {
        return Boolean(this._coursesLoaded);
    }

    ready() {
        return this.readyPromise || Promise.resolve();
    }

    _getFb() {
        return (typeof window !== 'undefined' && window.UseasFirebase && window.UseasFirebase.isConnected)
            ? window.UseasFirebase
            : null;
    }

    async _waitForFirebase(timeoutMs = 6000) {
        if (typeof window === 'undefined') return null;
        if (this._getFb()) return this._getFb();
        if (window.__UseasFirebaseInitDone) return this._getFb();

        return new Promise((resolve) => {
            let settled = false;
            const finish = () => {
                if (settled) return;
                settled = true;
                window.removeEventListener('firebase-ready', onReady);
                clearTimeout(timer);
                resolve(this._getFb());
            };
            const onReady = () => finish();
            window.addEventListener('firebase-ready', onReady, { once: true });
            const timer = setTimeout(finish, timeoutMs);
        });
    }

    async _ensureFb(timeoutMs = 8000) {
        const existing = this._getFb();
        if (existing) return existing;
        if (this.readyPromise) {
            try {
                await Promise.race([
                    this.readyPromise,
                    new Promise(resolve => setTimeout(resolve, timeoutMs))
                ]);
            } catch (e) {}
        }
        return this._getFb() || await this._waitForFirebase(timeoutMs);
    }

    _formatCloudError(actionLabel, err) {
        let detailMsg = `Cloud sync failed (${actionLabel}). Please check your connection and permissions.`;
        try {
            const raw = err && err.message ? String(err.message) : '';
            if (raw.startsWith('{')) {
                const parsed = JSON.parse(raw);
                if (parsed && parsed.error) {
                    if (/permission|insufficient/i.test(parsed.error)) {
                        detailMsg = `Firestore permission denied while trying to ${actionLabel}. Please publish firestore.rules in Firebase Console for ss-networks.`;
                    } else if (/quota/i.test(parsed.error)) {
                        detailMsg = 'Firestore quota exceeded. Changes could not be saved to the cloud.';
                    } else {
                        detailMsg = `Cloud sync error (${actionLabel}): ${parsed.error}`;
                    }
                }
            } else if (raw) {
                detailMsg = `Cloud sync error (${actionLabel}): ${raw}`;
            }
        } catch (e) {}
        return detailMsg;
    }

    _notifyCloudSyncError(actionLabel, err) {
        console.error(`Cloud ${actionLabel} failed:`, err);
        if (typeof window === 'undefined') return;
        const detailMsg = this._formatCloudError(actionLabel, err);
        window.dispatchEvent(new CustomEvent('cloud-sync-error', {
            detail: { action: actionLabel, message: detailMsg }
        }));
    }

    async _hydrateFromServerStore() {
        if (typeof window === 'undefined' || typeof fetch !== 'function') return;
        try {
            const res = await fetch('/api/store', { cache: 'no-store' });
            if (!res.ok) return;
            const ct = res.headers.get('content-type') || '';
            if (!ct.includes('application/json')) return;
            const data = await res.json();
            if (data && data.siteSettings && typeof data.siteSettings === 'object') {
                this.siteSettings = { ...DEFAULT_SITE_SETTINGS, ...(this.siteSettings || {}), ...data.siteSettings };
                window.dispatchEvent(new CustomEvent('site-settings-updated'));
            }
            if (!this._coursesLoaded && Array.isArray(data && data.courses) && data.courses.length > 0 && this.courses.length === 0) {
                this.courses = data.courses.filter(c => c && typeof c === 'object' && c.id && !this.deletedCourseIds.has(c.id));
                this._coursesLoaded = true;
                window.dispatchEvent(new CustomEvent('courses-updated'));
            }
        } catch (e) {}
    }

    _attachServerEvents() {
        if (typeof window === 'undefined' || typeof EventSource === 'undefined' || this._serverEventSource) return;
        try {
            const es = new EventSource('/api/events');
            this._serverEventSource = es;
            es.addEventListener('site-settings-updated', () => {
                this._hydrateFromServerStore();
            });
        } catch (e) {}
    }

    async setupFirebaseSync() {
        if (typeof window === 'undefined') return;

        this._hydrateFromServerStore();
        this._attachServerEvents();

        const fb = await this._waitForFirebase(5000);
        if (!fb) {
            this._coursesLoaded = true;
            window.dispatchEvent(new CustomEvent('courses-updated'));
            console.warn('Firebase SDK is not available. Please verify firebase-applet-config.json.');
            return;
        }

        // Public site settings listener (merge without wiping server-hydrated toggles)
        fb.listenSiteSettings((settings) => {
            if (settings && typeof settings === 'object') {
                this.siteSettings = { ...DEFAULT_SITE_SETTINGS, ...(this.siteSettings || {}), ...settings };
                window.dispatchEvent(new CustomEvent('site-settings-updated'));
            }
        });

        // Public/Admin courses listener
        const firstCoursesPromise = new Promise((resolve) => {
            this._coursesFirstSnapResolve = resolve;
            setTimeout(() => {
                this._coursesLoaded = true;
                if (this._coursesFirstSnapResolve) {
                    const r = this._coursesFirstSnapResolve;
                    this._coursesFirstSnapResolve = null;
                    r();
                }
            }, 2200);
        });

        this._attachCoursesListener(fb);

        window.addEventListener('firebase-auth-changed', (e) => {
            const nextUser = e && e.detail ? e.detail.user : fb.getCurrentAuthUser();
            this._handleFirebaseAuthState(fb, nextUser);
        });

        window.addEventListener('beforeunload', () => {
            if (this.currentStudent && this._cachedSessionId) {
                try {
                    fb.deleteSessionFromCloud(this._cachedSessionId);
                } catch (e) {}
            }
        });

        await Promise.all([
            firstCoursesPromise,
            this._handleFirebaseAuthState(fb, fb.getCurrentAuthUser())
        ]);
    }

    _attachCoursesListener(fb) {
        if (!fb) return;
        fb.listenCourses((cloudCourses) => {
            const list = Array.isArray(cloudCourses)
                ? cloudCourses.filter(c => c && typeof c === 'object' && c.id && !this.deletedCourseIds.has(c.id))
                : [];
            list.sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));
            this.courses = list;
            this._coursesLoaded = true;

            if (this._coursesFirstSnapResolve) {
                const r = this._coursesFirstSnapResolve;
                this._coursesFirstSnapResolve = null;
                r();
            }
            window.dispatchEvent(new CustomEvent('courses-updated'));
        });
    }

    async _handleFirebaseAuthState(fb, authUser) {
        if (!fb) return;

        // Re-attach courses query so Admin vs Published filter immediately matches auth state
        this._attachCoursesListener(fb);

        if (!authUser || !authUser.uid) {
            fb.clearPrivateListeners();
            this._stopSessionHeartbeat();
            this._adminAuthenticated = false;
            this.currentStudent = null;
            this.students = [];
            this.registrations = [];
            this.progress = {};
            this.sessions = [];
            this.adminProfile = { ...DEFAULT_ADMIN_PROFILE };

            window.dispatchEvent(new CustomEvent('admin-auth-changed'));
            window.dispatchEvent(new CustomEvent('admin-profile-updated'));
            window.dispatchEvent(new CustomEvent('student-auth-changed'));
            window.dispatchEvent(new CustomEvent('registrations-updated'));
            window.dispatchEvent(new CustomEvent('progress-updated'));
            window.dispatchEvent(new CustomEvent('sessions-updated'));
            return;
        }

        const isAdmin = Boolean(authUser.isAdmin);
        this._adminAuthenticated = isAdmin;

        if (isAdmin) {
            fb.listenAdminProfile((profile) => {
                if (profile && typeof profile === 'object') {
                    this.adminProfile = { ...DEFAULT_ADMIN_PROFILE, ...profile };
                } else {
                    this.adminProfile = {
                        ...DEFAULT_ADMIN_PROFILE,
                        email: authUser.email || DEFAULT_ADMIN_PROFILE.email,
                        name: authUser.displayName || DEFAULT_ADMIN_PROFILE.name,
                        photo: authUser.photoURL || ''
                    };
                }
                window.dispatchEvent(new CustomEvent('admin-profile-updated'));
            });
        }

        // Load and listen to students
        fb.listenStudents((cloudStudents) => {
            const list = Array.isArray(cloudStudents) ? cloudStudents : [];
            this.students = list.filter(s => !this._isDeletedStudent(s));

            if (!isAdmin && this.currentStudent) {
                if (this._isDeletedStudent(this.currentStudent)) {
                    this.currentStudent = null;
                    this._stopSessionHeartbeat();
                } else {
                    const updated = this.students.find(s =>
                        s.id === this.currentStudent.id ||
                        (s.uid && s.uid === authUser.uid)
                    );
                    if (updated) {
                        this.currentStudent = updated;
                    }
                }
            }
            window.dispatchEvent(new CustomEvent('student-auth-changed'));
            window.dispatchEvent(new CustomEvent('registrations-updated'));
        });

        // Load and listen to registrations
        fb.listenRegistrations((cloudRegs) => {
            const list = Array.isArray(cloudRegs) ? cloudRegs : [];
            this.registrations = list.filter(r => r && !this.deletedRegistrationIds.has(r.id));
            window.dispatchEvent(new CustomEvent('registrations-updated'));
        });

        // Load and listen to learning progress
        fb.listenProgress((cloudProgressMap) => {
            if (cloudProgressMap && typeof cloudProgressMap === 'object') {
                this.mergeProgressMap(cloudProgressMap);
                window.dispatchEvent(new CustomEvent('progress-updated'));
            }
        });

        // Resolve student profile + initial progress/registrations for student sessions
        if (!isAdmin) {
            try {
                let studentDoc = await fb.getStudentByUidFromCloud(authUser.uid);
                if (!studentDoc && !authUser.isAnonymous && authUser.email) {
                    const fallbackStudent = {
                        id: 'std-' + authUser.uid.slice(0, 16),
                        uid: authUser.uid,
                        fullName: authUser.displayName || authUser.email.split('@')[0] || 'Student',
                        sucCode: '',
                        email: authUser.email.toLowerCase(),
                        collegeName: '',
                        presentStudy: '',
                        group: ''
                    };
                    await fb.saveStudentToCloud(fallbackStudent);
                    studentDoc = fallbackStudent;
                }

                if (studentDoc) {
                    this.currentStudent = studentDoc;
                    if (!this.students.some(s => s.id === studentDoc.id)) {
                        this.students = [studentDoc, ...this.students];
                    }
                    const [regs, prog] = await Promise.all([
                        fb.getRegistrationsByUidFromCloud(authUser.uid),
                        fb.getProgressByUidFromCloud(authUser.uid)
                    ]);
                    if (Array.isArray(regs) && regs.length > 0) {
                        const byId = new Map(this.registrations.map(r => [r.id, r]));
                        regs.forEach(r => byId.set(r.id, r));
                        this.registrations = Array.from(byId.values());
                    }
                    if (prog && typeof prog === 'object') {
                        this.mergeProgressMap(prog);
                    }
                    this._reportSessionLogin(studentDoc);
                }
            } catch (err) {
                console.warn('Error hydrating student session from Firestore:', err);
            }
        }

        window.dispatchEvent(new CustomEvent('admin-auth-changed'));
        window.dispatchEvent(new CustomEvent('student-auth-changed'));
        window.dispatchEvent(new CustomEvent('registrations-updated'));
        window.dispatchEvent(new CustomEvent('progress-updated'));
    }

    _isDeletedStudent(s) {
        if (!s || typeof s !== 'object') return true;
        const sId = s.id ? String(s.id) : '';
        const sSuc = s.sucCode ? String(s.sucCode).trim().toUpperCase() : '';
        const sEmail = s.email ? String(s.email).trim().toLowerCase() : '';
        return (sId && this.deletedStudentKeys.has(`id:${sId}`)) ||
            (sSuc && this.deletedStudentKeys.has(`suc:${sSuc}`)) ||
            (sEmail && this.deletedStudentKeys.has(`email:${sEmail}`));
    }

    async syncFromServer() {
        const fb = this._getFb();
        if (!fb) return;
        const user = fb.getCurrentAuthUser();
        if (user && user.uid && !user.isAdmin) {
            try {
                const [studentDoc, regs, prog] = await Promise.all([
                    fb.getStudentByUidFromCloud(user.uid),
                    fb.getRegistrationsByUidFromCloud(user.uid),
                    fb.getProgressByUidFromCloud(user.uid)
                ]);
                if (studentDoc) this.currentStudent = studentDoc;
                if (Array.isArray(regs)) this.registrations = regs;
                if (prog && typeof prog === 'object') this.mergeProgressMap(prog);
            } catch (e) {}
        }
        window.dispatchEvent(new CustomEvent('courses-updated'));
        window.dispatchEvent(new CustomEvent('registrations-updated'));
        window.dispatchEvent(new CustomEvent('progress-updated'));
        window.dispatchEvent(new CustomEvent('sessions-updated'));
        window.dispatchEvent(new CustomEvent('site-settings-updated'));
    }

    normalizeImageUrl(rawUrl) {
        if (!rawUrl) return '';
        const trimmed = String(rawUrl).trim().replace(/^["']+|["']+$/g, '').trim();
        if (!trimmed) return '';

        if (
            trimmed.startsWith('firestore-img://') ||
            trimmed.startsWith('data:image/') ||
            trimmed.startsWith('/uploads/') ||
            trimmed.startsWith('./') ||
            trimmed.startsWith('/')
        ) {
            return trimmed;
        }

        const driveMatch = trimmed.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:[^#]*&)?id=)([a-zA-Z0-9_-]{15,})/i);
        if (driveMatch && driveMatch[1]) {
            return `https://drive.google.com/thumbnail?id=${driveMatch[1]}&sz=w1000`;
        }

        if (/dropbox\.com/i.test(trimmed)) {
            if (/[?&]dl=0/i.test(trimmed)) {
                return trimmed.replace(/([?&])dl=0/i, '$1raw=1');
            }
            if (!/[?&]raw=1/i.test(trimmed)) {
                return trimmed + (trimmed.includes('?') ? '&raw=1' : '?raw=1');
            }
        }

        const ytId = this.extractYoutubeId(trimmed);
        if (ytId && /youtu\.?be/i.test(trimmed)) {
            return `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`;
        }

        return trimmed;
    }

    async uploadImageDataUrl(dataUrl) {
        if (!dataUrl || typeof dataUrl !== 'string') return '';
        if (dataUrl.startsWith('data:image/') && dataUrl.length <= 185000) {
            return dataUrl;
        }
        const fb = this._getFb();
        if (fb && fb.isCurrentUserAdmin()) {
            try {
                const cloudUri = await fb.saveCourseImageToCloud(dataUrl);
                if (cloudUri) return cloudUri;
            } catch (e) {
                console.warn('Cloud image upload fallback to inline dataUrl:', e);
            }
        }
        return dataUrl;
    }

    getDeviceId() {
        if (typeof window === 'undefined') return 'dev-server';
        if (!this._cachedDeviceId) {
            const rand = (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function')
                ? crypto.randomUUID().slice(0, 12)
                : Math.random().toString(36).slice(2, 10);
            this._cachedDeviceId = `dev-${Date.now().toString(36)}-${rand}`;
        }
        return this._cachedDeviceId;
    }

    getSessionId() {
        if (typeof window === 'undefined') return 'sess-server';
        if (!this._cachedSessionId) {
            const rand = (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function')
                ? crypto.randomUUID().slice(0, 12)
                : Math.random().toString(36).slice(2, 10);
            this._cachedSessionId = `sess-${Date.now().toString(36)}-${rand}`;
        }
        return this._cachedSessionId;
    }

    getDeviceLabel() {
        if (typeof navigator === 'undefined') return 'Web Browser';
        const ua = navigator.userAgent || '';
        let os = 'Desktop';
        if (/iPhone/i.test(ua)) os = 'iPhone';
        else if (/iPad/i.test(ua)) os = 'iPad';
        else if (/Android/i.test(ua)) os = 'Android';
        else if (/Windows/i.test(ua)) os = 'Windows';
        else if (/Mac OS X|Macintosh/i.test(ua)) os = 'Mac';
        else if (/Linux/i.test(ua)) os = 'Linux';

        let browser = 'Browser';
        if (/Edg\//i.test(ua)) browser = 'Edge';
        else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera';
        else if (/Chrome|CriOS/i.test(ua) && !/Edg/i.test(ua)) browser = 'Chrome';
        else if (/Firefox|FxiOS/i.test(ua)) browser = 'Firefox';
        else if (/Safari/i.test(ua) && !/Chrome|CriOS/i.test(ua)) browser = 'Safari';

        return `${os} · ${browser}`;
    }

    getSessions() {
        return Array.isArray(this.sessions) ? this.sessions : [];
    }

    async _reportSessionLogin() {
        // Device session monitoring removed from Superadmin Portal.
        return;
    }

    _startSessionHeartbeat() {
        if (typeof window === 'undefined') return;
        if (this._sessionHeartbeatTimer) return;
        this._sessionHeartbeatTimer = setInterval(async () => {
            const cur = this.getCurrentStudent();
            const fb = this._getFb();
            if (!cur || !fb || !fb.getCurrentAuthUser()) {
                this._stopSessionHeartbeat();
                return;
            }
            if (document.hidden) return;
            try {
                const res = await fb.heartbeatSessionInCloud(this.getSessionId(), {
                    deviceId: this.getDeviceId(),
                    studentId: cur.id || '',
                    fullName: cur.fullName || 'Student',
                    email: cur.email || '',
                    sucCode: cur.sucCode || '',
                    deviceLabel: this.getDeviceLabel(),
                    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : ''
                });
                if (res && res.revoked) {
                    await this.logoutStudent(true);
                    window.dispatchEvent(new CustomEvent('session-revoked'));
                }
            } catch (e) {}
        }, 25000);
    }

    _stopSessionHeartbeat() {
        if (this._sessionHeartbeatTimer) {
            clearInterval(this._sessionHeartbeatTimer);
            this._sessionHeartbeatTimer = null;
        }
    }

    async revokeStudentSession({ sessionId = '', studentId = '', clearInactive = false } = {}) {
        const fb = this._getFb();
        if (!fb) return { sessions: this.getSessions() };
        try {
            if (clearInactive) {
                await fb.clearInactiveSessionsInCloud(120000);
            } else if (sessionId) {
                await fb.revokeSessionInCloud(sessionId);
            } else if (studentId) {
                await fb.revokeSessionsForStudentInCloud(studentId);
            }
        } catch (err) {
            console.warn('Error revoking session:', err);
        }
        return { sessions: this.getSessions() };
    }

    mergeProgressEntry(localRec, incomingRec) {
        if (!incomingRec || typeof incomingRec !== 'object') return localRec;
        if (!localRec || typeof localRec !== 'object') return incomingRec;

        const localTs = localRec.updatedAt || 0;
        const incTs = incomingRec.updatedAt || 0;
        const incIsNewer = incTs >= localTs;

        const completedSet = new Set([
            ...(Array.isArray(localRec.completedLessons) ? localRec.completedLessons : []),
            ...(Array.isArray(incomingRec.completedLessons) ? incomingRec.completedLessons : [])
        ]);
        const completedLessons = Array.from(completedSet);

        const mergedTimestamps = { ...(localRec.timestamps || {}) };
        if (incomingRec.timestamps && typeof incomingRec.timestamps === 'object') {
            for (const [lid, sec] of Object.entries(incomingRec.timestamps)) {
                if (typeof sec === 'number' && (!(lid in mergedTimestamps) || sec > mergedTimestamps[lid])) {
                    mergedTimestamps[lid] = sec;
                }
            }
        }

        const mergedNotes = incIsNewer
            ? { ...(localRec.notes || {}), ...(incomingRec.notes || {}) }
            : { ...(incomingRec.notes || {}), ...(localRec.notes || {}) };

        const mergedExams = incIsNewer
            ? { ...(localRec.examResults || {}), ...(incomingRec.examResults || {}) }
            : { ...(incomingRec.examResults || {}), ...(localRec.examResults || {}) };

        const courseId = incomingRec.courseId || localRec.courseId || '';
        const course = courseId ? this.getCourseById(courseId) : null;
        const totalLessons = (course && Array.isArray(course.lessons) && course.lessons.length > 0)
            ? course.lessons.length
            : Number((incIsNewer ? incomingRec.completionStatus : localRec.completionStatus)?.totalLessons || 0);
        const completedCount = completedLessons.length;
        const percentage = totalLessons > 0 ? Math.min(100, Math.round((completedCount / totalLessons) * 100)) : 0;

        return {
            ...(incIsNewer ? localRec : incomingRec),
            ...(incIsNewer ? incomingRec : localRec),
            uid: incomingRec.uid || localRec.uid || '',
            studentId: incomingRec.studentId || localRec.studentId || '',
            courseId,
            completedLessons,
            completionStatus: {
                completedCount,
                totalLessons,
                percentage,
                isCompleted: totalLessons > 0 ? percentage >= 100 : Boolean((incIsNewer ? incomingRec.completionStatus : localRec.completionStatus)?.isCompleted)
            },
            timestamps: mergedTimestamps,
            notes: mergedNotes,
            examResults: mergedExams,
            lastWatchedLessonId: (incIsNewer ? incomingRec.lastWatchedLessonId : localRec.lastWatchedLessonId) || incomingRec.lastWatchedLessonId || localRec.lastWatchedLessonId || null,
            updatedAt: Math.max(localTs, incTs)
        };
    }

    mergeProgressMap(incomingMap) {
        if (!incomingMap || typeof incomingMap !== 'object') return;
        const curStudent = this.getCurrentStudent();
        const activeUid = (curStudent && curStudent.uid) || '';

        for (const [k, rec] of Object.entries(incomingMap)) {
            if (k && rec && typeof rec === 'object') {
                this.progress[k] = this.mergeProgressEntry(this.progress[k], rec);
                if (rec.courseId && activeUid && (!rec.uid || rec.uid === activeUid)) {
                    const activeKey = this.getProgressKey(rec.courseId);
                    if (activeKey && activeKey !== k) {
                        this.progress[activeKey] = this.mergeProgressEntry(this.progress[activeKey], this.progress[k]);
                    }
                }
            }
        }
    }

    // ==================== SITE SETTINGS METHODS ====================
    getSiteSettings() {
        return { ...DEFAULT_SITE_SETTINGS, ...(this.siteSettings || {}) };
    }

    async updateSiteSettings(updates) {
        const current = this.getSiteSettings();
        this.siteSettings = {
            ...current,
            ...(updates && typeof updates === 'object' ? updates : {})
        };
        const boolKeys = [
            'showAbhyasLogin',
            'showStudentSucField',
            'enableHeroScrolling',
            'allowVideoForward',
            'showAnotherTabNotice',
            'playUrlsInside',
            'allowMobileAccess',
            'allowLaptopAccess',
            'allowExternalSiteEmbed'
        ];
        boolKeys.forEach((k) => {
            if (updates && updates[k] !== undefined) {
                this.siteSettings[k] = Boolean(updates[k]);
            }
        });
        if (updates && updates.abhyasLoginUrl !== undefined) {
            this.siteSettings.abhyasLoginUrl = String(updates.abhyasLoginUrl || '').trim();
        }
        if (updates && updates.portalSiteUrl !== undefined) {
            this.siteSettings.portalSiteUrl = String(updates.portalSiteUrl || '').trim() || 'https://www.useas.online/';
        }

        try {
            if (typeof fetch === 'function') {
                await fetch('/api/site-settings', {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(this.siteSettings)
                });
            }
        } catch (e) {}

        const fb = this._getFb();
        if (fb && fb.isCurrentUserAdmin()) {
            try {
                await fb.saveSiteSettingsToCloud(this.siteSettings);
            } catch (e) {}
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('site-settings-updated'));
        }
        return this.siteSettings;
    }

    // ==================== ADMIN METHODS ====================
    getAdminProfile() {
        return { ...DEFAULT_ADMIN_PROFILE, ...(this.adminProfile || {}) };
    }

    async verifyAdminLogin(identifier, password) {
        const fb = await this._ensureFb();
        if (!fb) {
            return { error: 'Firebase connection is unavailable. Please refresh the page.' };
        }
        const email = String(identifier || '').trim().toLowerCase();
        const pw = String(password || '');

        if (!email || !pw) {
            return { error: 'Please enter both Superadmin Email and Password.' };
        }
        if (!email.includes('@')) {
            return { error: 'Please enter your Superadmin email address (e.g. developers.ssr.in@gmail.com).' };
        }

        const res = await fb.signInWithEmail(email, pw);
        if (res.error) {
            if (fb.isAdminEmail(email) && /invalid email or password/i.test(res.error)) {
                return {
                    error: `Invalid password, or the Superadmin user "${email}" is not created under Firebase Authentication (ss-networks) yet. Create it in Firebase Console -> Authentication -> Users, or click "Sign In with Google".`
                };
            }
            return { error: res.error };
        }

        const user = res.user;
        if (!user) {
            return { error: 'Superadmin authentication failed.' };
        }

        if (!user.emailVerified && fb.isAdminEmail(user.email)) {
            await fb.sendVerificationEmailForCurrentUser();
            await fb.signOutGoogle();
            return {
                error: 'Your Superadmin email requires verification before password login, or click "Sign In with Google" below. A verification email has been sent to your inbox.'
            };
        }

        if (!fb.isCurrentUserAdmin()) {
            await fb.signOutGoogle();
            return { error: 'This account is not authorized for Superadmin access.' };
        }

        await this._handleFirebaseAuthState(fb, user);
        return { success: true, profile: this.getAdminProfile() };
    }

    async signInAdminWithGoogle() {
        const fb = await this._ensureFb();
        if (!fb) {
            return { error: 'Firebase connection is unavailable. Please refresh the page.' };
        }
        try {
            const user = await fb.signInWithGoogle();
            if (!user || !fb.isCurrentUserAdmin()) {
                await fb.signOutGoogle();
                return { error: 'Selected Google account is not authorized as Superadmin.' };
            }
            await this._handleFirebaseAuthState(fb, user);
            return { success: true, profile: this.getAdminProfile() };
        } catch (err) {
            const msg = (err && err.message) ? err.message : 'Google Sign-In cancelled or failed.';
            return { error: msg };
        }
    }

    isAdminAuthenticated() {
        const fb = this._getFb();
        if (fb) {
            return fb.isCurrentUserAdmin();
        }
        return Boolean(this._adminAuthenticated);
    }

    async logoutAdmin() {
        this._adminAuthenticated = false;
        const fb = this._getFb();
        if (fb) {
            fb.clearPrivateListeners();
            await fb.signOutGoogle();
        }
        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('admin-auth-changed'));
        }
    }

    async updateAdminProfile(updates) {
        const fb = this._getFb();
        const current = this.getAdminProfile();
        this.adminProfile = {
            ...current,
            email: (updates.email !== undefined && updates.email.trim() !== '') ? updates.email.trim() : current.email,
            name: (updates.name !== undefined && updates.name.trim() !== '') ? updates.name.trim() : current.name,
            photo: updates.photo !== undefined ? updates.photo : current.photo
        };

        if (updates.password && updates.password.trim() !== '') {
            if (!fb) return { error: 'Firebase not connected.' };
            const pwRes = await fb.changePasswordWithEmail('', updates.password);
            if (pwRes && pwRes.error) {
                return { error: pwRes.error };
            }
        }

        if (fb && fb.isCurrentUserAdmin()) {
            await fb.saveAdminProfileToCloud(this.adminProfile);
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('admin-profile-updated'));
        }
        return { success: true, profile: this.adminProfile };
    }

    // ==================== VIDEO SOURCE PARSERS ====================
    extractYoutubeId(urlOrId) {
        if (!urlOrId) return '';
        const trimmed = String(urlOrId).trim();
        if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
            return trimmed;
        }
        const match = trimmed.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:embed\/|v\/|shorts\/|live\/|watch\/?\?v=|watch\/?\?.+&v=))([a-zA-Z0-9_-]{11})/);
        if (match && match[1]) {
            return match[1];
        }
        return '';
    }

    extractVimeoId(urlOrId) {
        if (!urlOrId) return '';
        const trimmed = String(urlOrId).trim();
        const match = trimmed.match(/(?:vimeo\.com\/(?:video\/)?|player\.vimeo\.com\/video\/)([0-9]{6,12})/);
        return match && match[1] ? match[1] : '';
    }

    isDirectMediaUrl(urlStr) {
        const trimmed = String(urlStr || '').trim();
        if (!trimmed) return false;
        if (/^(blob:|data:video\/|\/uploads\/)/i.test(trimmed)) return true;
        const cleanPath = trimmed.split('#')[0].split('?')[0];
        return /\.(mp4|webm|ogg|ogv|mov|m4v|m3u8)$/i.test(cleanPath);
    }

    normalizeEmbedUrl(rawUrl) {
        let trimmed = String(rawUrl || '').trim();
        if (!trimmed) return '';
        if (/^www\./i.test(trimmed)) {
            trimmed = `https://${trimmed}`;
        }
        // Google Drive preview link conversion
        const driveFileMatch = trimmed.match(/https?:\/\/drive\.google\.com\/file\/d\/([^/?#]+)/i)
            || trimmed.match(/https?:\/\/drive\.google\.com\/(?:open|uc)\?(?:.*&)?id=([^&#]+)/i);
        if (driveFileMatch && driveFileMatch[1]) {
            return `https://drive.google.com/file/d/${driveFileMatch[1]}/preview`;
        }
        // Loom share -> embed
        const loomMatch = trimmed.match(/https?:\/\/(?:www\.)?loom\.com\/share\/([a-zA-Z0-9]+)/i);
        if (loomMatch && loomMatch[1]) {
            return `https://www.loom.com/embed/${loomMatch[1]}`;
        }
        // Dailymotion -> embed
        const dmMatch = trimmed.match(/https?:\/\/(?:www\.)?(?:dailymotion\.com\/video|dai\.ly)\/([a-zA-Z0-9]+)/i);
        if (dmMatch && dmMatch[1]) {
            return `https://www.dailymotion.com/embed/video/${dmMatch[1]}`;
        }
        // Dropbox direct toggle
        if (/dropbox\.com/i.test(trimmed) && /[?&]dl=0\b/i.test(trimmed)) {
            return trimmed.replace(/([?&])dl=0\b/i, '$1raw=1');
        }
        return trimmed;
    }

    detectVideoSource(urlOrId) {
        if (!urlOrId) return '';
        let trimmed = String(urlOrId).trim();
        if (!trimmed) return '';
        if (/^www\./i.test(trimmed)) trimmed = `https://${trimmed}`;
        if (this.extractYoutubeId(trimmed)) return 'youtube';
        if (this.extractVimeoId(trimmed)) return 'vimeo';
        if (this.isDirectMediaUrl(trimmed)) return 'direct';
        if (/^(https?:\/\/|\/|\.\/)/i.test(trimmed)) {
            return 'embed';
        }
        return '';
    }

    parseVideoInput(urlOrId) {
        let trimmed = String(urlOrId || '').trim();
        if (/^www\./i.test(trimmed)) trimmed = `https://${trimmed}`;
        const source = this.detectVideoSource(trimmed);
        if (!source) {
            return { source: '', videoUrl: '', videoId: '' };
        }
        if (source === 'youtube') {
            return {
                source: 'youtube',
                videoUrl: trimmed,
                videoId: this.extractYoutubeId(trimmed)
            };
        }
        if (source === 'vimeo') {
            return {
                source: 'vimeo',
                videoUrl: trimmed,
                videoId: this.extractVimeoId(trimmed)
            };
        }
        if (source === 'embed') {
            const embedUrl = this.normalizeEmbedUrl(trimmed);
            if (this.isDirectMediaUrl(embedUrl)) {
                return { source: 'direct', videoUrl: embedUrl, videoId: '' };
            }
            return {
                source: 'embed',
                videoUrl: embedUrl,
                videoId: ''
            };
        }
        return {
            source: 'direct',
            videoUrl: trimmed,
            videoId: ''
        };
    }

    // ==================== COURSE METHODS ====================
    getCourses() {
        return (this.courses || []).filter(c => c && typeof c === 'object' && c.id);
    }

    getCourseById(courseId) {
        return this.getCourses().find(c => c.id === courseId) || null;
    }

    saveCourse(courseData) {
        const currentCourses = this.getCourses();
        const normalizedCourseData = { ...courseData };
        if (normalizedCourseData.thumbnail !== undefined) {
            normalizedCourseData.thumbnail = this.normalizeImageUrl(normalizedCourseData.thumbnail) || normalizedCourseData.thumbnail;
        }
        const existingIndex = currentCourses.findIndex(c => c && c.id === normalizedCourseData.id);
        const now = Date.now();

        let targetCourse;
        if (existingIndex >= 0) {
            const existingCourse = currentCourses[existingIndex];
            const resolvedIsTop = normalizedCourseData.isTop !== undefined ? Boolean(normalizedCourseData.isTop) : Boolean(existingCourse.isTop);
            const resolvedIsScrolling = normalizedCourseData.isScrolling !== undefined
                ? Boolean(normalizedCourseData.isScrolling)
                : (existingCourse.isScrolling !== undefined ? Boolean(existingCourse.isScrolling) : true);
            const resolvedIsPublished = normalizedCourseData.isPublished !== undefined
                ? Boolean(normalizedCourseData.isPublished)
                : (existingCourse.isPublished !== undefined ? Boolean(existingCourse.isPublished) : true);

            currentCourses[existingIndex] = {
                lessons: [],
                ...existingCourse,
                ...normalizedCourseData,
                isTop: resolvedIsTop,
                isScrolling: resolvedIsScrolling,
                isPublished: resolvedIsPublished,
                updatedAt: now
            };
            targetCourse = currentCourses[existingIndex];
        } else {
            targetCourse = {
                id: normalizedCourseData.id || ('course-' + now),
                lessons: [],
                ...normalizedCourseData,
                isTop: Boolean(normalizedCourseData.isTop),
                isScrolling: normalizedCourseData.isScrolling !== undefined ? Boolean(normalizedCourseData.isScrolling) : true,
                isPublished: normalizedCourseData.isPublished !== undefined ? Boolean(normalizedCourseData.isPublished) : true,
                updatedAt: now
            };
            currentCourses.unshift(targetCourse);
        }

        this.deletedCourseIds.delete(targetCourse.id);
        this.courses = currentCourses.filter(c => c && typeof c === 'object' && c.id);

        const fb = this._getFb();
        if (fb && fb.isCurrentUserAdmin()) {
            fb.saveCourseToCloud(targetCourse).catch(err => this._notifyCloudSyncError('save course', err));
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('courses-updated'));
        }
        return targetCourse;
    }

    updateCourseDisplayFlags(courseId, updates) {
        const existing = this.getCourseById(courseId);
        if (!existing || !updates || typeof updates !== 'object') return null;

        return this.saveCourse({
            id: existing.id,
            isTop: updates.isTop !== undefined ? Boolean(updates.isTop) : Boolean(existing.isTop),
            isScrolling: updates.isScrolling !== undefined
                ? Boolean(updates.isScrolling)
                : (existing.isScrolling !== undefined ? Boolean(existing.isScrolling) : true),
            isPublished: updates.isPublished !== undefined
                ? Boolean(updates.isPublished)
                : (existing.isPublished !== undefined ? Boolean(existing.isPublished) : true)
        });
    }

    deleteCourse(courseId) {
        this.deletedCourseIds.add(courseId);
        this.courses = this.getCourses().filter(c => c && c.id !== courseId);

        if (this.progress[courseId]) {
            delete this.progress[courseId];
        }

        const fb = this._getFb();
        if (fb && fb.isCurrentUserAdmin()) {
            fb.deleteCourseFromCloud(courseId).catch(err => this._notifyCloudSyncError('delete course', err));
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('courses-updated'));
            window.dispatchEvent(new CustomEvent('progress-updated'));
        }
    }

    saveLesson(courseId, lessonData) {
        const currentCourses = this.getCourses();
        const course = currentCourses.find(c => c.id === courseId);
        if (!course) return false;

        if (!course.lessons) course.lessons = [];

        const type = lessonData.type || 'video';
        const parsedVideo = type === 'video'
            ? this.parseVideoInput(lessonData.videoUrl || lessonData.videoId)
            : { source: '', videoUrl: '', videoId: '' };

        const lessonPayload = {
            id: lessonData.id || ('les-' + Date.now()),
            type: type,
            title: lessonData.title || 'Untitled Lesson',
            videoSource: type === 'video' ? (lessonData.videoSource || parsedVideo.source || 'youtube') : '',
            videoUrl: type === 'video' ? (lessonData.videoUrl || parsedVideo.videoUrl || '') : '',
            videoId: type === 'video' ? (parsedVideo.videoId || lessonData.videoId || '') : '',
            duration: lessonData.duration || '10 mins',
            description: lessonData.description || '',
            textContent: lessonData.textContent || '',
            examData: lessonData.examData || null
        };

        const existingIdx = course.lessons.findIndex(l => l && l.id === lessonPayload.id);
        if (existingIdx >= 0) {
            course.lessons[existingIdx] = lessonPayload;
        } else {
            course.lessons.push(lessonPayload);
        }

        course.updatedAt = Date.now();
        this.courses = currentCourses;

        const fb = this._getFb();
        if (fb && fb.isCurrentUserAdmin()) {
            fb.saveCourseToCloud(course).catch(err => this._notifyCloudSyncError('save lesson', err));
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('courses-updated'));
        }
        return lessonPayload;
    }

    saveLessonsBulk(courseId, rawItems = []) {
        const currentCourses = this.getCourses();
        const course = currentCourses.find(c => c.id === courseId);
        if (!course || !Array.isArray(rawItems) || rawItems.length === 0) {
            return { addedCount: 0, skippedCount: 0, storageWarning: false };
        }

        if (!Array.isArray(course.lessons)) course.lessons = [];
        const baseCount = course.lessons.length;
        const baseStamp = Date.now();
        let addedCount = 0;
        let skippedCount = 0;
        const newLessons = [];

        for (let i = 0; i < rawItems.length; i++) {
            const item = rawItems[i];
            if (!item) {
                skippedCount++;
                continue;
            }
            const rawUrl = typeof item === 'string' ? item : (item.videoUrl || item.videoId || '');
            const parsedVideo = this.parseVideoInput(rawUrl);
            if (!parsedVideo || !parsedVideo.source) {
                skippedCount++;
                continue;
            }

            const stepNum = baseCount + addedCount + 1;
            const title = (typeof item === 'object' && item.title && item.title.trim())
                ? item.title.trim()
                : `${stepNum}. ${(item.titlePrefix || 'Video Lesson').trim()} ${stepNum}`;

            newLessons.push({
                id: `les-${baseStamp}-${i}`,
                type: 'video',
                title,
                videoSource: parsedVideo.source,
                videoUrl: parsedVideo.videoUrl,
                videoId: parsedVideo.videoId,
                duration: (typeof item === 'object' && item.duration) ? item.duration : '10 mins',
                description: (typeof item === 'object' && item.description) ? item.description : '',
                textContent: '',
                examData: null
            });
            addedCount++;
        }

        if (addedCount === 0) {
            return { addedCount: 0, skippedCount, storageWarning: false };
        }

        course.lessons = course.lessons.concat(newLessons).slice(0, 300);
        course.updatedAt = Date.now();
        this.courses = currentCourses;

        const fb = this._getFb();
        if (fb && fb.isCurrentUserAdmin()) {
            fb.saveCourseToCloud(course).catch(err => this._notifyCloudSyncError('save lessons', err));
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('courses-updated'));
        }

        return { addedCount, skippedCount, storageWarning: false, totalLessons: course.lessons.length };
    }

    deleteLesson(courseId, lessonId) {
        const currentCourses = this.getCourses();
        const course = currentCourses.find(c => c.id === courseId);
        if (!course) return false;

        course.lessons = (course.lessons || []).filter(l => l && l.id !== lessonId);
        course.updatedAt = Date.now();
        this.courses = currentCourses;

        this.toggleLessonComplete(courseId, lessonId, false);

        const fb = this._getFb();
        if (fb && fb.isCurrentUserAdmin()) {
            fb.saveCourseToCloud(course).catch(err => this._notifyCloudSyncError('delete lesson', err));
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('courses-updated'));
        }
        return true;
    }

    // ==================== PROGRESS METHODS ====================
    getActiveUid() {
        const fb = this._getFb();
        const authUser = fb ? fb.getCurrentAuthUser() : null;
        if (authUser && authUser.uid) return authUser.uid;
        const student = this.getCurrentStudent();
        if (student && student.uid) return student.uid;
        return '';
    }

    getProgressKey(courseId) {
        const uid = this.getActiveUid();
        const student = this.getCurrentStudent();
        if (student && student.id) {
            return `${student.id}_${courseId}`;
        }
        if (uid) {
            return `${uid}_${courseId}`;
        }
        return courseId;
    }

    findProgressRecord(courseId) {
        if (!courseId) return null;
        const key = this.getProgressKey(courseId);
        if (this.progress[key]) return this.progress[key];

        const student = this.getCurrentStudent();
        const uid = this.getActiveUid();
        if (uid && this.progress[`${uid}_${courseId}`]) {
            return this.progress[`${uid}_${courseId}`];
        }
        if (uid || (student && student.id)) {
            const match = Object.values(this.progress || {}).find(rec =>
                rec &&
                rec.courseId === courseId &&
                ((uid && rec.uid === uid) || (student && student.id && rec.studentId === student.id))
            );
            if (match) return match;
        }
        return this.progress[courseId] || null;
    }

    _attachProgressMeta(courseId, record) {
        if (!record || typeof record !== 'object') return record;
        const student = this.getCurrentStudent();
        const uid = record.uid || this.getActiveUid();
        const studentId = record.studentId || (student && student.id ? student.id : '');
        const course = this.getCourseById(courseId);
        const totalLessons = course && Array.isArray(course.lessons) ? course.lessons.length : 0;
        const lessonIdSet = course && Array.isArray(course.lessons) ? new Set(course.lessons.map(l => l.id)) : null;
        const completedList = Array.isArray(record.completedLessons) ? record.completedLessons : [];
        const validCompletedCount = lessonIdSet ? completedList.filter(id => lessonIdSet.has(id)).length : completedList.length;
        const percentage = totalLessons > 0 ? Math.min(100, Math.round((validCompletedCount / totalLessons) * 100)) : 0;

        record.courseId = courseId;
        if (uid) record.uid = uid;
        if (studentId) record.studentId = studentId;
        record.completionStatus = {
            completedCount: validCompletedCount,
            totalLessons,
            percentage,
            isCompleted: totalLessons > 0 && percentage >= 100
        };
        record.updatedAt = Date.now();
        return record;
    }

    async saveExamResult(courseId, lessonId, scoreData) {
        const key = this.getProgressKey(courseId);
        if (!this.progress[key]) {
            this.progress[key] = { courseId, completedLessons: [], lastWatchedLessonId: lessonId, timestamps: {}, notes: {}, examResults: {} };
        }
        if (!this.progress[key].examResults) {
            this.progress[key].examResults = {};
        }

        this.progress[key].examResults[lessonId] = {
            score: scoreData.score || 0,
            totalQuestions: scoreData.totalQuestions || 0,
            percentage: scoreData.percentage || 0,
            passed: scoreData.passed || false,
            compilerLanguage: scoreData.compilerLanguage || '',
            codingNotes: scoreData.codingNotes || '',
            attemptedAt: Date.now()
        };

        if (scoreData.passed) {
            if (!Array.isArray(this.progress[key].completedLessons)) {
                this.progress[key].completedLessons = [];
            }
            if (!this.progress[key].completedLessons.includes(lessonId)) {
                this.progress[key].completedLessons.push(lessonId);
            }
        }

        this._attachProgressMeta(courseId, this.progress[key]);

        const fb = this._getFb();
        if (fb && fb.getCurrentAuthUser() && courseId !== 'demo-course') {
            try {
                await fb.saveProgressToCloud(key, this.progress[key], courseId);
            } catch (e) {
                console.warn('Could not save exam result to Firestore:', e);
            }
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('progress-updated'));
        }

        return this.progress[key].examResults[lessonId];
    }

    getExamResult(courseId, lessonId) {
        const courseProgress = this.findProgressRecord(courseId);
        if (courseProgress && courseProgress.examResults && courseProgress.examResults[lessonId]) {
            return courseProgress.examResults[lessonId];
        }
        return null;
    }

    getAllProgress() {
        return this.progress || {};
    }

    getCourseProgress(courseId) {
        const courseProgress = this.findProgressRecord(courseId) || { completedLessons: [], lastWatchedLessonId: null, timestamps: {} };
        const course = this.getCourseById(courseId);

        if (!course || !course.lessons || course.lessons.length === 0) {
            return {
                completedCount: 0,
                totalLessons: 0,
                percentage: 0,
                completedLessons: [],
                lastWatchedLessonId: null,
                timestamps: courseProgress.timestamps || {}
            };
        }

        const totalLessons = course.lessons.length;
        const lessonIdSet = new Set(course.lessons.map(l => l.id));
        const validCompleted = (courseProgress.completedLessons || []).filter(id => lessonIdSet.has(id));
        const completedCount = validCompleted.length;
        const percentage = Math.round((completedCount / totalLessons) * 100);

        return {
            completedCount,
            totalLessons,
            percentage,
            completedLessons: validCompleted,
            lastWatchedLessonId: courseProgress.lastWatchedLessonId || (course.lessons[0] ? course.lessons[0].id : null),
            timestamps: courseProgress.timestamps || {}
        };
    }

    toggleLessonComplete(courseId, lessonId, forceState = null) {
        const key = this.getProgressKey(courseId);
        if (!this.progress[key]) {
            const existing = this.findProgressRecord(courseId);
            this.progress[key] = existing
                ? { ...existing, completedLessons: [...(existing.completedLessons || [])] }
                : { courseId, completedLessons: [], lastWatchedLessonId: lessonId, timestamps: {}, notes: {}, examResults: {} };
        }

        let completed = Array.isArray(this.progress[key].completedLessons) ? [...this.progress[key].completedLessons] : [];
        const isAlreadyComplete = completed.includes(lessonId);

        const newState = forceState !== null ? forceState : !isAlreadyComplete;

        if (newState && !isAlreadyComplete) {
            completed.push(lessonId);
        } else if (!newState && isAlreadyComplete) {
            completed = completed.filter(id => id !== lessonId);
        }

        this.progress[key].completedLessons = completed;
        this.progress[key].lastWatchedLessonId = lessonId;
        this._attachProgressMeta(courseId, this.progress[key]);

        const fb = this._getFb();
        if (fb && fb.getCurrentAuthUser() && courseId !== 'demo-course') {
            fb.saveProgressToCloud(key, this.progress[key], courseId).catch(err => this._notifyCloudSyncError('save progress', err));
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('progress-updated'));
        }

        return this.getCourseProgress(courseId);
    }

    setLastWatched(courseId, lessonId) {
        const key = this.getProgressKey(courseId);
        if (!this.progress[key]) {
            const existing = this.findProgressRecord(courseId);
            this.progress[key] = existing
                ? { ...existing }
                : { courseId, completedLessons: [], lastWatchedLessonId: lessonId, timestamps: {}, notes: {}, examResults: {} };
        }
        this.progress[key].lastWatchedLessonId = lessonId;
        this._attachProgressMeta(courseId, this.progress[key]);

        const fb = this._getFb();
        if (fb && fb.getCurrentAuthUser() && courseId !== 'demo-course') {
            fb.saveProgressToCloud(key, this.progress[key], courseId).catch(() => {});
        }
    }

    saveLessonTimestamp(courseId, lessonId, timeInSeconds, forceCloud = false) {
        if (!courseId || !lessonId || isNaN(timeInSeconds) || timeInSeconds < 0) return;
        const key = this.getProgressKey(courseId);

        if (!this.progress[key]) {
            const existing = this.findProgressRecord(courseId);
            this.progress[key] = existing
                ? { ...existing }
                : { courseId, completedLessons: [], lastWatchedLessonId: lessonId, timestamps: {}, notes: {}, examResults: {} };
        }
        if (!this.progress[key].timestamps) {
            this.progress[key].timestamps = {};
        }

        const existingTs = this.progress[key].timestamps[lessonId] || 0;
        const floorTime = Math.floor(timeInSeconds);

        if (!forceCloud && Math.abs(existingTs - floorTime) < 2) return;

        this.progress[key].timestamps[lessonId] = floorTime;
        this.progress[key].lastWatchedLessonId = lessonId;
        this._attachProgressMeta(courseId, this.progress[key]);

        const flushRemote = () => {
            this._cloudTimestampSyncMap.set(key, Date.now());
            const pendingTimer = this._cloudTimestampTimers.get(key);
            if (pendingTimer) {
                clearTimeout(pendingTimer);
                this._cloudTimestampTimers.delete(key);
            }
            const snapshot = this.progress[key];
            const fb = this._getFb();
            if (!snapshot || !fb || !fb.getCurrentAuthUser() || courseId === 'demo-course') return;
            fb.saveProgressToCloud(key, snapshot, courseId).catch(() => {});
        };

        const lastSync = this._cloudTimestampSyncMap.get(key) || 0;
        const elapsed = Date.now() - lastSync;
        if (forceCloud || elapsed >= 5000) {
            flushRemote();
        } else if (!this._cloudTimestampTimers.has(key)) {
            const timer = setTimeout(flushRemote, Math.max(500, 5000 - elapsed));
            this._cloudTimestampTimers.set(key, timer);
        }
    }

    getLessonTimestamp(courseId, lessonId) {
        if (!courseId || !lessonId) return 0;
        const courseProgress = this.findProgressRecord(courseId);
        if (courseProgress && courseProgress.timestamps && courseProgress.timestamps[lessonId]) {
            return courseProgress.timestamps[lessonId] || 0;
        }
        return 0;
    }

    saveLessonNotes(courseId, lessonId, notesText) {
        if (!courseId || !lessonId) return;
        const key = this.getProgressKey(courseId);

        if (!this.progress[key]) {
            const existing = this.findProgressRecord(courseId);
            this.progress[key] = existing
                ? { ...existing }
                : { courseId, completedLessons: [], lastWatchedLessonId: lessonId, timestamps: {}, notes: {}, examResults: {} };
        }
        if (!this.progress[key].notes) {
            this.progress[key].notes = {};
        }

        this.progress[key].notes[lessonId] = typeof notesText === 'string' ? notesText : '';
        this._attachProgressMeta(courseId, this.progress[key]);

        const fb = this._getFb();
        if (fb && fb.getCurrentAuthUser() && courseId !== 'demo-course') {
            fb.saveProgressToCloud(key, this.progress[key], courseId).catch(() => {});
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('progress-updated'));
        }
    }

    getLessonNotes(courseId, lessonId) {
        if (!courseId || !lessonId) return '';
        const courseProgress = this.findProgressRecord(courseId);
        if (courseProgress && courseProgress.notes && typeof courseProgress.notes[lessonId] === 'string') {
            return courseProgress.notes[lessonId];
        }
        return '';
    }

    // ==================== EXAM ATTEMPTS (CLOUD PERSISTED) ====================
    async getExamAttempt(courseId, lessonId) {
        const fb = this._getFb();
        if (!fb || !fb.getCurrentAuthUser()) return null;
        try {
            return await fb.getExamAttemptFromCloud(courseId, lessonId);
        } catch (e) {
            return null;
        }
    }

    async saveExamAttempt(courseId, lessonId, attempt) {
        const fb = this._getFb();
        if (!fb || !fb.getCurrentAuthUser()) return false;
        try {
            return await fb.saveExamAttemptToCloud(courseId, lessonId, attempt);
        } catch (e) {
            return false;
        }
    }

    async clearExamAttempt(courseId, lessonId) {
        const fb = this._getFb();
        if (!fb || !fb.getCurrentAuthUser()) return false;
        try {
            return await fb.deleteExamAttemptFromCloud(courseId, lessonId);
        } catch (e) {
            return false;
        }
    }

    // ==================== STUDENT AUTH METHODS ====================
    getStudents() {
        return this.students || [];
    }

    getCurrentStudent() {
        return this.currentStudent;
    }

    async registerStudent({ fullName, sucCode, email, password }) {
        const fb = await this._ensureFb();
        if (!fb) {
            return { error: 'Firebase connection is unavailable. Please refresh the page.' };
        }
        const normSuc = (sucCode || '').trim().toUpperCase();
        const normEmail = (email || '').trim().toLowerCase();
        const nameVal = (fullName || '').trim();
        const pw = String(password || '');

        if (!nameVal || !normEmail || !pw) {
            return { error: 'Please fill in all required student information fields.' };
        }
        if (pw.length < 6) {
            return { error: 'Password must be at least 6 characters long.' };
        }

        const authRes = await fb.signUpWithEmail(normEmail, pw, nameVal);
        if (authRes.error) {
            return { error: authRes.error };
        }
        const authUser = authRes.user;

        const newStudent = {
            id: 'std-' + authUser.uid.slice(0, 16),
            uid: authUser.uid,
            fullName: nameVal,
            sucCode: normSuc,
            email: normEmail,
            collegeName: '',
            presentStudy: '',
            group: '',
            isAbhyas: false,
            createdAt: Date.now()
        };

        try {
            await fb.saveStudentToCloud(newStudent);
        } catch (err) {
            return { error: this._formatCloudError('save student account', err) };
        }
        this.currentStudent = newStudent;
        if (!this.students.some(s => s.id === newStudent.id)) {
            this.students = [newStudent, ...this.students];
        }

        await this._reportSessionLogin(newStudent);

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('student-auth-changed'));
            window.dispatchEvent(new CustomEvent('registrations-updated'));
        }
        return { success: true, student: newStudent };
    }

    async createStudentByAdmin({ fullName, sucCode = '', email = '', collegeName = '', presentStudy = '', password = '' } = {}) {
        const fb = await this._ensureFb();
        if (!fb || !fb.isCurrentUserAdmin()) {
            return { error: 'Superadmin authentication is required to create student accounts.' };
        }

        const nameVal = String(fullName || '').trim();
        const normSuc = String(sucCode || '').trim().toUpperCase();
        const normEmail = String(email || '').trim().toLowerCase();
        const pw = String(password || '');

        if (!nameVal) {
            return { error: 'Student Full Name is required.' };
        }
        if (!normEmail || !normEmail.includes('@')) {
            return { error: 'A valid Email ID is required for student cloud authentication.' };
        }
        if (pw.length < 6) {
            return { error: 'Account Password must be at least 6 characters long.' };
        }

        const allStudents = this.getStudents();
        if (normSuc && allStudents.some(s => s && s.sucCode && s.sucCode.toUpperCase() === normSuc)) {
            return { error: `SUC Code "${normSuc}" already exists.` };
        }
        if (allStudents.some(s => s && s.email && s.email.toLowerCase() === normEmail)) {
            return { error: `Email "${normEmail}" is already registered.` };
        }

        const authRes = await fb.createStudentAuthWithSecondaryApp(normEmail, pw, nameVal);
        if (authRes.error) {
            return { error: authRes.error };
        }

        const studentUid = authRes.uid;
        const newStudent = {
            id: 'std-' + studentUid.slice(0, 16),
            uid: studentUid,
            fullName: nameVal,
            sucCode: normSuc,
            email: normEmail,
            collegeName: String(collegeName || '').trim(),
            presentStudy: String(presentStudy || '').trim(),
            group: String(presentStudy || '').trim(),
            isAbhyas: false,
            createdBySuperadmin: true,
            createdAt: Date.now()
        };

        try {
            await fb.saveStudentToCloud(newStudent);
        } catch (err) {
            return { error: this._formatCloudError('save student account', err) };
        }

        if (!this.students.some(s => s.id === newStudent.id)) {
            this.students = [newStudent, ...this.students];
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('registrations-updated'));
            window.dispatchEvent(new CustomEvent('student-auth-changed'));
        }
        return { success: true, student: newStudent };
    }

    async loginStudent(identifier, password) {
        const fb = await this._ensureFb();
        if (!fb) {
            return { error: 'Firebase connection is unavailable. Please refresh the page.' };
        }
        const email = String(identifier || '').trim().toLowerCase();
        const pw = String(password || '');

        if (!email || !pw) {
            return { error: 'Please enter your registered Email address and password.' };
        }
        if (!email.includes('@')) {
            return { error: 'Please enter your registered Email address (e.g. student@example.com).' };
        }

        const authRes = await fb.signInWithEmail(email, pw);
        if (authRes.error) {
            return { error: authRes.error };
        }

        const authUser = authRes.user;
        await this._handleFirebaseAuthState(fb, authUser);

        if (!this.currentStudent) {
            const fallbackStudent = {
                id: 'std-' + authUser.uid.slice(0, 16),
                uid: authUser.uid,
                fullName: authUser.displayName || authUser.email.split('@')[0] || 'Student',
                sucCode: '',
                email: authUser.email || email,
                collegeName: '',
                presentStudy: '',
                group: '',
                createdAt: Date.now()
            };
            try {
                await fb.saveStudentToCloud(fallbackStudent);
            } catch (err) {
                return { error: this._formatCloudError('load student profile', err) };
            }
            this.currentStudent = fallbackStudent;
            await this._reportSessionLogin(fallbackStudent);
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('student-auth-changed'));
        }
        return { success: true, student: this.currentStudent };
    }

    async signInStudentWithGoogle() {
        const fb = await this._ensureFb();
        if (!fb) {
            return { error: 'Firebase connection is unavailable. Please refresh the page.' };
        }
        try {
            const authUser = await fb.signInWithGoogle();
            if (!authUser) {
                return { error: 'Google Sign-In did not return a user account.' };
            }
            await this._handleFirebaseAuthState(fb, authUser);

            if (!this.currentStudent) {
                const studentObj = {
                    id: 'std-' + authUser.uid.slice(0, 16),
                    uid: authUser.uid,
                    fullName: authUser.displayName || (authUser.email ? authUser.email.split('@')[0] : 'Student'),
                    sucCode: '',
                    email: (authUser.email || '').toLowerCase(),
                    collegeName: '',
                    presentStudy: '',
                    group: '',
                    createdAt: Date.now()
                };
                await fb.saveStudentToCloud(studentObj);
                this.currentStudent = studentObj;
                await this._reportSessionLogin(studentObj);
            }

            if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('student-auth-changed'));
                window.dispatchEvent(new CustomEvent('registrations-updated'));
            }
            return { success: true, student: this.currentStudent };
        } catch (err) {
            return { error: (err && err.message) ? err.message : 'Google Sign-In failed or was cancelled.' };
        }
    }

    async loginOrRegisterAbhyasStudent({ name, email, group, sucCode, silentSession = false }) {
        const fb = await this._ensureFb();
        if (!fb) {
            return { error: 'Firebase connection is unavailable.' };
        }
        const normSuc = (sucCode || '').trim().toUpperCase();
        const normEmail = (email || '').trim().toLowerCase();

        if (!silentSession) {
            const curUser = fb.getCurrentAuthUser();
            let authUser = curUser;
            if (!authUser) {
                authUser = await fb.ensureAnonymousAuth();
                if (!authUser || authUser.error) {
                    return { error: (authUser && authUser.error) || 'Please log in with Email or Google to verify your cloud session.' };
                }
            }

            try {
                const existingOwned = await fb.getStudentByUidFromCloud(authUser.uid);
                const studentObj = {
                    id: (existingOwned && existingOwned.id) || ('std-' + authUser.uid.slice(0, 16)),
                    uid: authUser.uid,
                    fullName: name || (existingOwned && existingOwned.fullName) || 'Abhyas Student',
                    sucCode: normSuc,
                    email: normEmail || (existingOwned && existingOwned.email) || '',
                    group: group || (existingOwned && existingOwned.group) || '',
                    presentStudy: group || (existingOwned && existingOwned.presentStudy) || '',
                    collegeName: (existingOwned && existingOwned.collegeName) || '',
                    isAbhyas: true
                };

                await fb.saveStudentToCloud(studentObj);
                this.currentStudent = studentObj;
                if (!this.students.some(s => s.id === studentObj.id)) {
                    this.students = [studentObj, ...this.students];
                }
                await this._reportSessionLogin(studentObj);

                if (typeof window !== 'undefined') {
                    window.dispatchEvent(new CustomEvent('student-auth-changed'));
                    window.dispatchEvent(new CustomEvent('registrations-updated'));
                }
                return { success: true, student: studentObj };
            } catch (err) {
                return { error: this._formatCloudError('verify Abhyas account', err) };
            }
        }

        // Silent lookup save from Superadmin Portal
        if (!fb.isCurrentUserAdmin()) {
            return { error: 'Superadmin session required.' };
        }
        const existing = this.getStudentBySucOrEmail(normSuc, normEmail);
        const studentObj = existing ? {
            ...existing,
            fullName: name || existing.fullName,
            email: normEmail || existing.email,
            group: group || existing.group,
            presentStudy: group || existing.presentStudy || existing.group || '',
            sucCode: normSuc || existing.sucCode,
            isAbhyas: true
        } : {
            id: 'std-abhyas-' + (normSuc || Date.now()),
            fullName: name || 'Abhyas Student',
            sucCode: normSuc,
            email: normEmail,
            group: group || '',
            presentStudy: group || '',
            collegeName: '',
            isAbhyas: true
        };

        await fb.saveStudentToCloud(studentObj);
        if (!existing) {
            this.students = [studentObj, ...this.students];
        } else {
            this.students = this.students.map(s => (s.id === studentObj.id ? studentObj : s));
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('student-auth-changed'));
            window.dispatchEvent(new CustomEvent('registrations-updated'));
        }
        return { success: true, student: studentObj };
    }

    getStudentBySucOrEmail(sucCode, email) {
        const allStudents = this.getStudents();
        const normSuc = (sucCode || '').trim().toUpperCase();
        const normEmail = (email || '').trim().toLowerCase();

        return allStudents.find(s =>
            (normSuc && s.sucCode && s.sucCode.toUpperCase() === normSuc) ||
            (normEmail && s.email && s.email.toLowerCase() === normEmail)
        ) || null;
    }

    async logoutStudent(skipServerNotify = false) {
        const fb = this._getFb();
        const sid = this._cachedSessionId;
        this._stopSessionHeartbeat();
        this.currentStudent = null;

        if (fb) {
            if (!skipServerNotify && sid && fb.getCurrentAuthUser()) {
                try {
                    await fb.deleteSessionFromCloud(sid);
                } catch (e) {}
            }
            fb.clearPrivateListeners();
            try {
                await fb.signOutGoogle();
            } catch (e) {}
        }

        this._cachedSessionId = '';
        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('student-auth-changed'));
        }
    }

    async changeStudentPassword({ identifier = '', currentPassword = '', newPassword = '' } = {}) {
        const fb = await this._ensureFb();
        if (!fb) {
            return { error: 'Firebase connection is unavailable.' };
        }

        const authUser = fb.getCurrentAuthUser();
        if (!authUser) {
            // Logged-out user: send Firebase password reset email
            const targetEmail = String(identifier || '').trim();
            if (!targetEmail || !targetEmail.includes('@')) {
                return { error: 'Please log in first, or enter your registered Email address to receive a password reset link.' };
            }
            const resetRes = await fb.sendPasswordReset(targetEmail);
            if (resetRes && resetRes.error) {
                return { error: resetRes.error };
            }
            return {
                success: true,
                resetEmailSent: true,
                message: `Password reset email sent to ${targetEmail}. Check your inbox to set a new password.`
            };
        }

        if (Array.isArray(authUser.providerIds) && !authUser.providerIds.includes('password') && authUser.providerIds.includes('google.com')) {
            return { error: 'You signed in with Google. Please manage your password through your Google Account security settings.' };
        }

        const nextPw = String(newPassword || '');
        if (nextPw.length < 6) {
            return { error: 'New password must be at least 6 characters long.' };
        }
        if (currentPassword && nextPw === currentPassword) {
            return { error: 'New password must be different from your current password.' };
        }

        const res = await fb.changePasswordWithEmail(currentPassword, nextPw);
        if (res && res.error) {
            return { error: res.error };
        }

        if (this.currentStudent && this.currentStudent.id) {
            const stamp = Date.now();
            this.currentStudent = { ...this.currentStudent, passwordUpdatedAt: stamp };
            try {
                await fb.saveStudentToCloud(this.currentStudent);
            } catch (e) {}
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('student-auth-changed'));
        }
        return { success: true, student: this.currentStudent };
    }

    async sendStudentPasswordReset(email) {
        const fb = await this._ensureFb();
        if (!fb) return { error: 'Firebase connection is unavailable.' };
        return await fb.sendPasswordReset(email);
    }

    async deleteStudentAccount({ studentId = '', registrationId = '', sucCode = '', email = '' } = {}) {
        const fb = this._getFb();
        const normId = String(studentId || '').trim();
        const normRegId = String(registrationId || '').trim();
        const normSuc = String(sucCode || '').trim().toUpperCase();
        const normEmail = String(email || '').trim().toLowerCase();

        if (!normId && !normRegId && !normSuc && !normEmail) return false;

        if (normId) this.deletedStudentKeys.add(`id:${normId}`);
        if (normSuc && normSuc !== 'N/A') this.deletedStudentKeys.add(`suc:${normSuc}`);
        if (normEmail && normEmail !== 'n/a') this.deletedStudentKeys.add(`email:${normEmail}`);
        if (normRegId) this.deletedRegistrationIds.add(normRegId);

        const matchesTarget = (rec) => {
            if (!rec || typeof rec !== 'object') return false;
            const recId = rec.id ? String(rec.id).trim() : '';
            const recStudentId = rec.studentId ? String(rec.studentId).trim() : '';
            const recSuc = rec.sucCode ? String(rec.sucCode).trim().toUpperCase() : '';
            const recEmail = rec.email ? String(rec.email).trim().toLowerCase() : '';
            return (
                (normId && (recId === normId || recStudentId === normId)) ||
                (normSuc && normSuc !== 'N/A' && recSuc === normSuc) ||
                (normEmail && normEmail !== 'n/a' && recEmail === normEmail)
            );
        };

        const prevStudents = this.getStudents();
        const prevRegs = this.getCourseRegistrations();
        const targetStudentIds = prevStudents.filter(matchesTarget).map(s => s.id);
        if (normId && !targetStudentIds.includes(normId)) targetStudentIds.push(normId);
        const targetRegIds = prevRegs.filter(r => (normRegId && r.id === normRegId) || matchesTarget(r)).map(r => r.id);
        if (normRegId && !targetRegIds.includes(normRegId)) targetRegIds.push(normRegId);

        this.students = prevStudents.filter(s => !matchesTarget(s));
        this.registrations = prevRegs.filter(r => {
            if (!r) return false;
            if (normRegId && r.id === normRegId) return false;
            return !matchesTarget(r);
        });

        if (fb && fb.isCurrentUserAdmin()) {
            for (const regId of targetRegIds) {
                try { await fb.deleteRegistrationFromCloud(regId); } catch (e) {}
            }
            for (const sid of targetStudentIds) {
                try { await fb.deleteStudentFromCloud(sid); } catch (e) {}
                try { await fb.revokeSessionsForStudentInCloud(sid); } catch (e) {}
            }
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('registrations-updated'));
            window.dispatchEvent(new CustomEvent('student-auth-changed'));
        }
        return true;
    }

    async updateStudentAccount(match = {}, updates = {}) {
        const fb = this._getFb();
        const origId = String(match.studentId || '').trim();
        const origSuc = String(match.sucCode || '').trim().toUpperCase();
        const origEmail = String(match.email || '').trim().toLowerCase();

        const newFullName = updates.fullName !== undefined ? String(updates.fullName).trim() : undefined;
        const newSucCode = updates.sucCode !== undefined ? String(updates.sucCode).trim().toUpperCase() : undefined;
        const newEmail = updates.email !== undefined ? String(updates.email).trim().toLowerCase() : undefined;
        const newCollegeName = updates.collegeName !== undefined ? String(updates.collegeName).trim() : undefined;
        const newPresentStudy = updates.presentStudy !== undefined ? String(updates.presentStudy).trim() : undefined;

        const matchesTarget = (rec) => {
            if (!rec || typeof rec !== 'object') return false;
            const recId = rec.id ? String(rec.id).trim() : '';
            const recStudentId = rec.studentId ? String(rec.studentId).trim() : '';
            const recSuc = rec.sucCode ? String(rec.sucCode).trim().toUpperCase() : '';
            const recEmail = rec.email ? String(rec.email).trim().toLowerCase() : '';
            return (
                (origId && (recId === origId || recStudentId === origId)) ||
                (origSuc && origSuc !== 'N/A' && recSuc === origSuc) ||
                (origEmail && origEmail !== 'n/a' && recEmail === origEmail)
            );
        };

        let updatedStudentRef = null;
        const allStudents = this.getStudents();
        let foundInStudents = false;

        this.students = allStudents.map(st => {
            if (!matchesTarget(st)) return st;
            foundInStudents = true;
            const next = {
                ...st,
                ...(newFullName !== undefined && newFullName !== '' ? { fullName: newFullName } : {}),
                ...(newSucCode !== undefined ? { sucCode: newSucCode } : {}),
                ...(newEmail !== undefined ? { email: newEmail } : {}),
                ...(newCollegeName !== undefined ? { collegeName: newCollegeName } : {}),
                ...(newPresentStudy !== undefined ? { presentStudy: newPresentStudy, group: newPresentStudy } : {})
            };
            updatedStudentRef = next;
            return next;
        });

        if (!foundInStudents && (newFullName || newEmail || newSucCode)) {
            const created = {
                id: origId || ('std-' + Date.now()),
                fullName: newFullName || 'Student',
                sucCode: newSucCode || (origSuc !== 'N/A' ? origSuc : ''),
                email: newEmail || (origEmail !== 'n/a' ? origEmail : ''),
                collegeName: newCollegeName || '',
                presentStudy: newPresentStudy || '',
                group: newPresentStudy || '',
                createdAt: Date.now()
            };
            this.students.push(created);
            updatedStudentRef = created;
        }

        const updatedRegs = [];
        this.registrations = this.getCourseRegistrations().map(reg => {
            if (!matchesTarget(reg)) return reg;
            const nextReg = {
                ...reg,
                ...(updatedStudentRef && updatedStudentRef.id ? { studentId: updatedStudentRef.id } : {}),
                ...(newFullName !== undefined && newFullName !== '' ? { fullName: newFullName } : {}),
                ...(newSucCode !== undefined ? { sucCode: newSucCode } : {}),
                ...(newEmail !== undefined ? { email: newEmail } : {}),
                ...(newCollegeName !== undefined ? { collegeName: newCollegeName } : {}),
                ...(newPresentStudy !== undefined ? { presentStudy: newPresentStudy } : {})
            };
            updatedRegs.push(nextReg);
            return nextReg;
        });

        if (fb && fb.isCurrentUserAdmin()) {
            if (updatedStudentRef) {
                try { await fb.saveStudentToCloud(updatedStudentRef); } catch (e) {}
            }
            for (const reg of updatedRegs) {
                try { await fb.saveRegistrationToCloud(reg); } catch (e) {}
            }
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('registrations-updated'));
            window.dispatchEvent(new CustomEvent('student-auth-changed'));
        }
        return { success: true, student: updatedStudentRef };
    }

    async removeCourseRegistration(registrationId, courseId = '', match = {}) {
        const fb = this._getFb();
        const normRegId = String(registrationId || '').trim();
        const normCourseId = String(courseId || '').trim();
        const normSuc = String(match.sucCode || '').trim().toUpperCase();
        const normEmail = String(match.email || '').trim().toLowerCase();
        const normStudentId = String(match.studentId || '').trim();

        if (normRegId) this.deletedRegistrationIds.add(normRegId);

        const prevRegs = this.getCourseRegistrations();
        const removedIds = [];

        this.registrations = prevRegs.filter(r => {
            if (!r) return false;
            if (normRegId && r.id === normRegId) {
                removedIds.push(r.id);
                return false;
            }
            if (!normRegId && normCourseId && r.courseId === normCourseId) {
                const sameStudent = (normStudentId && r.studentId === normStudentId) ||
                    (normSuc && r.sucCode && r.sucCode.toUpperCase() === normSuc) ||
                    (normEmail && r.email && r.email.toLowerCase() === normEmail);
                if (sameStudent) {
                    removedIds.push(r.id);
                    return false;
                }
            }
            return true;
        });

        if (normRegId && !removedIds.includes(normRegId)) removedIds.push(normRegId);

        if (fb && fb.getCurrentAuthUser()) {
            for (const rid of removedIds) {
                try { await fb.deleteRegistrationFromCloud(rid); } catch (e) {}
            }
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('registrations-updated'));
        }
        return true;
    }

    // ==================== COURSE REGISTRATION METHODS ====================
    getCourseRegistrations() {
        return this.registrations || [];
    }

    isStudentRegisteredForCourse(courseId, student) {
        if (!student) return false;
        const regs = this.getCourseRegistrations();
        const sId = student.id ? String(student.id).trim() : '';
        const sUid = student.uid ? String(student.uid).trim() : '';
        const sSuc = student.sucCode ? String(student.sucCode).trim().toLowerCase() : '';
        const sEmail = student.email ? String(student.email).trim().toLowerCase() : '';
        return regs.some(r =>
            r && r.courseId === courseId && (
                (sId && r.studentId && String(r.studentId).trim() === sId) ||
                (sUid && r.uid && String(r.uid).trim() === sUid) ||
                (sSuc && r.sucCode && String(r.sucCode).trim().toLowerCase() === sSuc) ||
                (sEmail && r.email && String(r.email).trim().toLowerCase() === sEmail)
            )
        );
    }

    async registerCourse(regData) {
        const fb = this._getFb();
        const authUser = fb ? fb.getCurrentAuthUser() : null;
        if (!fb || !authUser) {
            return { error: 'Please log in before registering for a course.' };
        }

        const allRegs = this.getCourseRegistrations();
        const newSuc = (regData.sucCode || '').trim().toUpperCase();
        const newEmail = (regData.email || '').trim().toLowerCase();

        const existingIdx = allRegs.findIndex(r => r.courseId === regData.courseId && (
            (r.uid && r.uid === authUser.uid) ||
            (r.sucCode && newSuc && r.sucCode === newSuc) ||
            (r.email && newEmail && r.email === newEmail)
        ));

        const newReg = {
            id: (existingIdx >= 0 && allRegs[existingIdx].id)
                ? allRegs[existingIdx].id
                : ('reg-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6)),
            uid: authUser.uid,
            courseId: regData.courseId,
            courseTitle: regData.courseTitle || '',
            studentId: regData.studentId || (this.currentStudent ? this.currentStudent.id : ''),
            fullName: (regData.fullName || '').trim(),
            sucCode: newSuc,
            collegeName: (regData.collegeName || '').trim(),
            email: newEmail,
            presentStudy: (regData.presentStudy || '').trim(),
            registeredAt: Date.now()
        };

        if (existingIdx >= 0) {
            allRegs[existingIdx] = newReg;
        } else {
            allRegs.push(newReg);
        }
        this.registrations = allRegs;

        try {
            await fb.saveRegistrationToCloud(newReg);
        } catch (err) {
            return { error: this._formatCloudError('register for course', err) };
        }

        const currentStudent = this.getCurrentStudent();
        if (currentStudent && (newReg.collegeName || newReg.presentStudy || newReg.sucCode)) {
            currentStudent.collegeName = newReg.collegeName || currentStudent.collegeName || '';
            currentStudent.presentStudy = newReg.presentStudy || currentStudent.presentStudy || '';
            if (newReg.sucCode) currentStudent.sucCode = newReg.sucCode;
            this.currentStudent = currentStudent;

            const allStudents = this.getStudents();
            const sIdx = allStudents.findIndex(s => s.id === currentStudent.id);
            if (sIdx >= 0) {
                allStudents[sIdx] = currentStudent;
                this.students = allStudents;
            }
            try {
                await fb.saveStudentToCloud(currentStudent);
            } catch (e) {}
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('registrations-updated'));
        }

        return { success: true, registration: newReg };
    }

    async resetToDefault() {
        const fb = this._getFb();
        this.getCourses().forEach(c => {
            this.deletedCourseIds.add(c.id);
        });
        this.courses = [];
        this.progress = {};
        this.registrations = [];

        if (fb && fb.isCurrentUserAdmin()) {
            try {
                await fb.resetCoursesInCloud();
            } catch (e) {
                console.warn('Cloud resetCoursesInCloud error:', e);
            }
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('courses-updated'));
            window.dispatchEvent(new CustomEvent('progress-updated'));
            window.dispatchEvent(new CustomEvent('registrations-updated'));
        }
    }

    // ==================== ABHYAS URL ENCODE / DECODE HELPERS ====================
    encodeAbhyasToken(value) {
        const raw = String(value || '').trim();
        if (!raw) return '';
        try {
            const utf8Bytes = new TextEncoder().encode(raw);
            let bin = '';
            utf8Bytes.forEach((b) => { bin += String.fromCharCode(b); });
            return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
        } catch (e) {
            try {
                return btoa(unescape(encodeURIComponent(raw))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
            } catch (err) {
                return encodeURIComponent(raw);
            }
        }
    }

    decodeAbhyasToken(token) {
        const clean = String(token || '').trim();
        if (!clean || !/^[A-Za-z0-9+/_=-]{4,}$/.test(clean)) return '';
        try {
            const norm = clean.replace(/-/g, '+').replace(/_/g, '/');
            const padded = norm + '='.repeat((4 - (norm.length % 4)) % 4);
            const bin = atob(padded);
            const bytes = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i += 1) {
                bytes[i] = bin.charCodeAt(i);
            }
            const decoded = new TextDecoder().decode(bytes);
            // Validate printable UTF-8 characters only
            if (!decoded || /[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(decoded)) return '';
            return decoded.trim();
        } catch (e) {
            return '';
        }
    }

    decodeAbhyasInput(rawInput) {
        const original = String(rawInput || '').trim();
        if (!original) {
            return { rawInput: '', decodedText: '', decodedUrl: '', sucCode: '', wasEncoded: false };
        }

        const safeUriDecode = (str) => {
            let cur = String(str || '').trim();
            for (let i = 0; i < 2; i += 1) {
                if (!/%[0-9A-Fa-f]{2}/.test(cur)) break;
                try {
                    const next = decodeURIComponent(cur);
                    if (next === cur) break;
                    cur = next;
                } catch (e) {
                    break;
                }
            }
            return cur;
        };

        let decodedText = safeUriDecode(original);
        let wasEncoded = decodedText !== original;
        let decodedUrl = /^https?:\/\//i.test(decodedText) ? decodedText : '';

        // Check query/hash params like ?abhyas=... or ?suc=... or ?abhyasUrl=...
        const paramMatch = decodedText.match(/(?:^|[?&#])(?:abhyasUrl|abhyas|suc|code|token|url)=([^&#\s]+)/i);
        if (paramMatch && paramMatch[1]) {
            const paramVal = safeUriDecode(paramMatch[1]);
            const tokenDecoded = this.decodeAbhyasToken(paramVal);
            const resolvedParam = tokenDecoded || paramVal;
            if (tokenDecoded) wasEncoded = true;
            decodedText = resolvedParam;
            if (/^https?:\/\//i.test(resolvedParam)) {
                decodedUrl = resolvedParam;
            }
        } else {
            // Try decoding whole input if it is a Base64/Base64URL token
            const tokenDecoded = this.decodeAbhyasToken(decodedText);
            if (tokenDecoded && (/^https?:\/\//i.test(tokenDecoded) || /\d{10}/.test(tokenDecoded))) {
                decodedText = safeUriDecode(tokenDecoded);
                wasEncoded = true;
                if (/^https?:\/\//i.test(decodedText)) {
                    decodedUrl = decodedText;
                }
            }
        }

        // If decodedText became a nested URL with query params, extract one more time
        if (/^https?:\/\//i.test(decodedText)) {
            decodedUrl = decodedText;
            const nestedMatch = decodedText.match(/(?:[?&#])(?:abhyasUrl|abhyas|suc|code|token)=([^&#\s]+)/i);
            if (nestedMatch && nestedMatch[1]) {
                const innerVal = safeUriDecode(nestedMatch[1]);
                const innerDecoded = this.decodeAbhyasToken(innerVal);
                if (innerDecoded) {
                    wasEncoded = true;
                    decodedText = innerDecoded;
                } else {
                    decodedText = innerVal;
                }
            }
        }

        // Extract 10-digit SUC code (preferring explicit 10+ digit sequence)
        let sucCode = '';
        const digitGroup = decodedText.match(/(\d{10,})/);
        if (digitGroup && digitGroup[1]) {
            sucCode = digitGroup[1].slice(-10);
        } else {
            const digitsOnly = decodedText.replace(/\D/g, '');
            if (digitsOnly.length >= 10) {
                sucCode = digitsOnly.slice(-10);
            }
        }

        return {
            rawInput: original,
            decodedText,
            decodedUrl,
            sucCode,
            wasEncoded
        };
    }

    encodeAbhyasUrl(rawInput, baseOrigin = '') {
        const clean = String(rawInput || '').trim();
        const origin = baseOrigin || (typeof window !== 'undefined' && window.location && window.location.origin ? window.location.origin : '');
        const decoded = this.decodeAbhyasInput(clean);
        const targetPayload = decoded.decodedUrl || decoded.sucCode || decoded.decodedText || clean;
        const token = this.encodeAbhyasToken(targetPayload);
        const encodedPortalLink = token
            ? `${origin ? origin.replace(/\/+$/, '') : ''}/?abhyas=${encodeURIComponent(token)}`
            : '';
        const percentEncoded = clean ? encodeURIComponent(clean) : '';

        return {
            rawInput: clean,
            sucCode: decoded.sucCode,
            targetPayload,
            token,
            encodedPortalLink,
            percentEncoded
        };
    }
}

if (typeof window !== 'undefined') {
    window.UseasStore = new StoreManager();
}
