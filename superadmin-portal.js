/**
 * useas - SuperAdmin Portal Component (superadmin-portal.js)
 * Unified Master Control Room combining Registered Users, Connected Devices,
 * and Complete Course Management in one central real-time dashboard.
 */
(function (global) {
    'use strict';

    function escapeHtml(val) {
        return String(val == null ? '' : val).replace(/[&<>"']/g, function (ch) {
            return {
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#39;'
            }[ch];
        });
    }

    function getDeviceIconClass(deviceLabel) {
        const lbl = String(deviceLabel || '').toLowerCase();
        if (lbl.includes('iphone') || lbl.includes('android')) return 'fa-mobile-screen-button';
        if (lbl.includes('ipad') || lbl.includes('tablet')) return 'fa-tablet-screen-button';
        return 'fa-laptop';
    }

    class SuperAdminPortalComponent {
        constructor() {
            this.mountEl = null;
            this.store = null;
            this.actions = {};
            this.searchQuery = '';
            this.userFilter = 'all'; // 'all' | 'online' | 'offline'
            this.courseFilter = 'all'; // 'all' | 'published' | 'hidden'
            this._initialized = false;
        }

        init({ mountEl, store, actions = {} }) {
            this.mountEl = mountEl || document.getElementById('superAdminPortalMount');
            this.store = store || global.UseasStore;
            this.actions = actions;
            if (!this.mountEl) return;

            if (!this._initialized) {
                this._renderShell();
                this._bindEvents();
                this._initialized = true;
            }
            this.render();
        }

        _renderShell() {
            this.mountEl.innerHTML = `
                <div class="master-control-root" data-component="superadmin-portal">
                    <!-- Master Control Command Bar -->
                    <div class="admin-card master-control-toolbar">
                        <div class="master-toolbar-top">
                            <div>
                                <div class="master-kicker">
                                    <i class="fa-solid fa-sliders"></i> Master Control Room
                                </div>
                                <h2 class="master-title">Unified Users, Devices &amp; Course Operations</h2>
                                <p class="master-subtitle">
                                    Monitor every registered student, inspect and disconnect their live connected devices, and manage all courses from one screen.
                                </p>
                            </div>
                            <div class="master-quick-actions">
                                <button type="button" id="masterAddCourseBtn" class="btn btn-primary btn-sm">
                                    <i class="fa-solid fa-plus"></i> Add Course
                                </button>
                                <button type="button" id="masterAddUserBtn" class="btn btn-secondary btn-sm">
                                    <i class="fa-solid fa-user-plus"></i> Add User
                                </button>
                                <button type="button" id="masterClearIdleBtn" class="btn btn-secondary btn-sm" title="Remove sessions idle for over 2 minutes">
                                    <i class="fa-solid fa-broom"></i> Clear Idle
                                </button>
                                <button type="button" id="masterSyncNowBtn" class="btn btn-secondary btn-sm" title="Force sync all portals now">
                                    <i class="fa-solid fa-rotate"></i> Sync Now
                                </button>
                            </div>
                        </div>

                        <div class="master-search-row">
                            <div class="master-search-input-wrap">
                                <i class="fa-solid fa-magnifying-glass"></i>
                                <input type="text" id="masterGlobalSearchInput" class="form-control" placeholder="Search users, email, SUC code, device/browser, or course title...">
                            </div>
                            <div class="master-live-summary" id="masterLiveSummaryPills"></div>
                        </div>
                    </div>

                    <!-- Unified 2-Column Control Grid -->
                    <div class="master-control-grid">
                        <!-- Left Panel: Registered Users + Attached Connected Devices -->
                        <section class="admin-card master-panel" aria-label="Registered Users and Connected Devices">
                            <div class="master-panel-head">
                                <div>
                                    <h3 class="master-panel-title">
                                        <i class="fa-solid fa-users-viewfinder" style="color: var(--primary);"></i>
                                        Registered Users &amp; Connected Devices
                                        <span id="masterUsersCountBadge" class="admin-tab-count">0</span>
                                    </h3>
                                    <p class="master-panel-sub">Each user card shows their enrolled courses and every currently connected device.</p>
                                </div>
                                <div class="master-filter-pills" id="masterUserFilterGroup" role="group" aria-label="Filter users by connection status">
                                    <button type="button" class="master-filter-pill active" data-user-filter="all">All</button>
                                    <button type="button" class="master-filter-pill" data-user-filter="online">Online</button>
                                    <button type="button" class="master-filter-pill" data-user-filter="offline">Offline</button>
                                </div>
                            </div>
                            <div id="masterUsersDevicesList" class="master-list-stack"></div>
                        </section>

                        <!-- Right Panel: Master Course Catalog Control -->
                        <section class="admin-card master-panel" aria-label="Master Course Management">
                            <div class="master-panel-head">
                                <div>
                                    <h3 class="master-panel-title">
                                        <i class="fa-solid fa-book-open" style="color: var(--primary);"></i>
                                        All Courses Control
                                        <span id="masterCoursesCountBadge" class="admin-tab-count">0</span>
                                    </h3>
                                    <p class="master-panel-sub">Toggle publish, Top pinning, or scrolling banner, and edit lessons directly.</p>
                                </div>
                                <div class="master-filter-pills" id="masterCourseFilterGroup" role="group" aria-label="Filter courses by status">
                                    <button type="button" class="master-filter-pill active" data-course-filter="all">All</button>
                                    <button type="button" class="master-filter-pill" data-course-filter="published">Published</button>
                                    <button type="button" class="master-filter-pill" data-course-filter="hidden">Hidden</button>
                                </div>
                            </div>
                            <div id="masterCoursesList" class="master-list-stack"></div>
                        </section>
                    </div>
                </div>
            `;
        }

        _bindEvents() {
            const root = this.mountEl;
            if (!root) return;

            const searchInput = root.querySelector('#masterGlobalSearchInput');
            if (searchInput) {
                searchInput.addEventListener('input', (e) => {
                    this.searchQuery = String(e.target.value || '').trim().toLowerCase();
                    this.render();
                });
            }

            root.addEventListener('click', (e) => {
                const userFilterBtn = e.target.closest('[data-user-filter]');
                if (userFilterBtn) {
                    this.userFilter = userFilterBtn.getAttribute('data-user-filter') || 'all';
                    root.querySelectorAll('[data-user-filter]').forEach(btn => {
                        btn.classList.toggle('active', btn === userFilterBtn);
                    });
                    this.render();
                    return;
                }

                const courseFilterBtn = e.target.closest('[data-course-filter]');
                if (courseFilterBtn) {
                    this.courseFilter = courseFilterBtn.getAttribute('data-course-filter') || 'all';
                    root.querySelectorAll('[data-course-filter]').forEach(btn => {
                        btn.classList.toggle('active', btn === courseFilterBtn);
                    });
                    this.render();
                    return;
                }

                if (e.target.closest('#masterAddCourseBtn')) {
                    if (typeof this.actions.onAddCourse === 'function') this.actions.onAddCourse();
                    return;
                }

                if (e.target.closest('#masterAddUserBtn')) {
                    if (typeof this.actions.onAddUser === 'function') this.actions.onAddUser();
                    return;
                }

                if (e.target.closest('#masterClearIdleBtn')) {
                    if (typeof this.actions.onClearInactiveSessions === 'function') this.actions.onClearInactiveSessions();
                    return;
                }

                if (e.target.closest('#masterSyncNowBtn')) {
                    if (typeof this.actions.onSyncNow === 'function') this.actions.onSyncNow(e.target.closest('#masterSyncNowBtn'));
                    return;
                }

                // Device revoke (single device)
                const revokeDeviceBtn = e.target.closest('.master-disconnect-device-btn');
                if (revokeDeviceBtn) {
                    const sessionId = revokeDeviceBtn.getAttribute('data-session-id') || '';
                    const userName = revokeDeviceBtn.getAttribute('data-user-name') || 'this user';
                    const deviceLabel = revokeDeviceBtn.getAttribute('data-device') || 'device';
                    if (typeof this.actions.onRevokeSession === 'function') {
                        this.actions.onRevokeSession({ sessionId, userName, deviceLabel });
                    }
                    return;
                }

                // Disconnect all devices for a user
                const revokeAllBtn = e.target.closest('.master-disconnect-all-btn');
                if (revokeAllBtn) {
                    const studentId = revokeAllBtn.getAttribute('data-student-id') || '';
                    const userName = revokeAllBtn.getAttribute('data-user-name') || 'this user';
                    if (typeof this.actions.onRevokeAllForUser === 'function') {
                        this.actions.onRevokeAllForUser({ studentId, userName });
                    }
                    return;
                }

                // User actions
                const inspectCoursesBtn = e.target.closest('.master-inspect-courses-btn');
                if (inspectCoursesBtn) {
                    const key = inspectCoursesBtn.getAttribute('data-account-key') || '';
                    if (typeof this.actions.onInspectUserCourses === 'function') this.actions.onInspectUserCourses(key);
                    return;
                }

                const editUserBtn = e.target.closest('.master-edit-user-btn');
                if (editUserBtn) {
                    const key = editUserBtn.getAttribute('data-account-key') || '';
                    if (typeof this.actions.onEditUser === 'function') this.actions.onEditUser(key);
                    return;
                }

                const delUserBtn = e.target.closest('.master-delete-user-btn');
                if (delUserBtn) {
                    const key = delUserBtn.getAttribute('data-account-key') || '';
                    if (typeof this.actions.onDeleteUser === 'function') this.actions.onDeleteUser(key);
                    return;
                }

                // Course actions
                const toggleFlagBtn = e.target.closest('.master-course-flag-btn');
                if (toggleFlagBtn) {
                    const courseId = toggleFlagBtn.getAttribute('data-course-id') || '';
                    const flag = toggleFlagBtn.getAttribute('data-flag') || '';
                    if (typeof this.actions.onToggleCourseFlag === 'function') {
                        this.actions.onToggleCourseFlag(courseId, flag);
                    }
                    return;
                }

                const manageLessonsBtn = e.target.closest('.master-manage-lessons-btn');
                if (manageLessonsBtn) {
                    const courseId = manageLessonsBtn.getAttribute('data-course-id') || '';
                    if (typeof this.actions.onManageLessons === 'function') this.actions.onManageLessons(courseId);
                    return;
                }

                const editCourseBtn = e.target.closest('.master-edit-course-btn');
                if (editCourseBtn) {
                    const courseId = editCourseBtn.getAttribute('data-course-id') || '';
                    if (typeof this.actions.onEditCourse === 'function') this.actions.onEditCourse(courseId);
                    return;
                }

                const deleteCourseBtn = e.target.closest('.master-delete-course-btn');
                if (deleteCourseBtn) {
                    const courseId = deleteCourseBtn.getAttribute('data-course-id') || '';
                    if (typeof this.actions.onDeleteCourse === 'function') this.actions.onDeleteCourse(courseId);
                    return;
                }
            });
        }

        _matchSessionToAccount(session, acc) {
            if (!session || !acc) return false;
            const sId = String(session.studentId || '').trim();
            const aId = String(acc.studentId || '').trim();
            if (sId && aId && sId === aId) return true;

            const sEmail = String(session.email || '').trim().toLowerCase();
            const aEmail = String(acc.email || '').trim().toLowerCase();
            if (sEmail && aEmail && sEmail !== 'n/a' && sEmail === aEmail) return true;

            const sSuc = String(session.sucCode || '').trim().toUpperCase();
            const aSuc = String(acc.sucCode || '').trim().toUpperCase();
            if (sSuc && aSuc && sSuc !== 'N/A' && sSuc === aSuc) return true;

            return false;
        }

        render() {
            if (!this.mountEl || !this._initialized) return;

            const store = this.store || global.UseasStore;
            const courses = store && typeof store.getCourses === 'function' ? store.getCourses() : [];
            const sessions = store && typeof store.getSessions === 'function' ? store.getSessions() : [];
            const accounts = typeof this.actions.getGroupedAccounts === 'function'
                ? this.actions.getGroupedAccounts()
                : [];
            const formatRelativeTime = typeof this.actions.formatRelativeTime === 'function'
                ? this.actions.formatRelativeTime
                : (() => 'Just now');
            const normalizeThumb = typeof this.actions.normalizeThumb === 'function'
                ? this.actions.normalizeThumb
                : (u => u || '');
            const defaultThumb = this.actions.defaultCourseThumb || '';

            const now = Date.now();
            const activeOnlineSessions = sessions.filter(s => s && (now - (s.lastSeenAt || s.loginAt || 0)) <= 90000);
            const publishedCoursesCount = courses.filter(c => c && c.isPublished !== false).length;

            // Map sessions to accounts and collect any unlinked active sessions
            const matchedSessionIds = new Set();
            const accountEntries = accounts.map(acc => {
                const attached = sessions.filter(s => {
                    const isMatch = this._matchSessionToAccount(s, acc);
                    if (isMatch && s.sessionId) matchedSessionIds.add(s.sessionId);
                    return isMatch;
                });
                return { acc, sessions: attached };
            });

            // Sort online accounts first, then newest
            accountEntries.sort((a, b) => {
                if (b.sessions.length !== a.sessions.length) return b.sessions.length - a.sessions.length;
                return (b.acc.createdAt || 0) - (a.acc.createdAt || 0);
            });

            const unlinkedSessions = sessions.filter(s => s && !matchedSessionIds.has(s.sessionId));

            // Filter accounts
            const q = this.searchQuery;
            const filteredAccountEntries = accountEntries.filter(({ acc, sessions: accSess }) => {
                if (this.userFilter === 'online' && accSess.length === 0) return false;
                if (this.userFilter === 'offline' && accSess.length > 0) return false;
                if (!q) return true;

                const courseTitles = (acc.courses || []).map(c => c.courseTitle || '').join(' ').toLowerCase();
                const deviceText = accSess.map(s => `${s.deviceLabel || ''} ${s.sessionId || ''}`).join(' ').toLowerCase();
                return (acc.fullName || '').toLowerCase().includes(q) ||
                    (acc.email || '').toLowerCase().includes(q) ||
                    (acc.sucCode || '').toLowerCase().includes(q) ||
                    (acc.collegeName || '').toLowerCase().includes(q) ||
                    (acc.presentStudy || '').toLowerCase().includes(q) ||
                    courseTitles.includes(q) ||
                    deviceText.includes(q);
            });

            const filteredUnlinked = unlinkedSessions.filter(s => {
                if (this.userFilter === 'offline') return false;
                if (!q) return true;
                return (s.fullName || '').toLowerCase().includes(q) ||
                    (s.email || '').toLowerCase().includes(q) ||
                    (s.sucCode || '').toLowerCase().includes(q) ||
                    (s.deviceLabel || '').toLowerCase().includes(q);
            });

            // Filter courses
            const filteredCourses = courses.filter(c => {
                if (!c) return false;
                const isPub = c.isPublished !== false;
                if (this.courseFilter === 'published' && !isPub) return false;
                if (this.courseFilter === 'hidden' && isPub) return false;
                if (!q) return true;
                return (c.title || '').toLowerCase().includes(q) ||
                    (c.category || '').toLowerCase().includes(q) ||
                    (c.level || '').toLowerCase().includes(q) ||
                    (c.description || '').toLowerCase().includes(q);
            });

            // Update summary pills & counts
            const summaryEl = this.mountEl.querySelector('#masterLiveSummaryPills');
            if (summaryEl) {
                summaryEl.innerHTML = `
                    <span class="master-summary-chip online"><span class="session-dot"></span> ${activeOnlineSessions.length} Online Devices</span>
                    <span class="master-summary-chip"><i class="fa-solid fa-users"></i> ${accounts.length} Users</span>
                    <span class="master-summary-chip"><i class="fa-solid fa-globe"></i> ${publishedCoursesCount}/${courses.length} Published</span>
                `;
            }

            const usersBadge = this.mountEl.querySelector('#masterUsersCountBadge');
            if (usersBadge) usersBadge.textContent = filteredAccountEntries.length;

            const coursesBadge = this.mountEl.querySelector('#masterCoursesCountBadge');
            if (coursesBadge) coursesBadge.textContent = filteredCourses.length;

            // Render Users + Connected Devices panel
            const usersListEl = this.mountEl.querySelector('#masterUsersDevicesList');
            if (usersListEl) {
                if (filteredAccountEntries.length === 0 && filteredUnlinked.length === 0) {
                    usersListEl.innerHTML = `
                        <div class="empty-state" style="padding: 2.25rem 1rem;">
                            <i class="fa-solid fa-users-slash empty-icon" style="font-size: 2rem;"></i>
                            <p style="margin: 0;">No registered users or connected devices match your current filter.</p>
                        </div>
                    `;
                } else {
                    const userCardsHtml = filteredAccountEntries.map(({ acc, sessions: accSess }) => {
                        const initials = (acc.fullName || 'S').trim().charAt(0).toUpperCase();
                        const cCount = (acc.courses || []).length;
                        const courseText = cCount === 0
                            ? '0 Courses'
                            : `${cCount} ${cCount === 1 ? 'Course' : 'Courses'}`;
                        const isOnlineAny = accSess.some(s => (now - (s.lastSeenAt || s.loginAt || 0)) <= 90000);

                        const devicesHtml = accSess.length > 0
                            ? `
                                <div class="master-devices-box">
                                    <div class="master-devices-head">
                                        <span><i class="fa-solid fa-tower-broadcast"></i> Connected Devices (${accSess.length})</span>
                                        ${accSess.length > 1 && acc.studentId ? `
                                            <button type="button" class="master-disconnect-all-btn"
                                                data-student-id="${escapeHtml(acc.studentId)}"
                                                data-user-name="${escapeHtml(acc.fullName || 'Student')}">
                                                Disconnect All
                                            </button>
                                        ` : ''}
                                    </div>
                                    <div class="master-devices-list">
                                        ${accSess.map(s => {
                                            const isLive = (now - (s.lastSeenAt || s.loginAt || 0)) <= 90000;
                                            return `
                                                <div class="master-device-chip">
                                                    <div class="master-device-info">
                                                        <i class="fa-solid ${getDeviceIconClass(s.deviceLabel)}"></i>
                                                        <div>
                                                            <div class="master-device-name">${escapeHtml(s.deviceLabel || 'Web Browser')}</div>
                                                            <div class="master-device-meta">
                                                                <span class="session-status-badge ${isLive ? 'online' : 'idle'}" style="padding: 0.1rem 0.45rem; font-size: 0.68rem;">
                                                                    <span class="session-dot"></span> ${isLive ? 'Active' : 'Idle'}
                                                                </span>
                                                                <span>${escapeHtml(formatRelativeTime(s.lastSeenAt || s.loginAt))}</span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <button type="button" class="btn btn-danger btn-sm master-disconnect-device-btn"
                                                        data-session-id="${escapeHtml(s.sessionId || '')}"
                                                        data-user-name="${escapeHtml(acc.fullName || 'Student')}"
                                                        data-device="${escapeHtml(s.deviceLabel || 'device')}"
                                                        title="Disconnect this device"
                                                        style="padding: 0.25rem 0.55rem; font-size: 0.72rem;">
                                                        <i class="fa-solid fa-power-off"></i>
                                                    </button>
                                                </div>
                                            `;
                                        }).join('')}
                                    </div>
                                </div>
                            `
                            : `
                                <div class="master-devices-empty">
                                    <span class="session-status-badge offline" style="padding: 0.16rem 0.55rem; font-size: 0.72rem;">Offline</span>
                                    <span>No active devices connected right now</span>
                                </div>
                            `;

                        return `
                            <article class="master-user-card ${accSess.length > 0 ? 'has-live' : ''}">
                                <div class="master-user-top">
                                    <div class="master-user-identity">
                                        <div class="master-user-avatar ${isOnlineAny ? 'online' : ''}">${escapeHtml(initials)}</div>
                                        <div style="min-width: 0;">
                                            <div class="master-user-name-row">
                                                <strong>${escapeHtml(acc.fullName || 'Student')}</strong>
                                                ${acc.sucCode && acc.sucCode !== 'N/A' ? `<span class="admin-suc-pill">${escapeHtml(acc.sucCode)}</span>` : ''}
                                            </div>
                                            <div class="master-user-meta-line">
                                                <span><i class="fa-regular fa-envelope"></i> ${escapeHtml(acc.email || 'No email')}</span>
                                                ${acc.presentStudy ? `<span>· ${escapeHtml(acc.presentStudy)}</span>` : ''}
                                            </div>
                                        </div>
                                    </div>
                                    <div class="master-user-actions">
                                        <button type="button" class="student-courses-badge master-inspect-courses-btn ${cCount === 0 ? 'empty' : ''}"
                                            data-account-key="${escapeHtml(acc.accountKey)}"
                                            title="Inspect enrolled courses">
                                            <span class="courses-count-pill"><i class="fa-solid fa-layer-group"></i> ${courseText}</span>
                                        </button>
                                        <button type="button" class="btn btn-secondary btn-sm master-edit-user-btn"
                                            data-account-key="${escapeHtml(acc.accountKey)}"
                                            title="Edit user account">
                                            <i class="fa-solid fa-pen"></i>
                                        </button>
                                        <button type="button" class="btn btn-danger btn-sm master-delete-user-btn"
                                            data-account-key="${escapeHtml(acc.accountKey)}"
                                            title="Delete user account">
                                            <i class="fa-solid fa-trash-can"></i>
                                        </button>
                                    </div>
                                </div>
                                ${devicesHtml}
                            </article>
                        `;
                    }).join('');

                    const unlinkedHtml = filteredUnlinked.length > 0
                        ? `
                            <div class="master-unlinked-block">
                                <div class="master-devices-head" style="margin-bottom: 0.45rem;">
                                    <span><i class="fa-solid fa-link-slash"></i> Active Guest / Unlinked Sessions (${filteredUnlinked.length})</span>
                                </div>
                                <div class="master-devices-list">
                                    ${filteredUnlinked.map(s => {
                                        const isLive = (now - (s.lastSeenAt || s.loginAt || 0)) <= 90000;
                                        return `
                                            <div class="master-device-chip">
                                                <div class="master-device-info">
                                                    <i class="fa-solid ${getDeviceIconClass(s.deviceLabel)}"></i>
                                                    <div>
                                                        <div class="master-device-name">${escapeHtml(s.fullName || 'Student')} · ${escapeHtml(s.deviceLabel || 'Web Browser')}</div>
                                                        <div class="master-device-meta">
                                                            <span class="session-status-badge ${isLive ? 'online' : 'idle'}" style="padding: 0.1rem 0.45rem; font-size: 0.68rem;">
                                                                <span class="session-dot"></span> ${isLive ? 'Active' : 'Idle'}
                                                            </span>
                                                            <span>${escapeHtml(s.email || s.sucCode || formatRelativeTime(s.lastSeenAt || s.loginAt))}</span>
                                                        </div>
                                                    </div>
                                                </div>
                                                <button type="button" class="btn btn-danger btn-sm master-disconnect-device-btn"
                                                    data-session-id="${escapeHtml(s.sessionId || '')}"
                                                    data-user-name="${escapeHtml(s.fullName || 'Student')}"
                                                    data-device="${escapeHtml(s.deviceLabel || 'device')}"
                                                    style="padding: 0.25rem 0.55rem; font-size: 0.72rem;">
                                                    <i class="fa-solid fa-power-off"></i>
                                                </button>
                                            </div>
                                        `;
                                    }).join('')}
                                </div>
                            </div>
                        `
                        : '';

                    usersListEl.innerHTML = userCardsHtml + unlinkedHtml;
                }
            }

            // Render Courses Control panel
            const coursesListEl = this.mountEl.querySelector('#masterCoursesList');
            if (coursesListEl) {
                if (filteredCourses.length === 0) {
                    coursesListEl.innerHTML = `
                        <div class="empty-state" style="padding: 2.25rem 1rem;">
                            <i class="fa-solid fa-folder-open empty-icon" style="font-size: 2rem;"></i>
                            <p style="margin: 0;">No courses match your filter. Click "+ Add Course" to create one.</p>
                        </div>
                    `;
                } else {
                    coursesListEl.innerHTML = filteredCourses.map(course => {
                        const lessonCount = Array.isArray(course.lessons) ? course.lessons.length : 0;
                        const isPublished = course.isPublished !== false;
                        const isTop = Boolean(course.isTop);
                        const isScrolling = course.isScrolling !== false;
                        const rawThumb = normalizeThumb(course.thumbnail) || '';
                        const isCloudImg = rawThumb.startsWith('firestore-img://');
                        const cloudId = isCloudImg ? rawThumb.slice('firestore-img://'.length) : '';
                        const thumbSrc = isCloudImg ? defaultThumb : (rawThumb || defaultThumb);
                        const cloudAttr = isCloudImg ? ` data-cloud-img-id="${escapeHtml(cloudId)}"` : '';

                        return `
                            <article class="master-course-row">
                                <div class="master-course-top">
                                    <img src="${escapeHtml(thumbSrc)}"${cloudAttr} alt="${escapeHtml(course.title)}" class="master-course-thumb" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='${escapeHtml(defaultThumb)}'">
                                    <div class="master-course-info">
                                        <div class="master-course-title-row">
                                            <strong>${escapeHtml(course.title || 'Untitled Course')}</strong>
                                        </div>
                                        <div class="master-course-meta">
                                            <span class="badge-category" style="position: static; font-size: 0.68rem; padding: 0.14rem 0.48rem;">${escapeHtml(course.category || 'General')}</span>
                                            <span>${escapeHtml(course.level || 'All Levels')}</span>
                                            <span>· <strong>${lessonCount}</strong> ${lessonCount === 1 ? 'Lesson' : 'Lessons'}</span>
                                        </div>
                                    </div>
                                </div>
                                <div class="master-course-controls">
                                    <div class="admin-display-toggles" style="flex-direction: row; flex-wrap: wrap;">
                                        <button type="button" class="admin-flag-btn master-course-flag-btn ${isPublished ? 'active-publish' : ''}" data-course-id="${escapeHtml(course.id)}" data-flag="isPublished">
                                            <i class="fa-solid fa-globe"></i> ${isPublished ? 'Published' : 'Hidden'}
                                        </button>
                                        <button type="button" class="admin-flag-btn master-course-flag-btn ${isTop ? 'active-top' : ''}" data-course-id="${escapeHtml(course.id)}" data-flag="isTop">
                                            <i class="fa-solid fa-fire"></i> ${isTop ? 'Top' : 'Set Top'}
                                        </button>
                                        <button type="button" class="admin-flag-btn master-course-flag-btn ${isScrolling ? 'active-scroll' : ''}" data-course-id="${escapeHtml(course.id)}" data-flag="isScrolling">
                                            <i class="fa-solid fa-film"></i> ${isScrolling ? 'Banner' : 'No Banner'}
                                        </button>
                                    </div>
                                    <div class="master-course-crud-btns">
                                        <button type="button" class="btn btn-secondary btn-sm master-manage-lessons-btn" data-course-id="${escapeHtml(course.id)}" title="Manage lessons, videos & exams">
                                            <i class="fa-solid fa-list-check"></i> Lessons
                                        </button>
                                        <button type="button" class="btn btn-secondary btn-sm master-edit-course-btn" data-course-id="${escapeHtml(course.id)}" title="Edit course details">
                                            <i class="fa-solid fa-pen"></i>
                                        </button>
                                        <button type="button" class="btn btn-danger btn-sm master-delete-course-btn" data-course-id="${escapeHtml(course.id)}" title="Delete course">
                                            <i class="fa-solid fa-trash-can"></i>
                                        </button>
                                    </div>
                                </div>
                            </article>
                        `;
                    }).join('');

                    if (global.UseasFirebase && typeof global.UseasFirebase.getCourseImageFromCloud === 'function') {
                        coursesListEl.querySelectorAll('img[data-cloud-img-id]').forEach(img => {
                            const imgId = img.getAttribute('data-cloud-img-id');
                            if (!imgId) return;
                            global.UseasFirebase.getCourseImageFromCloud(imgId).then(dataUrl => {
                                if (dataUrl) img.src = dataUrl;
                                img.removeAttribute('data-cloud-img-id');
                            }).catch(() => {});
                        });
                    }
                }
            }
        }
    }

    global.SuperAdminPortal = new SuperAdminPortalComponent();
})(window);
