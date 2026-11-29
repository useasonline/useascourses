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

        this.initStore();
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
                            if (defaultThumbMap.has(c.id) && typeof c.thumbnail === 'string' && (c.thumbnail.includes('images.unsplash.com') || c.thumbnail.startsWith('/src/assets/images/'))) {
                                return { ...c, thumbnail: defaultThumbMap.get(c.id) };
                            }
                            if (typeof c.thumbnail === 'string' && c.thumbnail.startsWith('/src/assets/images/')) {
                                return { ...c, thumbnail: DEFAULT_THUMB_FULLSTACK };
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

    setupFirebaseSync() {
        const attachListeners = () => {
            if (this.firebaseAttached || typeof window === 'undefined' || !window.UseasFirebase) return;
            this.firebaseAttached = true;

            if (typeof window.UseasFirebase.listenAdminProfile === 'function') {
                window.UseasFirebase.listenAdminProfile((cloudAdmin) => {
                    if (cloudAdmin && typeof cloudAdmin === 'object' && cloudAdmin.email) {
                        this.adminProfile = { ...DEFAULT_ADMIN_PROFILE, ...cloudAdmin };
                        localStorage.setItem(STORAGE_KEYS.ADMIN_PROFILE, JSON.stringify(this.adminProfile));
                        window.dispatchEvent(new CustomEvent('admin-profile-updated'));
                    } else {
                        window.UseasFirebase.saveAdminProfileToCloud(this.adminProfile);
                    }
                });
            }

            // Merge cloud courses with local courses so newly created local courses are never overwritten
            window.UseasFirebase.listenCourses((cloudCourses) => {
                const localCourses = this.getCourses();

                if (cloudCourses === null) {
                    if (localCourses.length > 0) {
                        window.UseasFirebase.syncCoursesToCloud(localCourses);
                    }
                } else if (Array.isArray(cloudCourses)) {
                    const validCloud = cloudCourses.filter(c => c && typeof c === 'object' && c.id && !this.deletedCourseIds.has(c.id));
                    const mergedMap = new Map();

                    validCloud.forEach(c => mergedMap.set(c.id, c));
                    localCourses.forEach(localC => {
                        const cloudC = mergedMap.get(localC.id);
                        if (!cloudC || (localC.updatedAt || 0) >= (cloudC.updatedAt || 0)) {
                            mergedMap.set(localC.id, localC);
                        }
                    });

                    this.courses = Array.from(mergedMap.values());
                    localStorage.setItem(STORAGE_KEYS.COURSES, JSON.stringify(this.courses));
                }

                window.dispatchEvent(new CustomEvent('courses-updated'));
            });

            window.UseasFirebase.listenProgress((cloudProgress) => {
                if (cloudProgress && typeof cloudProgress === 'object') {
                    this.progress = { ...this.progress, ...cloudProgress };
                    localStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify(this.progress));
                    window.dispatchEvent(new CustomEvent('progress-updated'));
                }
            });

            window.UseasFirebase.listenStudents((cloudStudents) => {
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
                        validStudents.forEach(s => mergedMap.set(s.id || s.sucCode || s.email, s));
                        this.students = Array.from(mergedMap.values());
                        localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(this.students));

                        if (this.currentStudent) {
                            const updated = this.students.find(s =>
                                s.id === this.currentStudent.id ||
                                (s.sucCode && this.currentStudent.sucCode && s.sucCode.toLowerCase() === this.currentStudent.sucCode.toLowerCase())
                            );
                            if (updated) {
                                this.currentStudent = updated;
                                localStorage.setItem(STORAGE_KEYS.CURRENT_STUDENT, JSON.stringify(updated));
                            }
                        }
                        window.dispatchEvent(new CustomEvent('student-auth-changed'));
                    }
                } else if (this.getStudents().length > 0) {
                    window.UseasFirebase.syncStudentsToCloud(this.getStudents());
                }
            });

            window.UseasFirebase.listenRegistrations((cloudRegistrations) => {
                if (Array.isArray(cloudRegistrations) && cloudRegistrations.length > 0) {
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
                    this.getCourseRegistrations().forEach(r => mergedMap.set(r.id || `${r.courseId}_${r.sucCode}`, r));
                    validRegs.forEach(r => mergedMap.set(r.id || `${r.courseId}_${r.sucCode}`, r));
                    this.registrations = Array.from(mergedMap.values());
                    localStorage.setItem(STORAGE_KEYS.REGISTRATIONS, JSON.stringify(this.registrations));
                    window.dispatchEvent(new CustomEvent('registrations-updated'));
                } else if (this.getCourseRegistrations().length > 0) {
                    window.UseasFirebase.syncRegistrationsToCloud(this.getCourseRegistrations());
                }
            });
            if (typeof window.UseasFirebase.listenSiteSettings === 'function') {
                window.UseasFirebase.listenSiteSettings((cloudSettings) => {
                    if (cloudSettings && typeof cloudSettings === 'object') {
                        this.siteSettings = { ...DEFAULT_SITE_SETTINGS, ...cloudSettings };
                        try {
                            localStorage.setItem(STORAGE_KEYS.SITE_SETTINGS, JSON.stringify(this.siteSettings));
                        } catch (e) {}
                        window.dispatchEvent(new CustomEvent('site-settings-updated'));
                    } else {
                        window.UseasFirebase.saveSiteSettingsToCloud(this.siteSettings);
                    }
                });
            }
        };

        if (typeof window !== 'undefined') {
            window.addEventListener('firebase-ready', attachListeners);
            if (window.UseasFirebase) attachListeners();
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
        const currentCourses = this.getCourses();
        const existingIndex = currentCourses.findIndex(c => c && c.id === courseData.id);
        const now = Date.now();
        
        let targetCourse;
        if (existingIndex >= 0) {
            const existingCourse = currentCourses[existingIndex];
            const resolvedIsTop = courseData.isTop !== undefined ? Boolean(courseData.isTop) : Boolean(existingCourse.isTop);
            const resolvedIsScrolling = courseData.isScrolling !== undefined
                ? Boolean(courseData.isScrolling)
                : (existingCourse.isScrolling !== undefined ? Boolean(existingCourse.isScrolling) : true);
            const resolvedIsPublished = courseData.isPublished !== undefined
                ? Boolean(courseData.isPublished)
                : (existingCourse.isPublished !== undefined ? Boolean(existingCourse.isPublished) : true);

            currentCourses[existingIndex] = {
                lessons: [],
                ...existingCourse,
                ...courseData,
                isTop: resolvedIsTop,
                isScrolling: resolvedIsScrolling,
                isPublished: resolvedIsPublished,
                updatedAt: now
            };
            targetCourse = currentCourses[existingIndex];
        } else {
            targetCourse = {
                id: courseData.id || ('course-' + now),
                lessons: [],
                ...courseData,
                isTop: Boolean(courseData.isTop),
                isScrolling: courseData.isScrolling !== undefined ? Boolean(courseData.isScrolling) : true,
                isPublished: courseData.isPublished !== undefined ? Boolean(courseData.isPublished) : true,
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

        if (typeof window !== 'undefined' && window.UseasFirebase) {
            window.UseasFirebase.saveCourseToCloud(course);
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('courses-updated'));
        }
        return true;
    }

    // ==================== PROGRESS METHODS ====================
    getProgressKey(courseId) {
        const student = this.getCurrentStudent();
        if (student && student.id) {
            return `${student.id}_${courseId}`;
        }
        return courseId;
    }

    saveExamResult(courseId, lessonId, scoreData) {
        const key = this.getProgressKey(courseId);
        if (!this.progress[key]) {
            this.progress[key] = { completedLessons: [], lastWatchedLessonId: lessonId, timestamps: {}, examResults: {} };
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
            if (!this.progress[key].completedLessons.includes(lessonId)) {
                this.progress[key].completedLessons.push(lessonId);
            }
        }

        try {
            localStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify(this.progress));
        } catch (e) {}

        if (typeof window !== 'undefined' && window.UseasFirebase) {
            window.UseasFirebase.saveProgressToCloud(key, this.progress[key]);
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('progress-updated'));
        }

        return this.progress[key].examResults[lessonId];
    }

    getExamResult(courseId, lessonId) {
        const key = this.getProgressKey(courseId);
        const courseProgress = this.progress[key] || this.progress[courseId];
        if (courseProgress && courseProgress.examResults && courseProgress.examResults[lessonId]) {
            return courseProgress.examResults[lessonId];
        }
        return null;
    }

    getAllProgress() {
        return this.progress || {};
    }

    getCourseProgress(courseId) {
        const key = this.getProgressKey(courseId);
        const courseProgress = this.progress[key] || this.progress[courseId] || { completedLessons: [], lastWatchedLessonId: null, timestamps: {} };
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
            this.progress[key] = { completedLessons: [], lastWatchedLessonId: lessonId, timestamps: {} };
        }

        let completed = this.progress[key].completedLessons || [];
        const isAlreadyComplete = completed.includes(lessonId);

        let newState = forceState !== null ? forceState : !isAlreadyComplete;

        if (newState && !isAlreadyComplete) {
            completed.push(lessonId);
        } else if (!newState && isAlreadyComplete) {
            completed = completed.filter(id => id !== lessonId);
        }

        this.progress[key].completedLessons = completed;
        this.progress[key].lastWatchedLessonId = lessonId;

        try {
            localStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify(this.progress));
        } catch (e) {}

        if (typeof window !== 'undefined' && window.UseasFirebase) {
            window.UseasFirebase.saveProgressToCloud(key, this.progress[key]);
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('progress-updated'));
        }

        return this.getCourseProgress(courseId);
    }

    setLastWatched(courseId, lessonId) {
        const key = this.getProgressKey(courseId);
        if (!this.progress[key]) {
            this.progress[key] = { completedLessons: [], lastWatchedLessonId: lessonId, timestamps: {} };
        } else {
            this.progress[key].lastWatchedLessonId = lessonId;
        }

        try {
            localStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify(this.progress));
        } catch (e) {}

        if (typeof window !== 'undefined' && window.UseasFirebase) {
            window.UseasFirebase.saveProgressToCloud(key, this.progress[key]);
        }
    }

    saveLessonTimestamp(courseId, lessonId, timeInSeconds) {
        if (!courseId || !lessonId || isNaN(timeInSeconds) || timeInSeconds < 0) return;
        const key = this.getProgressKey(courseId);

        if (!this.progress[key]) {
            this.progress[key] = { completedLessons: [], lastWatchedLessonId: lessonId, timestamps: {}, notes: {} };
        }
        if (!this.progress[key].timestamps) {
            this.progress[key].timestamps = {};
        }

        const existing = this.progress[key].timestamps[lessonId] || 0;
        const floorTime = Math.floor(timeInSeconds);

        if (Math.abs(existing - floorTime) < 2) return;

        this.progress[key].timestamps[lessonId] = floorTime;
        this.progress[key].lastWatchedLessonId = lessonId;

        try {
            localStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify(this.progress));
        } catch (e) {}

        if (typeof window !== 'undefined' && window.UseasFirebase) {
            window.UseasFirebase.saveProgressToCloud(key, this.progress[key]);
        }
    }

    getLessonTimestamp(courseId, lessonId) {
        if (!courseId || !lessonId) return 0;
        const key = this.getProgressKey(courseId);
        const courseProgress = this.progress[key] || this.progress[courseId];
        if (courseProgress && courseProgress.timestamps && courseProgress.timestamps[lessonId]) {
            return courseProgress.timestamps[lessonId] || 0;
        }
        return 0;
    }

    saveLessonNotes(courseId, lessonId, notesText) {
        if (!courseId || !lessonId) return;
        const key = this.getProgressKey(courseId);

        if (!this.progress[key]) {
            this.progress[key] = { completedLessons: [], lastWatchedLessonId: lessonId, timestamps: {}, notes: {} };
        }
        if (!this.progress[key].notes) {
            this.progress[key].notes = {};
        }

        this.progress[key].notes[lessonId] = typeof notesText === 'string' ? notesText : '';

        try {
            localStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify(this.progress));
        } catch (e) {}

        if (typeof window !== 'undefined' && window.UseasFirebase) {
            window.UseasFirebase.saveProgressToCloud(key, this.progress[key]);
        }
    }

    getLessonNotes(courseId, lessonId) {
        if (!courseId || !lessonId) return '';
        const key = this.getProgressKey(courseId);
        const courseProgress = this.progress[key] || this.progress[courseId];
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

        const newStudent = {
            id: 'std-' + Date.now(),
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

        if (typeof window !== 'undefined' && window.UseasFirebase) {
            window.UseasFirebase.saveStudentToCloud(newStudent);
        }

        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('student-auth-changed'));
        }
        return { success: true, student: newStudent };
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

        let found = allStudents.find(s => 
            (s.sucCode && s.sucCode.toUpperCase() === normSuc) || 
            (s.email && s.email.toLowerCase() === normEmail)
        );

        if (!found) {
            found = {
                id: 'std-abhyas-' + Date.now(),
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

        this.students = this.getStudents().filter(s => !matchesTarget(s));
        this.registrations = this.getCourseRegistrations().filter(r => {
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

        this.registrations = this.getCourseRegistrations().filter(r => {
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

        if (typeof window !== 'undefined' && window.UseasFirebase) {
            try {
                window.UseasFirebase.syncRegistrationsToCloud(this.registrations);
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
        const studentIdentifier = (student.sucCode || student.email || student.id || '').toLowerCase();
        return regs.some(r => 
            r.courseId === courseId && (
                (r.sucCode && r.sucCode.toLowerCase() === studentIdentifier) ||
                (r.email && r.email.toLowerCase() === studentIdentifier) ||
                (r.studentId && r.studentId === student.id)
            )
        );
    }

    registerCourse(regData) {
        const allRegs = this.getCourseRegistrations();
        const newReg = {
            id: 'reg-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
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
        this.getCourses().forEach(c => this.deletedCourseIds.add(c.id));
        this.courses = [];
        this.progress = {};
        this.registrations = [];

        try {
            localStorage.setItem(STORAGE_KEYS.COURSES, JSON.stringify([]));
            localStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify({}));
            localStorage.setItem(STORAGE_KEYS.REGISTRATIONS, JSON.stringify([]));
        } catch (e) {}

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
