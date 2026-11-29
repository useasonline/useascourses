/**
 * useas - Data Store & State Management Module (store.js)
 * Safely merges LocalStorage + Firebase Realtime Database so newly created courses & videos never get overwritten.
 */

const STORAGE_KEYS = {
    COURSES: 'useas_courses_v1',
    PROGRESS: 'useas_progress_v1',
    STUDENTS: 'useas_students_v1',
    CURRENT_STUDENT: 'useas_current_student_v1',
    REGISTRATIONS: 'useas_registrations_v1',
    ADMIN_PROFILE: 'useas_admin_profile_v1',
    ADMIN_SESSION: 'useas_admin_session_v1',
    SITE_SETTINGS: 'useas_site_settings_v1'
};

const DEFAULT_SITE_SETTINGS = {
    showAbhyasLogin: false,
    showStudentSucField: false
};

const DEFAULT_ADMIN_PROFILE = {
    email: 'ssrdevelopers@gmail.com',
    name: 'SSR Developers Admin',
    password: 'adminpassword',
    photo: ''
};

const DEFAULT_THUMB_FULLSTACK = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 450'%3E%3Cdefs%3E%3ClinearGradient id='g1' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%234338ca'/%3E%3Cstop offset='100%25' stop-color='%237c3aed'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='800' height='450' fill='url(%23g1)'/%3E%3Ccircle cx='680' cy='90' r='120' fill='rgba(255,255,255,0.08)'/%3E%3Ccircle cx='120' cy='380' r='140' fill='rgba(255,255,255,0.06)'/%3E%3Ctext x='60' y='205' fill='%23ffffff' font-family='Arial,sans-serif' font-size='44' font-weight='bold'%3EFull-Stack Web Dev%3C/text%3E%3Ctext x='60' y='258' fill='%23e0e7ff' font-family='Arial,sans-serif' font-size='24'%3EHTML · CSS · JavaScript · React · Node.js%3C/text%3E%3C/svg%3E";
const DEFAULT_THUMB_PYTHON = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 450'%3E%3Cdefs%3E%3ClinearGradient id='g2' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%230284c7'/%3E%3Cstop offset='100%25' stop-color='%234f46e5'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='800' height='450' fill='url(%23g2)'/%3E%3Ccircle cx='690' cy='360' r='130' fill='rgba(255,255,255,0.08)'/%3E%3Ccircle cx='110' cy='90' r='110' fill='rgba(255,255,255,0.06)'/%3E%3Ctext x='60' y='205' fill='%23ffffff' font-family='Arial,sans-serif' font-size='44' font-weight='bold'%3EPython Essentials%3C/text%3E%3Ctext x='60' y='258' fill='%23dbeafe' font-family='Arial,sans-serif' font-size='24'%3ECore Syntax · Data Structures · Practice%3C/text%3E%3C/svg%3E";

const DEFAULT_COURSES = [
    {
        id: 'course-101',
        title: 'Full-Stack Web Development Bootcamp',
        category: 'Web Development',
        level: 'Beginner',
        isTop: true,
        isScrolling: true,
        isPublished: true,
        thumbnail: DEFAULT_THUMB_FULLSTACK,
        description: 'Learn HTML, CSS, JavaScript, React, and Node.js to build modern web applications from scratch.',
        lessons: [
            {
                id: 'les-101-1',
                type: 'video',
                title: '1. HTML5 & CSS3 Masterclass (Video)',
                videoUrl: 'https://www.youtube.com/watch?v=G3e-cpL7ofc',
                videoId: 'G3e-cpL7ofc',
                duration: '15 mins',
                description: 'Introduction to document structures, semantic markup, CSS Grid and Flexbox.'
            },
            {
                id: 'les-101-2',
                type: 'test',
                title: '2. HTML & Web Architecture Proctored Test (Exam)',
                duration: '15 mins',
                description: 'Proctored online examination on HTML5 semantics and modern web browser architecture.',
                examData: {
                    durationMins: 15,
                    passPercentage: 60,
                    instructions: 'Rules: No cheating allowed. Camera & microphone MUST be active throughout the test. Tab switching is strictly monitored and flagged.',
                    questions: [
                        {
                            id: 'q1',
                            question: 'What does HTML stand for?',
                            options: [
                                'Hyper Text Markup Language',
                                'High Tech Modern Language',
                                'Hyperlink Text Machine Language',
                                'Home Tool Markup Language'
                            ],
                            correctAnswer: 0
                        },
                        {
                            id: 'q2',
                            question: 'Which HTML element is used for the largest heading?',
                            options: ['<heading>', '<h6>', '<h1>', '<head>'],
                            correctAnswer: 2
                        },
                        {
                            id: 'q3',
                            question: 'What is the correct HTML element for inserting a line break?',
                            options: ['<break>', '<br>', '<lb>', '<newline>'],
                            correctAnswer: 1
                        }
                    ]
                }
            },
            {
                id: 'les-101-3',
                type: 'text',
                title: '3. Modern Frontend Architecture Notes (Article)',
                duration: '5 mins',
                description: 'Essential reading on Component-Based Architecture and State Management.',
                textContent: '### Modern Web Architecture Overview\n\nModern frontend web applications rely on key principles:\n\n1. **Component-Driven Architecture**: Building user interfaces using small, isolated, and reusable component blocks.\n2. **Declarative State Management**: Keeping state localized or central while automatically re-rendering target DOM trees.\n3. **Single Page Applications (SPAs)**: Routing client-side without full page reloads to maximize user experience speed.'
            }
        ]
    },
    {
        id: 'course-102',
        title: 'Python Programming Essentials',
        category: 'Programming',
        level: 'All Levels',
        isTop: false,
        isScrolling: true,
        isPublished: true,
        thumbnail: DEFAULT_THUMB_PYTHON,
        description: 'Master Python fundamentals, data structures, object-oriented programming, and automation scripts.',
        lessons: [
            {
                id: 'les-102-1',
                type: 'video',
                title: '1. Python Installation & Fundamentals',
                videoUrl: 'https://www.youtube.com/watch?v=rfscVS0vtbw',
                videoId: 'rfscVS0vtbw',
                duration: '12 mins',
                description: 'Setting up Python environment, variables, data types, and basic operations.'
            },
            {
                id: 'les-102-2',
                type: 'test',
                title: '2. Python Core Knowledge Test',
                duration: '10 mins',
                description: 'Assess your knowledge of Python variables, data structures, and loop statements.',
                examData: {
                    durationMins: 10,
                    passPercentage: 60,
                    instructions: 'Camera and microphone must be enabled. No switching tabs or opening external search tools.',
                    questions: [
                        {
                            id: 'py-q1',
                            question: 'What keyword is used to define a function in Python?',
                            options: ['func', 'def', 'function', 'create'],
                            correctAnswer: 1
                        },
                        {
                            id: 'py-q2',
                            question: 'Which data type is mutable in Python?',
                            options: ['Tuple', 'String', 'List', 'Integer'],
                            correctAnswer: 2
                        }
                    ]
                }
            }
        ]
    }
];

class StoreManager {
    constructor() {
        this.courses = [];
        this.progress = {};
        this.students = [];
        this.registrations = [];
        this.currentStudent = null;
        this.adminProfile = { ...DEFAULT_ADMIN_PROFILE };
        this.siteSettings = { ...DEFAULT_SITE_SETTINGS };
        this.firebaseAttached = false;
        this.deletedCourseIds = new Set();
        this.deletedStudentKeys = new Set();
        this.deletedRegistrationIds = new Set();
        this._adminAuthenticated = false;
        this._lastServerSyncAt = 0;
        this._serverEventSource = null;
        this._syncInFlight = null;
        this._hasSeenCloudCourses = false;
        this._explicitCloudReset = false;
        this._initialAdminCloudSynced = false;
        this._cloudTimestampSyncMap = new Map();
        this._cloudTimestampTimers = new Map();

        this.initStore();
        this.readyPromise = this.setupServerSync();
        this.setupFirebaseSync();
    }

    initStore() {
        try {
            const savedSettings = localStorage.getItem(STORAGE_KEYS.SITE_SETTINGS);
            if (savedSettings) {
                this.siteSettings = { ...DEFAULT_SITE_SETTINGS, ...JSON.parse(savedSettings) };
            } else {
                this.siteSettings = { ...DEFAULT_SITE_SETTINGS };
                localStorage.setItem(STORAGE_KEYS.SITE_SETTINGS, JSON.stringify(this.siteSettings));
            }

            const savedAdmin = localStorage.getItem(STORAGE_KEYS.ADMIN_PROFILE);
            if (savedAdmin) {
                this.adminProfile = { ...DEFAULT_ADMIN_PROFILE, ...JSON.parse(savedAdmin) };
            } else {
                this.adminProfile = { ...DEFAULT_ADMIN_PROFILE };
                localStorage.setItem(STORAGE_KEYS.ADMIN_PROFILE, JSON.stringify(this.adminProfile));
            }

            const savedCourses = localStorage.getItem(STORAGE_KEYS.COURSES);
            if (savedCourses !== null) {
                const parsed = JSON.parse(savedCourses);
                const defaultThumbMap = new Map(DEFAULT_COURSES.map(dc => [dc.id, dc.thumbnail]));
                this.courses = Array.isArray(parsed)
                    ? parsed
                        .filter(c => c && typeof c === 'object' && c.id)
                        .map(c => {
                            if (typeof c.thumbnail === 'string' && c.thumbnail.startsWith('/src/assets/images/')) {
                                return { ...c, thumbnail: defaultThumbMap.get(c.id) || DEFAULT_THUMB_FULLSTACK };
                            }
                            return c;
                        })
                    : [];
            } else {
                this.courses = [...DEFAULT_COURSES];
                localStorage.setItem(STORAGE_KEYS.COURSES, JSON.stringify(this.courses));
            }

            const savedProgress = localStorage.getItem(STORAGE_KEYS.PROGRESS);
            this.progress = savedProgress ? JSON.parse(savedProgress) : {};

            const savedStudents = localStorage.getItem(STORAGE_KEYS.STUDENTS);
            this.students = savedStudents ? JSON.parse(savedStudents) : [];

            const savedCurrentStudent = localStorage.getItem(STORAGE_KEYS.CURRENT_STUDENT);
            this.currentStudent = savedCurrentStudent ? JSON.parse(savedCurrentStudent) : null;

            const savedRegistrations = localStorage.getItem(STORAGE_KEYS.REGISTRATIONS);
            this.registrations = savedRegistrations ? JSON.parse(savedRegistrations) : [];
        } catch (e) {
            console.error('Store initialization error:', e);
            this.courses = [...DEFAULT_COURSES];
            this.progress = {};
            this.students = [];
            this.currentStudent = null;
            this.registrations = [];
            this.adminProfile = { ...DEFAULT_ADMIN_PROFILE };
            this.siteSettings = { ...DEFAULT_SITE_SETTINGS };
        }
    }

    ready() {
        return this.readyPromise || Promise.resolve();
    }

    normalizeImageUrl(rawUrl) {
        if (!rawUrl) return '';
        let trimmed = String(rawUrl).trim().replace(/^["']+|["']+$/g, '').trim();
        if (!trimmed) return '';

        // Allow local paths and inline image data URLs
        if (trimmed.startsWith('data:image/') || trimmed.startsWith('/uploads/') || trimmed.startsWith('./') || trimmed.startsWith('/')) {
            return trimmed;
        }

        // Convert Google Drive share links into direct thumbnail image URLs
        const driveMatch = trimmed.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:[^#]*&)?id=)([a-zA-Z0-9_-]{15,})/i);
        if (driveMatch && driveMatch[1]) {
            return `https://drive.google.com/thumbnail?id=${driveMatch[1]}&sz=w1000`;
        }

        // Convert Dropbox share links into raw image URLs
        if (/dropbox\.com/i.test(trimmed)) {
            if (/[?&]dl=0/i.test(trimmed)) {
                return trimmed.replace(/([?&])dl=0/i, '$1raw=1');
            }
            if (!/[?&]raw=1/i.test(trimmed)) {
                return trimmed + (trimmed.includes('?') ? '&raw=1' : '?raw=1');
            }
        }

        // Convert YouTube video URLs pasted as thumbnail into YouTube thumbnail image
        const ytId = this.extractYoutubeId(trimmed);
        if (ytId && /youtu\.?be/i.test(trimmed)) {
            return `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`;
        }

        return trimmed;
    }

    async uploadImageDataUrl(dataUrl, filename = 'course-thumb.jpg') {
        if (!dataUrl || typeof dataUrl !== 'string') return '';
        // Inline compact data URLs load reliably across all devices and origins (dev & shared URLs)
        if (dataUrl.startsWith('data:image/') && dataUrl.length <= 185000) {
            return dataUrl;
        }
        if (typeof window !== 'undefined' && window.UseasFirebase &&
            typeof window.UseasFirebase.saveCourseImageToCloud === 'function' &&
            typeof window.UseasFirebase.isCurrentUserAdmin === 'function' &&
            window.UseasFirebase.isCurrentUserAdmin()) {
            try {
                const cloudRef = await window.UseasFirebase.saveCourseImageToCloud(dataUrl);
                if (cloudRef) return cloudRef;
            } catch (e) {}
        }
        try {
            const resp = await fetch('/api/upload-image', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ dataUrl, filename })
            });
            if (resp.ok) {
                const json = await resp.json();
                if (json && json.url) return json.url;
            }
        } catch (e) {}
        return dataUrl;
    }

    _sendServerRequest(url, method = 'POST', body = undefined) {
        if (typeof window === 'undefined' || typeof fetch !== 'function') return Promise.resolve(null);
        const options = {
            method,
            headers: { 'Content-Type': 'application/json' },
            keepalive: true
        };
        if (body !== undefined) {
            options.body = JSON.stringify(body);
        }
        return fetch(url, options)
            .then(r => (r.ok ? r.json() : null))
            .catch(() => null);
    }

    applyServerSnapshot(serverData) {
        if (!serverData || typeof serverData !== 'object') return;

        if (Array.isArray(serverData.deletedCourseIds)) {
            serverData.deletedCourseIds.forEach(id => this.deletedCourseIds.add(id));
        }
        if (Array.isArray(serverData.deletedStudentKeys)) {
            serverData.deletedStudentKeys.forEach(k => this.deletedStudentKeys.add(k));
        }
        if (Array.isArray(serverData.deletedRegistrationIds)) {
            serverData.deletedRegistrationIds.forEach(id => this.deletedRegistrationIds.add(id));
        }

        // 1. Admin profile
        if (serverData.adminProfile && typeof serverData.adminProfile === 'object' && serverData.adminProfile.email) {
            this.adminProfile = { ...DEFAULT_ADMIN_PROFILE, ...serverData.adminProfile };
            try { localStorage.setItem(STORAGE_KEYS.ADMIN_PROFILE, JSON.stringify(this.adminProfile)); } catch (e) {}
            window.dispatchEvent(new CustomEvent('admin-profile-updated'));
        } else if (this.adminProfile) {
            this._sendServerRequest('/api/admin-profile', 'PUT', this.adminProfile);
        }

        // 2. Site settings
        if (serverData.siteSettings && typeof serverData.siteSettings === 'object') {
            this.siteSettings = { ...DEFAULT_SITE_SETTINGS, ...serverData.siteSettings };
            try { localStorage.setItem(STORAGE_KEYS.SITE_SETTINGS, JSON.stringify(this.siteSettings)); } catch (e) {}
            window.dispatchEvent(new CustomEvent('site-settings-updated'));
        }

        // 3. Courses (shared catalog: only admins push local courses; students always mirror authoritative catalog)
        const isAdminClient = this.isAdminAuthenticated() || (
            typeof window !== 'undefined' &&
            window.UseasFirebase &&
            typeof window.UseasFirebase.isCurrentUserAdmin === 'function' &&
            window.UseasFirebase.isCurrentUserAdmin()
        );
        const localCourses = this.getCourses();

        if (this._hasSeenCloudCourses && !isAdminClient) {
            // Cloud Firestore has already delivered authoritative published courses for students across all devices
        } else if (serverData.courses === null) {
            if (isAdminClient && localCourses.length > 0) {
                this._sendServerRequest('/api/courses/sync', 'PUT', { courses: localCourses });
            }
        } else if (Array.isArray(serverData.courses)) {
            const validServer = serverData.courses.filter(c => c && typeof c === 'object' && c.id && !this.deletedCourseIds.has(c.id));
            if (isAdminClient) {
                const mergedMap = new Map();
                validServer.forEach(c => mergedMap.set(c.id, c));

                let needsPushBack = false;
                localCourses.forEach(localC => {
                    if (!localC || !localC.id || this.deletedCourseIds.has(localC.id)) return;
                    const serverC = mergedMap.get(localC.id);
                    if (!serverC && localC.updatedAt) {
                        mergedMap.set(localC.id, localC);
                        needsPushBack = true;
                    } else if (serverC && (localC.updatedAt || 0) > (serverC.updatedAt || 0)) {
                        mergedMap.set(localC.id, localC);
                        needsPushBack = true;
                    }
                });

                this.courses = Array.from(mergedMap.values());
                if (needsPushBack) {
                    this._sendServerRequest('/api/courses/sync', 'PUT', { courses: this.courses });
                }
            } else {
                // Non-admin clients strictly mirror the authoritative server catalog so all users see the exact same courses
                this.courses = validServer;
            }
            try { localStorage.setItem(STORAGE_KEYS.COURSES, JSON.stringify(this.courses)); } catch (e) {}
            window.dispatchEvent(new CustomEvent('courses-updated'));
        }

        // 4. Students
        if (Array.isArray(serverData.students)) {
            const isDeletedStudent = (s) => {
                if (!s || typeof s !== 'object') return true;
                const sId = s.id ? String(s.id) : '';
                const sSuc = s.sucCode ? String(s.sucCode).trim().toUpperCase() : '';
                const sEmail = s.email ? String(s.email).trim().toLowerCase() : '';
                return (sId && this.deletedStudentKeys.has(`id:${sId}`)) ||
                    (sSuc && this.deletedStudentKeys.has(`suc:${sSuc}`)) ||
                    (sEmail && this.deletedStudentKeys.has(`email:${sEmail}`));
            };

            const mergedStudents = new Map();
            this.getStudents().forEach(s => {
                if (!isDeletedStudent(s)) mergedStudents.set(s.id || s.sucCode || s.email, s);
            });
            serverData.students.forEach(s => {
                if (!isDeletedStudent(s)) {
                    const key = s.id || s.sucCode || s.email;
                    const prev = mergedStudents.get(key);
                    mergedStudents.set(key, prev ? { ...prev, ...s } : s);
                }
            });

            const nextStudents = Array.from(mergedStudents.values());
            const localCount = this.getStudents().filter(s => !isDeletedStudent(s)).length;
            this.students = nextStudents;
            try { localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(this.students)); } catch (e) {}

            if (localCount > serverData.students.length) {
                this._sendServerRequest('/api/students/sync', 'PUT', { students: this.students });
            }

            if (this.currentStudent) {
                if (isDeletedStudent(this.currentStudent)) {
                    this.currentStudent = null;
                    try { localStorage.removeItem(STORAGE_KEYS.CURRENT_STUDENT); } catch (e) {}
                } else {
                    const updated = this.students.find(s =>
                        s.id === this.currentStudent.id ||
                        (s.uid && this.currentStudent.uid && s.uid === this.currentStudent.uid) ||
                        (s.sucCode && this.currentStudent.sucCode && s.sucCode.toLowerCase() === this.currentStudent.sucCode.toLowerCase()) ||
                        (s.email && this.currentStudent.email && s.email.toLowerCase() === this.currentStudent.email.toLowerCase())
                    );
                    if (updated) {
                        this.currentStudent = updated;
                        try { localStorage.setItem(STORAGE_KEYS.CURRENT_STUDENT, JSON.stringify(updated)); } catch (e) {}
                    }
                }
            }
            window.dispatchEvent(new CustomEvent('student-auth-changed'));
        }

        // 5. Registrations
        if (Array.isArray(serverData.registrations)) {
            const isValidReg = (r) => {
                if (!r || typeof r !== 'object') return false;
                const rId = r.id ? String(r.id) : '';
                if (rId && this.deletedRegistrationIds.has(rId)) return false;
                const sId = r.studentId ? String(r.studentId) : '';
                const sSuc = r.sucCode ? String(r.sucCode).trim().toUpperCase() : '';
                const sEmail = r.email ? String(r.email).trim().toLowerCase() : '';
                if ((sId && this.deletedStudentKeys.has(`id:${sId}`)) ||
                    (sSuc && this.deletedStudentKeys.has(`suc:${sSuc}`)) ||
                    (sEmail && this.deletedStudentKeys.has(`email:${sEmail}`))) {
                    return false;
                }
                return true;
            };

            const mergedRegs = new Map();
            this.getCourseRegistrations().forEach(r => {
                if (isValidReg(r)) mergedRegs.set(r.id || `${r.courseId}_${r.sucCode || r.email}`, r);
            });
            serverData.registrations.forEach(r => {
                if (isValidReg(r)) mergedRegs.set(r.id || `${r.courseId}_${r.sucCode || r.email}`, r);
            });

            const localRegCount = this.getCourseRegistrations().filter(isValidReg).length;
            this.registrations = Array.from(mergedRegs.values());
            try { localStorage.setItem(STORAGE_KEYS.REGISTRATIONS, JSON.stringify(this.registrations)); } catch (e) {}

            if (localRegCount > serverData.registrations.length) {
                this._sendServerRequest('/api/registrations/sync', 'PUT', { registrations: this.registrations });
            }
            window.dispatchEvent(new CustomEvent('registrations-updated'));
        }

        // 6. Progress
        if (serverData.progress && typeof serverData.progress === 'object') {
            this.mergeProgressMap(serverData.progress);
            try { localStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify(this.progress)); } catch (e) {}
            window.dispatchEvent(new CustomEvent('progress-updated'));
        }
    }

    syncFromServer(force = false) {
        if (typeof window === 'undefined' || typeof fetch !== 'function') return Promise.resolve();
        const now = Date.now();
        if (!force && this._syncInFlight) return this._syncInFlight;
        if (!force && now - this._lastServerSyncAt < 1200) return Promise.resolve();

        this._lastServerSyncAt = now;
        this._syncInFlight = fetch('/api/store', { cache: 'no-store' })
            .then(resp => (resp.ok ? resp.json() : null))
            .then(data => {
                if (data) this.applyServerSnapshot(data);
            })
            .catch(() => {})
            .finally(() => {
                this._syncInFlight = null;
            });
        return this._syncInFlight;
    }

    setupServerSync() {
        if (typeof window === 'undefined') return Promise.resolve();

        const initial = this.syncFromServer(true);

        if (typeof EventSource !== 'undefined') {
            try {
                const es = new EventSource('/api/events');
                this._serverEventSource = es;
                const handleRemoteEvent = () => {
                    this.syncFromServer(true);
                };
                ['courses-updated', 'students-updated', 'registrations-updated', 'progress-updated', 'site-settings-updated', 'admin-profile-updated']
                    .forEach(evtName => es.addEventListener(evtName, handleRemoteEvent));
            } catch (e) {}
        }

        window.addEventListener('focus', () => this.syncFromServer());
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden) this.syncFromServer();
        });
        setInterval(() => {
            if (!document.hidden) this.syncFromServer();
        }, 15000);

        return initial;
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
        const authUser = (typeof window !== 'undefined' && window.UseasFirebase && typeof window.UseasFirebase.getCurrentAuthUser === 'function')
            ? window.UseasFirebase.getCurrentAuthUser()
            : null;
        const activeUid = (curStudent && curStudent.uid) || (authUser && authUser.uid) || '';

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

    setupFirebaseSync() {
        const attachListeners = () => {
            if (typeof window === 'undefined' || !window.UseasFirebase) return;
            const fb = window.UseasFirebase;
            const isAdminCloud = typeof fb.isCurrentUserAdmin === 'function' && fb.isCurrentUserAdmin();
            this.firebaseAttached = true;

            if (isAdminCloud && typeof fb.listenAdminProfile === 'function') {
                fb.listenAdminProfile((cloudAdmin) => {
                    if (cloudAdmin && typeof cloudAdmin === 'object' && cloudAdmin.email) {
                        this.adminProfile = { ...DEFAULT_ADMIN_PROFILE, ...this.adminProfile, ...cloudAdmin };
                        try { localStorage.setItem(STORAGE_KEYS.ADMIN_PROFILE, JSON.stringify(this.adminProfile)); } catch (e) {}
                        window.dispatchEvent(new CustomEvent('admin-profile-updated'));
                    } else {
                        fb.saveAdminProfileToCloud(this.adminProfile);
                    }
                });
            }

            if (typeof fb.listenCourses === 'function') {
                fb.listenCourses((cloudCourses) => {
                    const localCourses = this.getCourses();
                    const list = Array.isArray(cloudCourses) ? cloudCourses : [];
                    const validCloud = list.filter(c => c && typeof c === 'object' && c.id && !this.deletedCourseIds.has(c.id));

                    if (validCloud.length > 0) {
                        this._hasSeenCloudCourses = true;
                        this._explicitCloudReset = false;

                        if (isAdminCloud) {
                            const mergedMap = new Map();
                            validCloud.forEach(c => mergedMap.set(c.id, c));
                            const coursesToPush = [];
                            localCourses.forEach(localC => {
                                if (!localC || !localC.id || this.deletedCourseIds.has(localC.id)) return;
                                const cloudC = mergedMap.get(localC.id);
                                if (!cloudC || (!this._initialAdminCloudSynced && (localC.updatedAt || 0) > (cloudC.updatedAt || 0) + 2000)) {
                                    mergedMap.set(localC.id, localC);
                                    coursesToPush.push(localC);
                                }
                            });
                            this._initialAdminCloudSynced = true;
                            this.courses = Array.from(mergedMap.values());
                            if (coursesToPush.length > 0) {
                                fb.syncCoursesToCloud(coursesToPush);
                            }
                        } else {
                            // Authoritative shared catalog from Cloud Firestore so all students see the exact same N courses
                            this.courses = validCloud;
                        }
                        try { localStorage.setItem(STORAGE_KEYS.COURSES, JSON.stringify(this.courses)); } catch (e) {}
                        if (isAdminCloud) {
                            this._sendServerRequest('/api/courses/sync', 'PUT', { courses: this.courses });
                        }
                    } else {
                        // Cloud returned empty list
                        if (isAdminCloud && localCourses.length > 0 && !this._explicitCloudReset) {
                            this._initialAdminCloudSynced = true;
                            fb.syncCoursesToCloud(localCourses);
                        } else if (this._hasSeenCloudCourses) {
                            this.courses = [];
                            try { localStorage.setItem(STORAGE_KEYS.COURSES, JSON.stringify([])); } catch (e) {}
                        }
                    }

                    window.dispatchEvent(new CustomEvent('courses-updated'));
                });
            }

            if (typeof fb.listenSiteSettings === 'function') {
                fb.listenSiteSettings((cloudSettings) => {
                    if (cloudSettings && typeof cloudSettings === 'object') {
                        this.siteSettings = { ...DEFAULT_SITE_SETTINGS, ...cloudSettings };
                        try { localStorage.setItem(STORAGE_KEYS.SITE_SETTINGS, JSON.stringify(this.siteSettings)); } catch (e) {}
                        if (isAdminCloud) {
                            this._sendServerRequest('/api/site-settings', 'PUT', this.siteSettings);
                        }
                        window.dispatchEvent(new CustomEvent('site-settings-updated'));
                    } else if (isAdminCloud) {
                        fb.saveSiteSettingsToCloud(this.siteSettings);
                    }
                });
            }

            const authUser = typeof fb.getCurrentAuthUser === 'function' ? fb.getCurrentAuthUser() : null;
            if (!authUser || !authUser.uid) {
                return;
            }

            if (this.currentStudent && !this.currentStudent.uid) {
                const normCurEmail = String(this.currentStudent.email || '').trim().toLowerCase();
                const normAuthEmail = String(authUser.email || '').trim().toLowerCase();
                if (!normCurEmail || !normAuthEmail || normCurEmail === normAuthEmail) {
                    this.currentStudent.uid = authUser.uid;
                    try { localStorage.setItem(STORAGE_KEYS.CURRENT_STUDENT, JSON.stringify(this.currentStudent)); } catch (e) {}
                }
            }

            if (typeof fb.listenProgress === 'function') {
                fb.listenProgress((cloudProgress) => {
                    if (cloudProgress && typeof cloudProgress === 'object') {
                        this.mergeProgressMap(cloudProgress);
                        try { localStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify(this.progress)); } catch (e) {}
                        window.dispatchEvent(new CustomEvent('progress-updated'));
                    }
                });
            }

            if (typeof fb.listenStudents === 'function') {
                fb.listenStudents((cloudStudents) => {
                    if (Array.isArray(cloudStudents) && cloudStudents.length > 0) {
                        const validStudents = cloudStudents.filter(s => {
                            if (!s || typeof s !== 'object' || (!s.id && !s.sucCode && !s.email)) return false;
                            const sId = s.id ? String(s.id) : '';
                            const sSuc = s.sucCode ? String(s.sucCode).trim().toUpperCase() : '';
                            const sEmail = s.email ? String(s.email).trim().toLowerCase() : '';
                            return !(
                                (sId && this.deletedStudentKeys.has(`id:${sId}`)) ||
                                (sSuc && this.deletedStudentKeys.has(`suc:${sSuc}`)) ||
                                (sEmail && this.deletedStudentKeys.has(`email:${sEmail}`))
                            );
                        });
                        if (validStudents.length > 0) {
                            const mergedMap = new Map();
                            this.getStudents().forEach(s => mergedMap.set(s.id || s.sucCode || s.email, s));
                            validStudents.forEach(s => {
                                const key = s.id || s.sucCode || s.email;
                                const prev = mergedMap.get(key);
                                mergedMap.set(key, prev ? { ...prev, ...s } : s);
                            });
                            this.students = Array.from(mergedMap.values());
                            try { localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(this.students)); } catch (e) {}

                            const normAuthEmail = String(authUser.email || '').trim().toLowerCase();
                            if (this.currentStudent) {
                                const updated = this.students.find(s =>
                                    s.id === this.currentStudent.id ||
                                    (s.uid && this.currentStudent.uid && s.uid === this.currentStudent.uid) ||
                                    (s.email && this.currentStudent.email && s.email.toLowerCase() === this.currentStudent.email.toLowerCase()) ||
                                    (s.sucCode && this.currentStudent.sucCode && s.sucCode.toLowerCase() === this.currentStudent.sucCode.toLowerCase())
                                );
                                if (updated) {
                                    this.currentStudent = updated;
                                    try { localStorage.setItem(STORAGE_KEYS.CURRENT_STUDENT, JSON.stringify(updated)); } catch (e) {}
                                }
                            } else {
                                // Auto-restore verified Google student account on a new device/session
                                const restored = this.students.find(s =>
                                    (s.uid && s.uid === authUser.uid) ||
                                    (normAuthEmail && s.email && s.email.toLowerCase() === normAuthEmail)
                                );
                                if (restored) {
                                    this.currentStudent = restored;
                                    try { localStorage.setItem(STORAGE_KEYS.CURRENT_STUDENT, JSON.stringify(restored)); } catch (e) {}
                                }
                            }
                            window.dispatchEvent(new CustomEvent('student-auth-changed'));
                        }
                    }
                });
            }

            if (typeof fb.listenRegistrations === 'function') {
                fb.listenRegistrations((cloudRegistrations) => {
                    if (Array.isArray(cloudRegistrations)) {
                        const validRegs = cloudRegistrations.filter(r => {
                            if (!r || typeof r !== 'object') return false;
                            const rId = r.id ? String(r.id) : '';
                            const sId = r.studentId ? String(r.studentId) : '';
                            const sSuc = r.sucCode ? String(r.sucCode).trim().toUpperCase() : '';
                            const sEmail = r.email ? String(r.email).trim().toLowerCase() : '';
                            if (rId && this.deletedRegistrationIds.has(rId)) return false;
                            if (
                                (sId && this.deletedStudentKeys.has(`id:${sId}`)) ||
                                (sSuc && this.deletedStudentKeys.has(`suc:${sSuc}`)) ||
                                (sEmail && this.deletedStudentKeys.has(`email:${sEmail}`))
                            ) {
                                return false;
                            }
                            return true;
                        });
                        const mergedMap = new Map();
                        this.getCourseRegistrations().forEach(r => mergedMap.set(r.id || `${r.courseId}_${r.sucCode || r.email}`, r));
                        validRegs.forEach(r => mergedMap.set(r.id || `${r.courseId}_${r.sucCode || r.email}`, r));
                        this.registrations = Array.from(mergedMap.values());
                        try { localStorage.setItem(STORAGE_KEYS.REGISTRATIONS, JSON.stringify(this.registrations)); } catch (e) {}
                        window.dispatchEvent(new CustomEvent('registrations-updated'));
                    }
                });
            }
        };

        if (typeof window !== 'undefined') {
            window.addEventListener('firebase-ready', attachListeners);
            window.addEventListener('firebase-auth-changed', attachListeners);
            if (window.UseasFirebase) attachListeners();
        }
    }

    async syncAllToCloud() {
        if (typeof window === 'undefined' || !window.UseasFirebase) return false;
        const fb = window.UseasFirebase;
        const authUser = typeof fb.getCurrentAuthUser === 'function' ? fb.getCurrentAuthUser() : null;
        if (!authUser || !authUser.uid) return false;

        try {
            if (fb.isCurrentUserAdmin()) {
                await fb.syncCoursesToCloud(this.getCourses());
                await fb.saveSiteSettingsToCloud(this.getSiteSettings());
                await fb.saveAdminProfileToCloud(this.getAdminProfile());
            }
            const cur = this.getCurrentStudent();
            if (cur) {
                const enriched = { ...cur, uid: cur.uid || authUser.uid };
                await fb.saveStudentToCloud(enriched);
            }
            const regs = this.getCourseRegistrations().filter(r =>
                fb.isCurrentUserAdmin() || !r.uid || r.uid === authUser.uid || (cur && (r.studentId === cur.id || (cur.email && r.email === cur.email)))
            );
            for (const r of regs) {
                await fb.saveRegistrationToCloud({ ...r, uid: r.uid || authUser.uid });
            }
            const progMap = this.getAllProgress();
            for (const [k, v] of Object.entries(progMap)) {
                if (k && v && typeof v === 'object' && (fb.isCurrentUserAdmin() || !cur || k.startsWith(`${cur.id}_`) || v.uid === authUser.uid)) {
                    await fb.saveProgressToCloud(k, v);
                }
            }
            return true;
        } catch (e) {
            console.warn('syncAllToCloud warning:', e);
            return false;
        }
    }

    // ==================== SITE SETTINGS METHODS ====================
    getSiteSettings() {
        try {
            const saved = localStorage.getItem(STORAGE_KEYS.SITE_SETTINGS);
            if (saved) {
                this.siteSettings = { ...DEFAULT_SITE_SETTINGS, ...JSON.parse(saved) };
            }
        } catch (e) {}
        return { ...DEFAULT_SITE_SETTINGS, ...(this.siteSettings || {}) };
    }

    updateSiteSettings(updates) {
        const current = this.getSiteSettings();
        this.siteSettings = {
            ...current,
            ...(updates && typeof updates === 'object' ? updates : {})
        };
        if (updates && updates.showAbhyasLogin !== undefined) {
            this.siteSettings.showAbhyasLogin = Boolean(updates.showAbhyasLogin);
        }
        if (updates && updates.showStudentSucField !== undefined) {
            this.siteSettings.showStudentSucField = Boolean(updates.showStudentSucField);
        }

        try {
            localStorage.setItem(STORAGE_KEYS.SITE_SETTINGS, JSON.stringify(this.siteSettings));
        } catch (e) {}

        this._sendServerRequest('/api/site-settings', 'PUT', this.siteSettings);

        if (typeof window !== 'undefined' && window.UseasFirebase && typeof window.UseasFirebase.saveSiteSettingsToCloud === 'function') {
            window.UseasFirebase.saveSiteSettingsToCloud(this.siteSettings);
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('site-settings-updated'));
        }
        return this.siteSettings;
    }

    // ==================== ADMIN METHODS ====================
    getAdminProfile() {
        try {
            const saved = localStorage.getItem(STORAGE_KEYS.ADMIN_PROFILE);
            if (saved) {
                this.adminProfile = { ...DEFAULT_ADMIN_PROFILE, ...JSON.parse(saved) };
            }
        } catch (e) {}
        return { ...DEFAULT_ADMIN_PROFILE, ...(this.adminProfile || {}) };
    }

    verifyAdminLogin(identifier, password) {
        const profile = this.getAdminProfile();
        const normId = (identifier || '').trim().toLowerCase();
        const validEmail = (profile.email || DEFAULT_ADMIN_PROFILE.email).trim().toLowerCase();
        const validName = (profile.name || DEFAULT_ADMIN_PROFILE.name).trim().toLowerCase();
        const expectedPassword = (profile.password !== undefined && profile.password !== null && String(profile.password) !== '')
            ? String(profile.password)
            : DEFAULT_ADMIN_PROFILE.password;

        if (!normId || !password) {
            return { error: 'Please enter both Admin Email/Name and Password.' };
        }

        if ((normId === validEmail || normId === validName) && String(password) === expectedPassword) {
            this._adminAuthenticated = true;
            try {
                sessionStorage.setItem(STORAGE_KEYS.ADMIN_SESSION, 'true');
            } catch (e) {}
            return { success: true, profile };
        }
        return { error: 'Invalid Admin Email/Name or Password.' };
    }

    isAdminAuthenticated() {
        if (this._adminAuthenticated) return true;
        try {
            const authed = sessionStorage.getItem(STORAGE_KEYS.ADMIN_SESSION) === 'true';
            if (authed) this._adminAuthenticated = true;
            return authed;
        } catch (e) {
            return Boolean(this._adminAuthenticated);
        }
    }

    logoutAdmin() {
        this._adminAuthenticated = false;
        try {
            sessionStorage.removeItem(STORAGE_KEYS.ADMIN_SESSION);
        } catch (e) {}
    }

    updateAdminProfile(updates) {
        const current = this.getAdminProfile();
        this.adminProfile = {
            ...current,
            email: (updates.email !== undefined && updates.email.trim() !== '') ? updates.email.trim() : current.email,
            name: (updates.name !== undefined && updates.name.trim() !== '') ? updates.name.trim() : current.name,
            password: (updates.password && updates.password.trim() !== '') ? updates.password : current.password,
            photo: updates.photo !== undefined ? updates.photo : current.photo
        };

        try {
            localStorage.setItem(STORAGE_KEYS.ADMIN_PROFILE, JSON.stringify(this.adminProfile));
        } catch (e) {}

        this._sendServerRequest('/api/admin-profile', 'PUT', this.adminProfile);

        if (typeof window !== 'undefined' && window.UseasFirebase && typeof window.UseasFirebase.saveAdminProfileToCloud === 'function') {
            window.UseasFirebase.saveAdminProfileToCloud(this.adminProfile);
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('admin-profile-updated'));
        }
        return this.adminProfile;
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

    detectVideoSource(urlOrId) {
        if (!urlOrId) return '';
        const trimmed = String(urlOrId).trim();
        if (!trimmed) return '';
        if (this.extractYoutubeId(trimmed)) return 'youtube';
        if (this.extractVimeoId(trimmed)) return 'vimeo';
        if (/^(https?:\/\/|\/|\.\/|blob:|data:video\/)/i.test(trimmed)) {
            return 'direct';
        }
        return '';
    }

    parseVideoInput(urlOrId) {
        const trimmed = String(urlOrId || '').trim();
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
        return {
            source: 'direct',
            videoUrl: trimmed,
            videoId: ''
        };
    }

    // ==================== COURSE METHODS ====================
    getCourses() {
        try {
            const saved = localStorage.getItem(STORAGE_KEYS.COURSES);
            if (saved !== null) {
                const parsed = JSON.parse(saved);
                if (Array.isArray(parsed)) {
                    this.courses = parsed.filter(c => c && typeof c === 'object' && c.id);
                }
            }
        } catch (e) {}
        return (this.courses || []).filter(c => c && typeof c === 'object' && c.id);
    }

    getCourseById(courseId) {
        return this.getCourses().find(c => c.id === courseId) || null;
    }

    saveCourse(courseData) {
        this._explicitCloudReset = false;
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

        try {
            localStorage.setItem(STORAGE_KEYS.COURSES, JSON.stringify(this.courses));
        } catch (e) {
            console.error('LocalStorage saveCourse error:', e);
        }

        this._sendServerRequest('/api/courses', 'POST', { course: targetCourse });

        if (typeof window !== 'undefined' && window.UseasFirebase) {
            window.UseasFirebase.saveCourseToCloud(targetCourse);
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

        try {
            localStorage.setItem(STORAGE_KEYS.COURSES, JSON.stringify(this.courses));
            localStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify(this.progress));
        } catch (e) {}

        this._sendServerRequest(`/api/courses/${encodeURIComponent(courseId)}`, 'DELETE');

        if (typeof window !== 'undefined' && window.UseasFirebase) {
            window.UseasFirebase.deleteCourseFromCloud(courseId);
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

        try {
            localStorage.setItem(STORAGE_KEYS.COURSES, JSON.stringify(this.courses));
        } catch (e) {
            console.warn('LocalStorage saveLesson quota warning:', e);
        }

        this._sendServerRequest('/api/courses', 'POST', { course });

        if (typeof window !== 'undefined' && window.UseasFirebase) {
            try {
                window.UseasFirebase.saveCourseToCloud(course);
            } catch (e) {}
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

        course.lessons = course.lessons.concat(newLessons);
        course.updatedAt = Date.now();
        this.courses = currentCourses;

        let storageWarning = false;
        try {
            localStorage.setItem(STORAGE_KEYS.COURSES, JSON.stringify(this.courses));
        } catch (e) {
            storageWarning = true;
            console.warn('LocalStorage quota reached while saving bulk lessons; full list kept in active memory.', e);
        }

        this._sendServerRequest('/api/courses', 'POST', { course });

        if (typeof window !== 'undefined' && window.UseasFirebase) {
            try {
                window.UseasFirebase.saveCourseToCloud(course);
            } catch (e) {
                console.warn('Firebase sync skipped for oversized course payload:', e);
            }
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('courses-updated'));
        }

        return { addedCount, skippedCount, storageWarning, totalLessons: course.lessons.length };
    }

    deleteLesson(courseId, lessonId) {
        const currentCourses = this.getCourses();
        const course = currentCourses.find(c => c.id === courseId);
        if (!course) return false;

        course.lessons = (course.lessons || []).filter(l => l && l.id !== lessonId);
        course.updatedAt = Date.now();
        this.courses = currentCourses;

        this.toggleLessonComplete(courseId, lessonId, false);

        try {
            localStorage.setItem(STORAGE_KEYS.COURSES, JSON.stringify(this.courses));
        } catch (e) {}

        this._sendServerRequest('/api/courses', 'POST', { course });

        if (typeof window !== 'undefined' && window.UseasFirebase) {
            window.UseasFirebase.saveCourseToCloud(course);
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('courses-updated'));
        }
        return true;
    }

    // ==================== PROGRESS METHODS ====================
    getActiveUid() {
        const student = this.getCurrentStudent();
        if (student && student.uid) return student.uid;
        if (typeof window !== 'undefined' && window.UseasFirebase && typeof window.UseasFirebase.getCurrentAuthUser === 'function') {
            const authUser = window.UseasFirebase.getCurrentAuthUser();
            if (authUser && authUser.uid) return authUser.uid;
        }
        return '';
    }

    getProgressKey(courseId) {
        const student = this.getCurrentStudent();
        if (student && student.id) {
            return `${student.id}_${courseId}`;
        }
        const uid = this.getActiveUid();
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

    saveExamResult(courseId, lessonId, scoreData) {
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

        try {
            localStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify(this.progress));
        } catch (e) {}

        this._sendServerRequest(`/api/progress/${encodeURIComponent(key)}`, 'POST', { progress: this.progress[key] });

        if (typeof window !== 'undefined' && window.UseasFirebase) {
            window.UseasFirebase.saveProgressToCloud(key, this.progress[key], courseId);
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

        try {
            localStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify(this.progress));
        } catch (e) {}

        this._sendServerRequest(`/api/progress/${encodeURIComponent(key)}`, 'POST', { progress: this.progress[key] });

        if (typeof window !== 'undefined' && window.UseasFirebase) {
            window.UseasFirebase.saveProgressToCloud(key, this.progress[key], courseId);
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

        try {
            localStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify(this.progress));
        } catch (e) {}

        this._sendServerRequest(`/api/progress/${encodeURIComponent(key)}`, 'POST', { progress: this.progress[key] });

        if (typeof window !== 'undefined' && window.UseasFirebase) {
            window.UseasFirebase.saveProgressToCloud(key, this.progress[key], courseId);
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

        try {
            localStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify(this.progress));
        } catch (e) {}

        const flushRemote = () => {
            this._cloudTimestampSyncMap.set(key, Date.now());
            const pendingTimer = this._cloudTimestampTimers.get(key);
            if (pendingTimer) {
                clearTimeout(pendingTimer);
                this._cloudTimestampTimers.delete(key);
            }
            const snapshot = this.progress[key];
            if (!snapshot) return;
            this._sendServerRequest(`/api/progress/${encodeURIComponent(key)}`, 'POST', { progress: snapshot });
            if (typeof window !== 'undefined' && window.UseasFirebase) {
                window.UseasFirebase.saveProgressToCloud(key, snapshot, courseId);
            }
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

        try {
            localStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify(this.progress));
        } catch (e) {}

        this._sendServerRequest(`/api/progress/${encodeURIComponent(key)}`, 'POST', { progress: this.progress[key] });

        if (typeof window !== 'undefined' && window.UseasFirebase) {
            window.UseasFirebase.saveProgressToCloud(key, this.progress[key], courseId);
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

    // ==================== STUDENT AUTH METHODS ====================
    getStudents() {
        try {
            const saved = localStorage.getItem(STORAGE_KEYS.STUDENTS);
            if (saved) this.students = JSON.parse(saved);
        } catch (e) {}
        return this.students || [];
    }

    getCurrentStudent() {
        try {
            const saved = localStorage.getItem(STORAGE_KEYS.CURRENT_STUDENT);
            if (saved) this.currentStudent = JSON.parse(saved);
        } catch (e) {}
        return this.currentStudent;
    }

    registerStudent({ fullName, sucCode, email, password }) {
        const allStudents = this.getStudents();
        const normSuc = (sucCode || '').trim().toLowerCase();
        const normEmail = (email || '').trim().toLowerCase();

        if (normSuc) {
            const sucExists = allStudents.some(s => s.sucCode && s.sucCode.toLowerCase() === normSuc);
            if (sucExists) {
                return { error: 'This Student SUC Code is already registered. Please log in.' };
            }
        }
        const emailExists = allStudents.some(s => s.email && s.email.toLowerCase() === normEmail);
        if (emailExists) {
            return { error: 'This Student Email is already registered. Please log in.' };
        }

        const authUser = (typeof window !== 'undefined' && window.UseasFirebase && typeof window.UseasFirebase.getCurrentAuthUser === 'function')
            ? window.UseasFirebase.getCurrentAuthUser()
            : null;

        const newStudent = {
            id: 'std-' + Date.now(),
            ...(authUser && authUser.uid ? { uid: authUser.uid } : {}),
            fullName: fullName.trim(),
            sucCode: normSuc ? normSuc.toUpperCase() : '',
            email: normEmail,
            password: password,
            createdAt: Date.now()
        };

        allStudents.push(newStudent);
        this.students = allStudents;
        this.currentStudent = newStudent;

        try {
            localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(this.students));
            localStorage.setItem(STORAGE_KEYS.CURRENT_STUDENT, JSON.stringify(newStudent));
        } catch (e) {}

        this._sendServerRequest('/api/students', 'POST', { student: newStudent });

        if (typeof window !== 'undefined' && window.UseasFirebase) {
            window.UseasFirebase.saveStudentToCloud(newStudent);
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('student-auth-changed'));
        }
        return { success: true, student: newStudent };
    }

    async loginWithGoogleStudent() {
        if (typeof window === 'undefined' || !window.UseasFirebase || typeof window.UseasFirebase.signInWithGoogle !== 'function') {
            return { error: 'Google Cloud authentication is not available right now.' };
        }
        try {
            const fb = window.UseasFirebase;
            const authUser = await fb.signInWithGoogle();
            if (!authUser || !authUser.uid) {
                return { error: 'Google sign-in was cancelled.' };
            }
            const normEmail = String(authUser.email || '').trim().toLowerCase();

            // Fetch authoritative student profile, registrations, and progress from Cloud Firestore before writing
            const [cloudStudent, cloudRegs, cloudProgress] = await Promise.all([
                typeof fb.getStudentByUidFromCloud === 'function' ? fb.getStudentByUidFromCloud(authUser.uid) : null,
                typeof fb.getRegistrationsByUidFromCloud === 'function' ? fb.getRegistrationsByUidFromCloud(authUser.uid) : [],
                typeof fb.getProgressByUidFromCloud === 'function' ? fb.getProgressByUidFromCloud(authUser.uid) : {}
            ]);

            const allStudents = this.getStudents();
            let found = allStudents.find(s =>
                (cloudStudent && s.id === cloudStudent.id) ||
                (s.uid && s.uid === authUser.uid) ||
                (normEmail && s.email && s.email.toLowerCase() === normEmail)
            );

            if (cloudStudent) {
                found = {
                    ...(found || {}),
                    ...cloudStudent,
                    uid: authUser.uid,
                    fullName: cloudStudent.fullName || (found && found.fullName) || authUser.displayName || (normEmail ? normEmail.split('@')[0] : 'Student'),
                    email: cloudStudent.email || normEmail || (found && found.email) || ''
                };
                const existingIdx = allStudents.findIndex(s => s && (s.id === found.id || (normEmail && s.email && s.email.toLowerCase() === normEmail)));
                if (existingIdx >= 0) {
                    allStudents[existingIdx] = found;
                } else {
                    allStudents.push(found);
                }
            } else if (!found) {
                found = {
                    id: `std-g-${authUser.uid.slice(0, 16)}`,
                    uid: authUser.uid,
                    fullName: authUser.displayName || (normEmail ? normEmail.split('@')[0] : 'Student'),
                    sucCode: '',
                    email: normEmail,
                    createdAt: Date.now()
                };
                allStudents.push(found);
            } else {
                found.uid = authUser.uid;
                found.fullName = found.fullName || authUser.displayName || 'Student';
                found.email = normEmail || found.email;
            }

            if (Array.isArray(cloudRegs) && cloudRegs.length > 0) {
                const regMap = new Map();
                this.getCourseRegistrations().forEach(r => {
                    if (r && !this.deletedRegistrationIds.has(r.id)) {
                        regMap.set(r.id || `${r.courseId}_${r.sucCode || r.email}`, r);
                    }
                });
                cloudRegs.forEach(r => {
                    if (r && !this.deletedRegistrationIds.has(r.id)) {
                        regMap.set(r.id || `${r.courseId}_${r.sucCode || r.email}`, r);
                    }
                });
                this.registrations = Array.from(regMap.values());
                try { localStorage.setItem(STORAGE_KEYS.REGISTRATIONS, JSON.stringify(this.registrations)); } catch (e) {}
            }

            if (cloudProgress && typeof cloudProgress === 'object') {
                this.mergeProgressMap(cloudProgress);
                try { localStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify(this.progress)); } catch (e) {}
            }

            this.students = allStudents;
            this.currentStudent = found;
            try {
                localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(this.students));
                localStorage.setItem(STORAGE_KEYS.CURRENT_STUDENT, JSON.stringify(found));
            } catch (e) {}

            this._sendServerRequest('/api/students', 'POST', { student: found });
            await fb.saveStudentToCloud(found);
            await this.syncAllToCloud();

            window.dispatchEvent(new CustomEvent('student-auth-changed'));
            window.dispatchEvent(new CustomEvent('registrations-updated'));
            window.dispatchEvent(new CustomEvent('progress-updated'));
            return { success: true, student: found, authUser };
        } catch (err) {
            return { error: (err && err.message) ? err.message : 'Google sign-in failed.' };
        }
    }

    loginStudent(identifier, password) {
        const allStudents = this.getStudents();
        const normId = (identifier || '').trim().toLowerCase();

        const found = allStudents.find(s => 
            (s.email && s.email.trim().toLowerCase() === normId) ||
            (s.fullName && s.fullName.trim().toLowerCase() === normId) ||
            (s.sucCode && s.sucCode.trim().toLowerCase() === normId)
        );

        if (!found) {
            return { error: 'No student account found with this Email or Student Name.' };
        }

        if (found.password !== password) {
            return { error: 'Incorrect password. Please check and try again.' };
        }

        this.currentStudent = found;

        try {
            localStorage.setItem(STORAGE_KEYS.CURRENT_STUDENT, JSON.stringify(found));
        } catch (e) {}

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('student-auth-changed'));
        }
        return { success: true, student: found };
    }

    loginOrRegisterAbhyasStudent({ name, email, group, sucCode, password }) {
        const allStudents = this.getStudents();
        const normSuc = (sucCode || '').trim().toUpperCase();
        const normEmail = (email || '').trim().toLowerCase();
        const authUser = (typeof window !== 'undefined' && window.UseasFirebase && typeof window.UseasFirebase.getCurrentAuthUser === 'function')
            ? window.UseasFirebase.getCurrentAuthUser()
            : null;

        let found = allStudents.find(s => 
            (s.sucCode && s.sucCode.toUpperCase() === normSuc) || 
            (s.email && s.email.toLowerCase() === normEmail)
        );

        if (!found) {
            found = {
                id: 'std-abhyas-' + Date.now(),
                ...(authUser && authUser.uid ? { uid: authUser.uid } : {}),
                fullName: name || 'Abhyas Student',
                sucCode: normSuc,
                email: normEmail,
                group: group || '',
                presentStudy: group || '',
                isAbhyas: true,
                createdAt: Date.now()
            };
            if (password) found.password = password;
            allStudents.push(found);
        } else {
            if (authUser && authUser.uid && !found.uid) found.uid = authUser.uid;
            found.fullName = name || found.fullName;
            found.email = normEmail || found.email;
            found.group = group || found.group;
            found.presentStudy = group || found.presentStudy || found.group || '';
            found.sucCode = normSuc || found.sucCode;
            found.isAbhyas = true;
            if (password) found.password = password;
        }

        this.students = allStudents;
        this.currentStudent = found;
        try {
            localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(this.students));
            localStorage.setItem(STORAGE_KEYS.CURRENT_STUDENT, JSON.stringify(found));
        } catch (e) {}

        this._sendServerRequest('/api/students', 'POST', { student: found });

        if (typeof window !== 'undefined' && window.UseasFirebase) {
            window.UseasFirebase.saveStudentToCloud(found);
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('student-auth-changed'));
        }
        return { success: true, student: found };
    }

    getStudentBySucOrEmail(sucCode, email) {
        const allStudents = this.getStudents();
        const normSuc = (sucCode || '').trim().toUpperCase();
        const normEmail = (email || '').trim().toLowerCase();

        return allStudents.find(s => 
            (s.sucCode && s.sucCode.toUpperCase() === normSuc) || 
            (s.email && s.email.toLowerCase() === normEmail)
        ) || null;
    }

    logoutStudent() {
        this.currentStudent = null;
        try {
            localStorage.removeItem(STORAGE_KEYS.CURRENT_STUDENT);
        } catch (e) {}

        if (typeof window !== 'undefined' && window.UseasFirebase && typeof window.UseasFirebase.signOutGoogle === 'function') {
            try { window.UseasFirebase.signOutGoogle(); } catch (e) {}
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('student-auth-changed'));
        }
    }

    changeStudentPassword({ studentId = '', identifier = '', currentPassword = '', newPassword = '' } = {}) {
        const nextPw = String(newPassword || '');
        if (nextPw.length < 4) {
            return { error: 'New password must be at least 4 characters long.' };
        }

        const allStudents = this.getStudents();
        const normId = String(studentId || '').trim();
        const normIdent = String(identifier || '').trim().toLowerCase();

        let targetIdx = -1;
        if (normId) {
            targetIdx = allStudents.findIndex(s => s && s.id === normId);
        }
        if (targetIdx < 0 && normIdent) {
            targetIdx = allStudents.findIndex(s => s && (
                (s.email && s.email.trim().toLowerCase() === normIdent) ||
                (s.fullName && s.fullName.trim().toLowerCase() === normIdent) ||
                (s.sucCode && s.sucCode.trim().toLowerCase() === normIdent)
            ));
        }

        // Also check active currentStudent if not yet persisted inside this.students array
        const activeStudent = this.getCurrentStudent();
        if (targetIdx < 0 && activeStudent && (!normId || activeStudent.id === normId)) {
            allStudents.push({ ...activeStudent });
            targetIdx = allStudents.length - 1;
        }

        if (targetIdx < 0) {
            return { error: 'Student account not found. Please check your Email, Name, or SUC Code.' };
        }

        const target = allStudents[targetIdx];
        const existingPw = (target.password !== undefined && target.password !== null) ? String(target.password) : '';

        if (existingPw !== '') {
            if (!currentPassword) {
                return { error: 'Please enter your current password.' };
            }
            if (String(currentPassword) !== existingPw) {
                return { error: 'Current password is incorrect. Please try again.' };
            }
            if (nextPw === existingPw) {
                return { error: 'New password must be different from your current password.' };
            }
        }

        const updatedStudent = {
            ...target,
            password: nextPw,
            passwordUpdatedAt: Date.now()
        };

        allStudents[targetIdx] = updatedStudent;
        this.students = allStudents;

        if (activeStudent && (
            activeStudent.id === updatedStudent.id ||
            (updatedStudent.email && activeStudent.email && activeStudent.email.toLowerCase() === updatedStudent.email.toLowerCase()) ||
            (updatedStudent.sucCode && activeStudent.sucCode && activeStudent.sucCode.toUpperCase() === updatedStudent.sucCode.toUpperCase())
        )) {
            this.currentStudent = updatedStudent;
            try {
                localStorage.setItem(STORAGE_KEYS.CURRENT_STUDENT, JSON.stringify(updatedStudent));
            } catch (e) {}
        }

        try {
            localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(this.students));
        } catch (e) {}

        this._sendServerRequest('/api/students', 'POST', { student: updatedStudent });

        if (typeof window !== 'undefined' && window.UseasFirebase) {
            try {
                if (typeof window.UseasFirebase.saveStudentToCloud === 'function') {
                    window.UseasFirebase.saveStudentToCloud(updatedStudent);
                }
                if (typeof window.UseasFirebase.syncStudentsToCloud === 'function') {
                    window.UseasFirebase.syncStudentsToCloud(this.students);
                }
            } catch (e) {}
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('student-auth-changed'));
        }
        return { success: true, student: updatedStudent };
    }

    deleteStudentAccount({ studentId = '', registrationId = '', sucCode = '', email = '' } = {}) {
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
        const targetStudent = prevStudents.find(matchesTarget);
        const targetReg = prevRegs.find(r => (normRegId && r.id === normRegId) || matchesTarget(r));
        const targetUid = (targetStudent && targetStudent.uid) || (targetReg && targetReg.uid) || '';

        this.students = prevStudents.filter(s => !matchesTarget(s));
        this.registrations = prevRegs.filter(r => {
            if (!r) return false;
            if (normRegId && r.id === normRegId) return false;
            return !matchesTarget(r);
        });

        const current = this.getCurrentStudent();
        if (current && matchesTarget(current)) {
            this.currentStudent = null;
            try {
                localStorage.removeItem(STORAGE_KEYS.CURRENT_STUDENT);
            } catch (e) {}
        }

        try {
            localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(this.students));
            localStorage.setItem(STORAGE_KEYS.REGISTRATIONS, JSON.stringify(this.registrations));
        } catch (e) {}

        this._sendServerRequest('/api/students/delete', 'POST', {
            studentId: normId,
            registrationId: normRegId,
            sucCode: normSuc,
            email: normEmail
        });

        if (typeof window !== 'undefined' && window.UseasFirebase) {
            try {
                if (normId && typeof window.UseasFirebase.deleteStudentFromCloud === 'function') {
                    window.UseasFirebase.deleteStudentFromCloud(normId, targetUid);
                }
                if (normRegId && typeof window.UseasFirebase.deleteRegistrationFromCloud === 'function') {
                    window.UseasFirebase.deleteRegistrationFromCloud(normRegId, targetUid);
                }
            } catch (e) {}
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('registrations-updated'));
            window.dispatchEvent(new CustomEvent('student-auth-changed'));
        }
        return true;
    }

    updateStudentAccount(match = {}, updates = {}) {
        const origId = String(match.studentId || '').trim();
        const origSuc = String(match.sucCode || '').trim().toUpperCase();
        const origEmail = String(match.email || '').trim().toLowerCase();

        const newFullName = updates.fullName !== undefined ? String(updates.fullName).trim() : undefined;
        const newSucCode = updates.sucCode !== undefined ? String(updates.sucCode).trim().toUpperCase() : undefined;
        const newEmail = updates.email !== undefined ? String(updates.email).trim().toLowerCase() : undefined;
        const newCollegeName = updates.collegeName !== undefined ? String(updates.collegeName).trim() : undefined;
        const newPresentStudy = updates.presentStudy !== undefined ? String(updates.presentStudy).trim() : undefined;
        const newPassword = updates.password ? String(updates.password) : undefined;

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
                ...(newPresentStudy !== undefined ? { presentStudy: newPresentStudy, group: newPresentStudy } : {}),
                ...(newPassword ? { password: newPassword } : {})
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
                password: newPassword || '',
                createdAt: Date.now()
            };
            this.students.push(created);
            updatedStudentRef = created;
        }

        this.registrations = this.getCourseRegistrations().map(reg => {
            if (!matchesTarget(reg)) return reg;
            return {
                ...reg,
                ...(updatedStudentRef && updatedStudentRef.id ? { studentId: updatedStudentRef.id } : {}),
                ...(newFullName !== undefined && newFullName !== '' ? { fullName: newFullName } : {}),
                ...(newSucCode !== undefined ? { sucCode: newSucCode } : {}),
                ...(newEmail !== undefined ? { email: newEmail } : {}),
                ...(newCollegeName !== undefined ? { collegeName: newCollegeName } : {}),
                ...(newPresentStudy !== undefined ? { presentStudy: newPresentStudy } : {})
            };
        });

        const current = this.getCurrentStudent();
        if (current && matchesTarget(current) && updatedStudentRef) {
            this.currentStudent = updatedStudentRef;
            try {
                localStorage.setItem(STORAGE_KEYS.CURRENT_STUDENT, JSON.stringify(updatedStudentRef));
            } catch (e) {}
        }

        try {
            localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(this.students));
            localStorage.setItem(STORAGE_KEYS.REGISTRATIONS, JSON.stringify(this.registrations));
        } catch (e) {}

        this._sendServerRequest('/api/students/sync', 'PUT', { students: this.students });
        this._sendServerRequest('/api/registrations/sync', 'PUT', { registrations: this.registrations });

        if (typeof window !== 'undefined' && window.UseasFirebase) {
            try {
                window.UseasFirebase.syncStudentsToCloud(this.students);
                window.UseasFirebase.syncRegistrationsToCloud(this.registrations);
            } catch (e) {}
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('registrations-updated'));
            window.dispatchEvent(new CustomEvent('student-auth-changed'));
        }
        return { success: true, student: updatedStudentRef };
    }

    removeCourseRegistration(registrationId, courseId = '', match = {}) {
        const normRegId = String(registrationId || '').trim();
        const normCourseId = String(courseId || '').trim();
        const normSuc = String(match.sucCode || '').trim().toUpperCase();
        const normEmail = String(match.email || '').trim().toLowerCase();
        const normStudentId = String(match.studentId || '').trim();

        if (normRegId) this.deletedRegistrationIds.add(normRegId);

        const prevRegs = this.getCourseRegistrations();
        const targetReg = prevRegs.find(r => r && ((normRegId && r.id === normRegId) || (normCourseId && r.courseId === normCourseId && ((normStudentId && r.studentId === normStudentId) || (normSuc && r.sucCode && r.sucCode.toUpperCase() === normSuc) || (normEmail && r.email && r.email.toLowerCase() === normEmail)))));
        const targetUid = targetReg && targetReg.uid ? targetReg.uid : '';

        this.registrations = prevRegs.filter(r => {
            if (!r) return false;
            if (normRegId && r.id === normRegId) return false;
            if (!normRegId && normCourseId && r.courseId === normCourseId) {
                const sameStudent = (normStudentId && r.studentId === normStudentId) ||
                    (normSuc && r.sucCode && r.sucCode.toUpperCase() === normSuc) ||
                    (normEmail && r.email && r.email.toLowerCase() === normEmail);
                if (sameStudent) return false;
            }
            return true;
        });

        try {
            localStorage.setItem(STORAGE_KEYS.REGISTRATIONS, JSON.stringify(this.registrations));
        } catch (e) {}

        this._sendServerRequest('/api/registrations/remove', 'POST', {
            registrationId: normRegId,
            courseId: normCourseId,
            studentId: normStudentId,
            sucCode: normSuc,
            email: normEmail
        });

        if (typeof window !== 'undefined' && window.UseasFirebase) {
            try {
                if (normRegId && typeof window.UseasFirebase.deleteRegistrationFromCloud === 'function') {
                    window.UseasFirebase.deleteRegistrationFromCloud(normRegId, targetUid);
                }
            } catch (e) {}
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('registrations-updated'));
        }
        return true;
    }

    // ==================== COURSE REGISTRATION METHODS ====================
    getCourseRegistrations() {
        try {
            const saved = localStorage.getItem(STORAGE_KEYS.REGISTRATIONS);
            if (saved) this.registrations = JSON.parse(saved);
        } catch (e) {}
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

    registerCourse(regData) {
        const allRegs = this.getCourseRegistrations();
        const authUser = (typeof window !== 'undefined' && window.UseasFirebase && typeof window.UseasFirebase.getCurrentAuthUser === 'function')
            ? window.UseasFirebase.getCurrentAuthUser()
            : null;
        const newReg = {
            id: 'reg-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
            ...(authUser && authUser.uid ? { uid: authUser.uid } : {}),
            courseId: regData.courseId,
            courseTitle: regData.courseTitle || '',
            studentId: regData.studentId || '',
            fullName: (regData.fullName || '').trim(),
            sucCode: (regData.sucCode || '').trim().toUpperCase(),
            collegeName: (regData.collegeName || '').trim(),
            email: (regData.email || '').trim().toLowerCase(),
            presentStudy: (regData.presentStudy || '').trim(),
            registeredAt: Date.now()
        };

        const existingIdx = allRegs.findIndex(r => r.courseId === newReg.courseId && (
            (r.sucCode && r.sucCode === newReg.sucCode) || 
            (r.email && r.email === newReg.email)
        ));

        if (existingIdx >= 0) {
            allRegs[existingIdx] = newReg;
        } else {
            allRegs.push(newReg);
        }

        this.registrations = allRegs;

        try {
            localStorage.setItem(STORAGE_KEYS.REGISTRATIONS, JSON.stringify(this.registrations));
        } catch (e) {}

        this._sendServerRequest('/api/registrations', 'POST', { registration: newReg });

        if (typeof window !== 'undefined' && window.UseasFirebase) {
            window.UseasFirebase.saveRegistrationToCloud(newReg);
        }

        const currentStudent = this.getCurrentStudent();
        if (currentStudent && (newReg.collegeName || newReg.presentStudy)) {
            currentStudent.collegeName = newReg.collegeName || currentStudent.collegeName || '';
            currentStudent.presentStudy = newReg.presentStudy || currentStudent.presentStudy || '';

            const allStudents = this.getStudents();
            const sIdx = allStudents.findIndex(s => s.id === currentStudent.id || s.sucCode === currentStudent.sucCode);
            if (sIdx >= 0) {
                allStudents[sIdx] = currentStudent;
                this.students = allStudents;
                try {
                    localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(this.students));
                    localStorage.setItem(STORAGE_KEYS.CURRENT_STUDENT, JSON.stringify(currentStudent));
                } catch (e) {}

                this._sendServerRequest('/api/students', 'POST', { student: currentStudent });

                if (typeof window !== 'undefined' && window.UseasFirebase) {
                    window.UseasFirebase.saveStudentToCloud(currentStudent);
                }
            }
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('registrations-updated'));
        }

        return { success: true, registration: newReg };
    }

    resetToDefault() {
        this._explicitCloudReset = true;
        const deletedIds = [];
        this.getCourses().forEach(c => {
            this.deletedCourseIds.add(c.id);
            deletedIds.push(c.id);
        });
        this.courses = [];
        this.progress = {};
        this.registrations = [];

        try {
            localStorage.setItem(STORAGE_KEYS.COURSES, JSON.stringify([]));
            localStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify({}));
            localStorage.setItem(STORAGE_KEYS.REGISTRATIONS, JSON.stringify([]));
        } catch (e) {}

        this._sendServerRequest('/api/courses/reset', 'POST', { deletedCourseIds: deletedIds });

        if (typeof window !== 'undefined' && window.UseasFirebase) {
            window.UseasFirebase.resetCoursesInCloud();
            window.UseasFirebase.syncProgressToCloud({});
            window.UseasFirebase.syncRegistrationsToCloud([]);
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('courses-updated'));
            window.dispatchEvent(new CustomEvent('progress-updated'));
            window.dispatchEvent(new CustomEvent('registrations-updated'));
        }
    }
}

if (typeof window !== 'undefined') {
    window.UseasStore = new StoreManager();
}
