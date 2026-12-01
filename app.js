/**
 * useas - User Portal Application Script (app.js)
 * Displays all admin-saved courses immediately, fits YouTube player without zoom, and enables fullscreen.
 */

document.addEventListener('DOMContentLoaded', () => {
    const coursesGrid = document.getElementById('coursesGrid');
    const searchInput = document.getElementById('searchInput');
    const categoryContainer = document.getElementById('categoryContainer');
    
    // Player Modal Elements
    const playerModal = document.getElementById('playerModal');
    const closeModalBtn = document.getElementById('closeModalBtn');
    const modalCourseTitle = document.getElementById('modalCourseTitle');
    const getYoutubeIframe = () => document.getElementById('youtubeIframe');
    const videoWrapper = document.getElementById('videoWrapper');
    const DEFAULT_COURSE_THUMB = 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#312e81"/><stop offset="55%" stop-color="#4f46e5"/><stop offset="100%" stop-color="#7c3aed"/></linearGradient></defs><rect width="800" height="450" fill="url(#g)"/><circle cx="670" cy="95" r="110" fill="rgba(255,255,255,0.08)"/><circle cx="130" cy="370" r="130" fill="rgba(56,189,248,0.12)"/><rect x="330" y="150" width="140" height="96" rx="18" fill="rgba(255,255,255,0.18)"/><polygon points="386,174 386,222 426,198" fill="#ffffff"/><text x="400" y="292" text-anchor="middle" fill="#ffffff" font-family="Arial,sans-serif" font-size="28" font-weight="700">useas Course Studio</text></svg>');
    function escapeAttr(val) {
        return String(val == null ? '' : val).replace(/[&<>"']/g, ch => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        }[ch]));
    }
    const cloudThumbMemoryCache = new Map();
    function resolveCourseThumb(course) {
        const raw = course && course.thumbnail ? course.thumbnail : '';
        const normalized = (window.UseasStore && typeof window.UseasStore.normalizeImageUrl === 'function')
            ? window.UseasStore.normalizeImageUrl(raw)
            : String(raw || '').trim();
        if (normalized.startsWith('firestore-img://')) {
            const imgId = normalized.slice('firestore-img://'.length);
            return cloudThumbMemoryCache.get(imgId) || DEFAULT_COURSE_THUMB;
        }
        return normalized || DEFAULT_COURSE_THUMB;
    }
    function getCloudThumbAttr(course) {
        const raw = course && course.thumbnail ? String(course.thumbnail).trim() : '';
        if (raw.startsWith('firestore-img://')) {
            const imgId = raw.slice('firestore-img://'.length);
            if (!cloudThumbMemoryCache.has(imgId)) {
                return ` data-cloud-img-id="${escapeAttr(imgId)}"`;
            }
        }
        return '';
    }
    function hydrateCloudThumbImages(rootEl) {
        if (!rootEl || !window.UseasFirebase || typeof window.UseasFirebase.getCourseImageFromCloud !== 'function') return;
        const imgs = rootEl.querySelectorAll('img[data-cloud-img-id]');
        imgs.forEach(img => {
            const imgId = img.getAttribute('data-cloud-img-id');
            if (!imgId) return;
            if (cloudThumbMemoryCache.has(imgId)) {
                img.src = cloudThumbMemoryCache.get(imgId);
                img.removeAttribute('data-cloud-img-id');
                return;
            }
            window.UseasFirebase.getCourseImageFromCloud(imgId).then(dataUrl => {
                if (dataUrl) {
                    cloudThumbMemoryCache.set(imgId, dataUrl);
                    img.src = dataUrl;
                }
                img.removeAttribute('data-cloud-img-id');
            }).catch(() => {});
        });
    }
    const videoClickOverlay = document.getElementById('videoClickOverlay');
    const modalLessonTitle = document.getElementById('modalLessonTitle');
    const modalLessonDesc = document.getElementById('modalLessonDesc');
    const modalLessonCounter = document.getElementById('modalLessonCounter');
    const lessonsList = document.getElementById('lessonsList');
    const prevLessonBtn = document.getElementById('prevLessonBtn');
    const nextLessonBtn = document.getElementById('nextLessonBtn');
    const fullscreenBtn = document.getElementById('fullscreenBtn');

    // App State
    let activeCategory = 'all';
    let searchQuery = '';
    let activeCourse = null;
    let activeLesson = null;
    let ytPlayer = null;
    let playerTimeInterval = null;
    let isScrubbing = false;
    let maxWatchedTime = 0;
    let pendingResumeTimestamp = 0;
    let noItemAnimData = null;
    let activeNoItemAnim = null;
    let lockedAnimData = null;
    let activeLockedAnim = null;

    fetch('animations/no-item-found.json')
        .then(res => res.json())
        .then(data => {
            noItemAnimData = data;
            if (document.getElementById('lottieNoItemWrap') && !activeNoItemAnim && window.lottie) {
                renderCourses();
            }
        })
        .catch(() => {});

    fetch('animations/locked.json')
        .then(res => res.json())
        .then(data => { lockedAnimData = data; })
        .catch(() => {});

    let latestYtCurrentTime = 0;
    let latestYtDuration = 0;
    let latestYtPlayerState = -1;
    let isCurrentlyPlaying = false;
    let isMuted = false;
    let currentVolume = 1;
    let hasPlayerError = false;
    let currentVideoId = '';
    let activeVideoSource = 'youtube'; // 'youtube' | 'vimeo' | 'direct' | 'embed'
    let ytPassthroughActive = false;
    let ytPassthroughTimeout = null;
    let isYouTubeAdPlaying = false;
    let adBlockActive = false;
    let wasMutedBeforeAd = false;
    let adBypassAttempts = 0;
    let lastAdBypassAtMs = 0;
    let ytPlayerReady = false;
    let ytCurrentHost = 'https://www.youtube-nocookie.com';
    let ytPlayerActiveHost = '';
    let ytHostFallbackUsed = false;
    let userPlayRequested = false;
    let playWatchdogTimer = null;
    let ytApiFallbackTimer = null;
    let ytInitTimeoutTimer = null;
    let watchdogBufferRetries = 0;
    let directFallbackMsgReceived = false;
    let lastFullscreenToggleMs = 0;
    let lastPlayClickMs = 0;
    let lastSeekAtMs = 0;
    const nativeCourseVideo = document.getElementById('nativeCourseVideo');

    // Watch-Time & Background Guard State
    let actualWatchedSeconds = 0;
    let lastWatchTickMs = 0;
    let skipViolationCount = 0;
    let lastSkipBlockedAlertMs = 0;
    let backgroundViolationCount = 0;
    let isLessonVideoCompleted = false;
    let proctorGateActive = false;
    let proctorGateMode = '';
    let maskHideTimeout = null;
    let topBarShieldTimeout = null;
    let notesSaveTimeout = null;
    let playlistSearchQuery = '';
    let playlistRenderLimit = 80;
    const PLAYLIST_CHUNK_SIZE = 80;

    function syncBodyScrollLock() {
        const hasOpenModal = Boolean(document.querySelector('.modal-overlay.active'));
        document.body.style.overflow = hasOpenModal ? 'hidden' : '';
    }

    function getSiteSettingsSafe() {
        return (window.UseasStore && typeof window.UseasStore.getSiteSettings === 'function')
            ? window.UseasStore.getSiteSettings()
            : {};
    }

    function isHeroScrollingEnabled() {
        return getSiteSettingsSafe().enableHeroScrolling !== false;
    }

    function isForwardAllowed() {
        return Boolean(getSiteSettingsSafe().allowVideoForward);
    }

    function isTabNoticeEnabled() {
        return getSiteSettingsSafe().showAnotherTabNotice !== false;
    }

    function isPlayUrlsInsideEnabled() {
        return getSiteSettingsSafe().playUrlsInside !== false;
    }

    function isMobileDeviceViewport() {
        const narrow = window.innerWidth < 768;
        const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
        return narrow || (coarse && window.innerWidth <= 1024);
    }

    function clearPlayWatchdog() {
        if (playWatchdogTimer) {
            clearTimeout(playWatchdogTimer);
            playWatchdogTimer = null;
        }
        if (ytApiFallbackTimer) {
            clearInterval(ytApiFallbackTimer);
            clearTimeout(ytApiFallbackTimer);
            ytApiFallbackTimer = null;
        }
        if (ytInitTimeoutTimer) {
            clearTimeout(ytInitTimeoutTimer);
            ytInitTimeoutTimer = null;
        }
        watchdogBufferRetries = 0;
    }

    let audioUnlockCtx = null;
    let audioUnmuteVerifyTimers = [];

    function unlockBrowserAudio() {
        try {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return;
            if (!audioUnlockCtx) {
                audioUnlockCtx = new AudioCtx();
            }
            if (audioUnlockCtx.state === 'suspended' && typeof audioUnlockCtx.resume === 'function') {
                audioUnlockCtx.resume().catch(() => {});
            }
        } catch (e) {}
    }

    function clearAudioUnmuteChecks() {
        if (audioUnmuteVerifyTimers.length > 0) {
            audioUnmuteVerifyTimers.forEach(t => clearTimeout(t));
            audioUnmuteVerifyTimers = [];
        }
    }

    function ensureAudioUnmuted() {
        if (isMuted || isYouTubeAdPlaying) return;
        const targetVol = currentVolume > 0 ? currentVolume : 1;
        const volPct = Math.max(5, Math.min(100, Math.round(targetVol * 100)));
        if (activeVideoSource === 'direct' && nativeCourseVideo) {
            nativeCourseVideo.defaultMuted = false;
            nativeCourseVideo.muted = false;
            nativeCourseVideo.volume = targetVol;
        } else if (activeVideoSource === 'youtube') {
            try {
                if (ytPlayer && ytPlayerReady) {
                    if (typeof ytPlayer.unMute === 'function') {
                        ytPlayer.unMute();
                    }
                    if (typeof ytPlayer.setVolume === 'function') {
                        ytPlayer.setVolume(volPct);
                    }
                }
                const iframe = document.getElementById('youtubeIframe');
                if (iframe && iframe.tagName === 'IFRAME' && iframe.contentWindow) {
                    iframe.contentWindow.postMessage(JSON.stringify({
                        event: 'command',
                        func: 'unMute',
                        args: []
                    }), '*');
                    iframe.contentWindow.postMessage(JSON.stringify({
                        event: 'command',
                        func: 'setVolume',
                        args: [volPct]
                    }), '*');
                }
            } catch (e) {}
        } else if (activeVideoSource === 'vimeo') {
            sendYTCommand('unMute');
            sendYTCommand('setVolume', [volPct]);
        }
    }

    function scheduleAudioUnmuteChecks() {
        clearAudioUnmuteChecks();
        if (isMuted || isYouTubeAdPlaying) return;
        [250, 750].forEach((delay) => {
            const timerId = setTimeout(() => {
                if (!isMuted && !isYouTubeAdPlaying && getYTPlayerState() === 1) {
                    ensureAudioUnmuted();
                }
            }, delay);
            audioUnmuteVerifyTimers.push(timerId);
        });
    }

    function schedulePlayWatchdog(delayMs = 2400) {
        if (playWatchdogTimer) {
            clearTimeout(playWatchdogTimer);
            playWatchdogTimer = null;
        }
        if (activeVideoSource !== 'youtube' || hasPlayerError) return;
        playWatchdogTimer = setTimeout(() => {
            playWatchdogTimer = null;
            if (!userPlayRequested || hasPlayerError || activeVideoSource !== 'youtube') return;
            const state = getYTPlayerState();
            if (state === 1) {
                userPlayRequested = false;
                isCurrentlyPlaying = true;
                ensureAudioUnmuted();
                updatePlayPauseUI(true);
                updatePausedMask(true);
                return;
            }

            // While YT.Player is initializing, cued, or buffering, retry play patiently with audio intact
            if ((!ytPlayerReady && ytPlayer) || state === 3 || state === 5 || state === -1) {
                if (watchdogBufferRetries < 3) {
                    watchdogBufferRetries += 1;
                    ensureAudioUnmuted();
                    sendYTCommand('playVideo');
                    schedulePlayWatchdog(2000);
                    return;
                }
            }

            // If direct iframe fallback is active and playing without infoDelivery events, keep it visible
            if (!ytPlayer && directFallbackMsgReceived === false) {
                isCurrentlyPlaying = true;
                userPlayRequested = false;
                ensureAudioUnmuted();
                updatePlayPauseUI(true);
                updatePausedMask(true);
                return;
            }

            isCurrentlyPlaying = false;
            userPlayRequested = false;
            updatePlayPauseUI(false);
            updatePausedMask(false, 'Click Play to Start Lesson');
        }, delayMs);
    }

    function resetAdBlockState(restoreAudio = false) {
        const shouldRestoreUnmute = restoreAudio && adBlockActive && !wasMutedBeforeAd && !isMuted;
        isYouTubeAdPlaying = false;
        adBlockActive = false;
        adBypassAttempts = 0;
        lastAdBypassAtMs = 0;
        if (shouldRestoreUnmute) {
            ensureAudioUnmuted();
            scheduleAudioUnmuteChecks();
        }
    }

    function detectAndAutoSkipYouTubeAds() {
        if (activeVideoSource !== 'youtube' || hasPlayerError) {
            isYouTubeAdPlaying = false;
            return false;
        }

        // 1. Standard JS DOM Auto-Skip & Ad/Watermark/More-Videos Hide (if same-origin accessible)
        const iframe = document.getElementById('youtubeIframe');
        if (iframe) {
            try {
                const doc = iframe.contentDocument || (iframe.contentWindow && iframe.contentWindow.document);
                if (doc) {
                    const skipSelectors = [
                        '.ytp-skip-ad-button',
                        '.ytp-ad-skip-button',
                        '.ytp-ad-skip-button-modern',
                        '.ytp-ad-skip-button-container button',
                        'button.videoAdUiSkipButton'
                    ];
                    skipSelectors.forEach(sel => {
                        doc.querySelectorAll(sel).forEach(btn => {
                            if (btn && typeof btn.click === 'function' && btn.offsetParent !== null) {
                                btn.click();
                            }
                        });
                    });

                    const hideSelectors = [
                        '.ytp-ad-module',
                        '.ytp-ad-overlay-container',
                        '.ytp-ad-player-overlay',
                        '.ytp-ad-image-overlay',
                        '.ytp-ad-text-overlay',
                        '.ytp-pause-overlay',
                        '.ytp-ce-element',
                        '.ytp-watermark',
                        '.ytp-youtube-button',
                        '.ytp-chrome-top'
                    ];
                    hideSelectors.forEach(sel => {
                        doc.querySelectorAll(sel).forEach(el => {
                            el.style.display = 'none';
                            el.style.visibility = 'hidden';
                        });
                    });
                }
            } catch (e) {
                // Cross-origin YouTube iframe: handled via IFrame API + overlay shields below
            }
        }

        // 2. Cross-origin YouTube IFrame API ad detection via genuine getAdState() === 1 only
        if (ytPlayer && ytPlayerReady) {
            try {
                const apiAdState = typeof ytPlayer.getAdState === 'function' ? ytPlayer.getAdState() : 0;
                const adDetected = apiAdState === 1;

                if (adDetected) {
                    const now = Date.now();
                    if (!adBlockActive) {
                        wasMutedBeforeAd = isMuted;
                        adBlockActive = true;
                    }
                    isYouTubeAdPlaying = true;
                    setYtPassthrough(false);
                    sendYTCommand('mute');
                    updatePlayPauseUI(false);
                    updatePausedMask(false, 'Loading Lesson Video...');

                    if (now - lastAdBypassAtMs > 1800 && adBypassAttempts < 2) {
                        lastAdBypassAtMs = now;
                        adBypassAttempts += 1;
                        const adDur = getYTDuration();
                        if (adDur > 0 && adDur < 180) {
                            lastSeekAtMs = now;
                            sendYTCommand('seekTo', [adDur, true]);
                        }
                    }
                    return true;
                } else if (isYouTubeAdPlaying || adBlockActive) {
                    resetAdBlockState(true);
                    if (getYTPlayerState() === 1 && !proctorGateActive) {
                        isCurrentlyPlaying = true;
                        updatePlayPauseUI(true);
                        updatePausedMask(true);
                    }
                }
            } catch (e) {}
        }
        return false;
    }

    function setYtPassthrough(enabled, durationMs = 15000) {
        if (ytPassthroughTimeout) {
            clearTimeout(ytPassthroughTimeout);
            ytPassthroughTimeout = null;
        }
        // Keep YouTube iframe non-interactive and shields active at all times so ads/logos/links cannot be shown or clicked
        ytPassthroughActive = false;
        const wrap = document.getElementById('videoWrapper');
        if (wrap) {
            wrap.classList.remove('yt-passthrough');
        }
        updateCornerLogoShield();
    }

    // Window postMessage listener for embedded video iframe (YouTube + Vimeo)
    window.addEventListener('message', (event) => {
        try {
            const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
            if (!data) return;

            // Vimeo Player Events
            if (activeVideoSource === 'vimeo' && (data.event || data.method)) {
                if (data.event === 'ready') {
                    const ytFrame = getYoutubeIframe();
                    ['play', 'pause', 'finish', 'playProgress', 'seek'].forEach(evtName => {
                        if (ytFrame && ytFrame.contentWindow) {
                            ytFrame.contentWindow.postMessage(JSON.stringify({ method: 'addEventListener', value: evtName }), '*');
                        }
                    });
                    if (pendingResumeTimestamp > 2) {
                        sendYTCommand('seekTo', [pendingResumeTimestamp, true]);
                        pendingResumeTimestamp = 0;
                    }
                    ensureAudioUnmuted();
                    return;
                }
                if (data.event === 'play') {
                    if (proctorGateActive) {
                        sendYTCommand('pauseVideo');
                        return;
                    }
                    latestYtPlayerState = 1;
                    isCurrentlyPlaying = true;
                    lastWatchTickMs = Date.now();
                    ensureAudioUnmuted();
                    scheduleAudioUnmuteChecks();
                    updatePlayPauseUI(true);
                    updatePausedMask(true);
                    return;
                }
                if (data.event === 'pause') {
                    latestYtPlayerState = 2;
                    isCurrentlyPlaying = false;
                    updatePlayPauseUI(false);
                    updatePausedMask(false, 'Video Paused');
                    if (activeCourse && activeLesson && window.UseasStore) {
                        try {
                            const curr = getYTCurrentTime() || 0;
                            if (curr > 1) window.UseasStore.saveLessonTimestamp(activeCourse.id, activeLesson.id, curr, true);
                        } catch (e) {}
                    }
                    return;
                }
                if (data.event === 'playProgress' && data.data) {
                    if (typeof data.data.seconds === 'number') latestYtCurrentTime = data.data.seconds;
                    if (typeof data.data.duration === 'number' && data.data.duration > 0) latestYtDuration = data.data.duration;
                    return;
                }
                if (data.event === 'finish') {
                    latestYtPlayerState = 0;
                    isCurrentlyPlaying = false;
                    updatePlayPauseUI(false);
                    updatePausedMask(false, 'Lesson Completed');
                    handleVideoEndedVerification();
                    return;
                }
            }

            // YouTube Player Events
            if (activeVideoSource === 'youtube' && (data.event === 'infoDelivery' || data.event === 'initialDelivery') && data.info) {
                directFallbackMsgReceived = true;
                const info = data.info;
                if (typeof info.currentTime === 'number') {
                    latestYtCurrentTime = info.currentTime;
                }
                if (typeof info.duration === 'number' && info.duration > 0) {
                    latestYtDuration = info.duration;
                }
                if (!isMuted && !isYouTubeAdPlaying && (info.muted === true || (typeof info.volume === 'number' && info.volume < 5))) {
                    ensureAudioUnmuted();
                }
                if (typeof info.playerState === 'number') {
                    const prevState = latestYtPlayerState;
                    latestYtPlayerState = info.playerState;
                    if (info.playerState === 1) {
                        if (proctorGateActive) {
                            sendYTCommand('pauseVideo');
                            updatePausedMask(false, 'Video Paused');
                            return;
                        }
                        if (detectAndAutoSkipYouTubeAds()) {
                            return;
                        }
                        clearPlayWatchdog();
                        userPlayRequested = false;
                        isCurrentlyPlaying = true;
                        lastWatchTickMs = Date.now();
                        ensureAudioUnmuted();
                        scheduleAudioUnmuteChecks();
                        updatePlayPauseUI(true);
                        updatePausedMask(true);
                        triggerTopBarShield(5000);
                        try {
                            if (ytPlayer && typeof ytPlayer.unloadModule === 'function') {
                                ytPlayer.unloadModule('captions');
                                ytPlayer.unloadModule('cc');
                            }
                        } catch (e) {}
                    } else if (info.playerState === 3) {
                        if (!isCurrentlyPlaying || isYouTubeAdPlaying) {
                            updatePausedMask(false, 'Loading Lesson Video...');
                        }
                        triggerTopBarShield(5000);
                    } else if (info.playerState === 2) {
                        clearPlayWatchdog();
                        userPlayRequested = false;
                        isCurrentlyPlaying = false;
                        updatePlayPauseUI(false);
                        updatePausedMask(false, isYouTubeAdPlaying ? 'Loading Lesson Video...' : 'Video Paused');
                        if (!isYouTubeAdPlaying && activeCourse && activeLesson && window.UseasStore) {
                            try {
                                const curr = getYTCurrentTime() || 0;
                                if (curr > 1) window.UseasStore.saveLessonTimestamp(activeCourse.id, activeLesson.id, curr, true);
                            } catch (e) {}
                        }
                    } else if ((info.playerState === -1 || info.playerState === 5) && !userPlayRequested) {
                        isCurrentlyPlaying = false;
                        updatePlayPauseUI(false);
                        updatePausedMask(false, 'Click Play to Start Lesson');
                    } else if (info.playerState === 0 && prevState !== 0) {
                        if (isYouTubeAdPlaying) {
                            detectAndAutoSkipYouTubeAds();
                            return;
                        }
                        isCurrentlyPlaying = false;
                        updatePlayPauseUI(false);
                        updatePausedMask(false, 'Lesson Completed');
                        sendYTCommand('stopVideo');
                        handleVideoEndedVerification();
                    }
                }
            }
        } catch (e) {}
    });

    function getYTCurrentTime() {
        if (activeVideoSource === 'direct' && nativeCourseVideo) {
            return nativeCourseVideo.currentTime || 0;
        }
        if (activeVideoSource === 'youtube' && ytPlayer && typeof ytPlayer.getCurrentTime === 'function') {
            try {
                const t = ytPlayer.getCurrentTime();
                if (t > 0) return t;
            } catch (e) {}
        }
        return latestYtCurrentTime || 0;
    }

    function getYTDuration() {
        if (activeVideoSource === 'direct' && nativeCourseVideo) {
            const d = nativeCourseVideo.duration;
            return (d && isFinite(d)) ? d : 0;
        }
        if (activeVideoSource === 'youtube' && ytPlayer && typeof ytPlayer.getDuration === 'function') {
            try {
                const d = ytPlayer.getDuration();
                if (d > 0) return d;
            } catch (e) {}
        }
        return latestYtDuration || 0;
    }

    function getYTPlayerState() {
        if (activeVideoSource === 'direct' && nativeCourseVideo) {
            if (nativeCourseVideo.ended) return 0;
            if (!nativeCourseVideo.paused) return 1;
            return 2;
        }
        if (activeVideoSource === 'youtube' && ytPlayer && typeof ytPlayer.getPlayerState === 'function') {
            try { return ytPlayer.getPlayerState(); } catch (e) {}
        }
        return latestYtPlayerState;
    }

    function sendYTCommand(func, args = []) {
        if (activeVideoSource === 'direct' && nativeCourseVideo) {
            try {
                if (func === 'playVideo') {
                    const p = nativeCourseVideo.play();
                    if (p && typeof p.catch === 'function') p.catch(() => {});
                } else if (func === 'pauseVideo') {
                    nativeCourseVideo.pause();
                } else if (func === 'seekTo' && typeof args[0] === 'number') {
                    nativeCourseVideo.currentTime = Math.max(0, args[0]);
                } else if (func === 'mute') {
                    nativeCourseVideo.muted = true;
                } else if (func === 'unMute') {
                    nativeCourseVideo.muted = false;
                } else if (func === 'setVolume' && typeof args[0] === 'number') {
                    nativeCourseVideo.volume = Math.max(0, Math.min(1, args[0] / 100));
                } else if (func === 'setPlaybackRate' && typeof args[0] === 'number') {
                    nativeCourseVideo.playbackRate = args[0] || 1;
                }
            } catch (e) {}
            return;
        }

        if (activeVideoSource === 'vimeo') {
            const iframe = document.getElementById('youtubeIframe');
            if (iframe && iframe.contentWindow) {
                const vimeoMap = {
                    playVideo: { method: 'play' },
                    pauseVideo: { method: 'pause' },
                    seekTo: { method: 'setCurrentTime', value: args[0] || 0 },
                    mute: { method: 'setMuted', value: true },
                    unMute: { method: 'setMuted', value: false },
                    setVolume: { method: 'setVolume', value: Math.max(0, Math.min(1, (args[0] || 100) / 100)) },
                    setPlaybackRate: { method: 'setPlaybackRate', value: args[0] || 1 }
                };
                const cmd = vimeoMap[func];
                if (cmd) {
                    try { iframe.contentWindow.postMessage(JSON.stringify(cmd), '*'); } catch (e) {}
                }
            }
            return;
        }

        if (ytPlayer && ytPlayerReady && typeof ytPlayer[func] === 'function') {
            try {
                ytPlayer[func](...args);
                return;
            } catch (e) {}
        }
        const iframe = document.getElementById('youtubeIframe');
        if (iframe && iframe.contentWindow) {
            try {
                iframe.contentWindow.postMessage(JSON.stringify({
                    event: 'command',
                    func: func,
                    args: args
                }), '*');
            } catch (e) {}
        }
    }

    function triggerTopBarShield() {
        // YouTube top/bottom chrome is clipped cleanly via .is-youtube-source bounds
    }

    function updateCornerLogoShield() {
        const wrap = document.getElementById('videoWrapper');
        const shouldClipYtChrome = !hasPlayerError && activeVideoSource === 'youtube';
        const isEmbedMode = !hasPlayerError && activeVideoSource === 'embed';
        if (wrap) {
            wrap.classList.toggle('is-youtube-source', shouldClipYtChrome);
            wrap.classList.toggle('is-embed-source', isEmbedMode);
        }
    }

    function updatePausedMask(isPlaying, captionText = '') {
        const mask = document.getElementById('videoPausedMask');
        const caption = document.getElementById('videoMaskCaption');
        updateCornerLogoShield();
        if (!mask) return;

        if (maskHideTimeout) {
            clearTimeout(maskHideTimeout);
            maskHideTimeout = null;
        }

        if (hasPlayerError || activeVideoSource === 'embed') {
            mask.style.display = 'none';
            return;
        }

        if (isPlaying && !proctorGateActive && !isYouTubeAdPlaying) {
            if (activeVideoSource !== 'youtube') {
                mask.classList.remove('instant');
                mask.style.opacity = '0';
                mask.style.display = 'none';
                return;
            }
            // Keep mask briefly (320ms) while YouTube fades out its play spinner, title & pause overlay
            maskHideTimeout = setTimeout(() => {
                if (isCurrentlyPlaying && !proctorGateActive && !isYouTubeAdPlaying) {
                    mask.classList.remove('instant');
                    mask.style.opacity = '0';
                    maskHideTimeout = setTimeout(() => {
                        if (isCurrentlyPlaying && !proctorGateActive && !isYouTubeAdPlaying) {
                            mask.style.display = 'none';
                        }
                    }, 200);
                }
            }, 320);
        } else {
            // Instant snap-on with zero fade delay so YouTube More Videos / logos never flash on pause or end
            mask.classList.add('instant');
            mask.style.display = 'flex';
            mask.style.opacity = '1';
            if (caption) {
                const label = captionText || 'Course Video';
                caption.innerHTML = `<i class="fa-solid fa-play"></i> <span>${label}</span>`;
            }
        }
    }

    function updatePlayPauseUI(isPlaying) {
        const playIcon = document.getElementById('customPlayIcon');
        const bigCenterBtn = document.getElementById('bigCenterPlayBtn');
        const bigCenterIcon = document.getElementById('bigCenterPlayIcon');
        const clickOverlayIcon = document.getElementById('playPauseIcon');
        const clickOverlayEl = document.getElementById('videoClickOverlay');

        if (playIcon) playIcon.className = isPlaying ? 'fa-solid fa-pause' : 'fa-solid fa-play';
        if (bigCenterIcon) bigCenterIcon.className = isPlaying ? 'fa-solid fa-pause' : 'fa-solid fa-play';
        if (clickOverlayIcon) clickOverlayIcon.className = isPlaying ? 'fa-solid fa-pause' : 'fa-solid fa-play';

        if (clickOverlayEl) {
            clickOverlayEl.style.display = (hasPlayerError || activeVideoSource === 'embed') ? 'none' : 'flex';
        }

        if (bigCenterBtn) {
            if (hasPlayerError || isYouTubeAdPlaying || activeVideoSource === 'embed') {
                bigCenterBtn.style.display = 'none';
            } else {
                bigCenterBtn.style.display = isPlaying ? 'none' : 'flex';
            }
        }
    }

    function showProctorGate(mode, title, desc, actionLabel) {
        proctorGateActive = true;
        proctorGateMode = mode;
        isCurrentlyPlaying = false;
        sendYTCommand('pauseVideo');
        updatePlayPauseUI(false);
        updatePausedMask(false, 'Video Paused');

        const overlay = document.getElementById('proctorGateOverlay');
        const iconWrap = document.getElementById('proctorGateIcon');
        const titleEl = document.getElementById('proctorGateTitle');
        const descEl = document.getElementById('proctorGateDesc');
        const actionBtn = document.getElementById('proctorGateActionBtn');

        if (titleEl) titleEl.textContent = title;
        if (descEl) descEl.textContent = desc;
        if (iconWrap) {
            iconWrap.className = (mode === 'tab' || mode === 'background')
                ? 'proctor-gate-icon info'
                : 'proctor-gate-icon';
            if (mode === 'incomplete') {
                iconWrap.innerHTML = '<i class="fa-solid fa-lock"></i>';
            } else if (mode === 'tab' || mode === 'background') {
                iconWrap.innerHTML = '<i class="fa-solid fa-window-restore"></i>';
            } else {
                iconWrap.innerHTML = '<i class="fa-solid fa-ban"></i>';
            }
        }
        if (actionBtn) {
            actionBtn.innerHTML = `<i class="fa-solid fa-play"></i> ${actionLabel || 'Resume Video'}`;
        }
        if (overlay) overlay.style.display = 'flex';
    }

    function hideProctorGate() {
        proctorGateActive = false;
        proctorGateMode = '';
        const overlay = document.getElementById('proctorGateOverlay');
        if (overlay) overlay.style.display = 'none';
    }

    function playAttentionAlertTone() {
        try {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return;
            const ctx = new AudioCtx();
            const now = ctx.currentTime;
            [680, 520].forEach((freq, idx) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, now + idx * 0.16);
                gain.gain.setValueAtTime(0.06, now + idx * 0.16);
                gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.16 + 0.14);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(now + idx * 0.16);
                osc.stop(now + idx * 0.16 + 0.15);
            });
            setTimeout(() => { try { ctx.close(); } catch (e) {} }, 600);
        } catch (e) {}
    }

    function handleAnotherTabOpened(reasonText = '') {
        if (!isTabNoticeEnabled()) return;
        if (!playerModal || !playerModal.classList.contains('active')) return;
        if (!activeLesson || (activeLesson.type || 'video') !== 'video' || hasPlayerError) return;
        if (proctorGateActive && proctorGateMode === 'tab') return;

        backgroundViolationCount += 1;
        playAttentionAlertTone();

        const curr = getYTCurrentTime() || 0;
        if (curr > 1 && activeCourse && activeLesson && window.UseasStore) {
            try {
                window.UseasStore.saveLessonTimestamp(activeCourse.id, activeLesson.id, curr, true);
            } catch (e) {}
        }

        showProctorGate(
            'tab',
            'Another Tab Opened',
            reasonText || 'Playback was paused because another browser tab or window was opened. Click Resume below to continue right where you left off.',
            'Resume Video Here'
        );
        showToast('⏸ Another tab opened — video paused at current position.', 'info');
    }

    function togglePlayPause() {
        if (proctorGateActive) {
            const actionBtn = document.getElementById('proctorGateActionBtn');
            if (actionBtn) actionBtn.click();
            return;
        }
        const state = getYTPlayerState();
        const playing = (state === 1) || isCurrentlyPlaying;
        if (playing) {
            clearPlayWatchdog();
            userPlayRequested = false;
            isCurrentlyPlaying = false;
            updatePlayPauseUI(false);
            updatePausedMask(false, 'Video Paused');
            sendYTCommand('pauseVideo');
            showPlayPauseAnim('pause');
            if (activeCourse && activeLesson && window.UseasStore) {
                try {
                    const curr = getYTCurrentTime() || 0;
                    if (curr > 1) window.UseasStore.saveLessonTimestamp(activeCourse.id, activeLesson.id, curr, true);
                } catch (e) {}
            }
        } else {
            unlockBrowserAudio();
            lastPlayClickMs = Date.now();
            userPlayRequested = true;
            watchdogBufferRetries = 0;
            lastWatchTickMs = Date.now();
            if (activeVideoSource === 'youtube') {
                isCurrentlyPlaying = true;
                if (!currentVideoId) {
                    onPlayerError({ data: 'invalid_video_id' });
                    return;
                }
                if (!ytPlayer && currentVideoId) {
                    initYTPlayer(currentVideoId);
                } else {
                    if (isMuted) {
                        sendYTCommand('mute');
                    } else {
                        ensureAudioUnmuted();
                    }
                    sendYTCommand('playVideo');
                }
                showPlayPauseAnim('play');
                updatePlayPauseUI(true);
                // Keep clean loading mask until YouTube reports state === 1 (PLAYING)
                if (getYTPlayerState() === 1) {
                    userPlayRequested = false;
                    ensureAudioUnmuted();
                    scheduleAudioUnmuteChecks();
                    updatePausedMask(true);
                } else {
                    updatePausedMask(false, 'Starting Lesson Video...');
                    schedulePlayWatchdog(2400);
                }
            } else {
                isCurrentlyPlaying = true;
                ensureAudioUnmuted();
                sendYTCommand('playVideo');
                scheduleAudioUnmuteChecks();
                showPlayPauseAnim('play');
                updatePlayPauseUI(true);
                updatePausedMask(true);
            }
        }
    }

    function rewind10Seconds() {
        const curr = getYTCurrentTime();
        const newTime = Math.max(0, curr - 10);
        latestYtCurrentTime = newTime;
        lastSeekAtMs = Date.now();
        triggerTopBarShield(4200);
        sendYTCommand('seekTo', [newTime, true]);
        showToast('⏪ Rewound 10 seconds', 'info');
    }

    function toggleMute() {
        unlockBrowserAudio();
        let actuallyMuted = isMuted;
        if (!actuallyMuted) {
            if (activeVideoSource === 'direct' && nativeCourseVideo && (nativeCourseVideo.muted || nativeCourseVideo.volume === 0)) {
                actuallyMuted = true;
            } else if (activeVideoSource === 'youtube' && ytPlayer && ytPlayerReady) {
                try {
                    if ((typeof ytPlayer.isMuted === 'function' && ytPlayer.isMuted()) || (typeof ytPlayer.getVolume === 'function' && ytPlayer.getVolume() === 0)) {
                        actuallyMuted = true;
                    }
                } catch (e) {}
            }
        }
        isMuted = !actuallyMuted;
        const muteIcon = document.getElementById('customMuteIcon');
        const volSlider = document.getElementById('customVolumeSlider');

        if (isMuted) {
            sendYTCommand('mute');
            if (muteIcon) muteIcon.className = 'fa-solid fa-volume-xmark';
            if (volSlider) volSlider.value = 0;
        } else {
            const targetVol = currentVolume > 0 ? currentVolume : 1;
            currentVolume = targetVol;
            ensureAudioUnmuted();
            if (muteIcon) muteIcon.className = 'fa-solid fa-volume-high';
            if (volSlider) volSlider.value = targetVol;
        }
    }

    function handleVolumeChange(val) {
        unlockBrowserAudio();
        currentVolume = val;
        isMuted = val === 0;
        const muteIcon = document.getElementById('customMuteIcon');
        sendYTCommand('setVolume', [val * 100]);
        if (val === 0) {
            sendYTCommand('mute');
            if (muteIcon) muteIcon.className = 'fa-solid fa-volume-xmark';
        } else {
            ensureAudioUnmuted();
            if (muteIcon) muteIcon.className = 'fa-solid fa-volume-high';
        }
    }

    function updateFullscreenBtnUI(isFs) {
        const icon = document.getElementById('fullscreenIcon');
        const label = document.getElementById('fullscreenLabel');
        const btn = document.getElementById('fullscreenBtn');
        if (icon) icon.className = isFs ? 'fa-solid fa-compress' : 'fa-solid fa-expand';
        if (label) label.textContent = isFs ? 'Exit' : 'Fullscreen';
        if (btn) btn.title = isFs ? 'Exit Fullscreen (Esc)' : 'Toggle Fullscreen (F)';
    }

    function toggleFullscreen() {
        const container = document.getElementById('videoContainer') || document.getElementById('videoWrapper');
        if (!container) return;

        lastFullscreenToggleMs = Date.now();

        const fsElem = document.fullscreenElement || document.webkitFullscreenElement || document.msFullscreenElement;
        const isCssFs = container.classList.contains('is-fullscreen');

        if (!fsElem && !isCssFs) {
            const reqFs = container.requestFullscreen || container.webkitRequestFullscreen || container.msRequestFullscreen;
            if (reqFs) {
                try {
                    const result = reqFs.call(container);
                    if (result && typeof result.then === 'function') {
                        result.then(() => {
                            updateFullscreenBtnUI(true);
                        }).catch(() => {
                            container.classList.add('is-fullscreen');
                            updateFullscreenBtnUI(true);
                        });
                    } else {
                        updateFullscreenBtnUI(true);
                    }
                } catch (e) {
                    container.classList.add('is-fullscreen');
                    updateFullscreenBtnUI(true);
                }
            } else {
                container.classList.add('is-fullscreen');
                updateFullscreenBtnUI(true);
            }
        } else {
            if (isCssFs) {
                container.classList.remove('is-fullscreen');
                updateFullscreenBtnUI(false);
            }
            if (fsElem) {
                const exitFs = document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen;
                if (exitFs) {
                    try {
                        const result = exitFs.call(document);
                        if (result && typeof result.then === 'function') {
                            result.then(() => updateFullscreenBtnUI(false)).catch(() => updateFullscreenBtnUI(false));
                        } else {
                            updateFullscreenBtnUI(false);
                        }
                    } catch (e) {
                        updateFullscreenBtnUI(false);
                    }
                }
            }
        }
    }

    ['fullscreenchange', 'webkitfullscreenchange', 'msfullscreenchange'].forEach(evt => {
        document.addEventListener(evt, () => {
            const container = document.getElementById('videoContainer');
            const fsElem = document.fullscreenElement || document.webkitFullscreenElement || document.msFullscreenElement;
            const isCssFs = container ? container.classList.contains('is-fullscreen') : false;
            updateFullscreenBtnUI(Boolean(fsElem || isCssFs));
        });
    });

    function handleMouseMoveControls() {
        const controlsBar = document.getElementById('customVideoControlsBar');
        if (!controlsBar) return;
        controlsBar.classList.remove('controls-hidden');
    }

    function startCustomTimeTracker() {
        stopCustomTimeTracker();
        playerTimeInterval = setInterval(() => {
            detectAndAutoSkipYouTubeAds();
            const state = getYTPlayerState();
            if (state === 1 && !isMuted && !isYouTubeAdPlaying && !proctorGateActive) {
                if (activeVideoSource === 'direct' && nativeCourseVideo) {
                    if (nativeCourseVideo.muted || nativeCourseVideo.volume < 0.05) {
                        ensureAudioUnmuted();
                    }
                } else if (activeVideoSource === 'youtube' && ytPlayer && ytPlayerReady) {
                    try {
                        const ytMuted = typeof ytPlayer.isMuted === 'function' ? ytPlayer.isMuted() : false;
                        const ytVol = typeof ytPlayer.getVolume === 'function' ? ytPlayer.getVolume() : 100;
                        if (ytMuted || ytVol < 5) {
                            ensureAudioUnmuted();
                        }
                    } catch (e) {}
                }
            }
            const curr = getYTCurrentTime();
            const dur = getYTDuration();
            updateCustomBarUI(curr, dur);
        }, 300);
    }

    function stopCustomTimeTracker() {
        if (playerTimeInterval) {
            clearInterval(playerTimeInterval);
            playerTimeInterval = null;
        }
        clearAudioUnmuteChecks();
    }

    function formatTime(seconds) {
        if (isNaN(seconds) || seconds < 0) return '0:00';
        const total = Math.floor(seconds);
        const hrs = Math.floor(total / 3600);
        const mins = Math.floor((total % 3600) / 60);
        const secs = total % 60;
        const formattedSecs = secs < 10 ? `0${secs}` : `${secs}`;
        if (hrs > 0) {
            const formattedMins = mins < 10 ? `0${mins}` : `${mins}`;
            return `${hrs}:${formattedMins}:${formattedSecs}`;
        }
        return `${mins}:${formattedSecs}`;
    }

    function formatTimeWithSeconds(seconds) {
        const totalSecs = Math.floor(Math.max(0, isNaN(seconds) ? 0 : seconds));
        return `${formatTime(totalSecs)} (${totalSecs}s)`;
    }

    function updateVideoAnalysisUI(curr, dur) {
        const totalEl = document.getElementById('analysisTotalTime');
        const watchedEl = document.getElementById('analysisWatchedTime');
        const remainingEl = document.getElementById('analysisRemainingTime');

        const safeDur = dur > 0 ? dur : 0;
        const effectiveWatched = (isLessonVideoCompleted && safeDur > 0 && actualWatchedSeconds < safeDur * 0.9)
            ? safeDur
            : actualWatchedSeconds;
        const cappedWatched = safeDur > 0 ? Math.min(safeDur, effectiveWatched) : effectiveWatched;
        const pct = safeDur > 0 ? Math.min(100, Math.round((cappedWatched / safeDur) * 100)) : 0;
        const remainingTotal = safeDur > 0 ? Math.max(0, safeDur - cappedWatched) : 0;

        if (totalEl) totalEl.textContent = formatTimeWithSeconds(safeDur);
        if (watchedEl) watchedEl.textContent = `${formatTime(cappedWatched)} · ${Math.floor(cappedWatched)}s (${pct}%)`;
        if (remainingEl) {
            remainingEl.textContent = isLessonVideoCompleted ? '0:00 (0s ✓)' : formatTimeWithSeconds(remainingTotal);
            remainingEl.style.color = isLessonVideoCompleted ? '#059669' : '';
        }
    }

    function blockSkipAttempt(dur, customMsg = '') {
        if (isForwardAllowed()) return;
        const safeDur = dur > 0 ? dur : getYTDuration();
        const allowedMax = (isLessonVideoCompleted && safeDur > 0) ? safeDur : Math.max(0, maxWatchedTime);
        const now = Date.now();

        if (now - lastSkipBlockedAlertMs > 1200) {
            skipViolationCount += 1;
            lastSkipBlockedAlertMs = now;
            showToast(customMsg || '🚫 Forward skipping is currently restricted by Admin.', 'warning');
        }

        latestYtCurrentTime = allowedMax;
        lastSeekAtMs = now;
        triggerTopBarShield(4200);
        sendYTCommand('seekTo', [allowedMax, true]);

        const scrubSlider = document.getElementById('customScrubSlider');
        const scrubFill = document.getElementById('customScrubFill');
        const scrubWatched = document.getElementById('customScrubWatched');
        const timeDisplay = document.getElementById('customTimeDisplay');
        const remainingDisplay = document.getElementById('customRemainingDisplay');

        if (safeDur > 0) {
            const safePct = Math.min(100, (allowedMax / safeDur) * 100);
            const remSecs = Math.max(0, safeDur - allowedMax);
            if (scrubSlider) scrubSlider.value = safePct;
            if (scrubFill) scrubFill.style.width = `${safePct}%`;
            if (scrubWatched) scrubWatched.style.width = `${safePct}%`;
            if (timeDisplay) timeDisplay.textContent = `${formatTime(allowedMax)} / ${formatTime(safeDur)}`;
            if (remainingDisplay) remainingDisplay.textContent = `${formatTime(remSecs)} (${Math.floor(remSecs)}s left)`;
        }
        updateVideoAnalysisUI(allowedMax, safeDur);
    }

    function updateCustomBarUI(curr, dur) {
        const state = getYTPlayerState();
        const now = Date.now();
        const forwardOk = isForwardAllowed();

        if (isYouTubeAdPlaying) {
            lastWatchTickMs = now;
            return;
        }

        if (state === 1 && !proctorGateActive && !hasPlayerError) {
            if (!isCurrentlyPlaying || userPlayRequested) {
                isCurrentlyPlaying = true;
                userPlayRequested = false;
                clearPlayWatchdog();
                updatePlayPauseUI(true);
                updatePausedMask(true);
            }

            if (!forwardOk) {
                try {
                    if (ytPlayer && typeof ytPlayer.getPlaybackRate === 'function' && ytPlayer.getPlaybackRate() !== 1) {
                        sendYTCommand('setPlaybackRate', [1]);
                    }
                } catch (e) {}

                if (!isLessonVideoCompleted && dur > 0 && (now - lastSeekAtMs > 1400) && curr > maxWatchedTime + 1.8) {
                    blockSkipAttempt(dur);
                    return;
                }
            }

            const dt = lastWatchTickMs > 0 ? Math.min(1.2, Math.max(0, (now - lastWatchTickMs) / 1000)) : 0.3;
            if (lastWatchTickMs > 0) {
                actualWatchedSeconds += dt;
            }
            lastWatchTickMs = now;

            if (!isLessonVideoCompleted && curr > maxWatchedTime) {
                maxWatchedTime = forwardOk
                    ? curr
                    : Math.min(curr, maxWatchedTime + Math.max(0.45, dt * 1.4));
            }
            if (curr > 1 && activeCourse && activeLesson && window.UseasStore) {
                window.UseasStore.saveLessonTimestamp(activeCourse.id, activeLesson.id, forwardOk ? curr : Math.min(curr, maxWatchedTime));
            }
        } else {
            lastWatchTickMs = now;
        }

        if (pendingResumeTimestamp > 2 && dur > 0) {
            const resumeTime = pendingResumeTimestamp;
            pendingResumeTimestamp = 0;
            maxWatchedTime = Math.max(maxWatchedTime, resumeTime);
            latestYtCurrentTime = resumeTime;
            lastSeekAtMs = now;
            triggerTopBarShield(4200);
            sendYTCommand('seekTo', [resumeTime, true]);
            const pct = Math.round((resumeTime / dur) * 100);
            showToast(`▶ Resumed playback from ${formatTime(resumeTime)} (${pct}%)`, 'info');
        }

        const timeDisplay = document.getElementById('customTimeDisplay');
        const remainingDisplay = document.getElementById('customRemainingDisplay');
        const scrubSlider = document.getElementById('customScrubSlider');
        const scrubFill = document.getElementById('customScrubFill');
        const scrubWatched = document.getElementById('customScrubWatched');
        const playIcon = document.getElementById('customPlayIcon');

        if (timeDisplay) {
            timeDisplay.textContent = `${formatTime(curr)} / ${formatTime(dur)}`;
        }
        if (remainingDisplay) {
            const remSecs = dur > 0 ? Math.max(0, dur - curr) : 0;
            remainingDisplay.textContent = dur > 0
                ? `${formatTime(remSecs)} (${Math.floor(remSecs)}s left)`
                : '0:00 (0s left)';
        }

        if (dur > 0 && scrubSlider && scrubFill && !isScrubbing) {
            const pct = Math.min(100, (curr / dur) * 100);
            scrubSlider.value = pct;
            scrubFill.style.width = `${pct}%`;
            if (scrubWatched) {
                const watchedPct = (isLessonVideoCompleted || forwardOk) ? pct : Math.min(100, (maxWatchedTime / dur) * 100);
                scrubWatched.style.width = `${watchedPct}%`;
            }
        }

        if (playIcon) {
            playIcon.className = (state === 1 || isCurrentlyPlaying || userPlayRequested)
                ? 'fa-solid fa-pause'
                : 'fa-solid fa-play';
        }

        updateVideoAnalysisUI(curr, dur);

        if (dur > 0 && activeCourse && activeLesson && window.UseasStore) {
            const liveRatio = Math.min(1.0, actualWatchedSeconds / dur);
            const progress = window.UseasStore.getCourseProgress(activeCourse.id);
            const watchCompleted = forwardOk ? (curr >= dur - 1.5) : (curr >= dur - 1 && actualWatchedSeconds >= dur * 0.90);

            if (watchCompleted && !isLessonVideoCompleted && !progress.completedLessons.includes(activeLesson.id)) {
                isLessonVideoCompleted = true;
                const newProgress = window.UseasStore.toggleLessonComplete(activeCourse.id, activeLesson.id, true);
                updatePlayerProgressUI(newProgress, 1.0);
                renderLessonsPlaylist(true);
                renderCourses();
                updateNextBtnLockState();
                showToast('🎉 Video completed! Next lesson unlocked.', 'success');
            } else {
                updatePlayerProgressUI(progress, liveRatio);
            }
        }
    }

    function isEmbeddedInParentSite() {
        try {
            return window.self !== window.top;
        } catch (e) {
            return true;
        }
    }

    function syncSiteSettingsAndAccess() {
        const settings = getSiteSettingsSafe();
        const isEmbedded = isEmbeddedInParentSite();

        document.documentElement.classList.toggle('is-embedded-site', isEmbedded);
        if (document.body) {
            document.body.classList.toggle('is-embedded-site', isEmbedded);
        }

        // 1. Hero Top Courses Smooth Scrolling & Smooth Site Scroll
        const heroCoursesTrack = document.getElementById('heroCoursesTrack');
        const heroHintEl = document.querySelector('.hero-carousel-hint');
        const scrollOn = settings.enableHeroScrolling !== false;
        document.documentElement.classList.toggle('smooth-scroll-enabled', scrollOn);
        if (heroCoursesTrack) {
            heroCoursesTrack.classList.toggle('is-static', !scrollOn);
        }
        if (heroHintEl) {
            heroHintEl.textContent = scrollOn
                ? 'Swipe or hover to pause · Click to open'
                : 'Auto-scroll paused · Swipe or click to open';
        }

        // 2. Video Skip Blocking Control
        const forwardOn = Boolean(settings.allowVideoForward);
        const customScrubSlider = document.getElementById('customScrubSlider');
        if (customScrubSlider) {
            customScrubSlider.title = forwardOn
                ? 'Seek backward or forward'
                : 'Rewind allowed · Forward skipping blocked';
        }
        if (activeVideoSource !== 'embed') {
            sendYTCommand('setPlaybackRate', [1]);
        }

        // 3. External Site Embed & Device Access Control (Mobile Phone vs Laptop / Desktop)
        const deviceOverlay = document.getElementById('deviceAccessOverlay');
        if (deviceOverlay) {
            const embedBlocked = isEmbedded && (settings.allowExternalSiteEmbed === false);
            const isMobile = isMobileDeviceViewport();
            const deviceBlocked = isMobile
                ? (settings.allowMobileAccess === false)
                : (settings.allowLaptopAccess === false);

            if (embedBlocked || deviceBlocked) {
                const iconEl = document.getElementById('deviceAccessIcon');
                const titleEl = document.getElementById('deviceAccessTitle');
                const descEl = document.getElementById('deviceAccessDesc');
                if (embedBlocked) {
                    const siteUrl = String(settings.portalSiteUrl || 'https://www.useas.online/').trim();
                    if (iconEl) iconEl.className = 'fa-solid fa-globe';
                    if (titleEl) titleEl.textContent = 'Site Embed Mode Paused';
                    if (descEl) descEl.textContent = `Embedded loading under ${siteUrl} is currently paused in the Admin Panel.`;
                } else {
                    if (iconEl) iconEl.className = isMobile ? 'fa-solid fa-mobile-screen' : 'fa-solid fa-laptop';
                    if (titleEl) titleEl.textContent = isMobile ? 'Mobile Phone Access Paused' : 'Laptop / Desktop Access Paused';
                    if (descEl) {
                        descEl.textContent = isMobile
                            ? 'Mobile phone access is currently paused in the Admin Panel. Open on a laptop or enable Mobile Access in Admin.'
                            : 'Laptop/desktop access is currently paused in the Admin Panel. Open on a phone or enable Laptop Access in Admin.';
                    }
                }
                if (isCurrentlyPlaying) {
                    isCurrentlyPlaying = false;
                    sendYTCommand('pauseVideo');
                }
                deviceOverlay.classList.add('active');
            } else {
                deviceOverlay.classList.remove('active');
            }
            syncBodyScrollLock();
        }
    }

    let incomingAbhyasLinkHandled = false;

    function handleIncomingAbhyasUrlParam() {
        if (incomingAbhyasLinkHandled || !window.UseasStore || typeof window.UseasStore.decodeAbhyasInput !== 'function') return;
        const search = window.location.search || '';
        const hash = window.location.hash || '';
        if (!/(?:^|[?&#])(?:abhyasUrl|abhyas|suc|code|token)=/i.test(search + '&' + hash)) return;

        const params = new URLSearchParams(search);
        let rawParam = params.get('abhyas') || params.get('abhyasUrl') || params.get('suc') || params.get('code') || params.get('token') || '';
        if (!rawParam && hash) {
            const hashParams = new URLSearchParams(hash.replace(/^#\/?\??/, ''));
            rawParam = hashParams.get('abhyas') || hashParams.get('abhyasUrl') || hashParams.get('suc') || '';
        }
        if (!rawParam) return;

        const decoded = window.UseasStore.decodeAbhyasInput(rawParam);
        incomingAbhyasLinkHandled = true;

        if (decoded.sucCode && isAbhyasLoginPublished()) {
            const abhyasInput = document.getElementById('abhyasSucInput');
            const abhyasForm = document.getElementById('abhyasSucForm');
            if (typeof window.__openUseasAuthModal === 'function') {
                window.__openUseasAuthModal('abhyas');
            }
            if (abhyasInput) abhyasInput.value = decoded.sucCode;
            if (abhyasForm) {
                setTimeout(() => {
                    if (typeof abhyasForm.requestSubmit === 'function') {
                        abhyasForm.requestSubmit();
                    } else {
                        abhyasForm.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
                    }
                }, 120);
            }
        } else if (decoded.decodedUrl && isPlayUrlsInsideEnabled() && typeof window.__openInAppUrlPlayer === 'function') {
            window.__openInAppUrlPlayer(decoded.decodedUrl);
        }
    }

    // Initialize App
    init();

    function init() {
        setupAuthHandlers();
        setupEventListeners();
        syncSiteSettingsAndAccess();
        updateStudentHeaderUI();
        renderCourses();

        if (window.UseasStore && typeof window.UseasStore.ready === 'function') {
            Promise.race([
                window.UseasStore.ready(),
                new Promise(resolve => setTimeout(resolve, 2500))
            ]).then(() => {
                syncAbhyasLoginVisibility();
                syncSiteSettingsAndAccess();
                updateStudentHeaderUI();
                renderCourses();
                handleIncomingAbhyasUrlParam();
            });
        }

        window.addEventListener('courses-updated', () => renderCourses());
        window.addEventListener('focus', () => {
            renderCourses();
        });
        window.addEventListener('resize', () => {
            syncSiteSettingsAndAccess();
        }, { passive: true });
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden) {
                renderCourses();
            }
        });
        window.addEventListener('student-auth-changed', () => {
            updateStudentHeaderUI();
            renderCourses();
        });
        window.addEventListener('registrations-updated', () => {
            renderCourses();
        });
        window.addEventListener('session-revoked', () => {
            closePlayerModal();
            updateStudentHeaderUI();
            renderCourses();
            showToast('Your session was signed out by the Superadmin Portal.', 'warning');
        });
        window.addEventListener('progress-updated', () => {
            renderCourses();
            if (activeCourse && window.UseasStore) {
                const progress = window.UseasStore.getCourseProgress(activeCourse.id);
                updatePlayerProgressUI(progress);
                renderLessonsPlaylist();
            }
        });

        window.addEventListener('beforeunload', () => {
            if (activeCourse && activeLesson && (activeLesson.type || 'video') === 'video' && window.UseasStore) {
                try {
                    const curr = getYTCurrentTime() || 0;
                    if (curr > 1) {
                        window.UseasStore.saveLessonTimestamp(activeCourse.id, activeLesson.id, curr, true);
                    }
                } catch (e) {}
            }
        });
    }

    function resetVideoIframeElement(displayMode = 'block', tagType = 'div') {
        ytPlayerReady = false;
        if (ytPlayer) {
            try {
                if (typeof ytPlayer.stopVideo === 'function') ytPlayer.stopVideo();
            } catch (e) {}
            try {
                if (typeof ytPlayer.destroy === 'function') ytPlayer.destroy();
            } catch (e) {}
            ytPlayer = null;
        }
        const wrap = document.getElementById('videoWrapper');
        const oldFrame = getYoutubeIframe();
        if (!wrap) return null;

        const freshEl = document.createElement(tagType === 'iframe' ? 'iframe' : 'div');
        freshEl.id = 'youtubeIframe';
        if (tagType === 'iframe') {
            freshEl.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
            freshEl.setAttribute('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen');
            freshEl.setAttribute('allowfullscreen', '');
        }
        freshEl.style.display = displayMode;

        if (oldFrame && oldFrame.parentNode === wrap) {
            wrap.replaceChild(freshEl, oldFrame);
        } else {
            wrap.insertBefore(freshEl, wrap.firstChild);
        }
        return freshEl;
    }

    // YouTube IFrame API Handlers
    const prevYtReadyHandler = typeof window.onYouTubeIframeAPIReady === 'function' ? window.onYouTubeIframeAPIReady : null;
    window.onYouTubeIframeAPIReady = function() {
        if (prevYtReadyHandler) {
            try { prevYtReadyHandler(); } catch (e) {}
        }
        if (activeCourse && activeLesson && (activeLesson.type || 'video') === 'video' && activeVideoSource === 'youtube' && currentVideoId) {
            if (!ytPlayer) {
                initYTPlayer(currentVideoId);
            }
        }
    };

    function retryYouTubeWithStandardHost() {
        if (activeVideoSource !== 'youtube' || ytHostFallbackUsed || !currentVideoId) {
            return false;
        }
        ytHostFallbackUsed = true;
        ytCurrentHost = 'https://www.youtube.com';
        hasPlayerError = false;
        ytPlayerReady = false;
        if (ytPlayer) {
            try { if (typeof ytPlayer.destroy === 'function') ytPlayer.destroy(); } catch (e) {}
            ytPlayer = null;
        }
        initYTPlayer(currentVideoId);
        return true;
    }

    function loadYouTubeDirectIframeFallback(videoId, autoplayFlag = 1) {
        if (!videoId) return;
        directFallbackMsgReceived = false;
        const isHttp = (window.location.protocol === 'http:' || window.location.protocol === 'https:') && window.location.origin && window.location.origin !== 'null';
        const iframe = resetVideoIframeElement('block', 'iframe');
        if (!iframe) return;
        const startParam = pendingResumeTimestamp > 2 ? `&start=${Math.floor(pendingResumeTimestamp)}` : '';
        const originParam = isHttp ? `&origin=${encodeURIComponent(window.location.origin)}` : '';
        const muteParam = isMuted ? '&mute=1' : '&mute=0';
        const hostBase = ytCurrentHost || 'https://www.youtube-nocookie.com';
        iframe.addEventListener('load', () => {
            let pings = 0;
            const pingInterval = setInterval(() => {
                pings += 1;
                if (directFallbackMsgReceived || pings > 8 || !iframe.contentWindow) {
                    clearInterval(pingInterval);
                    return;
                }
                try {
                    iframe.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), '*');
                } catch (e) {
                    clearInterval(pingInterval);
                }
            }, 350);
            if (!isMuted) {
                setTimeout(() => ensureAudioUnmuted(), 250);
                setTimeout(() => ensureAudioUnmuted(), 900);
            }
            if (autoplayFlag === 1) {
                setTimeout(() => {
                    if (userPlayRequested && !directFallbackMsgReceived && activeVideoSource === 'youtube' && !hasPlayerError) {
                        isCurrentlyPlaying = true;
                        userPlayRequested = false;
                        ensureAudioUnmuted();
                        updatePlayPauseUI(true);
                        updatePausedMask(true);
                    }
                }, 1000);
            }
        }, { once: true });
        iframe.src = `${hostBase}/embed/${videoId}?autoplay=${autoplayFlag}&enablejsapi=1&widgetid=1&controls=0&rel=0&modestbranding=1&showinfo=0&disablekb=1&iv_load_policy=3&cc_load_policy=0&playsinline=1&fs=0${startParam}${originParam}${muteParam}`;
    }

    function initYTPlayer(videoId = '') {
        try {
            if (ytApiFallbackTimer) {
                clearInterval(ytApiFallbackTimer);
                clearTimeout(ytApiFallbackTimer);
                ytApiFallbackTimer = null;
            }
            if (ytInitTimeoutTimer) {
                clearTimeout(ytInitTimeoutTimer);
                ytInitTimeoutTimer = null;
            }
            if (!videoId) {
                onPlayerError({ data: 'invalid_video_id' });
                return;
            }
            const isHttp = (window.location.protocol === 'http:' || window.location.protocol === 'https:') && window.location.origin && window.location.origin !== 'null';
            if (typeof YT !== 'undefined' && YT.Player) {
                if (ytPlayer && ytPlayerReady && ytPlayerActiveHost === ytCurrentHost && typeof ytPlayer.loadVideoById === 'function') {
                    if (pendingResumeTimestamp > 2) {
                        ytPlayer.loadVideoById({ videoId: videoId, startSeconds: Math.floor(pendingResumeTimestamp) });
                        pendingResumeTimestamp = 0;
                    } else if (userPlayRequested || isCurrentlyPlaying) {
                        ytPlayer.loadVideoById(videoId);
                    } else if (typeof ytPlayer.cueVideoById === 'function') {
                        ytPlayer.cueVideoById(videoId);
                    } else {
                        ytPlayer.loadVideoById(videoId);
                    }
                    if (!isMuted) {
                        ensureAudioUnmuted();
                        scheduleAudioUnmuteChecks();
                    }
                    return;
                }
                // Mount onto a fresh <div> so YouTube's YT.Player creates the <iframe> cleanly
                resetVideoIframeElement('block', 'div');
                ytPlayerReady = false;
                ytPlayerActiveHost = ytCurrentHost;
                ytPlayer = new YT.Player('youtubeIframe', {
                    host: ytCurrentHost,
                    width: '100%',
                    height: '100%',
                    videoId: videoId,
                    playerVars: {
                        'autoplay': (userPlayRequested || isCurrentlyPlaying) ? 1 : 0,
                        'mute': isMuted ? 1 : 0,
                        'controls': 0,
                        'rel': 0,
                        'modestbranding': 1,
                        'showinfo': 0,
                        'disablekb': 1,
                        'iv_load_policy': 3,
                        'cc_load_policy': 0,
                        'playsinline': 1,
                        'fs': 0,
                        'enablejsapi': 1,
                        ...(isHttp ? { 'origin': window.location.origin } : {})
                    },
                    events: {
                        'onReady': (ev) => {
                            if (ytInitTimeoutTimer) {
                                clearTimeout(ytInitTimeoutTimer);
                                ytInitTimeoutTimer = null;
                            }
                            ytPlayerReady = true;
                            try {
                                ev.target.unloadModule('captions');
                                ev.target.unloadModule('cc');
                            } catch (e) {}
                            try {
                                if (!isMuted) {
                                    if (typeof ev.target.unMute === 'function') ev.target.unMute();
                                    if (typeof ev.target.setVolume === 'function') ev.target.setVolume((currentVolume > 0 ? currentVolume : 1) * 100);
                                } else if (typeof ev.target.mute === 'function') {
                                    ev.target.mute();
                                }
                                if (pendingResumeTimestamp > 2) {
                                    maxWatchedTime = Math.max(maxWatchedTime, pendingResumeTimestamp);
                                    lastSeekAtMs = Date.now();
                                    ev.target.seekTo(Math.floor(pendingResumeTimestamp), true);
                                    pendingResumeTimestamp = 0;
                                }
                                if (userPlayRequested || isCurrentlyPlaying) {
                                    ev.target.playVideo();
                                    schedulePlayWatchdog(2400);
                                }
                            } catch (e) {}
                        },
                        'onStateChange': onPlayerStateChange,
                        'onError': onPlayerError
                    }
                });

                // If nocookie host hangs without firing onReady, fall back cleanly to standard youtube.com host
                ytInitTimeoutTimer = setTimeout(() => {
                    ytInitTimeoutTimer = null;
                    if (!ytPlayerReady && activeVideoSource === 'youtube' && !hasPlayerError && currentVideoId === videoId) {
                        if (!retryYouTubeWithStandardHost()) {
                            loadYouTubeDirectIframeFallback(videoId, (userPlayRequested || isCurrentlyPlaying) ? 1 : 0);
                        }
                    }
                }, 4500);
            } else {
                loadYouTubeDirectIframeFallback(videoId, (userPlayRequested || isCurrentlyPlaying) ? 1 : 0);
                // Poll briefly in case YT IFrame API finishes loading right after lesson opens
                let apiChecks = 0;
                ytApiFallbackTimer = setInterval(() => {
                    apiChecks += 1;
                    if (typeof YT !== 'undefined' && YT.Player) {
                        clearInterval(ytApiFallbackTimer);
                        ytApiFallbackTimer = null;
                        if (activeCourse && activeLesson && (activeLesson.type || 'video') === 'video' && activeVideoSource === 'youtube' && currentVideoId && !ytPlayer && !isCurrentlyPlaying) {
                            initYTPlayer(currentVideoId);
                        }
                    } else if (apiChecks >= 20) {
                        clearInterval(ytApiFallbackTimer);
                        ytApiFallbackTimer = null;
                    }
                }, 300);
            }
        } catch (e) {
            console.log('Video player init notice:', e);
            if (videoId) {
                loadYouTubeDirectIframeFallback(videoId, (userPlayRequested || isCurrentlyPlaying) ? 1 : 0);
            }
        }
    }

    function onPlayerError(event) {
        const errCode = event ? event.data : 'unknown';
        console.warn('Video player notice/error code:', errCode);
        if (activeVideoSource === 'youtube' && errCode !== 'invalid_video_id' && retryYouTubeWithStandardHost()) {
            return;
        }
        clearPlayWatchdog();
        userPlayRequested = false;
        isCurrentlyPlaying = false;
        hasPlayerError = true;
        setYtPassthrough(false);
        hideProctorGate();
        updatePausedMask(false);
        updateCornerLogoShield();
        const fallbackCard = document.getElementById('restrictedFallbackCard');
        const bigCenterBtn = document.getElementById('bigCenterPlayBtn');
        const controlsBar = document.getElementById('customVideoControlsBar');
        const watchBtn = document.getElementById('watchOnYtBtn');
        const restrictedTitle = fallbackCard ? fallbackCard.querySelector('.restricted-title') : null;
        const restrictedDesc = fallbackCard ? fallbackCard.querySelector('.restricted-desc') : null;

        if (activeVideoSource === 'direct') {
            if (restrictedTitle) restrictedTitle.textContent = 'Direct Video Stream Unavailable';
            if (restrictedDesc) restrictedDesc.textContent = 'Could not load this MP4/WebM video URL. Verify the file URL is publicly accessible.';
            if (watchBtn && activeLesson && activeLesson.videoUrl) {
                watchBtn.style.display = '';
                watchBtn.href = activeLesson.videoUrl;
            }
        } else if (activeVideoSource === 'embed') {
            if (restrictedTitle) restrictedTitle.textContent = 'Embedded URL Cannot Load Inside Frame';
            if (restrictedDesc) restrictedDesc.textContent = 'This site restricts iframe embedding. Open it directly in a new tab using the button below.';
            if (watchBtn && activeLesson && activeLesson.videoUrl) {
                watchBtn.style.display = '';
                watchBtn.href = activeLesson.videoUrl;
            }
        } else if (errCode === 'invalid_video_id') {
            if (restrictedTitle) restrictedTitle.textContent = 'Invalid or Missing Video URL';
            if (restrictedDesc) restrictedDesc.textContent = 'Please update this lesson with a valid video or web URL in the Admin Panel.';
            if (watchBtn) watchBtn.style.display = 'none';
        } else {
            if (restrictedTitle) restrictedTitle.textContent = 'Video Embedding Restricted by Owner';
            if (restrictedDesc) restrictedDesc.textContent = 'This course video cannot play inside embedded frames due to owner settings.';
            if (watchBtn && currentVideoId) {
                watchBtn.style.display = '';
                watchBtn.href = activeVideoSource === 'vimeo'
                    ? `https://vimeo.com/${currentVideoId}`
                    : `https://www.youtube.com/watch?v=${currentVideoId}`;
            }
        }

        if (fallbackCard) fallbackCard.style.display = 'flex';
        if (bigCenterBtn) bigCenterBtn.style.display = 'none';
        if (controlsBar) controlsBar.style.display = 'none';
    }

    function handleVideoEndedVerification() {
        if (!activeCourse || !activeLesson || !window.UseasStore) return;
        const dur = getYTDuration();
        const requiredWatch = dur > 0 ? dur * 0.90 : 0;

        if (isForwardAllowed() || isLessonVideoCompleted || dur <= 0 || actualWatchedSeconds >= requiredWatch) {
            isLessonVideoCompleted = true;
            const newProgress = window.UseasStore.toggleLessonComplete(activeCourse.id, activeLesson.id, true);
            updatePlayerProgressUI(newProgress);
            renderLessonsPlaylist();
            renderCourses();
            updateNextBtnLockState();
            updateVideoAnalysisUI(dur, dur);
            showToast('🎉 Video completed! Next lesson unlocked.', 'success');
        } else {
            const rewindTo = Math.max(0, Math.min(maxWatchedTime, actualWatchedSeconds));
            maxWatchedTime = rewindTo;
            latestYtCurrentTime = rewindTo;
            lastSeekAtMs = Date.now();
            sendYTCommand('seekTo', [rewindTo, true]);
            sendYTCommand('pauseVideo');
            updateVideoAnalysisUI(rewindTo, dur);
            showProctorGate(
                'incomplete',
                'Full Video Watch Required',
                `Video length is ${formatTime(dur)}, but you watched only ${formatTime(actualWatchedSeconds)}. Next video stays locked until you watch the full video without skipping.`,
                'Continue Watching'
            );
            showToast('🔒 Incomplete watch time! Next video remains locked.', 'warning');
        }
    }

    function onPlayerStateChange(event) {
        if (event && typeof event.data === 'number') {
            latestYtPlayerState = event.data;
            if (event.data === 1) {
                if (proctorGateActive) {
                    sendYTCommand('pauseVideo');
                    updatePausedMask(false, 'Video Paused');
                    return;
                }
                if (detectAndAutoSkipYouTubeAds()) {
                    return;
                }
                clearPlayWatchdog();
                userPlayRequested = false;
                isCurrentlyPlaying = true;
                lastWatchTickMs = Date.now();
                ensureAudioUnmuted();
                scheduleAudioUnmuteChecks();
                updatePlayPauseUI(true);
                updatePausedMask(true);
                triggerTopBarShield(5000);
                handleMouseMoveControls();
                try {
                    if (ytPlayer && typeof ytPlayer.unloadModule === 'function') {
                        ytPlayer.unloadModule('captions');
                        ytPlayer.unloadModule('cc');
                    }
                } catch (e) {}
            } else if (event.data === 3) {
                if (!isCurrentlyPlaying || isYouTubeAdPlaying) {
                    updatePausedMask(false, 'Loading Lesson Video...');
                }
                triggerTopBarShield(5000);
            } else if (event.data === 2 || event.data === 0) {
                if (event.data === 0 && isYouTubeAdPlaying) {
                    detectAndAutoSkipYouTubeAds();
                    return;
                }
                clearPlayWatchdog();
                userPlayRequested = false;
                isCurrentlyPlaying = false;
                updatePlayPauseUI(false);
                updatePausedMask(false, event.data === 0 ? 'Lesson Completed' : (isYouTubeAdPlaying ? 'Loading Lesson Video...' : 'Video Paused'));
                const controlsBar = document.getElementById('customVideoControlsBar');
                if (controlsBar) controlsBar.classList.remove('controls-hidden');
                if (event.data === 0) {
                    sendYTCommand('stopVideo');
                } else if (!isYouTubeAdPlaying && activeCourse && activeLesson && window.UseasStore) {
                    try {
                        const curr = getYTCurrentTime() || 0;
                        if (curr > 1) window.UseasStore.saveLessonTimestamp(activeCourse.id, activeLesson.id, curr, true);
                    } catch (e) {}
                }
            } else if ((event.data === -1 || event.data === 5) && !userPlayRequested) {
                isCurrentlyPlaying = false;
                updatePlayPauseUI(false);
                updatePausedMask(false, 'Click Play to Start Lesson');
                const controlsBar = document.getElementById('customVideoControlsBar');
                if (controlsBar) controlsBar.classList.remove('controls-hidden');
            }
        }

        if (event && (event.data === 1 || event.data === 3) && pendingResumeTimestamp > 2 && !isYouTubeAdPlaying) {
            const resumeTime = pendingResumeTimestamp;
            pendingResumeTimestamp = 0;
            maxWatchedTime = Math.max(maxWatchedTime, resumeTime);
            lastSeekAtMs = Date.now();
            if (ytPlayer && typeof ytPlayer.seekTo === 'function') {
                ytPlayer.seekTo(resumeTime, true);
            }
            const dur = (ytPlayer && typeof ytPlayer.getDuration === 'function') ? (ytPlayer.getDuration() || 0) : 0;
            const pct = dur > 0 ? Math.round((resumeTime / dur) * 100) : 0;
            showToast(`▶ Resumed playback from ${formatTime(resumeTime)}${pct > 0 ? ` (${pct}%)` : ''}`, 'info');
        }

        if (event && event.data === 0 && !isYouTubeAdPlaying) {
            handleVideoEndedVerification();
        }
    }

    function setupEventListeners() {
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                searchQuery = e.target.value.toLowerCase();
                renderCourses();
            });
        }

        if (categoryContainer) {
            categoryContainer.addEventListener('click', (e) => {
                const target = e.target.closest('.tag-btn');
                if (!target) return;

                document.querySelectorAll('.tag-btn').forEach(btn => btn.classList.remove('active'));
                target.classList.add('active');
                activeCategory = target.getAttribute('data-category');
                renderCourses();
            });
        }

        if (closeModalBtn) {
            closeModalBtn.addEventListener('click', closePlayerModal);
        }

        if (playerModal) {
            playerModal.addEventListener('click', (e) => {
                if (e.target === playerModal) {
                    closePlayerModal();
                }
            });
        }

        if (videoClickOverlay) {
            videoClickOverlay.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                togglePlayPause();
            });
            videoClickOverlay.addEventListener('dblclick', (e) => {
                e.preventDefault();
                e.stopPropagation();
                toggleFullscreen();
            });
        }

        const bigCenterPlayBtn = document.getElementById('bigCenterPlayBtn');
        if (bigCenterPlayBtn) {
            bigCenterPlayBtn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                togglePlayPause();
            });
        }

        if (prevLessonBtn) {
            prevLessonBtn.addEventListener('click', () => navigateLesson(-1));
        }
        if (nextLessonBtn) {
            nextLessonBtn.addEventListener('click', () => navigateLesson(1));
        }

        const customPlayPauseBtn = document.getElementById('customPlayPauseBtn');
        const customRewind10Btn = document.getElementById('customRewind10Btn');
        const customScrubSlider = document.getElementById('customScrubSlider');

        if (customPlayPauseBtn) customPlayPauseBtn.addEventListener('click', () => togglePlayPause());
        if (customRewind10Btn) customRewind10Btn.addEventListener('click', () => rewind10Seconds());

        // In-App Smooth URL Player Modal (for Admin/Abhyas configured link playback)
        const inAppUrlModal = document.getElementById('inAppUrlModal');
        const closeInAppUrlModalBtn = document.getElementById('closeInAppUrlModalBtn');
        const inAppUrlForm = document.getElementById('inAppUrlForm');
        const inAppUrlInput = document.getElementById('inAppUrlInput');
        const inAppUrlVideo = document.getElementById('inAppUrlVideo');
        const inAppUrlIframe = document.getElementById('inAppUrlIframe');
        const inAppUrlEmptyHint = document.getElementById('inAppUrlEmptyHint');
        const inAppUrlExternalLink = document.getElementById('inAppUrlExternalLink');

        const playInAppUrl = (rawUrl) => {
            const cleanUrl = String(rawUrl || '').trim();
            if (!cleanUrl || !window.UseasStore) return;
            const parsed = window.UseasStore.parseVideoInput(cleanUrl);
            if (!parsed || !parsed.source) {
                showToast('Please enter a valid video or website URL.', 'warning');
                return;
            }
            if (inAppUrlInput) inAppUrlInput.value = cleanUrl;
            if (inAppUrlEmptyHint) inAppUrlEmptyHint.style.display = 'none';
            if (inAppUrlExternalLink) {
                inAppUrlExternalLink.href = parsed.rawUrl || parsed.videoUrl || cleanUrl;
                inAppUrlExternalLink.style.display = 'inline-flex';
            }
            if (parsed.source === 'direct') {
                if (inAppUrlIframe) {
                    inAppUrlIframe.src = '';
                    inAppUrlIframe.style.display = 'none';
                }
                if (inAppUrlVideo) {
                    inAppUrlVideo.muted = false;
                    inAppUrlVideo.volume = 1;
                    inAppUrlVideo.src = parsed.videoUrl;
                    inAppUrlVideo.style.display = 'block';
                    const p = inAppUrlVideo.play();
                    if (p && typeof p.catch === 'function') p.catch(() => {});
                }
            } else {
                if (inAppUrlVideo) {
                    inAppUrlVideo.pause();
                    inAppUrlVideo.removeAttribute('src');
                    inAppUrlVideo.style.display = 'none';
                }
                if (inAppUrlIframe) {
                    let frameSrc = parsed.videoUrl;
                    if (parsed.source === 'youtube' && parsed.videoId) {
                        frameSrc = `https://www.youtube-nocookie.com/embed/${parsed.videoId}?autoplay=1&mute=0&rel=0&modestbranding=1&playsinline=1`;
                    } else if (parsed.source === 'vimeo' && parsed.videoId) {
                        frameSrc = `https://player.vimeo.com/video/${parsed.videoId}?autoplay=1&muted=0&dnt=1&title=0&byline=0&portrait=0`;
                    }
                    inAppUrlIframe.src = frameSrc;
                    inAppUrlIframe.style.display = 'block';
                }
            }
        };

        const openInAppUrlModal = (initialUrl = '') => {
            if (!inAppUrlModal) return;
            inAppUrlModal.classList.add('active');
            syncBodyScrollLock();
            if (initialUrl) {
                playInAppUrl(initialUrl);
            } else if (inAppUrlInput) {
                setTimeout(() => inAppUrlInput.focus(), 80);
            }
        };

        const closeInAppUrlModal = () => {
            if (!inAppUrlModal) return;
            inAppUrlModal.classList.remove('active');
            if (inAppUrlVideo) {
                inAppUrlVideo.pause();
                inAppUrlVideo.removeAttribute('src');
                inAppUrlVideo.style.display = 'none';
            }
            if (inAppUrlIframe) {
                inAppUrlIframe.src = '';
                inAppUrlIframe.style.display = 'none';
            }
            if (inAppUrlEmptyHint) inAppUrlEmptyHint.style.display = '';
            if (inAppUrlExternalLink) inAppUrlExternalLink.style.display = 'none';
            syncBodyScrollLock();
        };

        if (closeInAppUrlModalBtn) closeInAppUrlModalBtn.addEventListener('click', closeInAppUrlModal);
        if (inAppUrlModal) {
            inAppUrlModal.addEventListener('click', (e) => {
                if (e.target === inAppUrlModal) closeInAppUrlModal();
            });
        }
        if (inAppUrlForm) {
            inAppUrlForm.addEventListener('submit', (e) => {
                e.preventDefault();
                playInAppUrl(inAppUrlInput ? inAppUrlInput.value : '');
            });
        }
        window.__openInAppUrlPlayer = openInAppUrlModal;
        window.__closeInAppUrlPlayer = closeInAppUrlModal;

        const proctorGateActionBtn = document.getElementById('proctorGateActionBtn');
        if (proctorGateActionBtn) {
            proctorGateActionBtn.addEventListener('click', () => {
                unlockBrowserAudio();
                hideProctorGate();
                lastPlayClickMs = Date.now();
                lastWatchTickMs = Date.now();
                userPlayRequested = true;
                isCurrentlyPlaying = true;
                ensureAudioUnmuted();
                sendYTCommand('playVideo');
                scheduleAudioUnmuteChecks();
                updatePlayPauseUI(true);
                if (activeVideoSource === 'youtube' && getYTPlayerState() !== 1) {
                    updatePausedMask(false, 'Resuming Lesson Video...');
                    schedulePlayWatchdog(2400);
                } else {
                    updatePausedMask(true);
                }
            });
        }

        const customMuteBtn = document.getElementById('customMuteBtn');
        const customVolumeSlider = document.getElementById('customVolumeSlider');

        if (nativeCourseVideo) {
            nativeCourseVideo.addEventListener('loadedmetadata', () => {
                if (activeVideoSource !== 'direct') return;
                if (nativeCourseVideo.duration && isFinite(nativeCourseVideo.duration)) {
                    latestYtDuration = nativeCourseVideo.duration;
                }
                if (pendingResumeTimestamp > 2) {
                    const target = pendingResumeTimestamp;
                    pendingResumeTimestamp = 0;
                    nativeCourseVideo.currentTime = target;
                    latestYtCurrentTime = target;
                }
            });
            nativeCourseVideo.addEventListener('play', () => {
                if (activeVideoSource !== 'direct') return;
                if (proctorGateActive) {
                    nativeCourseVideo.pause();
                    return;
                }
                latestYtPlayerState = 1;
                isCurrentlyPlaying = true;
                lastWatchTickMs = Date.now();
                ensureAudioUnmuted();
                updatePlayPauseUI(true);
                updatePausedMask(true);
            });
            nativeCourseVideo.addEventListener('pause', () => {
                if (activeVideoSource !== 'direct') return;
                if (!nativeCourseVideo.ended) {
                    latestYtPlayerState = 2;
                    isCurrentlyPlaying = false;
                    updatePlayPauseUI(false);
                    updatePausedMask(false, 'Video Paused');
                    if (activeCourse && activeLesson && window.UseasStore) {
                        try {
                            const curr = nativeCourseVideo.currentTime || 0;
                            if (curr > 1) window.UseasStore.saveLessonTimestamp(activeCourse.id, activeLesson.id, curr, true);
                        } catch (e) {}
                    }
                }
            });
            nativeCourseVideo.addEventListener('waiting', () => {
                if (activeVideoSource !== 'direct') return;
                updatePausedMask(false, 'Loading Lesson Video...');
            });
            nativeCourseVideo.addEventListener('playing', () => {
                if (activeVideoSource !== 'direct') return;
                latestYtPlayerState = 1;
                isCurrentlyPlaying = true;
                lastWatchTickMs = Date.now();
                ensureAudioUnmuted();
                updatePlayPauseUI(true);
                updatePausedMask(true);
            });
            nativeCourseVideo.addEventListener('timeupdate', () => {
                if (activeVideoSource !== 'direct') return;
                latestYtCurrentTime = nativeCourseVideo.currentTime || 0;
                if (nativeCourseVideo.duration && isFinite(nativeCourseVideo.duration)) {
                    latestYtDuration = nativeCourseVideo.duration;
                }
            });
            nativeCourseVideo.addEventListener('ended', () => {
                if (activeVideoSource !== 'direct') return;
                latestYtPlayerState = 0;
                isCurrentlyPlaying = false;
                updatePlayPauseUI(false);
                updatePausedMask(false, 'Lesson Completed');
                handleVideoEndedVerification();
            });
            nativeCourseVideo.addEventListener('error', () => {
                if (activeVideoSource !== 'direct') return;
                onPlayerError({ data: 'direct_video_error' });
            });
        }

        if (customMuteBtn) customMuteBtn.addEventListener('click', () => toggleMute());
        if (customVolumeSlider) {
            customVolumeSlider.addEventListener('input', (e) => {
                handleVolumeChange(parseFloat(e.target.value));
            });
        }

        const toggleNotesBtn = document.getElementById('toggleNotesBtn');
        const lessonNotesInput = document.getElementById('lessonNotesInput');
        const saveLessonNotesBtn = document.getElementById('saveLessonNotesBtn');
        const insertNoteTimestampBtn = document.getElementById('insertNoteTimestampBtn');
        const downloadLessonNotesBtn = document.getElementById('downloadLessonNotesBtn');
        const notesSaveStatus = document.getElementById('notesSaveStatus');

        const persistCurrentLessonNotes = (showToastMsg = false) => {
            if (!activeCourse || !activeLesson || !window.UseasStore || !lessonNotesInput) return;
            window.UseasStore.saveLessonNotes(activeCourse.id, activeLesson.id, lessonNotesInput.value);
            if (notesSaveStatus) {
                notesSaveStatus.textContent = 'Saved';
                notesSaveStatus.classList.remove('saving');
            }
            if (showToastMsg) showToast('📝 Lesson notes saved!', 'success');
        };

        if (lessonNotesInput) {
            lessonNotesInput.addEventListener('input', () => {
                if (notesSaveStatus) {
                    notesSaveStatus.textContent = 'Saving...';
                    notesSaveStatus.classList.add('saving');
                }
                if (notesSaveTimeout) clearTimeout(notesSaveTimeout);
                notesSaveTimeout = setTimeout(() => persistCurrentLessonNotes(false), 400);
            });
        }

        if (saveLessonNotesBtn) {
            saveLessonNotesBtn.addEventListener('click', () => persistCurrentLessonNotes(true));
        }

        if (insertNoteTimestampBtn && lessonNotesInput) {
            insertNoteTimestampBtn.addEventListener('click', () => {
                const stamp = `[${formatTime(getYTCurrentTime())}] `;
                const start = lessonNotesInput.selectionStart || lessonNotesInput.value.length;
                const val = lessonNotesInput.value;
                const prefix = (start > 0 && val[start - 1] !== '\n') ? '\n' : '';
                lessonNotesInput.value = val.slice(0, start) + prefix + stamp + val.slice(start);
                lessonNotesInput.focus();
                persistCurrentLessonNotes(false);
            });
        }

        if (downloadLessonNotesBtn && lessonNotesInput) {
            downloadLessonNotesBtn.addEventListener('click', () => {
                const text = lessonNotesInput.value.trim();
                if (!text) {
                    showToast('📝 Write some notes first before downloading.', 'info');
                    return;
                }
                const title = (activeLesson && activeLesson.title) ? activeLesson.title.replace(/[^a-z0-9]+/gi, '_') : 'lesson_notes';
                const header = `${activeCourse ? activeCourse.title : 'Course'} — ${activeLesson ? activeLesson.title : 'Lesson'}\n${'='.repeat(40)}\n\n`;
                const blob = new Blob([header + text], { type: 'text/plain;charset=utf-8' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `${title}_notes.txt`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
                showToast('⬇️ Notes downloaded!', 'success');
            });
        }

        const inlineOpenNotesBtn = document.getElementById('inlineOpenNotesBtn');
        const focusAndScrollToNotes = () => {
            if (activeLesson && activeLesson.type === 'test') {
                showToast('📝 Lesson notes are available on video and reading steps.', 'info');
                return;
            }
            const container = document.getElementById('videoContainer');
            if (document.fullscreenElement || (container && container.classList.contains('is-fullscreen'))) {
                toggleFullscreen();
            }
            const notesCard = document.getElementById('lessonNotesCard');
            const playerMainEl = playerModal ? playerModal.querySelector('.player-main') : null;
            const playerModalInner = playerModal ? playerModal.querySelector('.player-modal') : null;
            if (notesCard) {
                notesCard.style.display = 'flex';
                notesCard.classList.remove('notes-highlight');
                void notesCard.offsetWidth;
                notesCard.classList.add('notes-highlight');
                setTimeout(() => notesCard.classList.remove('notes-highlight'), 1600);

                if (window.innerWidth > 992 && playerMainEl && playerMainEl.scrollHeight > playerMainEl.clientHeight) {
                    const targetTop = Math.max(0, notesCard.offsetTop - 88);
                    playerMainEl.scrollTo({ top: targetTop, behavior: 'smooth' });
                } else if (playerModalInner && playerModalInner.scrollHeight > playerModalInner.clientHeight) {
                    const targetTop = Math.max(0, notesCard.offsetTop - 76);
                    playerModalInner.scrollTo({ top: targetTop, behavior: 'smooth' });
                } else {
                    notesCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
            }
            if (lessonNotesInput) {
                setTimeout(() => {
                    try {
                        lessonNotesInput.focus({ preventScroll: true });
                    } catch (e) {
                        lessonNotesInput.focus();
                    }
                }, 220);
            }
        };

        if (toggleNotesBtn) {
            toggleNotesBtn.addEventListener('click', focusAndScrollToNotes);
        }
        if (inlineOpenNotesBtn) {
            inlineOpenNotesBtn.addEventListener('click', focusAndScrollToNotes);
        }

        if (lessonsList) {
            lessonsList.addEventListener('click', (e) => {
                const loadMoreBtn = e.target.closest('#playlistLoadMoreBtn');
                if (loadMoreBtn) {
                    playlistRenderLimit += PLAYLIST_CHUNK_SIZE;
                    renderLessonsPlaylist(true);
                    return;
                }

                const item = e.target.closest('.lesson-item');
                if (!item || !activeCourse || !window.UseasStore) return;
                const lessonId = item.getAttribute('data-lesson-id');
                if (!lessonId) return;

                const index = activeCourse.lessons.findIndex(l => l.id === lessonId);
                if (index < 0) return;

                const progress = window.UseasStore.getCourseProgress(activeCourse.id);
                const completedSet = new Set(progress.completedLessons || []);
                const isUnlocked = (index === 0) || completedSet.has(activeCourse.lessons[index - 1].id);

                if (!isUnlocked) {
                    showToast('🔒 Step Locked! Complete the previous lesson or test first.', 'info');
                    return;
                }
                loadLesson(lessonId);
                renderLessonsPlaylist(true);
            });

            lessonsList.addEventListener('scroll', () => {
                if (!activeCourse || !activeCourse.lessons) return;
                if (lessonsList.scrollTop + lessonsList.clientHeight >= lessonsList.scrollHeight - 160) {
                    const totalMatching = getFilteredCourseLessons().length;
                    if (playlistRenderLimit < totalMatching) {
                        playlistRenderLimit += PLAYLIST_CHUNK_SIZE;
                        renderLessonsPlaylist(true);
                    }
                }
            }, { passive: true });
        }

        if (fullscreenBtn) {
            fullscreenBtn.addEventListener('click', () => toggleFullscreen());
        }

        if (videoWrapper) {
            videoWrapper.addEventListener('mousemove', () => handleMouseMoveControls());
            videoWrapper.addEventListener('mouseleave', () => {
                if (isCurrentlyPlaying) {
                    const controlsBar = document.getElementById('customVideoControlsBar');
                    if (controlsBar) controlsBar.classList.add('controls-hidden');
                }
            });
        }

        if (customScrubSlider) {
            customScrubSlider.addEventListener('mousedown', () => { isScrubbing = true; });
            customScrubSlider.addEventListener('touchstart', () => { isScrubbing = true; }, { passive: true });

            customScrubSlider.addEventListener('keydown', (e) => {
                if (['ArrowRight', 'ArrowUp', 'PageUp', 'End'].includes(e.key) && !isForwardAllowed() && !isLessonVideoCompleted) {
                    e.preventDefault();
                    e.stopPropagation();
                    blockSkipAttempt(getYTDuration());
                }
            });

            customScrubSlider.addEventListener('input', (e) => {
                const pct = parseFloat(e.target.value);
                const dur = getYTDuration();
                if (dur > 0) {
                    const targetSec = (pct / 100) * dur;
                    if (!isForwardAllowed() && !isLessonVideoCompleted && targetSec > maxWatchedTime + 0.5) {
                        blockSkipAttempt(dur);
                        return;
                    }

                    const fill = document.getElementById('customScrubFill');
                    if (fill) fill.style.width = `${pct}%`;

                    const timeDisplay = document.getElementById('customTimeDisplay');
                    if (timeDisplay) {
                        timeDisplay.textContent = `${formatTime(targetSec)} / ${formatTime(dur)}`;
                    }
                }
            });

            const commitSeek = () => {
                if (!isScrubbing) return;
                isScrubbing = false;
                const dur = getYTDuration();
                if (dur > 0) {
                    const pct = parseFloat(customScrubSlider.value);
                    const targetSec = (pct / 100) * dur;

                    if (!isForwardAllowed() && !isLessonVideoCompleted && targetSec > maxWatchedTime + 0.5) {
                        blockSkipAttempt(dur);
                    } else {
                        latestYtCurrentTime = targetSec;
                        if (isForwardAllowed()) {
                            maxWatchedTime = Math.max(maxWatchedTime, targetSec);
                        }
                        lastSeekAtMs = Date.now();
                        triggerTopBarShield(4200);
                        sendYTCommand('seekTo', [targetSec, true]);
                    }
                }
            };

            customScrubSlider.addEventListener('mouseup', commitSeek);
            customScrubSlider.addEventListener('touchend', commitSeek);
            customScrubSlider.addEventListener('change', commitSeek);
        }

        // Route external URLs inside in-app player when Play Any URL Inside Portal is enabled
        document.addEventListener('click', (e) => {
            if (!isPlayUrlsInsideEnabled()) return;
            const anchor = e.target && e.target.closest ? e.target.closest('a') : null;
            if (!anchor) return;
            if (anchor.id === 'watchOnYtBtn' || anchor.id === 'openEmbedExternalBtn' || anchor.id === 'inAppUrlExternalLink') {
                return;
            }
            const href = (anchor.getAttribute('href') || '').trim();
            if (/^https?:\/\//i.test(href)) {
                e.preventDefault();
                e.stopPropagation();
                openInAppUrlModal(href);
            }
        }, true);

        // Accurate "Another Tab Opened" pause & notice (replaces noisy mobile/laptop window.blur)
        document.addEventListener('visibilitychange', () => {
            if (document.hidden && isCurrentlyPlaying && isTabNoticeEnabled()) {
                handleAnotherTabOpened('Another browser tab or window was opened.');
            }
        });

        document.addEventListener('keydown', (e) => {
            const tag = e.target?.tagName?.toLowerCase();
            if (tag === 'input' || tag === 'textarea' || e.target?.isContentEditable) return;

            if (e.key === 'Escape' && inAppUrlModal && inAppUrlModal.classList.contains('active')) {
                closeInAppUrlModal();
                return;
            }

            if (playerModal && playerModal.classList.contains('active')) {
                const upperKey = (e.key || '').toUpperCase();
                if (e.code === 'Space' || e.key === ' ' || e.key === 'k' || e.key === 'K') {
                    e.preventDefault();
                    togglePlayPause();
                } else if (e.key === 'ArrowLeft') {
                    e.preventDefault();
                    rewind10Seconds();
                } else if (e.key === 'ArrowRight' || upperKey === 'L') {
                    e.preventDefault();
                    if (!isForwardAllowed() && !isLessonVideoCompleted) {
                        blockSkipAttempt(getYTDuration());
                    }
                } else if (/^[0-9]$/.test(e.key || '')) {
                    e.preventDefault();
                    const dur = getYTDuration();
                    if (dur > 0) {
                        const targetSec = (parseInt(e.key, 10) / 10) * dur;
                        if (!isForwardAllowed() && !isLessonVideoCompleted && targetSec > maxWatchedTime + 0.5) {
                            blockSkipAttempt(dur);
                        } else {
                            latestYtCurrentTime = targetSec;
                            if (isForwardAllowed()) maxWatchedTime = Math.max(maxWatchedTime, targetSec);
                            lastSeekAtMs = Date.now();
                            sendYTCommand('seekTo', [targetSec, true]);
                        }
                    }
                } else if (e.key === 'm' || e.key === 'M') {
                    e.preventDefault();
                    toggleMute();
                } else if (e.key === 'f' || e.key === 'F') {
                    e.preventDefault();
                    toggleFullscreen();
                } else if (e.key === 'Escape') {
                    const container = document.getElementById('videoContainer');
                    if (document.fullscreenElement || document.webkitFullscreenElement) return;
                    if (container && container.classList.contains('is-fullscreen')) {
                        container.classList.remove('is-fullscreen');
                        updateFullscreenBtnUI(false);
                        return;
                    }
                    closePlayerModal();
                }
            }
        });
    }

    function showPlayPauseAnim(type) {
        const wrap = document.getElementById('playPauseIconWrap');
        const icon = document.getElementById('playPauseIcon');
        if (!wrap || !icon) return;

        icon.className = type === 'play' ? 'fa-solid fa-play' : 'fa-solid fa-pause';
        wrap.classList.add('show');
        setTimeout(() => {
            wrap.classList.remove('show');
        }, 650);
    }

    function showToast(message, type = 'info') {
        const container = document.getElementById('toastContainer');
        if (!container) return;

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

        container.appendChild(toast);

        setTimeout(() => {
            toast.classList.add('toast-hiding');
            setTimeout(() => toast.remove(), 300);
        }, 3200);
    }

    window.addEventListener('cloud-sync-error', (e) => {
        const msg = (e && e.detail && e.detail.message) ? e.detail.message : 'Cloud sync failed.';
        showToast(msg, 'danger');
    });

    function getSafeAllCourses() {
        if (window.UseasStore && typeof window.UseasStore.getCourses === 'function') {
            const storeCourses = window.UseasStore.getCourses();
            if (Array.isArray(storeCourses)) {
                return storeCourses;
            }
        }
        return [];
    }

    let pendingCourseIdAfterAuth = null;

    function handleCourseSelect(courseId) {
        if (!courseId) return;
        const student = window.UseasStore ? window.UseasStore.getCurrentStudent() : null;
        if (!student) {
            pendingCourseIdAfterAuth = courseId;
            showLockedModal();
            return;
        }
        const isReg = window.UseasStore.isStudentRegisteredForCourse(courseId, student);
        if (isReg) {
            openCoursePlayer(courseId);
        } else {
            openCourseRegistrationModal(courseId);
        }
    }

    function renderHeroScrollingCourses(allCourses) {
        const heroCoursesTrack = document.getElementById('heroCoursesTrack');
        const heroCarouselPanel = heroCoursesTrack ? heroCoursesTrack.closest('.hero-carousel-panel') : null;
        if (!heroCoursesTrack) return;

        const validCourses = Array.isArray(allCourses)
            ? allCourses.filter(c => c && c.id && c.isPublished !== false && c.isScrolling !== false)
            : [];

        if (validCourses.length === 0) {
            heroCoursesTrack.innerHTML = '';
            if (heroCarouselPanel) heroCarouselPanel.style.display = 'none';
            return;
        }

        if (heroCarouselPanel) heroCarouselPanel.style.display = '';

        const orderedScrolling = [...validCourses].sort((a, b) => (b.isTop ? 1 : 0) - (a.isTop ? 1 : 0));

        // Repeat enough items per half so seamless -50% full-width loop fills wide screens cleanly
        let halfSet = [...orderedScrolling];
        while (halfSet.length < 6) {
            halfSet = halfSet.concat(orderedScrolling);
        }
        const loopItems = [...halfSet, ...halfSet];
        const durationSec = Math.max(24, halfSet.length * 4.5);
        heroCoursesTrack.style.animationDuration = `${durationSec}s`;

        heroCoursesTrack.innerHTML = loopItems.map(course => {
            const thumbSrc = resolveCourseThumb(course);
            const cloudAttr = getCloudThumbAttr(course);
            const lessonsCount = Array.isArray(course.lessons) ? course.lessons.length : 0;
            return `
                <button type="button" class="hero-scroll-card" data-course-id="${escapeAttr(course.id)}" title="${escapeAttr(course.title)}">
                    <img src="${escapeAttr(thumbSrc)}" ${cloudAttr} alt="${escapeAttr(course.title)}" class="hero-scroll-img" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='${DEFAULT_COURSE_THUMB}'">
                    <div class="hero-scroll-scrim">
                        <span class="hero-scroll-cat">${course.category || 'Course'} · ${lessonsCount} ${lessonsCount === 1 ? 'Lesson' : 'Lessons'}</span>
                        <span class="hero-scroll-title">${course.title}</span>
                    </div>
                </button>
            `;
        }).join('');

        heroCoursesTrack.querySelectorAll('.hero-scroll-card').forEach(card => {
            card.addEventListener('click', () => {
                handleCourseSelect(card.getAttribute('data-course-id'));
            });
        });
        hydrateCloudThumbImages(heroCoursesTrack);
    }

    // Render Course Cards
    function renderCourses() {
        if (!coursesGrid) return;

        const allCourses = getSafeAllCourses().filter(c => c && c.id && c.isPublished !== false);
        renderHeroScrollingCourses(allCourses);
        const currentStudent = window.UseasStore ? window.UseasStore.getCurrentStudent() : null;

        // Render dynamic category filter buttons
        if (categoryContainer) {
            const categories = ['all'];
            allCourses.forEach(c => {
                const cat = (c.category || '').trim();
                if (cat && !categories.includes(cat)) categories.push(cat);
            });
            if (!categories.includes(activeCategory)) activeCategory = 'all';
            categoryContainer.innerHTML = categories.map(cat => {
                const label = cat === 'all' ? 'All Courses' : cat;
                const isActive = activeCategory === cat;
                return `<button type="button" class="tag-btn ${isActive ? 'active' : ''}" data-category="${cat}">${label}</button>`;
            }).join('');
        }

        const filtered = allCourses.filter(course => {
            if (!course || !course.id) return false;
            const matchesCat = activeCategory === 'all' || course.category === activeCategory;
            const titleStr = (course.title || '').toLowerCase();
            const descStr = (course.description || '').toLowerCase();
            const matchesSearch = titleStr.includes(searchQuery) || descStr.includes(searchQuery);
            return matchesCat && matchesSearch;
        }).sort((a, b) => (b.isTop ? 1 : 0) - (a.isTop ? 1 : 0));

        const coursesCountLabel = document.getElementById('coursesCountLabel');
        if (coursesCountLabel) {
            coursesCountLabel.textContent = `${filtered.length} ${filtered.length === 1 ? 'course' : 'courses'}`;
        }

        if (filtered.length === 0) {
            if (activeNoItemAnim) {
                try { activeNoItemAnim.destroy(); } catch (e) {}
                activeNoItemAnim = null;
            }

            const stillLoading = !searchQuery &&
                activeCategory === 'all' &&
                window.UseasStore &&
                typeof window.UseasStore.hasLoadedCourses === 'function' &&
                !window.UseasStore.hasLoadedCourses();

            if (stillLoading) {
                coursesGrid.innerHTML = `
                    <div class="courses-loading-card">
                        <i class="fa-solid fa-spinner fa-spin"></i>
                        <span>Loading courses...</span>
                    </div>
                `;
                return;
            }

            coursesGrid.innerHTML = `
                <div class="empty-state" style="grid-column: 1 / -1; text-align: center; padding: 3rem 1rem;">
                    <div id="lottieNoItemWrap" style="width: 280px; height: 220px; margin: 0 auto; display: flex; align-items: center; justify-content: center;"></div>
                    <h3 style="font-size: 1.5rem; font-weight: 800; color: var(--text-main); margin-top: 1rem; margin-bottom: 0.5rem;">No Item Found</h3>
                    <p style="color: var(--text-muted); font-size: 0.95rem; max-width: 440px; margin: 0 auto;">We couldn't find any courses matching your search. Try searching for something else!</p>
                </div>
            `;

            const wrap = document.getElementById('lottieNoItemWrap');
            if (wrap && window.lottie) {
                const animData = window.NO_ITEM_ANIMATION_DATA || noItemAnimData;
                try {
                    if (animData) {
                        activeNoItemAnim = window.lottie.loadAnimation({
                            container: wrap,
                            renderer: 'svg',
                            loop: true,
                            autoplay: true,
                            animationData: animData
                        });
                    } else {
                        activeNoItemAnim = window.lottie.loadAnimation({
                            container: wrap,
                            renderer: 'svg',
                            loop: true,
                            autoplay: true,
                            path: 'animations/no-item-found.json'
                        });
                    }
                } catch (err) {}
            }
            return;
        }

        if (activeNoItemAnim) {
            try { activeNoItemAnim.destroy(); } catch (e) {}
            activeNoItemAnim = null;
        }

        coursesGrid.innerHTML = filtered.map(course => {
            const lessonsArr = Array.isArray(course.lessons) ? course.lessons : [];
            const totalLessons = lessonsArr.length;
            const videoCount = lessonsArr.filter(l => (l.type || 'video') === 'video').length;
            const testCount = lessonsArr.filter(l => l.type === 'test').length;
            const isRegistered = (currentStudent && window.UseasStore) ? window.UseasStore.isStudentRegisteredForCourse(course.id, currentStudent) : false;
            const progress = (isRegistered && window.UseasStore)
                ? window.UseasStore.getCourseProgress(course.id)
                : { completedCount: 0, totalLessons, percentage: 0 };

            const breakdownParts = [`${totalLessons} ${totalLessons === 1 ? 'Lesson' : 'Lessons'}`];
            if (videoCount > 0) breakdownParts.push(`${videoCount} Video`);
            if (testCount > 0) breakdownParts.push(`${testCount} Exam`);

            const thumbSrc = resolveCourseThumb(course);
            const cloudAttr = getCloudThumbAttr(course);

            return `
                <article class="course-card" data-course-id="${escapeAttr(course.id)}">
                    <div class="card-thumb-wrap">
                        <img src="${escapeAttr(thumbSrc)}" ${cloudAttr} alt="${escapeAttr(course.title)}" class="card-thumb" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='${DEFAULT_COURSE_THUMB}'">
                    </div>
                    <div class="card-content">
                        <div class="card-kicker">
                            ${course.isTop ? `<span class="card-kicker-top"><i class="fa-solid fa-fire"></i> Top Course</span><span aria-hidden="true">·</span>` : ''}
                            <span>${course.category || 'General'}</span>
                            <span aria-hidden="true">·</span>
                            <span>${course.level || 'All Levels'}</span>
                        </div>
                        <h3 class="card-title">${course.title}</h3>
                        <p class="card-desc">${course.description || ''}</p>

                        <div class="card-meta-line">
                            <span>${breakdownParts.join(' · ')}</span>
                        </div>

                        ${isRegistered ? `
                            <div class="card-progress-wrap">
                                <div class="progress-header">
                                    <span>${progress.completedCount} / ${totalLessons} completed</span>
                                    <span class="progress-pct ${progress.percentage >= 100 ? 'completed' : ''}">${progress.percentage}%</span>
                                </div>
                                <div class="progress-bar-bg">
                                    <div class="progress-bar-fill ${progress.percentage >= 100 ? 'completed' : ''}" style="width: ${progress.percentage}%;"></div>
                                </div>
                            </div>
                            <button type="button" class="btn btn-course-joined btn-course-action">
                                <i class="fa-solid fa-circle-play"></i>
                                <span>Continue Learning</span>
                            </button>
                        ` : `
                            <button type="button" class="btn btn-primary btn-course-action">
                                <span>Register for Course</span>
                                <i class="fa-solid fa-arrow-right"></i>
                            </button>
                        `}
                    </div>
                </article>
            `;
        }).join('');

        coursesGrid.querySelectorAll('.course-card').forEach(card => {
            card.addEventListener('click', () => {
                handleCourseSelect(card.getAttribute('data-course-id'));
            });
        });
        hydrateCloudThumbImages(coursesGrid);
    }

    window.addEventListener('registrations-updated', () => renderCourses());

    // Course Locked Modal Handlers
    const lockedModal = document.getElementById('lockedModal');
    const closeLockedBtn = document.getElementById('closeLockedBtn');
    const lockedLoginBtn = document.getElementById('lockedLoginBtn');
    const lockedLottieWrap = document.getElementById('lockedLottieWrap');

    function showLockedModal() {
        if (!lockedModal) return;

        lockedModal.classList.add('active');
        syncBodyScrollLock();

        if (activeLockedAnim) {
            try { activeLockedAnim.destroy(); } catch (e) {}
            activeLockedAnim = null;
        }

        if (lockedLottieWrap && window.lottie) {
            const animData = window.LOCKED_ANIMATION_DATA || lockedAnimData;
            try {
                if (animData) {
                    activeLockedAnim = window.lottie.loadAnimation({
                        container: lockedLottieWrap,
                        renderer: 'svg',
                        loop: true,
                        autoplay: true,
                        animationData: animData
                    });
                } else {
                    activeLockedAnim = window.lottie.loadAnimation({
                        container: lockedLottieWrap,
                        renderer: 'svg',
                        loop: true,
                        autoplay: true,
                        path: 'animations/locked.json'
                    });
                }
            } catch (err) {}
        }
    }

    function closeLockedModal() {
        if (!lockedModal) return;
        lockedModal.classList.remove('active');
        syncBodyScrollLock();
        if (activeLockedAnim) {
            try { activeLockedAnim.destroy(); } catch (e) {}
            activeLockedAnim = null;
        }
    }

    if (closeLockedBtn) closeLockedBtn.addEventListener('click', closeLockedModal);
    if (lockedModal) {
        lockedModal.addEventListener('click', (e) => {
            if (e.target === lockedModal) closeLockedModal();
        });
    }
    function isAbhyasLoginPublished() {
        return Boolean(
            window.UseasStore &&
            typeof window.UseasStore.getSiteSettings === 'function' &&
            window.UseasStore.getSiteSettings().showAbhyasLogin
        );
    }

    function isStudentSucFieldVisible() {
        return Boolean(
            window.UseasStore &&
            typeof window.UseasStore.getSiteSettings === 'function' &&
            window.UseasStore.getSiteSettings().showStudentSucField
        );
    }

    function syncAbhyasLoginVisibility() {
        const showAbhyas = isAbhyasLoginPublished();
        const showSuc = isStudentSucFieldVisible();

        document.querySelectorAll('.abhyas-auth-option-wrap').forEach(wrap => {
            wrap.style.display = showAbhyas ? 'flex' : 'none';
        });

        const signupSucGroup = document.getElementById('signupSucGroup');
        const signupSucInput = document.getElementById('signupSucInput');
        if (signupSucGroup) {
            signupSucGroup.style.display = showSuc ? 'flex' : 'none';
        }
        if (signupSucInput) {
            signupSucInput.required = showSuc;
        }

        const regSucCodeGroup = document.getElementById('regSucCodeGroup');
        const regSucCodeInput = document.getElementById('regSucCodeInput');
        if (regSucCodeGroup) {
            regSucCodeGroup.style.display = showSuc ? 'flex' : 'none';
        }
        if (regSucCodeInput) {
            regSucCodeInput.required = showSuc;
        }

        const loginIdLabel = document.getElementById('loginIdLabel');
        const loginIdInput = document.getElementById('loginIdInput');
        if (loginIdLabel) {
            loginIdLabel.innerHTML = '<i class="fa-solid fa-envelope"></i> Registered Email';
        }
        if (loginIdInput) {
            loginIdInput.placeholder = 'Enter Registered Email';
        }

        const lockedSubtitle = document.getElementById('lockedModalSubtitle');
        if (lockedSubtitle) {
            lockedSubtitle.textContent = showAbhyas
                ? 'Please log in with your Abhyas SUC code to access this published course.'
                : 'Please log in to access this course and watch video lessons.';
        }
        const lockedLoginTargetBtn = document.getElementById('lockedLoginBtn');
        if (lockedLoginTargetBtn) {
            lockedLoginTargetBtn.innerHTML = showAbhyas
                ? '<i class="fa-solid fa-right-to-bracket"></i> Login with Abhyas SUC'
                : '<i class="fa-solid fa-right-to-bracket"></i> Log In to Access Course';
        }

        const configuredUrlWrap = document.getElementById('abhyasConfiguredUrlWrap');
        const configuredUrlRaw = String(getSiteSettingsSafe().abhyasLoginUrl || '').trim();
        if (configuredUrlWrap) {
            const decodedCfg = (configuredUrlRaw && window.UseasStore && typeof window.UseasStore.decodeAbhyasInput === 'function')
                ? window.UseasStore.decodeAbhyasInput(configuredUrlRaw)
                : { decodedUrl: '', sucCode: '' };
            const hasExternalLink = Boolean(configuredUrlRaw && !decodedCfg.sucCode && /^https?:\/\//i.test(decodedCfg.decodedUrl || configuredUrlRaw));
            configuredUrlWrap.style.display = (showAbhyas && hasExternalLink) ? 'block' : 'none';
        }
    }

    if (lockedLoginBtn) {
        lockedLoginBtn.addEventListener('click', () => {
            closeLockedModal();
            const targetMode = isAbhyasLoginPublished() ? 'abhyas' : 'login';
            if (typeof window.__openUseasAuthModal === 'function') {
                window.__openUseasAuthModal(targetMode);
            } else {
                const authModal = document.getElementById('authModal');
                if (authModal) {
                    authModal.classList.add('active');
                    syncBodyScrollLock();
                }
            }
        });
    }

    // Course Registration Modal Handlers
    const courseRegisterModal = document.getElementById('courseRegisterModal');
    const closeRegisterBtn = document.getElementById('closeRegisterBtn');
    const courseRegisterForm = document.getElementById('courseRegisterForm');
    const regCourseTitleSubtitle = document.getElementById('regCourseTitleSubtitle');

    function openCourseRegistrationModal(courseId) {
        if (!window.UseasStore) return;
        const currentStudent = window.UseasStore.getCurrentStudent();
        if (!currentStudent) {
            showLockedModal();
            return;
        }

        const course = window.UseasStore.getCourseById(courseId) || getSafeAllCourses().find(c => c.id === courseId);
        if (!course) return;

        document.getElementById('regCourseIdInput').value = courseId;
        if (regCourseTitleSubtitle) {
            regCourseTitleSubtitle.textContent = `Registering for: ${course.title}`;
        }

        document.getElementById('regFullNameInput').value = currentStudent.fullName || '';
        document.getElementById('regSucCodeInput').value = currentStudent.sucCode || '';
        document.getElementById('regEmailInput').value = currentStudent.email || '';
        document.getElementById('regCollegeNameInput').value = currentStudent.collegeName || '';
        document.getElementById('regPresentStudyInput').value = currentStudent.presentStudy || currentStudent.group || '';

        if (courseRegisterModal) {
            courseRegisterModal.classList.add('active');
            syncBodyScrollLock();
        }
    }

    function closeCourseRegistrationModal() {
        if (courseRegisterModal) {
            courseRegisterModal.classList.remove('active');
            syncBodyScrollLock();
        }
    }

    if (closeRegisterBtn) closeRegisterBtn.addEventListener('click', closeCourseRegistrationModal);
    if (courseRegisterModal) {
        courseRegisterModal.addEventListener('click', (e) => {
            if (e.target === courseRegisterModal) closeCourseRegistrationModal();
        });
    }

    if (courseRegisterForm) {
        courseRegisterForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (!window.UseasStore) return;
            const currentStudent = window.UseasStore.getCurrentStudent();
            if (!currentStudent) {
                closeCourseRegistrationModal();
                showLockedModal();
                return;
            }

            const courseId = document.getElementById('regCourseIdInput').value;
            const course = window.UseasStore.getCourseById(courseId) || getSafeAllCourses().find(c => c.id === courseId);
            const fullName = document.getElementById('regFullNameInput').value.trim();
            const sucCode = document.getElementById('regSucCodeInput').value.trim();
            const collegeName = document.getElementById('regCollegeNameInput').value.trim();
            const email = document.getElementById('regEmailInput').value.trim();
            const presentStudy = document.getElementById('regPresentStudyInput').value.trim();

            const regSubmitBtn = document.getElementById('regSubmitBtn');
            const prevBtnHtml = regSubmitBtn ? regSubmitBtn.innerHTML : '';
            if (regSubmitBtn) {
                regSubmitBtn.disabled = true;
                regSubmitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Registering...';
            }

            try {
                const res = await window.UseasStore.registerCourse({
                    courseId,
                    courseTitle: course ? course.title : '',
                    studentId: currentStudent.id,
                    fullName,
                    sucCode,
                    collegeName,
                    email,
                    presentStudy
                });

                if (res && res.success) {
                    closeCourseRegistrationModal();
                    showToast('Registration Successful! You have joined this course.', 'success');
                    renderCourses();
                    openCoursePlayer(courseId);
                } else {
                    showToast((res && res.error) || 'Could not register for course.', 'danger');
                }
            } finally {
                if (regSubmitBtn) {
                    regSubmitBtn.disabled = false;
                    regSubmitBtn.innerHTML = prevBtnHtml;
                }
            }
        });
    }

    // Open Course Player Modal
    function openCoursePlayer(courseId, targetLessonId = null) {
        if (!window.UseasStore) return;
        const currentStudent = window.UseasStore.getCurrentStudent();
        if (!currentStudent) {
            showLockedModal();
            return;
        }

        const isRegistered = window.UseasStore.isStudentRegisteredForCourse(courseId, currentStudent);
        if (!isRegistered) {
            openCourseRegistrationModal(courseId);
            return;
        }

        const course = window.UseasStore.getCourseById(courseId) || getSafeAllCourses().find(c => c.id === courseId);
        if (!course) return;

        activeCourse = course;

        if (!course.lessons || course.lessons.length === 0) {
            showToast('This course does not have any lessons added yet.', 'info');
            return;
        }

        const progress = window.UseasStore.getCourseProgress(courseId);
        let startLessonId = targetLessonId || progress.lastWatchedLessonId;
        let foundIdx = course.lessons.findIndex(l => l.id === startLessonId);
        if (foundIdx < 0 || (foundIdx > 0 && !progress.completedLessons.includes(course.lessons[foundIdx - 1].id))) {
            foundIdx = course.lessons.findIndex((l, idx) => idx === 0 || progress.completedLessons.includes(course.lessons[idx - 1].id));
            if (foundIdx < 0) foundIdx = 0;
        }
        activeLesson = course.lessons[foundIdx];

        modalCourseTitle.textContent = course.title;

        playlistSearchQuery = '';
        playlistRenderLimit = Math.max(PLAYLIST_CHUNK_SIZE, foundIdx + 40);

        playerModal.classList.add('active');
        syncBodyScrollLock();

        const playerMainEl = playerModal.querySelector('.player-main');
        if (playerMainEl) playerMainEl.scrollTop = 0;

        loadLesson(activeLesson.id);
        renderLessonsPlaylist();
        scrollPlaylistToActiveLesson(activeLesson.id, false);
    }

    let activeWebcamStream = null;

    function loadLesson(lessonId) {
        if (!window.UseasStore) return;
        const lesson = activeCourse.lessons.find(l => l.id === lessonId);
        if (!lesson) return;

        activeLesson = lesson;
        window.UseasStore.setLastWatched(activeCourse.id, lesson.id);

        const type = lesson.type || 'video';
        const videoWrap = document.getElementById('videoWrapper');
        const videoContainer = document.getElementById('videoContainer');
        const textView = document.getElementById('textArticleView');
        const testView = document.getElementById('testOverviewView');
        const proctorPanel = document.getElementById('videoProctorPanel');
        const openEmbedExternalBtn = document.getElementById('openEmbedExternalBtn');
        const customScrubContainer = document.getElementById('customScrubContainer');
        const controlsLeftGroup = document.querySelector('#customVideoControlsBar .controls-left-group');

        stopCustomTimeTracker();
        hideProctorGate();

        const notesCard = document.getElementById('lessonNotesCard');
        const inlineNotesBtn = document.getElementById('inlineOpenNotesBtn');
        const notesInput = document.getElementById('lessonNotesInput');
        const notesStatus = document.getElementById('notesSaveStatus');
        if (notesInput && window.UseasStore) {
            notesInput.value = window.UseasStore.getLessonNotes(activeCourse.id, lesson.id);
            if (notesStatus) {
                notesStatus.textContent = 'Saved';
                notesStatus.classList.remove('saving');
            }
        }
        if (notesCard) {
            notesCard.style.display = type === 'test' ? 'none' : 'flex';
        }
        if (inlineNotesBtn) {
            inlineNotesBtn.style.display = type === 'test' ? 'none' : 'inline-flex';
        }

        if (type === 'video') {
            hasPlayerError = false;
            resetAdBlockState(false);
            setYtPassthrough(false);
            const fallbackCard = document.getElementById('restrictedFallbackCard');
            const controlsBar = document.getElementById('customVideoControlsBar');
            if (fallbackCard) fallbackCard.style.display = 'none';
            if (controlsBar) controlsBar.style.display = 'flex';

            if (videoContainer) videoContainer.style.display = 'flex';
            if (videoWrap) videoWrap.style.display = 'block';
            if (textView) textView.style.display = 'none';
            if (testView) testView.style.display = 'none';

            const savedTimestamp = window.UseasStore.getLessonTimestamp(activeCourse.id, lesson.id);
            const currentProgress = window.UseasStore.getCourseProgress(activeCourse.id);
            const isLessonDone = currentProgress.completedLessons.includes(lesson.id);
            isLessonVideoCompleted = isLessonDone;
            maxWatchedTime = isLessonDone ? 999999 : (savedTimestamp || 0);
            actualWatchedSeconds = isLessonDone ? 0 : (savedTimestamp || 0);
            lastWatchTickMs = Date.now();
            lastSeekAtMs = Date.now();
            skipViolationCount = 0;
            lastSkipBlockedAlertMs = 0;
            backgroundViolationCount = 0;
            latestYtCurrentTime = savedTimestamp || 0;
            latestYtDuration = 0;
            latestYtPlayerState = -1;
            const scrubSliderReset = document.getElementById('customScrubSlider');
            const scrubFillReset = document.getElementById('customScrubFill');
            const scrubWatchedReset = document.getElementById('customScrubWatched');
            const timeDisplayReset = document.getElementById('customTimeDisplay');
            const remainingDisplayReset = document.getElementById('customRemainingDisplay');
            if (scrubSliderReset) scrubSliderReset.value = 0;
            if (scrubFillReset) scrubFillReset.style.width = '0%';
            if (scrubWatchedReset) scrubWatchedReset.style.width = isLessonDone ? '100%' : '0%';
            if (timeDisplayReset) timeDisplayReset.textContent = `${formatTime(latestYtCurrentTime)} / 0:00`;
            if (remainingDisplayReset) remainingDisplayReset.textContent = '0:00 (0s left)';
            updateVideoAnalysisUI(latestYtCurrentTime, 0);

            pendingResumeTimestamp = (!isLessonDone && savedTimestamp > 2) ? savedTimestamp : 0;

            const parsedVideo = window.UseasStore.parseVideoInput(lesson.videoUrl || lesson.videoId);
            activeVideoSource = parsedVideo.source || lesson.videoSource || 'youtube';
            currentVideoId = parsedVideo.videoId || lesson.videoId || '';
            ytHostFallbackUsed = false;
            ytCurrentHost = 'https://www.youtube-nocookie.com';
            directFallbackMsgReceived = false;

            const isEmbedSource = activeVideoSource === 'embed';
            if (proctorPanel) proctorPanel.style.display = isEmbedSource ? 'none' : 'block';
            if (customScrubContainer) customScrubContainer.style.display = isEmbedSource ? 'none' : 'flex';
            if (controlsLeftGroup) controlsLeftGroup.style.display = isEmbedSource ? 'none' : 'flex';
            if (openEmbedExternalBtn) {
                const extHref = parsedVideo.rawUrl || lesson.videoUrl || '';
                if (isEmbedSource && extHref) {
                    openEmbedExternalBtn.href = extHref;
                    openEmbedExternalBtn.style.display = 'inline-flex';
                } else {
                    openEmbedExternalBtn.style.display = 'none';
                }
            }

            isMuted = false;
            currentVolume = currentVolume > 0 ? currentVolume : 1;
            const muteIconEl = document.getElementById('customMuteIcon');
            const volSliderEl = document.getElementById('customVolumeSlider');
            if (muteIconEl) muteIconEl.className = 'fa-solid fa-volume-high';
            if (volSliderEl) volSliderEl.value = currentVolume;

            clearPlayWatchdog();
            userPlayRequested = false;
            isCurrentlyPlaying = false;
            updatePlayPauseUI(false);
            updatePausedMask(false, activeVideoSource === 'youtube' ? 'Click Play to Start Lesson' : 'Ad-Free Course Video');
            syncSiteSettingsAndAccess();

            if (activeVideoSource === 'direct') {
                resetVideoIframeElement('none', 'div');
                if (nativeCourseVideo) {
                    nativeCourseVideo.defaultMuted = false;
                    nativeCourseVideo.muted = false;
                    nativeCourseVideo.volume = currentVolume;
                    nativeCourseVideo.style.display = 'block';
                    nativeCourseVideo.src = parsedVideo.videoUrl || lesson.videoUrl || '';
                    nativeCourseVideo.load();
                    const playPromise = nativeCourseVideo.play();
                    if (playPromise && typeof playPromise.catch === 'function') {
                        playPromise.catch(() => {
                            isCurrentlyPlaying = false;
                            updatePlayPauseUI(false);
                            updatePausedMask(false, 'Click Play to Start Lesson');
                        });
                    }
                }
                startCustomTimeTracker();
            } else if (activeVideoSource === 'vimeo') {
                if (nativeCourseVideo) {
                    nativeCourseVideo.pause();
                    nativeCourseVideo.removeAttribute('src');
                    nativeCourseVideo.style.display = 'none';
                }
                const freshIframe = resetVideoIframeElement('block', 'iframe');
                if (freshIframe) {
                    const vimeoTimeHash = pendingResumeTimestamp > 2 ? `#t=${Math.floor(pendingResumeTimestamp)}s` : '';
                    freshIframe.src = `https://player.vimeo.com/video/${currentVideoId}?api=1&autoplay=1&muted=0&dnt=1&title=0&byline=0&portrait=0${vimeoTimeHash}`;
                }
                startCustomTimeTracker();
            } else if (activeVideoSource === 'embed') {
                if (nativeCourseVideo) {
                    nativeCourseVideo.pause();
                    nativeCourseVideo.removeAttribute('src');
                    nativeCourseVideo.style.display = 'none';
                }
                const freshIframe = resetVideoIframeElement('block', 'iframe');
                if (freshIframe) {
                    freshIframe.src = parsedVideo.videoUrl || lesson.videoUrl || '';
                }
                // Embedded web/Drive/Loom players are self-contained inside the iframe; mark complete so next step unlocks smoothly
                if (!isLessonDone) {
                    isLessonVideoCompleted = true;
                    window.UseasStore.toggleLessonComplete(activeCourse.id, lesson.id, true);
                }
            } else {
                if (nativeCourseVideo) {
                    nativeCourseVideo.pause();
                    nativeCourseVideo.removeAttribute('src');
                    nativeCourseVideo.style.display = 'none';
                }
                initYTPlayer(currentVideoId);
                startCustomTimeTracker();
            }
        } else if (type === 'text') {
            if (videoContainer) videoContainer.style.display = 'none';
            if (proctorPanel) proctorPanel.style.display = 'none';
            if (textView) textView.style.display = 'block';
            if (testView) testView.style.display = 'none';

            sendYTCommand('pauseVideo');

            const articleTitle = document.getElementById('articleTitle');
            const articleBody = document.getElementById('articleBody');
            const completeArticleBtn = document.getElementById('completeArticleBtn');

            if (articleTitle) articleTitle.textContent = lesson.title;
            if (articleBody) articleBody.textContent = lesson.textContent || 'No article content provided for this lesson.';

            if (completeArticleBtn) {
                completeArticleBtn.onclick = () => {
                    const newProgress = window.UseasStore.toggleLessonComplete(activeCourse.id, lesson.id, true);
                    updatePlayerProgressUI(newProgress);
                    renderLessonsPlaylist();
                    renderCourses();
                    updateNextBtnLockState();
                    showToast('🎉 Article reading completed!', 'success');
                    navigateLesson(1);
                };
            }
        } else if (type === 'test') {
            if (videoContainer) videoContainer.style.display = 'none';
            if (proctorPanel) proctorPanel.style.display = 'none';
            if (textView) textView.style.display = 'none';
            if (testView) testView.style.display = 'block';

            sendYTCommand('pauseVideo');

            const testOverviewTitle = document.getElementById('testOverviewTitle');
            const testOverviewDesc = document.getElementById('testOverviewDesc');
            const testExamMetaBadges = document.getElementById('testExamMetaBadges');
            const examStatusBox = document.getElementById('examStatusBox');
            const openExamPrecheckBtn = document.getElementById('openExamPrecheckBtn');

            const ed = lesson.examData || {};
            const qLen = Array.isArray(ed.questions) ? ed.questions.length : 0;
            const passPct = ed.passPercentage || 60;
            const durMins = ed.durationMins || parseInt(lesson.duration, 10) || 15;
            const hasCompiler = Boolean(ed.useCompiler || ed.examMode === 'compiler' || ed.examMode === 'combined');
            const langName = (ed.compilerLanguage || 'python').toUpperCase();

            if (testOverviewTitle) testOverviewTitle.textContent = lesson.title;
            if (testOverviewDesc) testOverviewDesc.textContent = lesson.description || ed.instructions || 'Complete this online examination to advance in the course.';

            if (testExamMetaBadges) {
                const badges = [
                    `<span class="badge-category" style="position: static; background: rgba(99,102,241,0.12); color: var(--primary-dark);"><i class="fa-solid fa-list-ol"></i> ${qLen} MCQ ${qLen === 1 ? 'Question' : 'Questions'}</span>`,
                    `<span class="badge-category" style="position: static; background: rgba(245,158,11,0.12); color: #b45309;"><i class="fa-regular fa-clock"></i> ${durMins} Mins · Pass ${passPct}%</span>`
                ];
                if (hasCompiler) {
                    badges.push(`<span class="badge-category" style="position: static; background: rgba(16,185,129,0.14); color: #047857;"><i class="fa-solid fa-code"></i> ${escapeHtmlInline(langName)} Live Compiler Included</span>`);
                }
                testExamMetaBadges.innerHTML = badges.join('');
            }

            const examRes = window.UseasStore.getExamResult(activeCourse.id, lesson.id);
            if (examStatusBox) {
                if (examRes) {
                    const color = examRes.passed ? 'var(--accent-green)' : 'var(--accent-red)';
                    const icon = examRes.passed ? 'fa-circle-check' : 'fa-circle-xmark';
                    const scoreLabel = examRes.totalQuestions > 0
                        ? `${examRes.score}/${examRes.totalQuestions} (${examRes.percentage}%)`
                        : `${examRes.percentage}% (Compiler Assessment)`;
                    examStatusBox.innerHTML = `
                        <div style="background: rgba(255,255,255,0.8); border: 1px solid ${color}; padding: 0.85rem; border-radius: var(--radius-sm); display: inline-block;">
                            <i class="fa-solid ${icon}" style="color: ${color}; font-size: 1.1rem; margin-right: 0.4rem;"></i>
                            <strong>Previous Result:</strong> ${scoreLabel} - 
                            <span style="color: ${color}; font-weight: 800;">${examRes.passed ? 'PASSED' : `FAILED (${passPct}% Required)`}</span>
                        </div>
                    `;
                    if (openExamPrecheckBtn) openExamPrecheckBtn.innerHTML = `<i class="fa-solid fa-rotate-right"></i> Retake Proctored Exam`;
                } else {
                    examStatusBox.innerHTML = `
                        <div style="font-size: 0.85rem; color: var(--text-muted);">Status: Not Attempted Yet</div>
                    `;
                    if (openExamPrecheckBtn) openExamPrecheckBtn.innerHTML = `<i class="fa-solid fa-circle-play"></i> Start Proctored Exam`;
                }
            }

            if (openExamPrecheckBtn) {
                openExamPrecheckBtn.onclick = () => openPreExamModal();
            }
        }

        modalLessonTitle.textContent = lesson.title;
        modalLessonDesc.textContent = lesson.description || 'Follow the step instructions to advance through the course.';

        const currentIdx = activeCourse.lessons.findIndex(l => l.id === lesson.id);
        modalLessonCounter.textContent = `Step ${currentIdx + 1} of ${activeCourse.lessons.length}`;

        prevLessonBtn.disabled = currentIdx === 0;
        prevLessonBtn.style.opacity = currentIdx === 0 ? '0.4' : '1';

        updateNextBtnLockState();

        const progress = window.UseasStore.getCourseProgress(activeCourse.id);
        updatePlayerProgressUI(progress);
        highlightActiveSidebarItem(lesson.id);
    }

    function updateNextBtnLockState() {
        if (!activeCourse || !activeLesson || !nextLessonBtn || !window.UseasStore) return;
        const currentIdx = activeCourse.lessons.findIndex(l => l.id === activeLesson.id);
        const hasNext = currentIdx >= 0 && currentIdx < activeCourse.lessons.length - 1;
        if (!hasNext) {
            nextLessonBtn.disabled = true;
            nextLessonBtn.style.opacity = '0.4';
            nextLessonBtn.innerHTML = `Next Video <i class="fa-solid fa-arrow-right"></i>`;
            return;
        }
        const progress = window.UseasStore.getCourseProgress(activeCourse.id);
        const currentCompleted = progress.completedLessons.includes(activeLesson.id);
        if (!currentCompleted) {
            nextLessonBtn.disabled = true;
            nextLessonBtn.style.opacity = '0.55';
            nextLessonBtn.innerHTML = `<i class="fa-solid fa-lock"></i> Next Locked`;
        } else {
            nextLessonBtn.disabled = false;
            nextLessonBtn.style.opacity = '1';
            nextLessonBtn.innerHTML = `Next Video <i class="fa-solid fa-arrow-right"></i>`;
        }
    }

    function openPreExamModal() {
        const modal = document.getElementById('preExamModal');
        if (!modal) return;
        modal.classList.add('active');
        startWebcamPreview();
    }

    function startWebcamPreview() {
        const badge = document.getElementById('webcamStatusBadge');
        const feed = document.getElementById('preExamWebcamFeed');
        const fallback = document.getElementById('camFallbackMsg');

        if (badge) badge.textContent = 'Requesting camera access...';

        if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
            navigator.mediaDevices.getUserMedia({ video: true, audio: true })
                .then(stream => {
                    activeWebcamStream = stream;
                    if (feed) {
                        feed.srcObject = stream;
                        feed.play();
                    }
                    if (badge) badge.innerHTML = `<span style="color: var(--accent-green);"><i class="fa-solid fa-circle"></i> Camera & Microphone Active</span>`;
                    if (fallback) fallback.style.display = 'none';
                })
                .catch(() => {
                    if (badge) badge.innerHTML = `<span style="color: var(--accent-red);"><i class="fa-solid fa-circle-exclamation"></i> Camera Access Denied</span>`;
                    if (fallback) fallback.style.display = 'block';
                });
        } else {
            if (badge) badge.textContent = 'Camera API not supported in browser';
        }
    }

    function stopWebcamPreview() {
        if (activeWebcamStream) {
            activeWebcamStream.getTracks().forEach(t => t.stop());
            activeWebcamStream = null;
        }
        const feed = document.getElementById('preExamWebcamFeed');
        if (feed) feed.srcObject = null;
    }

    const closePreExamModalBtn = document.getElementById('closePreExamModalBtn');
    const cancelPreExamBtn = document.getElementById('cancelPreExamBtn');
    const enableCamBtn = document.getElementById('enableCamBtn');
    const launchExamTabBtn = document.getElementById('launchExamTabBtn');

    if (closePreExamModalBtn) {
        closePreExamModalBtn.addEventListener('click', () => {
            stopWebcamPreview();
            document.getElementById('preExamModal').classList.remove('active');
        });
    }
    if (cancelPreExamBtn) {
        cancelPreExamBtn.addEventListener('click', () => {
            stopWebcamPreview();
            document.getElementById('preExamModal').classList.remove('active');
        });
    }
    if (enableCamBtn) {
        enableCamBtn.addEventListener('click', startWebcamPreview);
    }

    if (launchExamTabBtn) {
        launchExamTabBtn.addEventListener('click', () => {
            if (!activeCourse || !activeLesson) return;
            stopWebcamPreview();
            document.getElementById('preExamModal').classList.remove('active');

            const examUrl = `exam.html?courseId=${encodeURIComponent(activeCourse.id)}&lessonId=${encodeURIComponent(activeLesson.id)}`;
            const examWin = window.open(examUrl, '_blank');
            if (!examWin || examWin.closed || typeof examWin.closed === 'undefined') {
                window.location.href = examUrl;
                return;
            }
            showToast('🚀 Exam launched in secure window!', 'success');
        });
    }

    window.addEventListener('progress-updated', () => {
        if (activeCourse && activeLesson && window.UseasStore) {
            const progress = window.UseasStore.getCourseProgress(activeCourse.id);
            if ((activeLesson.type || 'video') === 'video' && progress.completedLessons.includes(activeLesson.id)) {
                isLessonVideoCompleted = true;
            }
            updatePlayerProgressUI(progress);
            renderLessonsPlaylist(true);
            updateNextBtnLockState();
            const notesInput = document.getElementById('lessonNotesInput');
            if (notesInput && document.activeElement !== notesInput) {
                const syncedNotes = window.UseasStore.getLessonNotes(activeCourse.id, activeLesson.id);
                if (notesInput.value !== syncedNotes) {
                    notesInput.value = syncedNotes;
                }
            }
            if (activeLesson.type === 'test') {
                loadLesson(activeLesson.id);
            }
        }
    });

    function updatePlayerProgressUI(progress, liveRatio = 0) {
        if (!activeCourse || !activeLesson) return;

        let effectivePct = progress.percentage;
        if (progress.totalLessons > 0 && !progress.completedLessons.includes(activeLesson.id)) {
            const currentContrib = (liveRatio / progress.totalLessons) * 100;
            effectivePct = Math.min(100, Math.round(progress.percentage + currentContrib));
        }

        const isFullyComplete = effectivePct >= 100 || progress.percentage === 100;

        const modalProgressPct = document.getElementById('modalProgressPct');
        const modalProgressBarFill = document.getElementById('modalProgressBarFill');
        const sidebarProgressCount = document.getElementById('sidebarProgressCount');

        if (modalProgressPct) {
            if (isFullyComplete) {
                modalProgressPct.innerHTML = `<i class="fa-solid fa-circle-check" style="color: #10b981; font-size: 1.05rem; vertical-align: middle;"></i> <span style="color: #10b981; font-weight: 800;">100% Completed!</span>`;
            } else {
                modalProgressPct.textContent = `${effectivePct}%`;
                modalProgressPct.className = 'progress-pct';
            }
        }

        if (modalProgressBarFill) {
            modalProgressBarFill.style.width = `${effectivePct}%`;
            if (isFullyComplete) {
                modalProgressBarFill.classList.add('completed');
            } else {
                modalProgressBarFill.classList.remove('completed');
            }
        }

        if (sidebarProgressCount) {
            sidebarProgressCount.textContent = `${progress.completedCount} / ${progress.totalLessons} Lessons Completed`;
        }
    }

    function escapeHtmlInline(str) {
        return String(str || '').replace(/[&<>"']/g, ch => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        }[ch]));
    }

    function getFilteredCourseLessons() {
        if (!activeCourse || !Array.isArray(activeCourse.lessons)) return [];
        const lessons = activeCourse.lessons;
        if (!playlistSearchQuery) {
            return lessons.map((lesson, index) => ({ lesson, index }));
        }
        const matched = [];
        for (let i = 0; i < lessons.length; i++) {
            const lesson = lessons[i];
            const titleText = String(lesson.title || '').toLowerCase();
            const stepText = String(i + 1);
            if (titleText.includes(playlistSearchQuery) || stepText === playlistSearchQuery) {
                matched.push({ lesson, index: i });
            }
        }
        return matched;
    }

    function scrollPlaylistToActiveLesson(lessonId, smooth = false) {
        if (!lessonsList || !lessonId) return;
        const activeItem = lessonsList.querySelector(`.lesson-item[data-lesson-id="${CSS.escape ? CSS.escape(lessonId) : lessonId}"]`);
        if (!activeItem) return;
        const targetTop = Math.max(0, activeItem.offsetTop - Math.floor(lessonsList.clientHeight / 3));
        lessonsList.scrollTo({
            top: targetTop,
            behavior: smooth ? 'smooth' : 'auto'
        });
    }

    function renderLessonsPlaylist(preserveScroll = false) {
        if (!lessonsList || !activeCourse || !window.UseasStore) return;

        const prevScrollTop = preserveScroll ? lessonsList.scrollTop : 0;
        const progress = window.UseasStore.getCourseProgress(activeCourse.id);
        const completedSet = new Set(progress.completedLessons || []);
        const filtered = getFilteredCourseLessons();

        if (!playlistSearchQuery && activeLesson) {
            const activeFilteredIdx = filtered.findIndex(entry => entry.lesson.id === activeLesson.id);
            if (activeFilteredIdx >= playlistRenderLimit) {
                playlistRenderLimit = activeFilteredIdx + 40;
            }
        }

        const visibleEntries = filtered.slice(0, playlistRenderLimit);

        if (visibleEntries.length === 0) {
            lessonsList.innerHTML = `<li class="playlist-empty-note">No lessons match "${escapeHtmlInline(playlistSearchQuery)}".</li>`;
        } else {
            const itemsHtml = visibleEntries.map(({ lesson, index }) => {
                const isDone = completedSet.has(lesson.id);
                const isActive = activeLesson && activeLesson.id === lesson.id;
                const isUnlocked = (index === 0) || completedSet.has(activeCourse.lessons[index - 1].id);

                const type = lesson.type || 'video';
                let typeBadge = '';
                if (type === 'video') {
                    typeBadge = `<span style="font-size:0.7rem; color:var(--accent-cyan); background:rgba(2,132,199,0.1); padding:1px 5px; border-radius:3px; margin-left:4px;"><i class="fa-solid fa-video"></i> Video</span>`;
                } else if (type === 'text') {
                    typeBadge = `<span style="font-size:0.7rem; color:var(--accent-green); background:rgba(16,185,129,0.1); padding:1px 5px; border-radius:3px; margin-left:4px;"><i class="fa-solid fa-file-lines"></i> Article</span>`;
                } else if (type === 'test') {
                    typeBadge = `<span style="font-size:0.7rem; color:var(--secondary); background:rgba(168,85,247,0.1); padding:1px 5px; border-radius:3px; margin-left:4px;"><i class="fa-solid fa-clipboard-check"></i> Test</span>`;
                }

                return `
                    <li class="lesson-item ${isActive ? 'active' : ''} ${isDone ? 'completed' : ''} ${!isUnlocked ? 'locked-step' : ''}" data-lesson-id="${escapeHtmlInline(lesson.id)}" style="${!isUnlocked ? 'opacity: 0.65; cursor: not-allowed;' : ''}">
                        <div class="lesson-check">
                            ${!isUnlocked ? `<i class="fa-solid fa-lock" style="color: var(--accent-amber); font-size: 0.85rem;" title="Complete previous step to unlock"></i>` : `
                                <i class="fa-solid ${isDone ? 'fa-circle-check' : 'fa-play'}" style="${isDone ? 'color: #10b981; font-size: 1rem;' : 'font-size: 0.6rem;'}"></i>
                            `}
                        </div>
                        <div class="lesson-item-details">
                            <div class="lesson-item-title">${escapeHtmlInline(lesson.title)} ${typeBadge}</div>
                            <div class="lesson-item-meta">
                                <i class="fa-regular fa-clock"></i> ${escapeHtmlInline(lesson.duration || '10 mins')}
                            </div>
                        </div>
                    </li>
                `;
            }).join('');

            const remainingCount = filtered.length - visibleEntries.length;
            const loadMoreHtml = remainingCount > 0
                ? `<li class="playlist-load-more-row">
                        <button type="button" id="playlistLoadMoreBtn" class="btn btn-secondary btn-sm">
                            Showing ${visibleEntries.length} of ${filtered.length} · Load Next ${Math.min(PLAYLIST_CHUNK_SIZE, remainingCount)}
                        </button>
                   </li>`
                : '';

            lessonsList.innerHTML = itemsHtml + loadMoreHtml;
        }

        if (preserveScroll) {
            lessonsList.scrollTop = prevScrollTop;
        }

        const sidebarProgressCount = document.getElementById('sidebarProgressCount');
        if (sidebarProgressCount) {
            sidebarProgressCount.textContent = `${progress.completedCount} / ${progress.totalLessons} Lessons Completed`;
        }
    }

    function highlightActiveSidebarItem(lessonId) {
        if (!lessonsList) return;
        const target = lessonsList.querySelector(`.lesson-item[data-lesson-id="${CSS.escape ? CSS.escape(lessonId) : lessonId}"]`);
        if (!target && activeCourse && activeCourse.lessons) {
            const idx = activeCourse.lessons.findIndex(l => l.id === lessonId);
            if (idx >= playlistRenderLimit) {
                playlistRenderLimit = idx + 40;
                renderLessonsPlaylist(true);
            }
        }
        lessonsList.querySelectorAll('.lesson-item.active').forEach(item => {
            item.classList.remove('active');
        });
        const newActive = lessonsList.querySelector(`.lesson-item[data-lesson-id="${CSS.escape ? CSS.escape(lessonId) : lessonId}"]`);
        if (newActive) {
            newActive.classList.add('active');
        }
    }

    function navigateLesson(direction) {
        if (!activeCourse || !activeLesson || !window.UseasStore) return;
        const currentIdx = activeCourse.lessons.findIndex(l => l.id === activeLesson.id);
        const targetIdx = currentIdx + direction;

        if (targetIdx >= 0 && targetIdx < activeCourse.lessons.length) {
            if (direction > 0) {
                const progress = window.UseasStore.getCourseProgress(activeCourse.id);
                const isNextUnlocked = progress.completedLessons.includes(activeCourse.lessons[targetIdx - 1].id);
                if (!isNextUnlocked) {
                    showToast('🔒 Locked! Watch the full current video without skipping to unlock the next lesson.', 'warning');
                    return;
                }
            }
            loadLesson(activeCourse.lessons[targetIdx].id);
            renderLessonsPlaylist();
        }
    }

    function closePlayerModal() {
        hideProctorGate();
        if (maskHideTimeout) {
            clearTimeout(maskHideTimeout);
            maskHideTimeout = null;
        }
        if (topBarShieldTimeout) {
            clearTimeout(topBarShieldTimeout);
            topBarShieldTimeout = null;
        }
        const videoContainerFs = document.getElementById('videoContainer');
        if (videoContainerFs && videoContainerFs.classList.contains('is-fullscreen')) {
            videoContainerFs.classList.remove('is-fullscreen');
            updateFullscreenBtnUI(false);
        }
        if (document.fullscreenElement || document.webkitFullscreenElement) {
            try {
                const exitFs = document.exitFullscreen || document.webkitExitFullscreen;
                if (exitFs) exitFs.call(document);
            } catch (e) {}
        }
        if (activeCourse && activeLesson && window.UseasStore) {
            try {
                const curr = getYTCurrentTime() || 0;
                if (curr > 1) {
                    window.UseasStore.saveLessonTimestamp(activeCourse.id, activeLesson.id, curr, true);
                }
            } catch (e) {}
        }
        resetAdBlockState(false);
        setYtPassthrough(false);
        stopCustomTimeTracker();
        if (playerModal) {
            playerModal.classList.remove('active');
        }
        if (nativeCourseVideo) {
            try {
                nativeCourseVideo.pause();
                nativeCourseVideo.removeAttribute('src');
                nativeCourseVideo.load();
                nativeCourseVideo.style.display = 'none';
            } catch (e) {}
        }
        clearPlayWatchdog();
        userPlayRequested = false;
        isCurrentlyPlaying = false;
        resetVideoIframeElement('none', 'div');
        syncBodyScrollLock();
        renderCourses();
    }

    // Student Authentication UI Handlers
    function updateStudentHeaderUI() {
        const authOpenBtn = document.getElementById('authOpenBtn');
        const userHeaderProfile = document.getElementById('userHeaderProfile');
        const navAvatarLetter = document.getElementById('navAvatarLetter');
        const dropdownAvatarLetter = document.getElementById('dropdownAvatarLetter');
        const dropdownStudentName = document.getElementById('dropdownStudentName');
        const dropdownStudentEmail = document.getElementById('dropdownStudentEmail');
        const dropdownSucBadge = document.getElementById('dropdownSucBadge');
        const profileDropdown = document.getElementById('profileDropdown');

        const currentStudent = window.UseasStore ? window.UseasStore.getCurrentStudent() : null;

        if (currentStudent) {
            const firstName = currentStudent.fullName ? currentStudent.fullName.trim().split(' ')[0] : 'Student';
            const initial = firstName ? firstName.charAt(0).toUpperCase() : 'S';

            if (navAvatarLetter) navAvatarLetter.textContent = initial;
            if (dropdownAvatarLetter) dropdownAvatarLetter.textContent = initial;
            if (dropdownStudentName) dropdownStudentName.textContent = currentStudent.fullName || 'Student';
            if (dropdownStudentEmail) dropdownStudentEmail.textContent = currentStudent.email || '';
            if (dropdownSucBadge) {
                if (currentStudent.sucCode) {
                    dropdownSucBadge.textContent = currentStudent.sucCode;
                    dropdownSucBadge.style.display = 'inline-block';
                } else {
                    dropdownSucBadge.textContent = '';
                    dropdownSucBadge.style.display = 'none';
                }
            }

            if (authOpenBtn) authOpenBtn.style.display = 'none';
            if (userHeaderProfile) userHeaderProfile.style.display = 'inline-block';
        } else {
            if (authOpenBtn) authOpenBtn.style.display = 'inline-flex';
            if (userHeaderProfile) userHeaderProfile.style.display = 'none';
            if (profileDropdown) profileDropdown.classList.remove('active');
        }
    }

    function setupAuthHandlers() {
        const authModal = document.getElementById('authModal');
        const authOpenBtn = document.getElementById('authOpenBtn');
        const closeAuthBtn = document.getElementById('closeAuthBtn');
        const logoutBtn = document.getElementById('logoutBtn');
        const profileAvatarBtn = document.getElementById('profileAvatarBtn');
        const profileDropdown = document.getElementById('profileDropdown');
        const userHeaderProfile = document.getElementById('userHeaderProfile');

        const tabLoginBtn = document.getElementById('tabLoginBtn');
        const tabSignupBtn = document.getElementById('tabSignupBtn');
        const authModalTitle = document.getElementById('authModalTitle');
        const authErrorBox = document.getElementById('authErrorBox');

        const loginForm = document.getElementById('loginForm');
        const signupForm = document.getElementById('signupForm');
        const abhyasFormContainer = document.getElementById('abhyasFormContainer');
        const authSwitchPrompt = document.getElementById('authSwitchPrompt');

        const abhyasSucForm = document.getElementById('abhyasSucForm');
        const abhyasSucInput = document.getElementById('abhyasSucInput');
        const abhyasSucSubmitBtn = document.getElementById('abhyasSucSubmitBtn');

        if (profileAvatarBtn && profileDropdown) {
            profileAvatarBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                const isActive = profileDropdown.classList.toggle('active');
                profileAvatarBtn.setAttribute('aria-expanded', isActive ? 'true' : 'false');
            });
        }

        document.addEventListener('click', (e) => {
            if (profileDropdown && profileDropdown.classList.contains('active')) {
                if (userHeaderProfile && !userHeaderProfile.contains(e.target)) {
                    profileDropdown.classList.remove('active');
                    if (profileAvatarBtn) profileAvatarBtn.setAttribute('aria-expanded', 'false');
                }
            }
        });

        function openAuthModal(mode = 'login') {
            if (!authModal) return;
            authModal.classList.add('active');
            syncBodyScrollLock();
            switchAuthTab(mode);
        }

        window.__openUseasAuthModal = openAuthModal;

        function closeAuthModal() {
            if (!authModal) return;
            authModal.classList.remove('active');
            syncBodyScrollLock();
            hideAuthError();
        }

        const authTabsContainer = document.querySelector('.auth-tabs');

        function switchAuthTab(mode) {
            hideAuthError();
            if (mode === 'signup') {
                if (authTabsContainer) authTabsContainer.style.display = 'flex';
                if (tabLoginBtn) tabLoginBtn.classList.remove('active');
                if (tabSignupBtn) tabSignupBtn.classList.add('active');

                if (loginForm) loginForm.style.display = 'none';
                if (signupForm) signupForm.style.display = 'flex';
                if (abhyasFormContainer) abhyasFormContainer.style.display = 'none';

                if (authModalTitle) authModalTitle.textContent = 'Create Student Account';
                if (authSwitchPrompt) {
                    authSwitchPrompt.innerHTML = `Already have an account? <a href="#" id="authSwitchLink" style="color: var(--primary-dark); font-weight: 700;">Log In here</a>`;
                    rebindSwitchLink();
                }
            } else if (mode === 'abhyas') {
                if (authTabsContainer) authTabsContainer.style.display = 'none';
                if (tabLoginBtn) tabLoginBtn.classList.remove('active');
                if (tabSignupBtn) tabSignupBtn.classList.remove('active');

                if (loginForm) loginForm.style.display = 'none';
                if (signupForm) signupForm.style.display = 'none';
                if (abhyasFormContainer) abhyasFormContainer.style.display = 'flex';
                if (abhyasSucForm) abhyasSucForm.style.display = 'flex';
                const detailsCardEl = document.getElementById('abhyasDetailsCard');
                if (detailsCardEl) detailsCardEl.style.display = 'none';

                if (authModalTitle) authModalTitle.textContent = 'Abhyas SUC Login';
                if (authSwitchPrompt) {
                    authSwitchPrompt.innerHTML = `Want standard email login? <a href="#" id="authSwitchLink" style="color: var(--primary-dark); font-weight: 700;">Log In here</a>`;
                    rebindSwitchLink();
                }
            } else {
                if (authTabsContainer) authTabsContainer.style.display = 'flex';
                if (tabLoginBtn) tabLoginBtn.classList.add('active');
                if (tabSignupBtn) tabSignupBtn.classList.remove('active');

                if (loginForm) loginForm.style.display = 'flex';
                if (signupForm) signupForm.style.display = 'none';
                if (abhyasFormContainer) abhyasFormContainer.style.display = 'none';

                if (authModalTitle) authModalTitle.textContent = 'Student Portal Login';
                if (authSwitchPrompt) {
                    authSwitchPrompt.innerHTML = `Don't have an account? <a href="#" id="authSwitchLink" style="color: var(--primary-dark); font-weight: 700;">Sign Up here</a>`;
                    rebindSwitchLink();
                }
            }
        }

        function rebindSwitchLink() {
            const link = document.getElementById('authSwitchLink');
            if (link) {
                link.addEventListener('click', (e) => {
                    e.preventDefault();
                    const isSignup = signupForm && signupForm.style.display !== 'none';
                    switchAuthTab(isSignup ? 'login' : 'signup');
                });
            }
        }

        function showAuthError(msg) {
            if (authErrorBox) {
                authErrorBox.textContent = msg;
                authErrorBox.style.display = 'block';
            }
        }

        function hideAuthError() {
            if (authErrorBox) {
                authErrorBox.style.display = 'none';
                authErrorBox.textContent = '';
            }
        }

        if (authOpenBtn) authOpenBtn.addEventListener('click', () => openAuthModal('login'));
        if (closeAuthBtn) closeAuthBtn.addEventListener('click', closeAuthModal);

        if (authModal) {
            authModal.addEventListener('click', (e) => {
                if (e.target === authModal) closeAuthModal();
            });
        }

        if (logoutBtn) {
            logoutBtn.addEventListener('click', async () => {
                if (profileDropdown) profileDropdown.classList.remove('active');
                if (window.UseasStore) await window.UseasStore.logoutStudent();
                updateStudentHeaderUI();
                showToast('Logged out of student account.', 'info');
            });
        }

        // Student Password Change Modal Handlers
        const openChangePasswordBtn = document.getElementById('openChangePasswordBtn');
        const openLoginChangePwBtn = document.getElementById('openLoginChangePwBtn');
        const changePasswordModal = document.getElementById('changePasswordModal');
        const closeChangePasswordBtn = document.getElementById('closeChangePasswordBtn');
        const cancelChangePasswordBtn = document.getElementById('cancelChangePasswordBtn');
        const changePasswordForm = document.getElementById('changePasswordForm');
        const cpErrorBox = document.getElementById('cpErrorBox');
        const cpAccountSubtitle = document.getElementById('cpAccountSubtitle');
        const cpIdentifierGroup = document.getElementById('cpIdentifierGroup');
        const cpIdentifierInput = document.getElementById('cpIdentifierInput');
        const cpCurrentPasswordGroup = document.getElementById('cpCurrentPasswordGroup');
        const cpCurrentPasswordInput = document.getElementById('cpCurrentPasswordInput');
        const cpNewPasswordInput = document.getElementById('cpNewPasswordInput');
        const cpConfirmPasswordInput = document.getElementById('cpConfirmPasswordInput');

        function showCpError(msg) {
            if (cpErrorBox) {
                cpErrorBox.textContent = msg;
                cpErrorBox.style.display = 'block';
            }
        }

        function hideCpError() {
            if (cpErrorBox) {
                cpErrorBox.style.display = 'none';
                cpErrorBox.textContent = '';
            }
        }

        function openChangePasswordModal(prefillIdentifier = '') {
            if (!changePasswordModal) return;
            if (profileDropdown) profileDropdown.classList.remove('active');
            if (profileAvatarBtn) profileAvatarBtn.setAttribute('aria-expanded', 'false');
            hideCpError();
            if (changePasswordForm) changePasswordForm.reset();

            changePasswordModal.querySelectorAll('.toggle-pw-vis-btn').forEach(btn => {
                const targetId = btn.getAttribute('data-target');
                const input = targetId ? document.getElementById(targetId) : null;
                if (input) input.type = 'password';
                const icon = btn.querySelector('i');
                if (icon) icon.className = 'fa-regular fa-eye';
            });

            const fbUser = window.UseasFirebase && typeof window.UseasFirebase.getCurrentAuthUser === 'function'
                ? window.UseasFirebase.getCurrentAuthUser()
                : null;
            const currentStudent = window.UseasStore ? window.UseasStore.getCurrentStudent() : null;
            const newPwGroup = cpNewPasswordInput ? cpNewPasswordInput.closest('.form-group') : null;
            const confirmPwGroup = cpConfirmPasswordInput ? cpConfirmPasswordInput.closest('.form-group') : null;
            const saveBtn = document.getElementById('saveChangePasswordBtn');

            if (currentStudent && fbUser) {
                const hasPasswordProvider = Array.isArray(fbUser.providerIds) && fbUser.providerIds.includes('password');
                const label = currentStudent.email || currentStudent.fullName || 'your account';
                if (!hasPasswordProvider && Array.isArray(fbUser.providerIds) && fbUser.providerIds.includes('google.com')) {
                    if (cpAccountSubtitle) {
                        cpAccountSubtitle.textContent = `${label} uses Google Sign-In. Manage your password in Google Account settings.`;
                    }
                    if (cpIdentifierGroup) cpIdentifierGroup.style.display = 'none';
                    if (cpIdentifierInput) cpIdentifierInput.required = false;
                    if (cpCurrentPasswordGroup) cpCurrentPasswordGroup.style.display = 'none';
                    if (cpCurrentPasswordInput) cpCurrentPasswordInput.required = false;
                    if (newPwGroup) newPwGroup.style.display = 'none';
                    if (cpNewPasswordInput) cpNewPasswordInput.required = false;
                    if (confirmPwGroup) confirmPwGroup.style.display = 'none';
                    if (cpConfirmPasswordInput) cpConfirmPasswordInput.required = false;
                    if (saveBtn) saveBtn.style.display = 'none';
                } else {
                    if (cpAccountSubtitle) cpAccountSubtitle.textContent = `Update password for ${label}`;
                    if (cpIdentifierGroup) cpIdentifierGroup.style.display = 'none';
                    if (cpIdentifierInput) cpIdentifierInput.required = false;
                    if (cpCurrentPasswordGroup) cpCurrentPasswordGroup.style.display = hasPasswordProvider ? 'flex' : 'none';
                    if (cpCurrentPasswordInput) cpCurrentPasswordInput.required = hasPasswordProvider;
                    if (newPwGroup) newPwGroup.style.display = 'flex';
                    if (cpNewPasswordInput) cpNewPasswordInput.required = true;
                    if (confirmPwGroup) confirmPwGroup.style.display = 'flex';
                    if (cpConfirmPasswordInput) cpConfirmPasswordInput.required = true;
                    if (saveBtn) {
                        saveBtn.style.display = 'inline-flex';
                        saveBtn.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Update Password';
                    }
                }
            } else {
                if (cpAccountSubtitle) {
                    cpAccountSubtitle.textContent = 'Enter your registered email to receive a Firebase password reset link.';
                }
                if (cpIdentifierGroup) cpIdentifierGroup.style.display = 'flex';
                if (cpIdentifierInput) {
                    cpIdentifierInput.required = true;
                    cpIdentifierInput.value = prefillIdentifier || '';
                }
                if (cpCurrentPasswordGroup) cpCurrentPasswordGroup.style.display = 'none';
                if (cpCurrentPasswordInput) cpCurrentPasswordInput.required = false;
                if (newPwGroup) newPwGroup.style.display = 'none';
                if (cpNewPasswordInput) cpNewPasswordInput.required = false;
                if (confirmPwGroup) confirmPwGroup.style.display = 'none';
                if (cpConfirmPasswordInput) cpConfirmPasswordInput.required = false;
                if (saveBtn) {
                    saveBtn.style.display = 'inline-flex';
                    saveBtn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Send Reset Email';
                }
            }

            changePasswordModal.classList.add('active');
            syncBodyScrollLock();
        }

        function closeChangePasswordModal() {
            if (!changePasswordModal) return;
            changePasswordModal.classList.remove('active');
            syncBodyScrollLock();
            hideCpError();
        }

        if (openChangePasswordBtn) {
            openChangePasswordBtn.addEventListener('click', () => openChangePasswordModal());
        }

        if (openLoginChangePwBtn) {
            openLoginChangePwBtn.addEventListener('click', () => {
                const loginIdInput = document.getElementById('loginIdInput');
                const prefill = loginIdInput ? loginIdInput.value.trim() : '';
                closeAuthModal();
                openChangePasswordModal(prefill);
            });
        }

        if (closeChangePasswordBtn) closeChangePasswordBtn.addEventListener('click', closeChangePasswordModal);
        if (cancelChangePasswordBtn) cancelChangePasswordBtn.addEventListener('click', closeChangePasswordModal);
        if (changePasswordModal) {
            changePasswordModal.addEventListener('click', (e) => {
                if (e.target === changePasswordModal) closeChangePasswordModal();
            });
            changePasswordModal.querySelectorAll('.toggle-pw-vis-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    const targetId = btn.getAttribute('data-target');
                    const input = targetId ? document.getElementById(targetId) : null;
                    if (!input) return;
                    const show = input.type === 'password';
                    input.type = show ? 'text' : 'password';
                    const icon = btn.querySelector('i');
                    if (icon) icon.className = show ? 'fa-regular fa-eye-slash' : 'fa-regular fa-eye';
                });
            });
        }

        if (changePasswordForm) {
            changePasswordForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                hideCpError();
                if (!window.UseasStore) return;

                const currentStudent = window.UseasStore.getCurrentStudent();
                const fbUser = window.UseasFirebase && typeof window.UseasFirebase.getCurrentAuthUser === 'function'
                    ? window.UseasFirebase.getCurrentAuthUser()
                    : null;
                const identifier = cpIdentifierInput ? cpIdentifierInput.value.trim() : '';
                const currentPassword = cpCurrentPasswordInput ? cpCurrentPasswordInput.value : '';
                const newPassword = cpNewPasswordInput ? cpNewPasswordInput.value : '';
                const confirmPassword = cpConfirmPasswordInput ? cpConfirmPasswordInput.value : '';

                if (!currentStudent || !fbUser) {
                    if (!identifier || !identifier.includes('@')) {
                        showCpError('Please enter your registered Email address.');
                        return;
                    }
                    const resetRes = await window.UseasStore.changeStudentPassword({ identifier });
                    if (resetRes && resetRes.error) {
                        showCpError(resetRes.error);
                        return;
                    }
                    closeChangePasswordModal();
                    changePasswordForm.reset();
                    showToast((resetRes && resetRes.message) || 'Password reset email sent! Check your inbox.', 'success');
                    return;
                }

                if (newPassword.length < 6) {
                    showCpError('New password must be at least 6 characters long.');
                    return;
                }
                if (newPassword !== confirmPassword) {
                    showCpError('New password and confirm password do not match.');
                    return;
                }

                const res = await window.UseasStore.changeStudentPassword({
                    studentId: currentStudent.id,
                    identifier,
                    currentPassword,
                    newPassword
                });

                if (res && res.error) {
                    showCpError(res.error);
                    return;
                }

                closeChangePasswordModal();
                changePasswordForm.reset();
                updateStudentHeaderUI();
                showToast('Password changed successfully!', 'success');
            });
        }

        if (tabLoginBtn) tabLoginBtn.addEventListener('click', () => switchAuthTab('login'));
        if (tabSignupBtn) tabSignupBtn.addEventListener('click', () => switchAuthTab('signup'));

        document.querySelectorAll('.abhyasTriggerBtn').forEach(btn => {
            btn.addEventListener('click', () => {
                if (isAbhyasLoginPublished()) {
                    switchAuthTab('abhyas');
                }
            });
        });

        syncAbhyasLoginVisibility();
        syncSiteSettingsAndAccess();
        window.addEventListener('site-settings-updated', () => {
            syncAbhyasLoginVisibility();
            syncSiteSettingsAndAccess();
            if (!isAbhyasLoginPublished() && abhyasFormContainer && abhyasFormContainer.style.display !== 'none') {
                switchAuthTab('login');
            }
        });

        rebindSwitchLink();

        // ABHYAS FLOW HANDLER (Extracts last 10 digits, fetches Name, SUC Code, Email ID, Group from APIs, and displays all 4)
        const abhyasDetailsCard = document.getElementById('abhyasDetailsCard');
        const abhyasStudentName = document.getElementById('abhyasStudentName');
        const abhyasStudentSuc = document.getElementById('abhyasStudentSuc');
        const abhyasStudentEmail = document.getElementById('abhyasStudentEmail');
        const abhyasStudentGroup = document.getElementById('abhyasStudentGroup');
        const abhyasBackBtn = document.getElementById('abhyasBackBtn');
        const abhyasConfirmLoginBtn = document.getElementById('abhyasConfirmLoginBtn');
        let verifiedAbhyasStudent = null;

        async function fetchAbhyasStudentClient(sucCode) {
            try {
                const resp = await fetch(`/api/abhyas/student/${encodeURIComponent(sucCode)}`);
                const contentType = resp.headers.get('content-type') || '';
                if (contentType.includes('application/json')) {
                    const json = await resp.json();
                    if (resp.ok && json.status === 'success' && json.data) {
                        return { ok: true, data: json.data };
                    }
                    if (resp.status === 404 || resp.status === 400) {
                        return { ok: false, message: json.message };
                    }
                }
            } catch (e) {}

            // Direct CORS fallback to Aditya APIs (extracting ONLY name, sucCode, email, group/section)
            const fetchDirect = async (url) => {
                try {
                    const r = await fetch(url, { method: 'GET', headers: { Accept: 'application/json' } });
                    if (!r.ok) return null;
                    return await r.json();
                } catch (e) {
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
                return {
                    ok: true,
                    data: {
                        name,
                        sucCode: suc || sucCode,
                        email,
                        group
                    }
                };
            }

            return {
                ok: false,
                message: `No student records found for SUC Code: ${sucCode}. Please check your code.`
            };
        }

        if (abhyasSucForm) {
            abhyasSucForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                hideAuthError();

                const rawVal = abhyasSucInput ? abhyasSucInput.value.trim() : '';
                const decodedVal = (window.UseasStore && typeof window.UseasStore.decodeAbhyasInput === 'function')
                    ? window.UseasStore.decodeAbhyasInput(rawVal)
                    : { sucCode: '', decodedText: rawVal, decodedUrl: '' };

                const digitsOnly = (decodedVal.sucCode || decodedVal.decodedText || rawVal).replace(/\D/g, '');
                if (digitsOnly.length < 10) {
                    showAuthError('Please enter a valid 10-digit Abhyas SUC number or encoded Abhyas URL link.');
                    return;
                }
                const sucCode = digitsOnly.slice(-10);
                if (abhyasSucInput) abhyasSucInput.value = sucCode;

                if (abhyasSucSubmitBtn) {
                    abhyasSucSubmitBtn.disabled = true;
                    abhyasSucSubmitBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Fetching Details...`;
                }

                try {
                    const result = await fetchAbhyasStudentClient(sucCode);
                    if (result.ok && result.data) {
                        const sData = result.data;
                        const normSuc = (sData.sucCode || sucCode).trim().toUpperCase();
                        const apiEmail = (sData.email || '').trim().toLowerCase();
                        const existingStudent = window.UseasStore ? window.UseasStore.getStudentBySucOrEmail(normSuc, apiEmail) : null;

                        const resolvedName = (sData.name || (existingStudent && existingStudent.fullName) || 'Abhyas Student').trim();
                        const resolvedEmail = (apiEmail || (existingStudent && existingStudent.email) || '').trim().toLowerCase();
                        const resolvedGroup = (sData.group || (existingStudent && existingStudent.group) || 'N/A').trim();

                        verifiedAbhyasStudent = {
                            name: resolvedName,
                            sucCode: normSuc,
                            email: resolvedEmail,
                            group: resolvedGroup
                        };

                        if (abhyasStudentName) abhyasStudentName.textContent = resolvedName || 'N/A';
                        if (abhyasStudentSuc) abhyasStudentSuc.textContent = normSuc;
                        if (abhyasStudentEmail) abhyasStudentEmail.textContent = resolvedEmail || 'Not provided';
                        if (abhyasStudentGroup) abhyasStudentGroup.textContent = resolvedGroup || 'N/A';

                        if (abhyasSucForm) abhyasSucForm.style.display = 'none';
                        if (abhyasDetailsCard) abhyasDetailsCard.style.display = 'flex';
                    } else {
                        showAuthError(result.message || `No student records found for SUC Code: ${sucCode}. Please check your code.`);
                    }
                } catch (err) {
                    showAuthError('Unable to verify Abhyas SUC code right now. Please try again.');
                } finally {
                    if (abhyasSucSubmitBtn) {
                        abhyasSucSubmitBtn.disabled = false;
                        abhyasSucSubmitBtn.innerHTML = `<i class="fa-solid fa-magnifying-glass"></i> Fetch Student Details`;
                    }
                }
            });
        }

        if (abhyasBackBtn) {
            abhyasBackBtn.addEventListener('click', () => {
                hideAuthError();
                verifiedAbhyasStudent = null;
                if (abhyasDetailsCard) abhyasDetailsCard.style.display = 'none';
                if (abhyasSucForm) abhyasSucForm.style.display = 'flex';
                if (abhyasSucInput) abhyasSucInput.focus();
            });
        }

        if (abhyasConfirmLoginBtn) {
            abhyasConfirmLoginBtn.addEventListener('click', async () => {
                if (!verifiedAbhyasStudent) return;
                hideAuthError();
                const prevHtml = abhyasConfirmLoginBtn.innerHTML;
                abhyasConfirmLoginBtn.disabled = true;
                abhyasConfirmLoginBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Verifying...';
                try {
                    if (window.UseasStore) {
                        const res = await window.UseasStore.loginOrRegisterAbhyasStudent({
                            name: verifiedAbhyasStudent.name,
                            email: verifiedAbhyasStudent.email,
                            group: verifiedAbhyasStudent.group,
                            sucCode: verifiedAbhyasStudent.sucCode
                        });
                        if (res && res.error) {
                            showAuthError(res.error);
                            return;
                        }
                    }

                    verifiedAbhyasStudent = null;
                    closeAuthModal();
                    if (abhyasSucInput) abhyasSucInput.value = '';
                    if (abhyasDetailsCard) abhyasDetailsCard.style.display = 'none';
                    if (abhyasSucForm) abhyasSucForm.style.display = 'flex';
                    updateStudentHeaderUI();
                    showToast('Abhyas SUC verified! Access to published courses unlocked.', 'success');

                    if (pendingCourseIdAfterAuth) {
                        const targetId = pendingCourseIdAfterAuth;
                        pendingCourseIdAfterAuth = null;
                        handleCourseSelect(targetId);
                    }
                } catch (err) {
                    showAuthError((err && err.message) || 'Could not complete Abhyas verification.');
                } finally {
                    abhyasConfirmLoginBtn.disabled = false;
                    abhyasConfirmLoginBtn.innerHTML = prevHtml;
                }
            });
        }

        const toggleAbhyasLinkToolBtn = document.getElementById('toggleAbhyasLinkToolBtn');
        const abhyasLinkToolBox = document.getElementById('abhyasLinkToolBox');
        const abhyasLinkToolInput = document.getElementById('abhyasLinkToolInput');
        const abhyasClientEncodeBtn = document.getElementById('abhyasClientEncodeBtn');
        const abhyasClientDecodeBtn = document.getElementById('abhyasClientDecodeBtn');
        const abhyasClientCopyBtn = document.getElementById('abhyasClientCopyBtn');
        const abhyasClientApplyBtn = document.getElementById('abhyasClientApplyBtn');
        const abhyasLinkToolOutput = document.getElementById('abhyasLinkToolOutput');
        const abhyasConfiguredUrlBtn = document.getElementById('abhyasConfiguredUrlBtn');

        let lastDecodedAbhyasSuc = '';

        const updateClientAbhyasOutput = (outputText, sucFromText = '') => {
            lastDecodedAbhyasSuc = sucFromText || '';
            if (abhyasLinkToolOutput) {
                abhyasLinkToolOutput.value = outputText;
                abhyasLinkToolOutput.style.display = outputText ? 'block' : 'none';
            }
            if (abhyasClientCopyBtn) {
                abhyasClientCopyBtn.style.display = outputText ? 'inline-flex' : 'none';
            }
            if (abhyasClientApplyBtn) {
                abhyasClientApplyBtn.style.display = sucFromText ? 'inline-flex' : 'none';
            }
        };

        if (toggleAbhyasLinkToolBtn && abhyasLinkToolBox) {
            toggleAbhyasLinkToolBtn.addEventListener('click', () => {
                const isOpen = abhyasLinkToolBox.style.display !== 'none';
                abhyasLinkToolBox.style.display = isOpen ? 'none' : 'flex';
                if (!isOpen && abhyasLinkToolInput) {
                    if (!abhyasLinkToolInput.value && abhyasSucInput && abhyasSucInput.value.trim()) {
                        abhyasLinkToolInput.value = abhyasSucInput.value.trim();
                    }
                    abhyasLinkToolInput.focus();
                }
            });
        }

        if (abhyasClientEncodeBtn) {
            abhyasClientEncodeBtn.addEventListener('click', () => {
                if (!window.UseasStore || typeof window.UseasStore.encodeAbhyasUrl !== 'function') return;
                const raw = (abhyasLinkToolInput && abhyasLinkToolInput.value.trim()) || (abhyasSucInput ? abhyasSucInput.value.trim() : '');
                if (!raw) {
                    showToast('Enter an Abhyas URL or 10-digit SUC code to encode.', 'warning');
                    return;
                }
                const enc = window.UseasStore.encodeAbhyasUrl(raw);
                updateClientAbhyasOutput(enc.encodedPortalLink, enc.sucCode);
            });
        }

        if (abhyasClientDecodeBtn) {
            abhyasClientDecodeBtn.addEventListener('click', () => {
                if (!window.UseasStore || typeof window.UseasStore.decodeAbhyasInput !== 'function') return;
                const raw = (abhyasLinkToolInput && abhyasLinkToolInput.value.trim()) || (abhyasSucInput ? abhyasSucInput.value.trim() : '');
                if (!raw) {
                    showToast('Paste an encoded Abhyas URL link or token to decode.', 'warning');
                    return;
                }
                const dec = window.UseasStore.decodeAbhyasInput(raw);
                const out = dec.decodedUrl || dec.decodedText || dec.sucCode || raw;
                updateClientAbhyasOutput(out, dec.sucCode);
            });
        }

        if (abhyasClientCopyBtn) {
            abhyasClientCopyBtn.addEventListener('click', async () => {
                const val = abhyasLinkToolOutput ? abhyasLinkToolOutput.value.trim() : '';
                if (!val) return;
                try {
                    await navigator.clipboard.writeText(val);
                    showToast('Copied Abhyas URL link!', 'success');
                } catch (e) {
                    if (abhyasLinkToolOutput) {
                        abhyasLinkToolOutput.select();
                        document.execCommand('copy');
                        showToast('Copied Abhyas URL link!', 'success');
                    }
                }
            });
        }

        if (abhyasClientApplyBtn) {
            abhyasClientApplyBtn.addEventListener('click', () => {
                if (lastDecodedAbhyasSuc && abhyasSucInput) {
                    abhyasSucInput.value = lastDecodedAbhyasSuc;
                    showToast(`Decoded SUC ${lastDecodedAbhyasSuc} filled in!`, 'success');
                }
            });
        }

        if (abhyasConfiguredUrlBtn) {
            abhyasConfiguredUrlBtn.addEventListener('click', () => {
                const rawCfg = String(getSiteSettingsSafe().abhyasLoginUrl || '').trim();
                if (!rawCfg || !window.UseasStore) return;
                const dec = window.UseasStore.decodeAbhyasInput(rawCfg);
                if (dec.sucCode && abhyasSucInput) {
                    abhyasSucInput.value = dec.sucCode;
                    return;
                }
                const targetUrl = dec.decodedUrl || rawCfg;
                if (typeof window.__openInAppUrlPlayer === 'function') {
                    closeAuthModal();
                    window.__openInAppUrlPlayer(targetUrl);
                }
            });
        }

        const handleGoogleStudentAuth = async (btnEl) => {
            hideAuthError();
            if (!window.UseasStore || typeof window.UseasStore.signInStudentWithGoogle !== 'function') return;
            const prevHtml = btnEl ? btnEl.innerHTML : '';
            if (btnEl) {
                btnEl.disabled = true;
                btnEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Connecting Google...';
            }
            try {
                const res = await window.UseasStore.signInStudentWithGoogle();
                if (res && res.error) {
                    showAuthError(res.error);
                } else {
                    closeAuthModal();
                    updateStudentHeaderUI();
                    renderCourses();
                    showToast(`Welcome, ${(res.student && res.student.fullName) || 'Student'}!`, 'success');
                    if (pendingCourseIdAfterAuth) {
                        const targetId = pendingCourseIdAfterAuth;
                        pendingCourseIdAfterAuth = null;
                        handleCourseSelect(targetId);
                    }
                }
            } catch (err) {
                showAuthError((err && err.message) || 'Google Sign-In failed.');
            } finally {
                if (btnEl) {
                    btnEl.disabled = false;
                    btnEl.innerHTML = prevHtml;
                }
            }
        };

        const studentGoogleLoginBtn = document.getElementById('studentGoogleLoginBtn');
        const studentGoogleSignupBtn = document.getElementById('studentGoogleSignupBtn');
        if (studentGoogleLoginBtn) {
            studentGoogleLoginBtn.addEventListener('click', () => handleGoogleStudentAuth(studentGoogleLoginBtn));
        }
        if (studentGoogleSignupBtn) {
            studentGoogleSignupBtn.addEventListener('click', () => handleGoogleStudentAuth(studentGoogleSignupBtn));
        }

        if (signupForm) {
            signupForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                hideAuthError();

                const showSuc = isStudentSucFieldVisible();
                const fullName = document.getElementById('signupNameInput').value.trim();
                const sucInputEl = document.getElementById('signupSucInput');
                const sucCode = showSuc && sucInputEl ? sucInputEl.value.trim() : '';
                const email = document.getElementById('signupEmailInput').value.trim();
                const password = document.getElementById('signupPasswordInput').value;
                const confirmPassword = document.getElementById('signupConfirmPasswordInput').value;

                if (!fullName || !email || !password || !confirmPassword || (showSuc && !sucCode)) {
                    showAuthError('Please fill in all student information fields.');
                    return;
                }
                if (password.length < 6) {
                    showAuthError('Password must be at least 6 characters long.');
                    return;
                }
                if (password !== confirmPassword) {
                    showAuthError('Passwords do not match! Please check and re-enter both passwords.');
                    return;
                }

                const signupBtn = document.getElementById('signupSubmitBtn');
                const prevHtml = signupBtn ? signupBtn.innerHTML : '';
                if (signupBtn) {
                    signupBtn.disabled = true;
                    signupBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Creating Account...';
                }

                try {
                    const res = await window.UseasStore.registerStudent({ fullName, sucCode, email, password });
                    if (res.error) {
                        showAuthError(res.error);
                    } else {
                        closeAuthModal();
                        signupForm.reset();
                        updateStudentHeaderUI();
                        renderCourses();
                        showToast(`Welcome, ${res.student.fullName}! Your account is created & logged in.`, 'success');
                        if (pendingCourseIdAfterAuth) {
                            const targetId = pendingCourseIdAfterAuth;
                            pendingCourseIdAfterAuth = null;
                            handleCourseSelect(targetId);
                        }
                    }
                } catch (err) {
                    showAuthError((err && err.message) || 'Could not create student account.');
                } finally {
                    if (signupBtn) {
                        signupBtn.disabled = false;
                        signupBtn.innerHTML = prevHtml;
                    }
                }
            });
        }

        if (loginForm) {
            loginForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                hideAuthError();

                const identifier = document.getElementById('loginIdInput').value.trim();
                const password = document.getElementById('loginPasswordInput').value;

                if (!identifier || !password) {
                    showAuthError('Please enter your registered Email and password.');
                    return;
                }

                const loginBtn = document.getElementById('loginSubmitBtn');
                const prevHtml = loginBtn ? loginBtn.innerHTML : '';
                if (loginBtn) {
                    loginBtn.disabled = true;
                    loginBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Signing In...';
                }

                try {
                    const res = await window.UseasStore.loginStudent(identifier, password);
                    if (res.error) {
                        showAuthError(res.error);
                    } else {
                        closeAuthModal();
                        loginForm.reset();
                        updateStudentHeaderUI();
                        renderCourses();
                        showToast(`Welcome back, ${res.student.fullName}!`, 'success');
                        if (pendingCourseIdAfterAuth) {
                            const targetId = pendingCourseIdAfterAuth;
                            pendingCourseIdAfterAuth = null;
                            handleCourseSelect(targetId);
                        }
                    }
                } catch (err) {
                    showAuthError((err && err.message) || 'Sign in failed.');
                } finally {
                    if (loginBtn) {
                        loginBtn.disabled = false;
                        loginBtn.innerHTML = prevHtml;
                    }
                }
            });
        }
    }

    const navExploreCourses = document.getElementById('navExploreCourses');
    const navTopCourses = document.getElementById('navTopCourses');
    const heroBrowseBtn = document.getElementById('heroBrowseBtn');

    function setActiveNavPill(activeElem) {
        if (navExploreCourses) navExploreCourses.classList.remove('active');
        if (navTopCourses) navTopCourses.classList.remove('active');
        if (activeElem) activeElem.classList.add('active');
    }

    function scrollToCatalogSection() {
        const targetEl = document.getElementById('catalogControls') || document.getElementById('topCoursesSection') || document.getElementById('coursesGrid');
        if (!targetEl) return;
        const navbarEl = document.getElementById('mainNavbar');
        const offset = (navbarEl ? navbarEl.offsetHeight : 64) + 14;
        const top = Math.max(0, targetEl.getBoundingClientRect().top + window.scrollY - offset);
        window.scrollTo({ top, behavior: 'smooth' });
    }

    if (navExploreCourses) {
        navExploreCourses.addEventListener('click', (e) => {
            e.preventDefault();
            setActiveNavPill(navExploreCourses);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    }

    if (navTopCourses) {
        navTopCourses.addEventListener('click', (e) => {
            e.preventDefault();
            setActiveNavPill(navTopCourses);
            scrollToCatalogSection();
        });
    }

    if (heroBrowseBtn) {
        heroBrowseBtn.addEventListener('click', (e) => {
            e.preventDefault();
            setActiveNavPill(navTopCourses);
            scrollToCatalogSection();
        });
    }

    window.addEventListener('scroll', () => {
        const coursesSec = document.getElementById('topCoursesSection') || document.getElementById('coursesGrid');
        if (!coursesSec) return;
        const rect = coursesSec.getBoundingClientRect();
        if (rect.top <= 240) {
            setActiveNavPill(navTopCourses);
        } else {
            setActiveNavPill(navExploreCourses);
        }
    }, { passive: true });
});
