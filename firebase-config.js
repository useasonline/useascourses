/**
 * useas - Firebase App, Firebase Auth & Cloud Firestore Configuration
 * Multi-device & cross-URL real-time cloud backend (no localStorage/sessionStorage app persistence)
 */

import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-analytics.js";
import {
    getAuth,
    setPersistence,
    browserLocalPersistence,
    inMemoryPersistence,
    GoogleAuthProvider,
    signInWithPopup,
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    signInAnonymously,
    signOut,
    onAuthStateChanged,
    updateProfile,
    updatePassword,
    reauthenticateWithCredential,
    EmailAuthProvider,
    sendPasswordResetEmail,
    sendEmailVerification
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import {
    getFirestore,
    collection,
    doc,
    getDoc,
    getDocs,
    getDocFromServer,
    setDoc,
    updateDoc,
    deleteDoc,
    query,
    where,
    onSnapshot,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

const BOOTSTRAPPED_ADMIN_EMAILS = new Set([
    "developers.ssr.in@gmail.com",
    "sairegulabandha@gmail.com",
    "saisandeep6781@gmail.com",
    "regulabandhas@gmail.com"
]);

const OperationType = {
    CREATE: "create",
    UPDATE: "update",
    DELETE: "delete",
    LIST: "list",
    GET: "get",
    WRITE: "write"
};

let app = null;
let analytics = null;
let db = null;
let auth = null;
let firebaseConfigPayload = null;
let secondaryAuthApp = null;
let secondaryAuth = null;
let authReady = false;
let currentAuthUser = null;
let allowlistedAdminUid = null;
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

const unsubMap = new Map();
const imageCache = new Map();
const verifiedCourseSet = new Set();
const courseWriteQueue = new Map();

function enqueueCourseOp(courseId, taskFn) {
    const key = sanitizeDocId(courseId, "course");
    const prev = courseWriteQueue.get(key) || Promise.resolve();
    const next = prev.catch(() => {}).then(() => taskFn());
    courseWriteQueue.set(key, next);
    next.finally(() => {
        if (courseWriteQueue.get(key) === next) {
            courseWriteQueue.delete(key);
        }
    });
    return next;
}

function sanitizeDocId(rawId, fallbackPrefix = "doc") {
    const cleaned = String(rawId || "")
        .trim()
        .replace(/[^a-zA-Z0-9_-]/g, "_")
        .slice(0, 128);
    return cleaned || `${fallbackPrefix}-${Date.now()}`;
}

function clampStr(val, maxLen) {
    return String(val == null ? "" : val).slice(0, maxLen);
}

function toEpochMs(val) {
    if (!val) return 0;
    if (typeof val === "number") return val;
    if (typeof val.toMillis === "function") return val.toMillis();
    if (typeof val.seconds === "number") return val.seconds * 1000;
    const parsed = Date.parse(val);
    return Number.isNaN(parsed) ? 0 : parsed;
}

function handleFirestoreError(error, operationType, path) {
    const user = auth ? auth.currentUser : null;
    const errInfo = {
        error: error instanceof Error ? error.message : String(error),
        authInfo: {
            userId: user ? user.uid : null,
            email: user ? user.email : null,
            emailVerified: user ? user.emailVerified : null,
            isAnonymous: user ? user.isAnonymous : null,
            tenantId: user ? user.tenantId : null,
            providerInfo: (user && Array.isArray(user.providerData) ? user.providerData : []).map(p => ({
                providerId: p.providerId || null,
                email: p.email || null
            }))
        },
        operationType,
        path
    };
    const serialized = JSON.stringify(errInfo);
    console.error("Firestore Error: ", serialized);
    throw new Error(serialized);
}

function isBootstrappedAdminUser(user = currentAuthUser) {
    if (!user || !user.emailVerified) return false;
    const normEmail = String(user.email || "").trim().toLowerCase();
    if (BOOTSTRAPPED_ADMIN_EMAILS.has(normEmail)) return true;
    return Boolean(allowlistedAdminUid && allowlistedAdminUid === user.uid);
}

async function resolveAdminAllowlist(user) {
    allowlistedAdminUid = null;
    if (!user || !db || !user.emailVerified) return false;
    const normEmail = String(user.email || "").trim().toLowerCase();
    if (BOOTSTRAPPED_ADMIN_EMAILS.has(normEmail)) return true;
    try {
        const snap = await getDoc(doc(db, "admins", user.uid));
        if (snap.exists()) {
            allowlistedAdminUid = user.uid;
            return true;
        }
    } catch (e) {}
    return false;
}

function formatAuthUser(user) {
    if (!user) return null;
    const providers = Array.isArray(user.providerData)
        ? user.providerData.map(p => p && p.providerId).filter(Boolean)
        : [];
    return {
        uid: user.uid,
        email: user.email || "",
        displayName: user.displayName || "",
        photoURL: user.photoURL || "",
        emailVerified: Boolean(user.emailVerified),
        isAnonymous: Boolean(user.isAnonymous),
        providerIds: providers,
        isAdmin: isBootstrappedAdminUser(user)
    };
}

async function testConnection() {
    if (!db) return;
    try {
        await getDocFromServer(doc(db, "test", "connection"));
    } catch (error) {
        if (error instanceof Error && error.message.includes("the client is offline")) {
            console.error("Please check your Firebase configuration.");
        }
    }
}

async function loadFirebaseConfigPayload() {
    const normalizeConfig = (cfg) => {
        if (!cfg || typeof cfg !== "object") return null;
        if (!cfg.apiKey || !cfg.projectId || cfg.projectId === "remixed-project-id") return null;
        return {
            apiKey: cfg.apiKey || "",
            authDomain: cfg.authDomain || "",
            databaseURL: cfg.databaseURL || "",
            projectId: cfg.projectId || "",
            firestoreDatabaseId: cfg.firestoreDatabaseId || "",
            storageBucket: cfg.storageBucket || "",
            messagingSenderId: cfg.messagingSenderId || "",
            appId: cfg.appId || "",
            measurementId: cfg.measurementId || ""
        };
    };

    const apiCandidates = [];
    try {
        apiCandidates.push(new URL("./api/firebase-config", import.meta.url).href);
    } catch (e) {}
    if (typeof window !== "undefined" && window.location && window.location.origin) {
        const rootApi = `${window.location.origin}/api/firebase-config`;
        if (!apiCandidates.includes(rootApi)) apiCandidates.push(rootApi);
    }

    for (const url of apiCandidates) {
        try {
            const res = await fetch(url, { cache: "no-store" });
            if (!res.ok) continue;
            const ct = res.headers.get("content-type") || "";
            if (!ct.includes("application/json")) continue;
            const payload = await res.json();
            if (payload && payload.configured && payload.config) {
                const normalized = normalizeConfig(payload.config);
                if (normalized) return normalized;
            }
        } catch (e) {}
    }

    const staticCandidates = [];
    try {
        staticCandidates.push(new URL("./firebase-applet-config.json", import.meta.url).href);
    } catch (e) {}
    staticCandidates.push("./firebase-applet-config.json");

    for (const url of staticCandidates) {
        try {
            const res = await fetch(url, { cache: "no-store" });
            if (!res.ok) continue;
            const raw = await res.json();
            const normalized = normalizeConfig(raw && raw.config ? raw.config : raw);
            if (normalized) return normalized;
        } catch (e) {}
    }

    return null;
}

async function initFirebase() {
    try {
        const config = await loadFirebaseConfigPayload();
        if (!config) {
            console.info("Firebase not configured.");
            return null;
        }

        firebaseConfigPayload = config;
        app = getApps().find(a => a.name === "[DEFAULT]") || initializeApp(config);
        try {
            if (config.measurementId) {
                analytics = getAnalytics(app);
            }
        } catch (e) {
            console.log("Firebase Analytics initialization skipped or offline:", e);
        }

        db = config.firestoreDatabaseId
            ? getFirestore(app, config.firestoreDatabaseId)
            : getFirestore(app);
        auth = getAuth(app);
        setPersistence(auth, browserLocalPersistence).catch((e) => {
            console.warn("Firebase Auth persistence notice:", e);
        });

        // Attach auth state listener asynchronously so public courses & site settings load immediately without waiting on auth resolution
        onAuthStateChanged(auth, async (user) => {
            currentAuthUser = user || null;
            await resolveAdminAllowlist(currentAuthUser);
            authReady = true;
            window.dispatchEvent(new CustomEvent("firebase-auth-changed", {
                detail: { user: formatAuthUser(currentAuthUser) }
            }));
        });

        testConnection();
        return db;
    } catch (err) {
        console.warn("Firebase config load failed:", err);
        return null;
    }
}

await initFirebase();

function replaceListener(key, unsubFn) {
    const prev = unsubMap.get(key);
    if (typeof prev === "function") {
        try { prev(); } catch (e) {}
    }
    if (typeof unsubFn === "function") {
        unsubMap.set(key, unsubFn);
    } else {
        unsubMap.delete(key);
    }
}

function buildCourseDocPayload(course, ownerUid, includeCreateFields) {
    const id = sanitizeDocId(course.id, "course");
    const lessons = Array.isArray(course.lessons)
        ? JSON.parse(JSON.stringify(course.lessons.slice(0, 300)))
        : [];
    const thumbnail = clampStr(course.thumbnail || "", 250000);
    const payload = {
        id,
        title: clampStr(course.title || "Untitled Course", 200) || "Untitled Course",
        category: clampStr(course.category || "General", 100) || "General",
        level: clampStr(course.level || "All Levels", 60),
        description: clampStr(course.description || "", 4000),
        thumbnail,
        isTop: Boolean(course.isTop),
        isScrolling: course.isScrolling !== false,
        isPublished: course.isPublished !== false,
        lessons,
        updatedAt: serverTimestamp()
    };
    if (includeCreateFields) {
        payload.ownerUid = ownerUid;
        payload.createdAt = serverTimestamp();
    }
    return payload;
}

function mapFirebaseAuthError(err, fallbackMsg = "Authentication failed.") {
    const code = err && err.code ? String(err.code) : "";
    if (code === "auth/email-already-in-use") return "This email address is already registered. Please log in instead.";
    if (code === "auth/invalid-email") return "Please enter a valid email address.";
    if (code === "auth/weak-password") return "Password must be at least 6 characters long.";
    if (code === "auth/user-not-found" || code === "auth/invalid-credential" || code === "auth/wrong-password") {
        return "Invalid email or password. Please check and try again.";
    }
    if (code === "auth/too-many-requests") return "Too many attempts. Please wait a moment and try again.";
    if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
        return "Sign-in popup was closed before completing.";
    }
    if (code === "auth/popup-blocked") {
        return "Browser blocked the Google Sign-In popup. Please allow popups for this site and try again.";
    }
    if (code === "auth/requires-recent-login") {
        return "For security, please log out and log back in before changing your password.";
    }
    if (code === "auth/operation-not-allowed" || code === "auth/admin-restricted-operation") {
        return "This sign-in method is not enabled in Firebase Authentication for ss-networks.";
    }
    if (code === "auth/unauthorized-domain") {
        const host = (typeof window !== "undefined" && window.location && window.location.hostname) ? window.location.hostname : "this domain";
        return `Domain "${host}" is not authorized in Firebase Authentication -> Settings -> Authorized domains for ss-networks.`;
    }
    if (code === "auth/network-request-failed") {
        return "Network error while contacting Firebase Authentication. Please check your connection and try again.";
    }
    return (err && err.message) ? err.message : fallbackMsg;
}

async function getSecondaryAuthInstance() {
    if (!firebaseConfigPayload) throw new Error("Firebase configuration is unavailable.");
    if (!secondaryAuthApp) {
        secondaryAuthApp = getApps().find(a => a.name === "SecondaryAdminAuth")
            || initializeApp(firebaseConfigPayload, "SecondaryAdminAuth");
    }
    if (!secondaryAuth) {
        secondaryAuth = getAuth(secondaryAuthApp);
        try {
            await setPersistence(secondaryAuth, inMemoryPersistence);
        } catch (e) {}
    }
    return secondaryAuth;
}

window.UseasFirebase = db ? {
    app,
    analytics,
    db,
    auth,
    isConnected: true,

    isAuthReady() {
        return authReady;
    },

    getCurrentAuthUser() {
        return formatAuthUser(auth ? auth.currentUser : null);
    },

    isCurrentUserAdmin() {
        return isBootstrappedAdminUser(auth ? auth.currentUser : null);
    },

    isAdminEmail(email) {
        return BOOTSTRAPPED_ADMIN_EMAILS.has(String(email || "").trim().toLowerCase());
    },

    async signInWithGoogle() {
        if (!auth) throw new Error("Firebase Auth is not initialized.");
        try {
            const cred = await signInWithPopup(auth, googleProvider);
            currentAuthUser = cred.user;
            await resolveAdminAllowlist(currentAuthUser);
            return formatAuthUser(currentAuthUser);
        } catch (err) {
            throw new Error(mapFirebaseAuthError(err, "Google Sign-In failed or was cancelled."));
        }
    },

    async signUpWithEmail(email, password, displayName = "") {
        if (!auth) throw new Error("Firebase Auth is not initialized.");
        try {
            const cred = await createUserWithEmailAndPassword(auth, String(email || "").trim(), String(password || ""));
            if (displayName && cred.user) {
                try {
                    await updateProfile(cred.user, { displayName: clampStr(displayName, 160) });
                } catch (e) {}
            }
            currentAuthUser = cred.user;
            await resolveAdminAllowlist(currentAuthUser);
            return { user: formatAuthUser(currentAuthUser) };
        } catch (err) {
            return { error: mapFirebaseAuthError(err, "Could not create account.") };
        }
    },

    async signInWithEmail(email, password) {
        if (!auth) throw new Error("Firebase Auth is not initialized.");
        try {
            const cred = await signInWithEmailAndPassword(auth, String(email || "").trim(), String(password || ""));
            currentAuthUser = cred.user;
            await resolveAdminAllowlist(currentAuthUser);
            return { user: formatAuthUser(currentAuthUser) };
        } catch (err) {
            return { error: mapFirebaseAuthError(err, "Login failed.") };
        }
    },

    async sendVerificationEmailForCurrentUser() {
        const user = auth ? auth.currentUser : null;
        if (!user) return false;
        try {
            await sendEmailVerification(user);
            return true;
        } catch (e) {
            return false;
        }
    },

    async ensureAnonymousAuth() {
        if (!auth) throw new Error("Firebase Auth is not initialized.");
        if (auth.currentUser) return formatAuthUser(auth.currentUser);
        try {
            const cred = await signInAnonymously(auth);
            currentAuthUser = cred.user;
            return formatAuthUser(currentAuthUser);
        } catch (err) {
            return { error: mapFirebaseAuthError(err, "Could not start Abhyas cloud session. Please sign in with Google or Email.") };
        }
    },

    async changePasswordWithEmail(currentPassword, newPassword) {
        if (!auth || !auth.currentUser) {
            return { error: "Please log in first to change your password." };
        }
        const user = auth.currentUser;
        if (!user.email) {
            return { error: "This account uses passwordless login and does not have a password." };
        }
        try {
            if (currentPassword) {
                const credential = EmailAuthProvider.credential(user.email, String(currentPassword));
                await reauthenticateWithCredential(user, credential);
            }
            await updatePassword(user, String(newPassword));
            return { success: true };
        } catch (err) {
            return { error: mapFirebaseAuthError(err, "Could not update password.") };
        }
    },

    async sendPasswordReset(email) {
        if (!auth) return { error: "Firebase Auth is not initialized." };
        const targetEmail = String(email || "").trim();
        if (!targetEmail || !targetEmail.includes("@")) {
            return { error: "Please enter a valid registered email address to receive a password reset link." };
        }
        try {
            await sendPasswordResetEmail(auth, targetEmail);
            return { success: true };
        } catch (err) {
            return { error: mapFirebaseAuthError(err, "Could not send password reset email.") };
        }
    },

    async createStudentAuthWithSecondaryApp(email, password, displayName = "") {
        const cleanEmail = String(email || "").trim().toLowerCase();
        const cleanPassword = String(password || "");
        if (!cleanEmail || !cleanEmail.includes("@")) {
            return { error: "A valid student Email ID is required to create a Firebase Auth account." };
        }
        if (cleanPassword.length < 6) {
            return { error: "Password must be at least 6 characters long for Firebase Authentication." };
        }
        try {
            const secAuth = await getSecondaryAuthInstance();
            const cred = await createUserWithEmailAndPassword(secAuth, cleanEmail, cleanPassword);
            if (displayName && cred.user) {
                try {
                    await updateProfile(cred.user, { displayName: clampStr(displayName, 160) });
                } catch (e) {}
            }
            const uid = cred.user ? cred.user.uid : "";
            try {
                await signOut(secAuth);
            } catch (e) {}
            return { success: true, uid, email: cleanEmail };
        } catch (err) {
            return { error: mapFirebaseAuthError(err, "Could not create student Firebase Auth account.") };
        }
    },

    async signOutGoogle() {
        if (!auth) return;
        allowlistedAdminUid = null;
        await signOut(auth);
        currentAuthUser = null;
    },

    async signOutAll() {
        return this.signOutGoogle();
    },

    clearPrivateListeners() {
        ["admin_profile", "students", "registrations", "progress", "sessions", "my_session"].forEach((k) => {
            replaceListener(k, null);
        });
    },

    // ==================== COURSE IMAGES (Cross-Device) ====================
    async saveCourseImageToCloud(dataUrl, mimeType = "image/jpeg") {
        const user = auth ? auth.currentUser : null;
        if (!isBootstrappedAdminUser(user)) return null;
        if (!dataUrl || typeof dataUrl !== "string" || dataUrl.length < 10 || dataUrl.length > 700000) {
            return null;
        }
        const imageId = sanitizeDocId(`img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
        const path = `course_images/${imageId}`;
        try {
            await setDoc(doc(db, "course_images", imageId), {
                id: imageId,
                dataUrl,
                mimeType: clampStr(mimeType, 60),
                ownerUid: user.uid,
                createdAt: serverTimestamp()
            });
            imageCache.set(imageId, dataUrl);
            return `firestore-img://${imageId}`;
        } catch (err) {
            handleFirestoreError(err, OperationType.CREATE, path);
            return null;
        }
    },

    async getCourseImageFromCloud(imageId) {
        const cleanId = sanitizeDocId(imageId);
        if (imageCache.has(cleanId)) return imageCache.get(cleanId);
        const path = `course_images/${cleanId}`;
        try {
            const snap = await getDoc(doc(db, "course_images", cleanId));
            if (snap.exists()) {
                const data = snap.data();
                if (data && data.dataUrl) {
                    imageCache.set(cleanId, data.dataUrl);
                    return data.dataUrl;
                }
            }
            return "";
        } catch (err) {
            handleFirestoreError(err, OperationType.GET, path);
            return "";
        }
    },

    // ==================== ADMIN PROFILE ====================
    async saveAdminProfileToCloud(adminProfile) {
        const user = auth ? auth.currentUser : null;
        if (!adminProfile || !isBootstrappedAdminUser(user)) return false;
        const path = "admin_profile/primary";
        try {
            const refDoc = doc(db, "admin_profile", "primary");
            const existing = await getDoc(refDoc);
            const payload = {
                email: clampStr(adminProfile.email || user.email || "developers.ssr.in@gmail.com", 200),
                name: clampStr(adminProfile.name || "Admin", 150) || "Admin",
                photo: clampStr(adminProfile.photo || "", 250000),
                updatedAt: serverTimestamp()
            };
            if (existing.exists()) {
                await updateDoc(refDoc, payload);
            } else {
                await setDoc(refDoc, { ...payload, ownerUid: user.uid });
            }
            return true;
        } catch (err) {
            handleFirestoreError(err, OperationType.WRITE, path);
            return false;
        }
    },

    listenAdminProfile(callback) {
        if (!isBootstrappedAdminUser(auth ? auth.currentUser : null)) {
            replaceListener("admin_profile", null);
            return;
        }
        const path = "admin_profile/primary";
        const unsub = onSnapshot(doc(db, "admin_profile", "primary"), (snap) => {
            if (snap.exists()) {
                const d = snap.data();
                callback({
                    email: d.email || "",
                    name: d.name || "",
                    photo: d.photo || "",
                    updatedAt: toEpochMs(d.updatedAt)
                });
            } else {
                callback(null);
            }
        }, (err) => {
            handleFirestoreError(err, OperationType.GET, path);
        });
        replaceListener("admin_profile", unsub);
    },

    // ==================== SITE SETTINGS ====================
    async saveSiteSettingsToCloud(settings) {
        const user = auth ? auth.currentUser : null;
        if (!settings || typeof settings !== "object" || !isBootstrappedAdminUser(user)) return false;
        const path = "site_settings/global";
        const legacyPayload = {
            showAbhyasLogin: Boolean(settings.showAbhyasLogin),
            showStudentSucField: Boolean(settings.showStudentSucField),
            updatedAt: serverTimestamp()
        };
        const fullPayload = {
            ...legacyPayload,
            enableHeroScrolling: settings.enableHeroScrolling !== false,
            allowVideoForward: Boolean(settings.allowVideoForward),
            showAnotherTabNotice: settings.showAnotherTabNotice !== false,
            playUrlsInside: settings.playUrlsInside !== false,
            allowMobileAccess: settings.allowMobileAccess !== false,
            allowLaptopAccess: settings.allowLaptopAccess !== false,
            allowExternalSiteEmbed: settings.allowExternalSiteEmbed !== false,
            portalSiteUrl: String(settings.portalSiteUrl || 'https://www.useas.online/').trim(),
            abhyasLoginUrl: String(settings.abhyasLoginUrl || '').trim()
        };
        try {
            const refDoc = doc(db, "site_settings", "global");
            const existing = await getDoc(refDoc);
            try {
                if (existing.exists()) {
                    await updateDoc(refDoc, fullPayload);
                } else {
                    await setDoc(refDoc, { ...fullPayload, ownerUid: user.uid });
                }
            } catch (extErr) {
                // If live Firestore security rules only whitelist legacy fields, write legacy fields cleanly
                if (existing.exists()) {
                    await updateDoc(refDoc, legacyPayload);
                } else {
                    await setDoc(refDoc, { ...legacyPayload, ownerUid: user.uid });
                }
            }
            return true;
        } catch (err) {
            handleFirestoreError(err, OperationType.WRITE, path);
            return false;
        }
    },

    listenSiteSettings(callback) {
        const path = "site_settings/global";
        const unsub = onSnapshot(doc(db, "site_settings", "global"), (snap) => {
            if (snap.exists()) {
                const d = snap.data() || {};
                const parsed = {
                    showAbhyasLogin: Boolean(d.showAbhyasLogin),
                    showStudentSucField: Boolean(d.showStudentSucField),
                    updatedAt: toEpochMs(d.updatedAt)
                };
                if ("enableHeroScrolling" in d) parsed.enableHeroScrolling = Boolean(d.enableHeroScrolling);
                if ("allowVideoForward" in d) parsed.allowVideoForward = Boolean(d.allowVideoForward);
                if ("showAnotherTabNotice" in d) parsed.showAnotherTabNotice = Boolean(d.showAnotherTabNotice);
                if ("playUrlsInside" in d) parsed.playUrlsInside = Boolean(d.playUrlsInside);
                if ("allowMobileAccess" in d) parsed.allowMobileAccess = Boolean(d.allowMobileAccess);
                if ("allowLaptopAccess" in d) parsed.allowLaptopAccess = Boolean(d.allowLaptopAccess);
                if ("allowExternalSiteEmbed" in d) parsed.allowExternalSiteEmbed = Boolean(d.allowExternalSiteEmbed);
                if ("portalSiteUrl" in d) parsed.portalSiteUrl = String(d.portalSiteUrl || 'https://www.useas.online/').trim();
                if ("abhyasLoginUrl" in d) parsed.abhyasLoginUrl = String(d.abhyasLoginUrl || '').trim();
                callback(parsed);
            } else {
                callback(null);
            }
        }, (err) => {
            handleFirestoreError(err, OperationType.GET, path);
        });
        replaceListener("site_settings", unsub);
    },

    // ==================== COURSES ====================
    async saveCourseToCloud(course) {
        const user = auth ? auth.currentUser : null;
        if (!course || !course.id || !isBootstrappedAdminUser(user)) return false;
        const id = sanitizeDocId(course.id, "course");
        const path = `courses/${id}`;
        return enqueueCourseOp(id, async () => {
            try {
                const refDoc = doc(db, "courses", id);
                const existing = await getDoc(refDoc);
                if (existing.exists()) {
                    const payload = buildCourseDocPayload(course, user.uid, false);
                    delete payload.id;
                    await updateDoc(refDoc, payload);
                } else {
                    const payload = buildCourseDocPayload(course, user.uid, true);
                    await setDoc(refDoc, payload);
                }
                verifiedCourseSet.add(id);
                return true;
            } catch (err) {
                handleFirestoreError(err, OperationType.WRITE, path);
                return false;
            }
        });
    },

    async deleteCourseFromCloud(courseId) {
        const user = auth ? auth.currentUser : null;
        if (!courseId || !isBootstrappedAdminUser(user)) return false;
        const id = sanitizeDocId(courseId, "course");
        const path = `courses/${id}`;
        return enqueueCourseOp(id, async () => {
            try {
                await deleteDoc(doc(db, "courses", id));
                verifiedCourseSet.delete(id);
                return true;
            } catch (err) {
                handleFirestoreError(err, OperationType.DELETE, path);
                return false;
            }
        });
    },

    async syncCoursesToCloud(courses) {
        const user = auth ? auth.currentUser : null;
        if (!isBootstrappedAdminUser(user)) return false;
        const list = Array.isArray(courses) ? courses : [];
        for (const c of list) {
            if (c && c.id) {
                await this.saveCourseToCloud(c);
            }
        }
        return true;
    },

    async resetCoursesInCloud() {
        const user = auth ? auth.currentUser : null;
        if (!isBootstrappedAdminUser(user)) return false;
        try {
            const [coursesSnap, regsSnap, progSnap] = await Promise.all([
                getDocs(collection(db, "courses")),
                getDocs(collection(db, "registrations")),
                getDocs(collection(db, "progress"))
            ]);
            for (const d of regsSnap.docs) {
                await deleteDoc(d.ref);
            }
            for (const d of progSnap.docs) {
                await deleteDoc(d.ref);
            }
            for (const d of coursesSnap.docs) {
                await deleteDoc(d.ref);
            }
            verifiedCourseSet.clear();
            return true;
        } catch (err) {
            handleFirestoreError(err, OperationType.DELETE, "courses");
            return false;
        }
    },

    listenCourses(callback) {
        const isAdmin = isBootstrappedAdminUser(auth ? auth.currentUser : null);
        const path = "courses";
        const q = isAdmin
            ? collection(db, "courses")
            : query(collection(db, "courses"), where("isPublished", "==", true));

        const unsub = onSnapshot(q, (snapshot) => {
            const list = snapshot.docs.map((d) => {
                const data = d.data();
                const courseId = data.id || d.id;
                verifiedCourseSet.add(sanitizeDocId(courseId, "course"));
                return {
                    ...data,
                    id: courseId,
                    createdAt: toEpochMs(data.createdAt),
                    updatedAt: toEpochMs(data.updatedAt)
                };
            });
            callback(list);
        }, (err) => {
            handleFirestoreError(err, OperationType.LIST, path);
        });
        replaceListener("courses", unsub);
    },

    // ==================== STUDENTS ====================
    async saveStudentToCloud(student) {
        const user = auth ? auth.currentUser : null;
        if (!student || !student.id || !user) return false;
        const isAdmin = isBootstrappedAdminUser(user);
        const id = sanitizeDocId(student.id, "std");
        const path = `students/${id}`;
        try {
            const refDoc = doc(db, "students", id);
            const existing = await getDoc(refDoc);
            const prev = existing.exists() ? (existing.data() || {}) : {};
            const targetUid = existing.exists()
                ? prev.uid
                : (isAdmin && student.uid ? clampStr(student.uid, 128) : user.uid);

            if (!isAdmin && targetUid !== user.uid) return false;

            const baseFields = {
                fullName: clampStr(student.fullName || prev.fullName || user.displayName || "Student", 160) || "Student",
                sucCode: clampStr(student.sucCode !== undefined ? student.sucCode : (prev.sucCode || ""), 40),
                email: clampStr(student.email !== undefined ? student.email : (prev.email || user.email || ""), 200),
                collegeName: clampStr(student.collegeName !== undefined ? student.collegeName : (prev.collegeName || ""), 200),
                presentStudy: clampStr(student.presentStudy !== undefined ? student.presentStudy : (prev.presentStudy || ""), 120),
                group: clampStr(student.group !== undefined ? student.group : (prev.group || ""), 120),
                updatedAt: serverTimestamp()
            };

            if (existing.exists()) {
                if (isAdmin && student.isAbhyas !== undefined) {
                    baseFields.isAbhyas = Boolean(student.isAbhyas);
                }
                if (prev.uid === user.uid && typeof student.passwordUpdatedAt === "number") {
                    baseFields.passwordUpdatedAt = student.passwordUpdatedAt;
                }
                await updateDoc(refDoc, baseFields);
            } else {
                const createPayload = {
                    id,
                    uid: targetUid,
                    ...baseFields,
                    isAbhyas: Boolean(student.isAbhyas),
                    createdAt: serverTimestamp()
                };
                if (student.createdBySuperadmin !== undefined) {
                    createPayload.createdBySuperadmin = Boolean(student.createdBySuperadmin);
                }
                if (typeof student.passwordUpdatedAt === "number") {
                    createPayload.passwordUpdatedAt = student.passwordUpdatedAt;
                }
                await setDoc(refDoc, createPayload);
            }
            return true;
        } catch (err) {
            handleFirestoreError(err, OperationType.WRITE, path);
            return false;
        }
    },

    async getStudentByUidFromCloud(uid) {
        const user = auth ? auth.currentUser : null;
        const targetUid = uid || (user ? user.uid : "");
        if (!targetUid || !user) return null;
        const path = "students";
        try {
            const q = query(collection(db, "students"), where("uid", "==", targetUid));
            const snap = await getDocs(q);
            if (snap.empty) return null;
            const d = snap.docs[0];
            const data = d.data();
            return {
                ...data,
                id: data.id || d.id,
                createdAt: toEpochMs(data.createdAt),
                updatedAt: toEpochMs(data.updatedAt)
            };
        } catch (err) {
            handleFirestoreError(err, OperationType.LIST, path);
            return null;
        }
    },

    async syncStudentsToCloud(students) {
        const user = auth ? auth.currentUser : null;
        if (!user) return false;
        const list = Array.isArray(students) ? students : [];
        for (const s of list) {
            if (s && s.id && (isBootstrappedAdminUser(user) || !s.uid || s.uid === user.uid)) {
                await this.saveStudentToCloud(s);
            }
        }
        return true;
    },

    async deleteStudentFromCloud(studentId) {
        const user = auth ? auth.currentUser : null;
        if (!studentId || !isBootstrappedAdminUser(user)) return false;
        const id = sanitizeDocId(studentId, "std");
        const path = `students/${id}`;
        try {
            await deleteDoc(doc(db, "students", id));
            return true;
        } catch (err) {
            handleFirestoreError(err, OperationType.DELETE, path);
            return false;
        }
    },

    listenStudents(callback) {
        const user = auth ? auth.currentUser : null;
        if (!user) {
            replaceListener("students", null);
            return;
        }
        const path = "students";
        const q = isBootstrappedAdminUser(user)
            ? collection(db, "students")
            : query(collection(db, "students"), where("uid", "==", user.uid));

        const unsub = onSnapshot(q, (snapshot) => {
            const list = snapshot.docs.map((d) => {
                const data = d.data();
                return {
                    ...data,
                    id: data.id || d.id,
                    createdAt: toEpochMs(data.createdAt),
                    updatedAt: toEpochMs(data.updatedAt)
                };
            });
            callback(list);
        }, (err) => {
            handleFirestoreError(err, OperationType.LIST, path);
        });
        replaceListener("students", unsub);
    },

    // ==================== REGISTRATIONS ====================
    async saveRegistrationToCloud(registration) {
        const user = auth ? auth.currentUser : null;
        if (!registration || !registration.id || !registration.courseId || !user) return false;
        const isAdmin = isBootstrappedAdminUser(user);
        const id = sanitizeDocId(registration.id, "reg");
        const courseId = sanitizeDocId(registration.courseId, "course");
        const path = `registrations/${id}`;
        try {
            if (!verifiedCourseSet.has(courseId)) {
                const courseSnap = await getDoc(doc(db, "courses", courseId));
                if (!courseSnap.exists()) return false;
                verifiedCourseSet.add(courseId);
            }

            const refDoc = doc(db, "registrations", id);
            const existing = await getDoc(refDoc);
            const targetUid = existing.exists()
                ? existing.data().uid
                : (isAdmin && registration.uid ? clampStr(registration.uid, 128) : user.uid);

            if (existing.exists()) {
                if (!isAdmin) return true;
                await updateDoc(refDoc, {
                    courseTitle: clampStr(registration.courseTitle || "", 200),
                    studentId: clampStr(registration.studentId || "", 128),
                    fullName: clampStr(registration.fullName || "Student", 160) || "Student",
                    sucCode: clampStr(registration.sucCode || "", 40),
                    collegeName: clampStr(registration.collegeName || "", 200),
                    email: clampStr(registration.email || "", 200),
                    presentStudy: clampStr(registration.presentStudy || "", 120)
                });
            } else {
                await setDoc(refDoc, {
                    id,
                    uid: targetUid,
                    courseId,
                    courseTitle: clampStr(registration.courseTitle || "", 200),
                    studentId: clampStr(registration.studentId || "", 128),
                    fullName: clampStr(registration.fullName || user.displayName || "Student", 160) || "Student",
                    sucCode: clampStr(registration.sucCode || "", 40),
                    collegeName: clampStr(registration.collegeName || "", 200),
                    email: clampStr(registration.email || user.email || "", 200),
                    presentStudy: clampStr(registration.presentStudy || "", 120),
                    registeredAt: serverTimestamp()
                });
            }
            return true;
        } catch (err) {
            handleFirestoreError(err, OperationType.WRITE, path);
            return false;
        }
    },

    async deleteRegistrationFromCloud(registrationId) {
        const user = auth ? auth.currentUser : null;
        if (!registrationId || !user) return false;
        const id = sanitizeDocId(registrationId, "reg");
        const path = `registrations/${id}`;
        try {
            await deleteDoc(doc(db, "registrations", id));
            return true;
        } catch (err) {
            handleFirestoreError(err, OperationType.DELETE, path);
            return false;
        }
    },

    async syncRegistrationsToCloud(registrations) {
        const user = auth ? auth.currentUser : null;
        if (!user) return false;
        const list = Array.isArray(registrations) ? registrations : [];
        for (const r of list) {
            if (r && r.id && r.courseId) {
                await this.saveRegistrationToCloud(r);
            }
        }
        return true;
    },

    listenRegistrations(callback) {
        const user = auth ? auth.currentUser : null;
        if (!user) {
            replaceListener("registrations", null);
            return;
        }
        const path = "registrations";
        const q = isBootstrappedAdminUser(user)
            ? collection(db, "registrations")
            : query(collection(db, "registrations"), where("uid", "==", user.uid));

        const unsub = onSnapshot(q, (snapshot) => {
            const list = snapshot.docs.map((d) => {
                const data = d.data();
                return {
                    ...data,
                    id: data.id || d.id,
                    registeredAt: toEpochMs(data.registeredAt)
                };
            });
            callback(list);
        }, (err) => {
            handleFirestoreError(err, OperationType.LIST, path);
        });
        replaceListener("registrations", unsub);
    },

    async getRegistrationsByUidFromCloud(uid) {
        const user = auth ? auth.currentUser : null;
        const targetUid = uid || (user ? user.uid : "");
        if (!targetUid || !user) return [];
        const path = "registrations";
        try {
            const q = query(collection(db, "registrations"), where("uid", "==", targetUid));
            const snap = await getDocs(q);
            return snap.docs.map((d) => {
                const data = d.data();
                return {
                    ...data,
                    id: data.id || d.id,
                    registeredAt: toEpochMs(data.registeredAt)
                };
            });
        } catch (err) {
            handleFirestoreError(err, OperationType.LIST, path);
            return [];
        }
    },

    // ==================== PROGRESS ====================
    async saveProgressToCloud(key, progressData, explicitCourseId = "") {
        const user = auth ? auth.currentUser : null;
        if (!key || !progressData || !user) return false;

        let courseId = explicitCourseId || progressData.courseId || "";
        if (!courseId && typeof key === "string") {
            const idx = key.indexOf("_course-");
            if (idx >= 0) {
                courseId = key.slice(idx + 1);
            } else {
                const underIdx = key.indexOf("_");
                courseId = underIdx >= 0 ? key.slice(underIdx + 1) : key;
            }
        }
        courseId = sanitizeDocId(courseId, "course");
        const id = sanitizeDocId(key, "prog");
        const path = `progress/${id}`;

        try {
            if (!verifiedCourseSet.has(courseId)) {
                const courseSnap = await getDoc(doc(db, "courses", courseId));
                if (!courseSnap.exists()) return false;
                verifiedCourseSet.add(courseId);
            }

            const refDoc = doc(db, "progress", id);
            const existing = await getDoc(refDoc);
            const completedLessons = Array.isArray(progressData.completedLessons)
                ? progressData.completedLessons.filter(x => typeof x === "string").slice(0, 500)
                : [];

            const incomingTimestamps = (progressData.timestamps && typeof progressData.timestamps === "object")
                ? JSON.parse(JSON.stringify(progressData.timestamps))
                : {};
            if (existing.exists()) {
                const prevTs = (existing.data() && existing.data().timestamps && typeof existing.data().timestamps === "object")
                    ? existing.data().timestamps
                    : {};
                for (const [lid, sec] of Object.entries(prevTs)) {
                    if (typeof sec === "number" && (!(lid in incomingTimestamps) || sec > incomingTimestamps[lid])) {
                        incomingTimestamps[lid] = sec;
                    }
                }
            }

            const mutableFields = {
                studentId: clampStr(progressData.studentId || "", 128),
                completedLessons,
                lastWatchedLessonId: progressData.lastWatchedLessonId ? clampStr(progressData.lastWatchedLessonId, 128) : null,
                timestamps: incomingTimestamps,
                notes: (progressData.notes && typeof progressData.notes === "object")
                    ? JSON.parse(JSON.stringify(progressData.notes))
                    : {},
                examResults: (progressData.examResults && typeof progressData.examResults === "object")
                    ? JSON.parse(JSON.stringify(progressData.examResults))
                    : {},
                updatedAt: serverTimestamp()
            };
            if (progressData.completionStatus && typeof progressData.completionStatus === "object") {
                mutableFields.completionStatus = {
                    completedCount: Number(progressData.completionStatus.completedCount || 0),
                    totalLessons: Number(progressData.completionStatus.totalLessons || 0),
                    percentage: Number(progressData.completionStatus.percentage || 0),
                    isCompleted: Boolean(progressData.completionStatus.isCompleted)
                };
            }

            if (existing.exists()) {
                await updateDoc(refDoc, mutableFields);
            } else {
                await setDoc(refDoc, {
                    id,
                    uid: user.uid,
                    courseId,
                    ...mutableFields
                });
            }
            return true;
        } catch (err) {
            handleFirestoreError(err, OperationType.WRITE, path);
            return false;
        }
    },

    async getProgressByUidFromCloud(uid) {
        const user = auth ? auth.currentUser : null;
        const targetUid = uid || (user ? user.uid : "");
        if (!targetUid || !user) return {};
        const path = "progress";
        try {
            const q = query(collection(db, "progress"), where("uid", "==", targetUid));
            const snap = await getDocs(q);
            const map = {};
            snap.docs.forEach((d) => {
                const data = d.data();
                map[data.id || d.id] = {
                    ...data,
                    updatedAt: toEpochMs(data.updatedAt)
                };
            });
            return map;
        } catch (err) {
            handleFirestoreError(err, OperationType.LIST, path);
            return {};
        }
    },

    async syncProgressToCloud(progressMap) {
        const user = auth ? auth.currentUser : null;
        if (!user || !progressMap || typeof progressMap !== "object") return false;
        for (const [k, val] of Object.entries(progressMap)) {
            if (k && val && typeof val === "object") {
                await this.saveProgressToCloud(k, val);
            }
        }
        return true;
    },

    listenProgress(callback) {
        const user = auth ? auth.currentUser : null;
        if (!user) {
            replaceListener("progress", null);
            return;
        }
        const path = "progress";
        const q = isBootstrappedAdminUser(user)
            ? collection(db, "progress")
            : query(collection(db, "progress"), where("uid", "==", user.uid));

        const unsub = onSnapshot(q, (snapshot) => {
            const map = {};
            snapshot.docs.forEach((d) => {
                const data = d.data();
                map[data.id || d.id] = {
                    ...data,
                    updatedAt: toEpochMs(data.updatedAt)
                };
            });
            callback(map);
        }, (err) => {
            handleFirestoreError(err, OperationType.LIST, path);
        });
        replaceListener("progress", unsub);
    },

    // ==================== CONNECTED DEVICE SESSIONS ====================
    async saveSessionToCloud(session) {
        const user = auth ? auth.currentUser : null;
        if (!user || !session || !session.sessionId) return false;
        const id = sanitizeDocId(session.sessionId, "sess");
        const path = `sessions/${id}`;
        try {
            const refDoc = doc(db, "sessions", id);
            const existing = await getDoc(refDoc);
            const ownerFields = {
                deviceId: clampStr(session.deviceId || "", 128),
                studentId: clampStr(session.studentId || "", 128),
                fullName: clampStr(session.fullName || user.displayName || "Student", 160) || "Student",
                email: clampStr(session.email || user.email || "", 200),
                sucCode: clampStr(session.sucCode || "", 40),
                deviceLabel: clampStr(session.deviceLabel || "Web Browser", 120) || "Web Browser",
                userAgent: clampStr(session.userAgent || "", 600),
                lastSeenAt: Number(session.lastSeenAt || Date.now()),
                updatedAt: serverTimestamp()
            };
            if (existing.exists()) {
                const prev = existing.data() || {};
                if (prev.uid !== user.uid) return false;
                if (prev.revoked) return { revoked: true };
                await updateDoc(refDoc, ownerFields);
            } else {
                await setDoc(refDoc, {
                    id,
                    sessionId: id,
                    uid: user.uid,
                    ...ownerFields,
                    loginAt: Number(session.loginAt || Date.now()),
                    revoked: false
                });
            }
            return { success: true };
        } catch (err) {
            handleFirestoreError(err, OperationType.WRITE, path);
            return false;
        }
    },

    async heartbeatSessionInCloud(sessionId, fields = {}) {
        const user = auth ? auth.currentUser : null;
        if (!user || !sessionId) return null;
        const id = sanitizeDocId(sessionId, "sess");
        const path = `sessions/${id}`;
        try {
            const refDoc = doc(db, "sessions", id);
            const existing = await getDoc(refDoc);
            if (!existing.exists()) {
                return await this.saveSessionToCloud({ ...fields, sessionId: id });
            }
            const prev = existing.data() || {};
            if (prev.revoked) return { revoked: true };
            if (prev.uid !== user.uid) return null;
            await updateDoc(refDoc, {
                deviceId: clampStr(fields.deviceId || prev.deviceId || "", 128),
                studentId: clampStr(fields.studentId || prev.studentId || "", 128),
                fullName: clampStr(fields.fullName || prev.fullName || "Student", 160) || "Student",
                email: clampStr(fields.email || prev.email || "", 200),
                sucCode: clampStr(fields.sucCode || prev.sucCode || "", 40),
                deviceLabel: clampStr(fields.deviceLabel || prev.deviceLabel || "Web Browser", 120) || "Web Browser",
                userAgent: clampStr(fields.userAgent || prev.userAgent || "", 600),
                lastSeenAt: Date.now(),
                updatedAt: serverTimestamp()
            });
            return { success: true, revoked: false };
        } catch (err) {
            handleFirestoreError(err, OperationType.UPDATE, path);
            return null;
        }
    },

    async deleteSessionFromCloud(sessionId) {
        const user = auth ? auth.currentUser : null;
        if (!user || !sessionId) return false;
        const id = sanitizeDocId(sessionId, "sess");
        const path = `sessions/${id}`;
        try {
            await deleteDoc(doc(db, "sessions", id));
            return true;
        } catch (err) {
            handleFirestoreError(err, OperationType.DELETE, path);
            return false;
        }
    },

    async revokeSessionInCloud(sessionId) {
        const user = auth ? auth.currentUser : null;
        if (!isBootstrappedAdminUser(user) || !sessionId) return false;
        const id = sanitizeDocId(sessionId, "sess");
        const path = `sessions/${id}`;
        try {
            const refDoc = doc(db, "sessions", id);
            const existing = await getDoc(refDoc);
            if (!existing.exists()) return true;
            await updateDoc(refDoc, {
                revoked: true,
                updatedAt: serverTimestamp()
            });
            return true;
        } catch (err) {
            handleFirestoreError(err, OperationType.UPDATE, path);
            return false;
        }
    },

    async revokeSessionsForStudentInCloud(studentId) {
        const user = auth ? auth.currentUser : null;
        if (!isBootstrappedAdminUser(user) || !studentId) return false;
        const path = "sessions";
        try {
            const q = query(collection(db, "sessions"), where("studentId", "==", String(studentId)));
            const snap = await getDocs(q);
            for (const d of snap.docs) {
                await updateDoc(d.ref, {
                    revoked: true,
                    updatedAt: serverTimestamp()
                });
            }
            return true;
        } catch (err) {
            handleFirestoreError(err, OperationType.UPDATE, path);
            return false;
        }
    },

    async clearInactiveSessionsInCloud(maxIdleMs = 120000) {
        const user = auth ? auth.currentUser : null;
        if (!isBootstrappedAdminUser(user)) return false;
        const path = "sessions";
        const now = Date.now();
        try {
            const snap = await getDocs(collection(db, "sessions"));
            for (const d of snap.docs) {
                const data = d.data() || {};
                const lastActive = Number(data.lastSeenAt || data.loginAt || 0);
                if (data.revoked || (now - lastActive) > maxIdleMs) {
                    await deleteDoc(d.ref);
                }
            }
            return true;
        } catch (err) {
            handleFirestoreError(err, OperationType.DELETE, path);
            return false;
        }
    },

    listenSessions(callback) {
        const user = auth ? auth.currentUser : null;
        if (!user) {
            replaceListener("sessions", null);
            return;
        }
        const path = "sessions";
        const q = isBootstrappedAdminUser(user)
            ? collection(db, "sessions")
            : query(collection(db, "sessions"), where("uid", "==", user.uid));

        const unsub = onSnapshot(q, (snapshot) => {
            const list = snapshot.docs
                .map((d) => {
                    const data = d.data();
                    return {
                        ...data,
                        id: data.id || d.id,
                        sessionId: data.sessionId || d.id,
                        updatedAt: toEpochMs(data.updatedAt)
                    };
                })
                .filter(s => !s.revoked)
                .sort((a, b) => (b.lastSeenAt || b.loginAt || 0) - (a.lastSeenAt || a.loginAt || 0));
            callback(list);
        }, (err) => {
            handleFirestoreError(err, OperationType.LIST, path);
        });
        replaceListener("sessions", unsub);
    },

    listenMySession(sessionId, onRevokedCallback) {
        const user = auth ? auth.currentUser : null;
        if (!user || !sessionId) {
            replaceListener("my_session", null);
            return;
        }
        const id = sanitizeDocId(sessionId, "sess");
        const path = `sessions/${id}`;
        const unsub = onSnapshot(doc(db, "sessions", id), (snap) => {
            if (snap.exists()) {
                const d = snap.data() || {};
                if (d.revoked && typeof onRevokedCallback === "function") {
                    onRevokedCallback();
                }
            }
        }, (err) => {
            handleFirestoreError(err, OperationType.GET, path);
        });
        replaceListener("my_session", unsub);
    },

    // ==================== EXAM ATTEMPTS ====================
    async getExamAttemptFromCloud(courseId, lessonId) {
        const user = auth ? auth.currentUser : null;
        if (!user || !courseId || !lessonId) return null;
        const cId = sanitizeDocId(courseId, "course");
        const lId = sanitizeDocId(lessonId, "les");
        const id = sanitizeDocId(`${user.uid}_${cId}_${lId}`, "att");
        const path = `exam_attempts/${id}`;
        try {
            const snap = await getDoc(doc(db, "exam_attempts", id));
            if (!snap.exists()) return null;
            const d = snap.data();
            return {
                ...d,
                id: d.id || snap.id,
                updatedAt: toEpochMs(d.updatedAt)
            };
        } catch (err) {
            handleFirestoreError(err, OperationType.GET, path);
            return null;
        }
    },

    async saveExamAttemptToCloud(courseId, lessonId, attempt) {
        const user = auth ? auth.currentUser : null;
        if (!user || !courseId || !lessonId || !attempt) return false;
        const cId = sanitizeDocId(courseId, "course");
        const lId = sanitizeDocId(lessonId, "les");
        const id = sanitizeDocId(`${user.uid}_${cId}_${lId}`, "att");
        const path = `exam_attempts/${id}`;
        try {
            if (cId !== "demo-course" && !verifiedCourseSet.has(cId)) {
                const courseSnap = await getDoc(doc(db, "courses", cId));
                if (!courseSnap.exists()) return false;
                verifiedCourseSet.add(cId);
            }
            const refDoc = doc(db, "exam_attempts", id);
            const existing = await getDoc(refDoc);
            const mutableFields = {
                endTimeMs: Number(attempt.endTimeMs || Date.now()),
                durationSec: Math.max(1, Math.min(86400, Number(attempt.durationSec || 900))),
                answers: (attempt.answers && typeof attempt.answers === "object")
                    ? JSON.parse(JSON.stringify(attempt.answers))
                    : {},
                codingNotes: clampStr(attempt.codingNotes || "", 50000),
                updatedAt: serverTimestamp()
            };
            if (existing.exists()) {
                await updateDoc(refDoc, mutableFields);
            } else {
                await setDoc(refDoc, {
                    id,
                    uid: user.uid,
                    courseId: cId,
                    lessonId: lId,
                    ...mutableFields
                });
            }
            return true;
        } catch (err) {
            handleFirestoreError(err, OperationType.WRITE, path);
            return false;
        }
    },

    async deleteExamAttemptFromCloud(courseId, lessonId) {
        const user = auth ? auth.currentUser : null;
        if (!user || !courseId || !lessonId) return false;
        const cId = sanitizeDocId(courseId, "course");
        const lId = sanitizeDocId(lessonId, "les");
        const id = sanitizeDocId(`${user.uid}_${cId}_${lId}`, "att");
        const path = `exam_attempts/${id}`;
        try {
            await deleteDoc(doc(db, "exam_attempts", id));
            return true;
        } catch (err) {
            handleFirestoreError(err, OperationType.DELETE, path);
            return false;
        }
    }
} : null;

window.__UseasFirebaseInitDone = true;
window.dispatchEvent(new CustomEvent("firebase-ready"));
