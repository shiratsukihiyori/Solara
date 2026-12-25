const dom = {
    container: document.getElementById("mainContainer"),
    backgroundStage: document.getElementById("backgroundStage"),
    backgroundBaseLayer: document.getElementById("backgroundBaseLayer"),
    backgroundTransitionLayer: document.getElementById("backgroundTransitionLayer"),
    playlist: document.getElementById("playlist"),
    playlistItems: document.getElementById("playlistItems"),
    favorites: document.getElementById("favorites"),
    favoriteItems: document.getElementById("favoriteItems"),
    lyrics: document.getElementById("lyrics"),
    lyricsScroll: document.getElementById("lyricsScroll"),
    lyricsContent: document.getElementById("lyricsContent"),
    mobileInlineLyrics: document.getElementById("mobileInlineLyrics"),
    mobileInlineLyricsScroll: document.getElementById("mobileInlineLyricsScroll"),
    mobileInlineLyricsContent: document.getElementById("mobileInlineLyricsContent"),
    audioPlayer: document.getElementById("audioPlayer"),
    themeToggleButton: document.getElementById("themeToggleButton"),
    loadOnlineBtn: document.getElementById("loadOnlineBtn"),
    showPlaylistBtn: document.getElementById("showPlaylistBtn"),
    showLyricsBtn: document.getElementById("showLyricsBtn"),
    desktopLyricsToggle: document.getElementById("desktopLyricsToggle"),
    searchInput: document.getElementById("searchInput"),
    searchBtn: document.getElementById("searchBtn"),
    sourceSelectButton: document.getElementById("sourceSelectButton"),
    sourceSelectLabel: document.getElementById("sourceSelectLabel"),
    sourceMenu: document.getElementById("sourceMenu"),
    searchResults: document.getElementById("searchResults"),
    searchResultsList: document.getElementById("searchResultsList"),
    notification: document.getElementById("notification"),
    albumCover: document.getElementById("albumCover"),
    currentSongTitle: document.getElementById("currentSongTitle"),
    currentSongArtist: document.getElementById("currentSongArtist"),
    controlAlbumArt: document.getElementById("controlAlbumArt"),
    nowPlayingTitle: document.getElementById("nowPlayingTitle"),
    nowPlayingArtist: document.getElementById("nowPlayingArtist"),
    debugInfo: document.getElementById("debugInfo"),
    importSelectedBtn: document.getElementById("importSelectedBtn"),
    importSelectedCount: document.getElementById("importSelectedCount"),
    importSelectedMenu: document.getElementById("importSelectedMenu"),
    importToPlaylist: document.getElementById("importToPlaylist"),
    importToFavorites: document.getElementById("importToFavorites"),
    importPlaylistBtn: document.getElementById("importPlaylistBtn"),
    exportPlaylistBtn: document.getElementById("exportPlaylistBtn"),
    importPlaylistInput: document.getElementById("importPlaylistInput"),
    clearPlaylistBtn: document.getElementById("clearPlaylistBtn"),
    mobileImportPlaylistBtn: document.getElementById("mobileImportPlaylistBtn"),
    mobileExportPlaylistBtn: document.getElementById("mobileExportPlaylistBtn"),
    playModeBtn: document.getElementById("playModeBtn"),
    playPauseBtn: document.getElementById("playPauseBtn"),
    progressBar: document.getElementById("progressBar"),
    currentTimeDisplay: document.getElementById("currentTimeDisplay"),
    durationDisplay: document.getElementById("durationDisplay"),
    volumeSlider: document.getElementById("volumeSlider"),
    volumeIcon: document.getElementById("volumeIcon"),
    qualityToggle: document.getElementById("qualityToggle"),
    playerQualityMenu: document.getElementById("playerQualityMenu"),
    qualityLabel: document.getElementById("qualityLabel"),
    mobileToolbarTitle: document.getElementById("mobileToolbarTitle"),
    mobileSearchToggle: document.getElementById("mobileSearchToggle"),
    mobileSearchClose: document.getElementById("mobileSearchClose"),
    mobilePanelClose: document.getElementById("mobilePanelClose"),
    mobileClearPlaylistBtn: document.getElementById("mobileClearPlaylistBtn"),
    mobilePlaylistActions: document.getElementById("mobilePlaylistActions"),
    mobileFavoritesActions: document.getElementById("mobileFavoritesActions"),
    mobileAddAllFavoritesBtn: document.getElementById("mobileAddAllFavoritesBtn"),
    mobileImportFavoritesBtn: document.getElementById("mobileImportFavoritesBtn"),
    mobileExportFavoritesBtn: document.getElementById("mobileExportFavoritesBtn"),
    mobileClearFavoritesBtn: document.getElementById("mobileClearFavoritesBtn"),
    mobileOverlayScrim: document.getElementById("mobileOverlayScrim"),
    mobileExploreButton: document.getElementById("mobileExploreButton"),
    mobileQualityToggle: document.getElementById("mobileQualityToggle"),
    mobileQualityLabel: document.getElementById("mobileQualityLabel"),
    mobilePanel: document.getElementById("mobilePanel"),
    mobileQueueToggle: document.getElementById("mobileQueueToggle"),
    shuffleToggleBtn: document.getElementById("shuffleToggleBtn"),
    searchArea: document.getElementById("searchArea"),
    libraryTabs: Array.from(document.querySelectorAll(".playlist-tab[data-target]")),
    addAllFavoritesBtn: document.getElementById("addAllFavoritesBtn"),
    importFavoritesBtn: document.getElementById("importFavoritesBtn"),
    exportFavoritesBtn: document.getElementById("exportFavoritesBtn"),
    importFavoritesInput: document.getElementById("importFavoritesInput"),
    clearFavoritesBtn: document.getElementById("clearFavoritesBtn"),
    currentFavoriteToggle: document.getElementById("currentFavoriteToggle"),
    settingsModal: document.getElementById("settingsModal"),
    closeSettingsBtn: document.getElementById("closeSettingsBtn"),
    saveSettingsBtn: document.getElementById("saveSettingsBtn"),
    openSettingsBtn: document.getElementById("openSettingsBtn"),
    radarGenreList: document.getElementById("radarGenreList"),
    fallbackPlaylistIds: document.getElementById("fallbackPlaylistIds"),
    loadCustomPlaylistBtn: document.getElementById("loadCustomPlaylistBtn"),
    heartbeatModeCheckbox: document.getElementById("heartbeatMode"),
    logo: document.querySelector(".header h1"),
};

// ===== 媒体门面：普通源走 <audio>，YouTube Music 走官方 IFrame 播放器 =====
const _realAudio = dom.audioPlayer;
const _ytBridge = {
    mode: false,
    apiPromise: null,
    player: null,
    ready: false,
    videoId: null,
    ended: false,
    volume: 0.8,
    lastState: -1,
    pollTimer: null,
};
const _mediaListeners = new Map();

function _emitMedia(type) {
    const set = _mediaListeners.get(type);
    if (!set) return;
    for (const fn of Array.from(set)) {
        try { fn({ type, target: dom.audioPlayer }); } catch (error) { console.error(error); }
    }
}

['loadedmetadata', 'durationchange', 'play', 'pause', 'timeupdate', 'seeking', 'seeked', 'ended', 'error', 'ratechange', 'waiting', 'canplay'].forEach((type) => {
    _realAudio.addEventListener(type, () => { if (!_ytBridge.mode) _emitMedia(type); });
});

function _ensureYouTubeContainer() {
    let container = document.getElementById('youtubeBridge');
    if (!container) {
        container = document.createElement('div');
        container.id = 'youtubeBridge';
        container.style.cssText = 'position:fixed;left:-9999px;top:-9999px;width:320px;height:180px;opacity:0;pointer-events:none;';
        document.body.appendChild(container);
    }
    return container;
}

function _loadYouTubeApi() {
    if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
    if (_ytBridge.apiPromise) return _ytBridge.apiPromise;
    _ytBridge.apiPromise = new Promise((resolve, reject) => {
        const previous = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = function () {
            if (typeof previous === 'function') previous();
            resolve(window.YT);
        };
        const script = document.createElement('script');
        script.src = 'https://www.youtube.com/iframe_api';
        script.onerror = () => reject(new Error('YouTube 播放器脚本加载失败'));
        document.head.appendChild(script);
    });
    return _ytBridge.apiPromise;
}

function _startYouTubePoll() {
    if (_ytBridge.pollTimer) return;
    _ytBridge.pollTimer = window.setInterval(() => {
        if (!_ytBridge.mode || !_ytBridge.player || !_ytBridge.ready) return;
        let playerState = -1;
        try { playerState = _ytBridge.player.getPlayerState(); } catch (_) {}
        if (playerState === 1 && _ytBridge.lastState !== 1) _emitMedia('play');
        if (playerState === 2 && _ytBridge.lastState === 1) _emitMedia('pause');
        if (playerState === 0 && !_ytBridge.ended) {
            _ytBridge.ended = true;
            _emitMedia('pause');
            _emitMedia('ended');
        }
        if (playerState !== _ytBridge.lastState) {
            _ytBridge.lastState = playerState;
            _emitMedia('durationchange');
        }
        if (playerState === 1) _emitMedia('timeupdate');
    }, 400);
}

function _stopYouTubePoll() {
    if (_ytBridge.pollTimer) {
        window.clearInterval(_ytBridge.pollTimer);
        _ytBridge.pollTimer = null;
    }
}

async function _loadYouTubeVideo(videoId) {
    _ytBridge.mode = true;
    _ytBridge.videoId = videoId;
    _ytBridge.fallbackFor = null;
    _ytBridge.ended = false;
    _ytBridge.lastState = -1;
    try { _realAudio.pause(); } catch (_) {}
    try { _realAudio.removeAttribute('src'); } catch (_) {}

    let YT;
    try {
        YT = await Promise.race([
            _loadYouTubeApi(),
            new Promise((_, reject) => window.setTimeout(() => reject(new Error('YouTube 脚本加载超时')), 10000)),
        ]);
    } catch (error) {
        console.warn('YouTube 直连不可用，切换服务器线路', error);
        return _youtubeServerFallback(videoId);
    }

    if (_ytBridge.player && _ytBridge.ready) {
        try {
            _ytBridge.player.loadVideoById({ videoId });
            _ytBridge.player.setVolume(Math.round(_ytBridge.volume * 100));
        } catch (_) {}
        _startYouTubePoll();
        window.setTimeout(() => { _emitMedia('loadedmetadata'); _emitMedia('durationchange'); }, 300);
        return;
    }

    const container = _ensureYouTubeContainer();
    await new Promise((resolve) => {
        new YT.Player(container, {
            videoId,
            width: 320,
            height: 180,
            playerVars: {
                autoplay: 1,
                controls: 0,
                disablekb: 1,
                fs: 0,
                playsinline: 1,
                rel: 0,
                origin: window.location.origin,
            },
            events: {
                onReady: (event) => {
                    _ytBridge.player = event.target;
                    _ytBridge.ready = true;
                    try { _ytBridge.player.setVolume(Math.round(_ytBridge.volume * 100)); } catch (_) {}
                    _startYouTubePoll();
                    window.setTimeout(() => { _emitMedia('loadedmetadata'); _emitMedia('durationchange'); }, 100);
                    resolve();
                },
                onError: () => {
                    _youtubeServerFallback(videoId);
                },
            },
        });
        window.setTimeout(resolve, 15000);
    });
}

async function _youtubeServerFallback(videoId) {
    if (!videoId || _ytBridge.fallbackFor === videoId) return;
    _ytBridge.fallbackFor = videoId;
    _stopYouTubePlayback();
    try {
        const data = await API.fetchJson(`/api/music?type=url&source=youtube&id=${encodeURIComponent(videoId)}&fallback=1`);
        if (!data || !data.url) throw new Error(data && data.error ? data.error : '服务器线路不可用');
        // 服务器被 YouTube 判定机器人：交给用户浏览器验证
        const probe = await fetch(data.url, { headers: { Range: "bytes=0-1023" } });
        if (!probe.ok) {
            const info = await probe.json().catch(() => null);
            if (info && info.needVerify) {
                showYouTubeVerify(videoId);
                return;
            }
            throw new Error(info && info.error ? info.error : `服务器线路异常 (${probe.status})`);
        }
        _realAudio.src = data.url;
        _realAudio.load();
        try { await _realAudio.play(); } catch (_) {}
        if (typeof showNotification === 'function') {
            showNotification('YouTube 直连不可用，已切换到服务器线路', 'warning');
        }
    } catch (error) {
        console.error('YouTube 服务器兜底失败', error);
        // 服务器被 YouTube 风控拦截：把验证交回用户浏览器
        showYouTubeVerify(videoId);
    }
}

// 探测用户浏览器能否访问 YouTube（ytimg 可达 ≈ YouTube 可达）
function probeYouTubeReachable(timeoutMs = 4000) {
    return new Promise((resolve) => {
        const img = new Image();
        let settled = false;
        const done = (ok) => {
            if (settled) return;
            settled = true;
            resolve(ok);
        };
        const timer = window.setTimeout(() => done(false), timeoutMs);
        img.onload = () => { window.clearTimeout(timer); done(true); };
        img.onerror = () => { window.clearTimeout(timer); done(false); };
        img.src = `https://i.ytimg.com/vi/dQw4w9WgXcQ/default.jpg?_=${Date.now()}`;
    });
}

// 按访问者 IP 决定 YouTube 播放线路：境外直连官方 iframe，境内/不可达走服务器流
let _ytPlaybackMode = null;

async function resolveYouTubePlaybackMode() {
    if (window.__solaraForceYouTubeMode) return window.__solaraForceYouTubeMode;
    if (_ytPlaybackMode) return _ytPlaybackMode;
    try {
        const res = await fetch("/api/geo", { headers: { Accept: "application/json" } });
        const data = await res.json();
        if (data && typeof data.cn === "boolean") {
            _ytPlaybackMode = data.cn ? "server" : "direct";
            debugLog(`[YouTube] 地区 ${data.country || "?"} → ${_ytPlaybackMode === "server" ? "服务器线路" : "直连线路"}`);
            return _ytPlaybackMode;
        }
    } catch (error) {
        // /api/geo 不可用时退回探测
    }
    const reachable = await probeYouTubeReachable(2500);
    _ytPlaybackMode = reachable ? "direct" : "server";
    debugLog(`[YouTube] 探测 → ${_ytPlaybackMode === "server" ? "服务器线路" : "直连线路"}`);
    return _ytPlaybackMode;
}

// 在用户浏览器里显示可见的 YouTube 播放器，让用户自行完成人机验证/登录后再播放
function showYouTubeVerify(videoId) {
    let panel = document.getElementById('ytVerifyPanel');
    if (!panel) {
        panel = document.createElement('div');
        panel.id = 'ytVerifyPanel';
        panel.className = 'yt-verify-overlay';
        panel.innerHTML = `
            <div class="yt-verify-box">
                <div class="yt-verify-head">
                    <strong>YouTube 需要验证</strong>
                    <button type="button" class="yt-verify-close" aria-label="关闭">×</button>
                </div>
                <p class="yt-verify-hint">服务器线路被 YouTube 风控拦截。请在下方的官方播放器里完成验证（如有）并点击播放。</p>
                <div id="ytVerifyHost" class="yt-verify-player"></div>
            </div>
        `;
        document.body.appendChild(panel);
        panel.querySelector('.yt-verify-close').addEventListener('click', () => {
            try { _ytBridge.player?.pauseVideo?.(); } catch (_) {}
            panel.classList.remove('show');
        });
    }
    panel.classList.add('show');
    panel.dataset.videoId = videoId;

    const host = panel.querySelector('#ytVerifyHost');
    const hintEl = panel.querySelector('.yt-verify-hint');

    probeYouTubeReachable().then((reachable) => {
        if (!reachable) {
            if (hintEl) {
                hintEl.textContent = '直连不可用，已通过服务器代理加载官方播放器。若出现图片验证（类似 Steam 的九宫格），完成后点播放即可。';
            }
            mountEmbed(true);
            return;
        }
        mountEmbed(false);
    });

    const mountEmbed = (useProxy) => {
        if (hintEl) {
            hintEl.textContent = useProxy
                ? '已通过服务器代理加载官方播放器。若出现验证提示，按页面指引完成即可；请勿在此输入 Google 账号密码。'
                : '请在下方的官方播放器里完成验证（如有）并点击播放。';
        }
    host.innerHTML = '';
    try { _ytBridge.player?.destroy?.(); } catch (_) {}
    _ytBridge.player = null;
    _ytBridge.ready = false;
    _ytBridge.mode = true;
    _ytBridge.videoId = videoId;
    _ytBridge.ended = false;
    if (hintEl) {
        hintEl.textContent = '服务器线路被 YouTube 风控拦截。请在下方的官方播放器里完成验证（如有）并点击播放。';
    }
    // 直接使用官方 embed iframe（不依赖 IFrame API，加载失败也能显示）
    const iframe = document.createElement('iframe');
    iframe.src = useProxy
        ? `/embed/${encodeURIComponent(videoId)}`
        : `https://www.youtube.com/embed/${encodeURIComponent(videoId)}?autoplay=1&rel=0&playsinline=1`;
    iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
    iframe.allowFullscreen = true;
    iframe.style.cssText = 'width:100%;height:100%;border:0;';
    host.appendChild(iframe);
    };
}

function _stopYouTubePlayback() {
    _stopYouTubePoll();
    if (_ytBridge.player && _ytBridge.ready) {
        try { _ytBridge.player.stopVideo(); } catch (_) {}
    }
    _ytBridge.mode = false;
    _ytBridge.videoId = null;
    _ytBridge.ended = false;
}

const _mediaFacade = {
    get src() { return _ytBridge.mode ? `yt:${_ytBridge.videoId || ''}` : _realAudio.src; },
    set src(value) {
        const text = typeof value === 'string' ? value : '';
        if (text.startsWith('yt:')) {
            _loadYouTubeVideo(text.slice(3)).catch((error) => {
                console.error('YouTube 播放器初始化失败', error);
                window.setTimeout(() => _emitMedia('error'), 0);
            });
            return;
        }
        if (_ytBridge.mode) _stopYouTubePlayback();
        _realAudio.src = text;
    },
    get readyState() { return _ytBridge.mode ? (_ytBridge.ready && _ytBridge.videoId ? 1 : 0) : _realAudio.readyState; },
    get paused() {
        if (!_ytBridge.mode) return _realAudio.paused;
        if (!_ytBridge.player || !_ytBridge.ready) return true;
        try { return _ytBridge.player.getPlayerState() !== 1; } catch (_) { return true; }
    },
    get ended() { return _ytBridge.mode ? _ytBridge.ended : _realAudio.ended; },
    get currentTime() {
        if (!_ytBridge.mode) return _realAudio.currentTime;
        try { return _ytBridge.player && _ytBridge.ready ? (_ytBridge.player.getCurrentTime() || 0) : 0; } catch (_) { return 0; }
    },
    set currentTime(value) {
        const time = Number(value) || 0;
        if (!_ytBridge.mode) { _realAudio.currentTime = time; return; }
        try { if (_ytBridge.player && _ytBridge.ready) _ytBridge.player.seekTo(time, true); } catch (_) {}
    },
    get duration() {
        if (!_ytBridge.mode) return _realAudio.duration;
        try { return _ytBridge.player && _ytBridge.ready ? (_ytBridge.player.getDuration() || 0) : 0; } catch (_) { return 0; }
    },
    get volume() { return _ytBridge.mode ? _ytBridge.volume : _realAudio.volume; },
    set volume(value) {
        const level = Math.min(Math.max(Number(value) || 0, 0), 1);
        _ytBridge.volume = level;
        if (!_ytBridge.mode) { _realAudio.volume = level; return; }
        try { if (_ytBridge.player && _ytBridge.ready) _ytBridge.player.setVolume(Math.round(level * 100)); } catch (_) {}
    },
    get muted() { return _ytBridge.mode ? false : _realAudio.muted; },
    set muted(value) { if (!_ytBridge.mode) _realAudio.muted = !!value; },
    load() { if (!_ytBridge.mode) _realAudio.load(); },
    play() {
        if (!_ytBridge.mode) return _realAudio.play();
        try { if (_ytBridge.player && _ytBridge.ready) _ytBridge.player.playVideo(); } catch (_) {}
        return Promise.resolve();
    },
    pause() {
        if (!_ytBridge.mode) { _realAudio.pause(); return; }
        try { if (_ytBridge.player && _ytBridge.ready) _ytBridge.player.pauseVideo(); } catch (_) {}
    },
    addEventListener(type, handler) {
        if (!_mediaListeners.has(type)) _mediaListeners.set(type, new Set());
        _mediaListeners.get(type).add(handler);
    },
    removeEventListener(type, handler) {
        const set = _mediaListeners.get(type);
        if (set) set.delete(handler);
    },
};

dom.audioPlayer = _mediaFacade;


window.SolaraHiyoriRemixDom = dom;

const RADAR_FALLBACK_PLAYLISTS = [
    "3778678",
    "7422972414",
    "5307397774",
    "7558416684",
    "5254560558",
];

const isMobileView = Boolean(window.__SOLARA_IS_MOBILE);

const mobileBridge = window.SolaraHiyoriRemixMobileBridge || {};
mobileBridge.handlers = mobileBridge.handlers || {};
mobileBridge.queue = Array.isArray(mobileBridge.queue) ? mobileBridge.queue : [];
window.SolaraHiyoriRemixMobileBridge = mobileBridge;

function invokeMobileHook(name, ...args) {
    if (!isMobileView) {
        return undefined;
    }
    const handler = mobileBridge.handlers[name];
    if (typeof handler === "function") {
        return handler(...args);
    }
    mobileBridge.queue.push({ name, args });
    return undefined;
}

function initializeMobileUI() {
    return invokeMobileHook("initialize");
}

function updateMobileToolbarTitle() {
    return invokeMobileHook("updateToolbarTitle");
}

function runAfterOverlayFrame(callback) {
    if (typeof callback !== "function" || !isMobileView) {
        return;
    }
    const runner = () => {
        if (!document.body) {
            return;
        }
        callback();
    };
    if (typeof window.requestAnimationFrame === "function") {
        window.requestAnimationFrame(runner);
    } else {
        window.setTimeout(runner, 0);
    }
}

function syncMobileOverlayVisibility() {
    if (!isMobileView || !document.body) {
        return;
    }
    const searchOpen = document.body.classList.contains("mobile-search-open");
    const panelOpen = document.body.classList.contains("mobile-panel-open");
    if (dom.searchArea) {
        dom.searchArea.setAttribute("aria-hidden", searchOpen ? "false" : "true");
    }
    if (dom.mobileOverlayScrim) {
        dom.mobileOverlayScrim.setAttribute("aria-hidden", (searchOpen || panelOpen) ? "false" : "true");
    }
}

function updateMobileClearPlaylistVisibility() {
    if (!isMobileView) {
        return;
    }
    const button = dom.mobileClearPlaylistBtn;
    if (!button) {
        return;
    }
    const playlistElement = dom.playlist;
    const body = document.body;
    const currentView = body ? body.getAttribute("data-mobile-panel-view") : null;
    const isPlaylistView = !body || !currentView || currentView === "playlist";
    const playlistSongs = (typeof state !== "undefined" && Array.isArray(state.playlistSongs)) ? state.playlistSongs : [];
    const isEmpty = playlistSongs.length === 0 || !playlistElement || playlistElement.classList.contains("empty");
    const isPlaylistVisible = Boolean(playlistElement && !playlistElement.hasAttribute("hidden"));
    const shouldShow = isPlaylistView && isPlaylistVisible && !isEmpty;
    button.hidden = !shouldShow;
    button.setAttribute("aria-hidden", shouldShow ? "false" : "true");
}

function updateMobileLibraryActionVisibility(target) {
    if (!isMobileView) {
        return;
    }
    const showPlaylist = target === "playlist";
    const showFavorites = target === "favorites";
    const playlistGroup = dom.mobilePlaylistActions;
    const favoritesGroup = dom.mobileFavoritesActions;

    if (playlistGroup) {
        if (showPlaylist) {
            playlistGroup.removeAttribute("hidden");
            playlistGroup.setAttribute("aria-hidden", "false");
        } else {
            playlistGroup.setAttribute("hidden", "");
            playlistGroup.setAttribute("aria-hidden", "true");
        }
    }

    if (favoritesGroup) {
        if (showFavorites) {
            favoritesGroup.removeAttribute("hidden");
            favoritesGroup.setAttribute("aria-hidden", "false");
        } else {
            favoritesGroup.setAttribute("hidden", "");
            favoritesGroup.setAttribute("aria-hidden", "true");
        }
    }
}

function forceCloseMobileSearchOverlay() {
    if (!isMobileView || !document.body) {
        return;
    }
    document.body.classList.remove("mobile-search-open");
    if (dom.searchInput) {
        dom.searchInput.blur();
    }
    syncMobileOverlayVisibility();
}

function forceCloseMobilePanelOverlay() {
    if (!isMobileView || !document.body) {
        return;
    }
    document.body.classList.remove("mobile-panel-open");
    syncMobileOverlayVisibility();
}

function openMobileSearch() {
    return invokeMobileHook("openSearch");
}

function closeMobileSearch() {
    const result = invokeMobileHook("closeSearch");
    runAfterOverlayFrame(forceCloseMobileSearchOverlay);
    return result;
}

function toggleMobileSearch() {
    return invokeMobileHook("toggleSearch");
}

function openMobilePanel(view = "playlist") {
    return invokeMobileHook("openPanel", view);
}

function closeMobilePanel() {
    const result = invokeMobileHook("closePanel");
    runAfterOverlayFrame(forceCloseMobilePanelOverlay);
    return result;
}

function toggleMobilePanel(view = "playlist") {
    return invokeMobileHook("togglePanel", view);
}

function closeAllMobileOverlays() {
    const result = invokeMobileHook("closeAllOverlays");
    runAfterOverlayFrame(() => {
        forceCloseMobileSearchOverlay();
        forceCloseMobilePanelOverlay();
    });
    return result;
}

function updateMobileInlineLyricsAria(isOpen) {
    if (!dom.mobileInlineLyrics) {
        return;
    }
    dom.mobileInlineLyrics.setAttribute("aria-hidden", isOpen ? "false" : "true");
}

function supportsInlineLyrics() {
    return Boolean(document.body && dom.mobileInlineLyrics && (isMobileView || document.body.classList.contains("solara-atelier")));
}

function updateDesktopLyricsToggle() {
    if (!dom.desktopLyricsToggle) {
        return;
    }
    const isOpen = Boolean(state.isMobileInlineLyricsOpen);
    const canOpen = Boolean(state.currentSong) && hasInlineLyricsContent();
    const label = isOpen ? "隐藏歌词，返回封面" : "显示歌词";
    dom.desktopLyricsToggle.disabled = !canOpen;
    dom.desktopLyricsToggle.setAttribute("aria-pressed", String(isOpen));
    dom.desktopLyricsToggle.setAttribute("aria-label", label);
    dom.desktopLyricsToggle.title = label;
}

function setMobileInlineLyricsOpen(isOpen) {
    if (!supportsInlineLyrics()) {
        return;
    }
    state.isMobileInlineLyricsOpen = Boolean(isOpen);
    document.body.classList.toggle("mobile-inline-lyrics-open", Boolean(isOpen));
    updateMobileInlineLyricsAria(Boolean(isOpen));
    updateDesktopLyricsToggle();
}

function hasInlineLyricsContent() {
    const content = dom.mobileInlineLyricsContent;
    if (!content) {
        return false;
    }
    // Messages such as "暂无歌词" are not playable lyric lines.
    return Boolean(content.querySelector("div[data-index]"));
}

function canOpenMobileInlineLyrics() {
    if (!supportsInlineLyrics()) {
        return false;
    }
    const hasSong = Boolean(state.currentSong);
    return hasSong && hasInlineLyricsContent();
}

function closeMobileInlineLyrics(options = {}) {
    if (!supportsInlineLyrics()) {
        return false;
    }
    if (!document.body.classList.contains("mobile-inline-lyrics-open")) {
        updateMobileInlineLyricsAria(false);
        state.isMobileInlineLyricsOpen = false;
        updateDesktopLyricsToggle();
        return false;
    }
    setMobileInlineLyricsOpen(false);
    if (options.force) {
        state.userScrolledLyrics = false;
    }
    return true;
}

function openMobileInlineLyrics() {
    if (!supportsInlineLyrics()) {
        return false;
    }
    if (!canOpenMobileInlineLyrics()) {
        return false;
    }
    setMobileInlineLyricsOpen(true);
    state.userScrolledLyrics = false;
    window.requestAnimationFrame(() => {
        const container = dom.mobileInlineLyricsScroll || dom.mobileInlineLyrics;
        const activeLyric = dom.mobileInlineLyricsContent?.querySelector(".current") ||
            dom.mobileInlineLyricsContent?.querySelector("div[data-index]");
        if (container && activeLyric) {
            scrollToCurrentLyric(activeLyric, container);
        }
    });
    syncLyrics();
    return true;
}

function toggleMobileInlineLyrics() {
    if (!supportsInlineLyrics()) {
        return;
    }
    if (document.body.classList.contains("mobile-inline-lyrics-open")) {
        closeMobileInlineLyrics();
    } else {
        openMobileInlineLyrics();
    }
}

const PLACEHOLDER_HTML = `<div class="placeholder"><i class="fas fa-music"></i></div>`;
const paletteCache = new Map();
const PALETTE_STORAGE_KEY = "paletteCache.v1";
let paletteAbortController = null;
const BACKGROUND_TRANSITION_DURATION = 850;
let backgroundTransitionTimer = null;
const PALETTE_APPLY_DELAY = 140;
let pendingPaletteTimer = null;
let deferredPaletteHandle = null;
let deferredPaletteType = "";
let deferredPaletteUrl = null;
const themeDefaults = {
    light: {
        gradient: "",
        primaryColor: "",
        primaryColorDark: "",
    },
    dark: {
        gradient: "",
        primaryColor: "",
        primaryColorDark: "",
    }
};
let paletteRequestId = 0;
let _lastPlayedSongKey = null;

function getSongIdentity(song) {
    if (!song || typeof song !== "object") return "";
    return (song.name || "") + "::" + (song.artist || "");
}

const REMOTE_STORAGE_ENDPOINT = "/api/storage";
let remoteSyncEnabled = false;
const STORAGE_KEYS_TO_SYNC = new Set([
    "playlistSongs",
    "currentTrackIndex",
    "playMode",
    "playbackQuality",
    "playerVolume",
    "currentPlaylist",
    "currentList",
    "currentSong",
    "currentPlaybackTime",
    "favoriteSongs",
    "currentFavoriteIndex",
    "favoritePlayMode",
    "favoritePlaybackTime",
    "searchSource",
    "lastSearchState.v1",
    "radarSettings",
]);

function createPersistentStorageClient() {
    let availabilityPromise = null;
    let remoteAvailable = false;

    const checkAvailability = async () => {
        if (availabilityPromise) {
            return availabilityPromise;
        }
        availabilityPromise = (async () => {
            try {
                const url = new URL(REMOTE_STORAGE_ENDPOINT, window.location.origin);
                url.searchParams.set("status", "1");
                const response = await fetch(url.toString(), { method: "GET", credentials: "same-origin" });
                if (!response.ok) {
                    return false;
                }
                const result = await response.json().catch(() => ({}));
                remoteAvailable = Boolean(result && result.d1Available);
                return remoteAvailable;
            } catch (error) {
                console.warn("检查远程存储可用性失败", error);
                return false;
            }
        })();
        return availabilityPromise;
    };

    const getItems = async (keys = []) => {
        const available = await checkAvailability();
        if (!available || !Array.isArray(keys) || keys.length === 0) {
            return null;
        }
        try {
            const url = new URL(REMOTE_STORAGE_ENDPOINT, window.location.origin);
            url.searchParams.set("keys", keys.join(","));
            const response = await fetch(url.toString(), { method: "GET", credentials: "same-origin" });
            if (!response.ok) {
                return null;
            }
            return await response.json();
        } catch (error) {
            console.warn("获取远程存储数据失败", error);
            return null;
        }
    };

    const setItems = async (items) => {
        const available = await checkAvailability();
        if (!available || !items || typeof items !== "object") {
            return false;
        }
        try {
            await fetch(REMOTE_STORAGE_ENDPOINT, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "same-origin",
                body: JSON.stringify({ data: items }),
            });
            return true;
        } catch (error) {
            console.warn("写入远程存储失败", error);
            return false;
        }
    };

    const removeItems = async (keys = []) => {
        const available = await checkAvailability();
        if (!available || !Array.isArray(keys) || keys.length === 0) {
            return false;
        }
        try {
            await fetch(REMOTE_STORAGE_ENDPOINT, {
                method: "DELETE",
                headers: { "Content-Type": "application/json" },
                credentials: "same-origin",
                body: JSON.stringify({ keys }),
            });
            return true;
        } catch (error) {
            console.warn("删除远程存储数据失败", error);
            return false;
        }
    };

    return {
        checkAvailability,
        getItems,
        setItems,
        removeItems,
    };
}

const persistentStorage = createPersistentStorageClient();

function shouldSyncStorageKey(key) {
    return STORAGE_KEYS_TO_SYNC.has(key);
}

function persistStorageItems(items) {
    if (!items || typeof items !== "object") {
        return;
    }
    persistentStorage.setItems(items).catch((error) => {
        console.warn("同步远程存储失败", error);
    });
}

function removePersistentItems(keys = []) {
    if (!Array.isArray(keys) || keys.length === 0) {
        return;
    }
    persistentStorage.removeItems(keys).catch((error) => {
        console.warn("移除远程存储数据失败", error);
    });
}

function safeGetLocalStorage(key) {
    try {
        return localStorage.getItem(key);
    } catch (error) {
        console.warn(`读取本地存储失败: ${key}`, error);
        return null;
    }
}

function safeSetLocalStorage(key, value, options = {}) {
    const { skipRemote = false } = options;
    try {
        localStorage.setItem(key, value);
    } catch (error) {
        console.warn(`写入本地存储失败: ${key}`, error);
    }
    if (!skipRemote && remoteSyncEnabled && shouldSyncStorageKey(key)) {
        persistStorageItems({ [key]: value });
    }
}

function safeRemoveLocalStorage(key, options = {}) {
    const { skipRemote = false } = options;
    try {
        localStorage.removeItem(key);
    } catch (error) {
        console.warn(`移除本地存储失败: ${key}`, error);
    }
    if (!skipRemote && remoteSyncEnabled && shouldSyncStorageKey(key)) {
        removePersistentItems([key]);
    }
}

function parseJSON(value, fallback) {
    if (!value) return fallback;
    try {
        const parsed = JSON.parse(value);
        return parsed;
    } catch (error) {
        console.warn("解析本地存储 JSON 失败", error);
        return fallback;
    }
}

function cloneSearchResults(results) {
    if (!Array.isArray(results)) {
        return [];
    }
    try {
        return JSON.parse(JSON.stringify(results));
    } catch (error) {
        console.warn("复制搜索结果失败，回退到浅拷贝", error);
        return results.map((item) => {
            if (item && typeof item === "object") {
                return { ...item };
            }
            return item;
        });
    }
}

function sanitizeStoredSearchState(data, defaultSource = SOURCE_OPTIONS[0].value) {
    if (!data || typeof data !== "object") {
        return null;
    }

    const keyword = typeof data.keyword === "string" ? data.keyword : "";
    const sourceValue = typeof data.source === "string" ? data.source : defaultSource;
    const source = normalizeSource(sourceValue);
    const page = Number.isInteger(data.page) && data.page > 0 ? data.page : 1;
    const hasMore = typeof data.hasMore === "boolean" ? data.hasMore : true;
    const results = cloneSearchResults(data.results);

    return { keyword, source, page, hasMore, results };
}

function loadStoredPalettes() {
    const stored = safeGetLocalStorage(PALETTE_STORAGE_KEY);
    if (!stored) {
        return;
    }

    try {
        const entries = JSON.parse(stored);
        if (Array.isArray(entries)) {
            for (const entry of entries) {
                if (Array.isArray(entry) && typeof entry[0] === "string" && entry[1] && typeof entry[1] === "object") {
                    paletteCache.set(entry[0], entry[1]);
                }
            }
        }
    } catch (error) {
        console.warn("解析调色板缓存失败", error);
    }
}

function persistPaletteCache() {
    const maxEntries = 20;
    const entries = Array.from(paletteCache.entries()).slice(-maxEntries);
    try {
        safeSetLocalStorage(PALETTE_STORAGE_KEY, JSON.stringify(entries));
    } catch (error) {
        console.warn("保存调色板缓存失败", error);
    }
}

function preferHttpsUrl(url) {
    if (!url || typeof url !== "string") return url;

    try {
        const parsedUrl = new URL(url, window.location.href);
        if (parsedUrl.protocol === "http:" && window.location.protocol === "https:") {
            parsedUrl.protocol = "https:";
            return parsedUrl.toString();
        }
        return parsedUrl.toString();
    } catch (error) {
        if (window.location.protocol === "https:" && url.startsWith("http://")) {
            return "https://" + url.substring("http://".length);
        }
        return url;
    }
}

function toAbsoluteUrl(url) {
    if (!url) {
        return "";
    }

    try {
        const absolute = new URL(url, window.location.href);
        return absolute.href;
    } catch (_) {
        return url;
    }
}

function buildAudioProxyUrl(url) {
    if (!url || typeof url !== "string") return url;

    try {
        const parsedUrl = new URL(url, window.location.href);
        if (parsedUrl.protocol === "https:") {
            return parsedUrl.toString();
        }

        if (parsedUrl.protocol === "http:" && window.location.protocol === "https:") {
            return `/proxy?target=${encodeURIComponent(parsedUrl.toString())}`;
        }

        return parsedUrl.toString();
    } catch (error) {
        console.warn("无法解析音频地址，跳过代理", error);
        return url;
    }
}

const SOURCE_OPTIONS = [
    { value: "netease", label: "网易云音乐" },
    { value: "kuwo", label: "酷我音乐" },
    { value: "bilibili", label: "哔哩哔哩" },
    { value: "youtube", label: "YouTube Music" }
];

function normalizeSource(value) {
    const allowed = SOURCE_OPTIONS.map(option => option.value);
    return allowed.includes(value) ? value : SOURCE_OPTIONS[0].value;
}

const QUALITY_OPTIONS = [
    { value: "128", label: "标准音质", description: "128 kbps" },
    { value: "192", label: "高品音质", description: "192 kbps" },
    { value: "320", label: "极高音质", description: "320 kbps" },
    { value: "999", label: "无损音质", description: "FLAC" }
];

function normalizeQuality(value) {
    const match = QUALITY_OPTIONS.find(option => option.value === value);
    return match ? match.value : "320";
}

const savedPlaylistSongs = (() => {
    const stored = safeGetLocalStorage("playlistSongs");
    const playlist = parseJSON(stored, []);
    return Array.isArray(playlist) ? playlist : [];
})();

const PLAYLIST_EXPORT_VERSION = 1;

const savedFavoriteSongs = (() => {
    const stored = safeGetLocalStorage("favoriteSongs");
    const favorites = parseJSON(stored, []);
    return Array.isArray(favorites) ? favorites : [];
})();

const FAVORITE_EXPORT_VERSION = 1;

const savedCurrentFavoriteIndex = (() => {
    const stored = safeGetLocalStorage("currentFavoriteIndex");
    const index = Number.parseInt(stored, 10);
    return Number.isInteger(index) && index >= 0 ? index : 0;
})();

const savedFavoritePlayMode = (() => {
    const stored = safeGetLocalStorage("favoritePlayMode");
    const normalized = stored === "order" ? "list" : stored;
    const modes = ["list", "single", "random"];
    return modes.includes(normalized) ? normalized : "list";
})();

const savedFavoritePlaybackTime = (() => {
    const stored = safeGetLocalStorage("favoritePlaybackTime");
    const time = Number.parseFloat(stored);
    return Number.isFinite(time) && time >= 0 ? time : 0;
})();

const savedCurrentList = (() => {
    const stored = safeGetLocalStorage("currentList");
    return stored === "favorite" ? "favorite" : "playlist";
})();

const savedCurrentTrackIndex = (() => {
    const stored = safeGetLocalStorage("currentTrackIndex");
    const index = Number.parseInt(stored, 10);
    return Number.isInteger(index) ? index : -1;
})();

const savedPlayMode = (() => {
    const stored = safeGetLocalStorage("playMode");
    const modes = ["list", "single", "random"];
    return modes.includes(stored) ? stored : "list";
})();

const savedPlaybackQuality = normalizeQuality(safeGetLocalStorage("playbackQuality"));

const savedVolume = (() => {
    const stored = safeGetLocalStorage("playerVolume");
    const volume = Number.parseFloat(stored);
    if (Number.isFinite(volume)) {
        return Math.min(Math.max(volume, 0), 1);
    }
    return 0.8;
})();

const savedSearchSource = (() => {
    const stored = safeGetLocalStorage("searchSource");
    return normalizeSource(stored);
})();

const LAST_SEARCH_STATE_STORAGE_KEY = "lastSearchState.v1";

const savedLastSearchState = (() => {
    const stored = safeGetLocalStorage(LAST_SEARCH_STATE_STORAGE_KEY);
    const parsed = parseJSON(stored, null);
    return sanitizeStoredSearchState(parsed, savedSearchSource || SOURCE_OPTIONS[0].value);
})();

let lastSearchStateCache = savedLastSearchState
    ? { ...savedLastSearchState, results: cloneSearchResults(savedLastSearchState.results) }
    : null;

const savedPlaybackTime = (() => {
    const stored = safeGetLocalStorage("currentPlaybackTime");
    const time = Number.parseFloat(stored);
    return Number.isFinite(time) && time >= 0 ? time : 0;
})();

const savedCurrentSong = (() => {
    const stored = safeGetLocalStorage("currentSong");
    return parseJSON(stored, null);
})();

const savedCurrentPlaylist = (() => {
    const stored = safeGetLocalStorage("currentPlaylist");
    const playlists = ["playlist", "online", "search", "favorites"];
    return playlists.includes(stored) ? stored : "playlist";
})();

// API配置 - 使用 JSONP 直接从浏览器请求上游 API，绕过 Workers IP 被 WAF 拦截的问题
const API = {
    get baseUrl() {
        return "https://music-api.gdstudio.xyz/api.php";
    },

    generateSignature: () => {
        return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
    },

    _fetchJsonp: (url) => {
        return new Promise((resolve, reject) => {
            const callbackName = 'jp_' + Math.random().toString(36).substring(2, 10);
            const separator = url.includes('?') ? '&' : '?';
            const jsonpUrl = `${url}${separator}callback=${callbackName}`;

            const timeout = setTimeout(() => {
                cleanup();
                reject(new Error('JSONP 请求超时'));
            }, 15000);

            const cleanup = () => {
                clearTimeout(timeout);
                delete window[callbackName];
                const el = document.getElementById(callbackName);
                if (el) el.remove();
            };

            window[callbackName] = (data) => {
                cleanup();
                const urlObj = new URL(url, window.location.origin);
                const type = urlObj.searchParams.get("types") || "";
                debugLog(`[直连API] ${type} 请求成功`);
                resolve(data);
            };

            const script = document.createElement('script');
            script.id = callbackName;
            script.src = jsonpUrl;
            script.onerror = () => {
                cleanup();
                reject(new Error('JSONP 请求失败'));
            };
            document.head.appendChild(script);
        });
    },

    _fetchProxy: async (url) => {
        try {
            const response = await fetch(url, {
                headers: { "Accept": "application/json" },
                credentials: "same-origin",
            });
            if (!response.ok) throw new Error(`Proxy ${response.status}`);
            const text = await response.text();
            return JSON.parse(text);
        } catch (error) {
            throw new Error(`代理请求失败: ${error.message}`);
        }
    },

    fetchJson: async (url) => {
        // 同源适配层（酷我 / Spotify）直接走 fetch
        if (typeof url === "string" && url.startsWith("/")) {
            const response = await fetch(url, {
                headers: { "Accept": "application/json" },
                credentials: "same-origin",
            });
            if (!response.ok) {
                let detail = "";
                try { detail = (await response.json())?.error || ""; } catch (e) {}
                throw new Error(detail || `API ${response.status}`);
            }
            return await response.json();
        }
        try {
            return await API._fetchJsonp(url);
        } catch (jsonpError) {
            debugLog(`[API] 直连失败，降级到代理: ${jsonpError.message}`);
            const qsIndex = url.indexOf('?');
            const proxyUrl = qsIndex >= 0 ? `/proxy${url.substring(qsIndex)}` : '/proxy';
            try {
                return await API._fetchProxy(proxyUrl);
            } catch (proxyError) {
                throw new Error(`直连和代理均失败: ${proxyError.message}`);
            }
        }
    },

    search: async (keyword, source = "netease", count = 20, page = 1) => {
        // 酷我 / 哔哩哔哩 / YouTube Music 走同源适配层
        if (source === "kuwo" || source === "youtube" || source === "bilibili") {
            // YouTube 搜索接口没有续页：加载更多时用「关键词 + 上一条的歌手」再搜一次，去重后追加
            let effectiveKeyword = keyword;
            if (source === "youtube" && page > 1 && API._ytLastArtist) {
                effectiveKeyword = `${keyword} ${API._ytLastArtist}`;
            }
            const searchUrl = `/api/music?type=search&source=${source}&q=${encodeURIComponent(effectiveKeyword)}&count=${count}&page=${page}`;
            const data = await API.fetchJson(searchUrl);
            const list = Array.isArray(data) ? data : (data && Array.isArray(data.results) ? data.results : null);
            if (!list) throw new Error(data?.error || "搜索结果格式错误");
            if (source === "youtube") {
                if (page === 1) API._ytSeenIds = new Set();
                const seenIds = API._ytSeenIds || (API._ytSeenIds = new Set());
                const fresh = list.filter((song) => song && song.id && !seenIds.has(song.id));
                for (const song of fresh) seenIds.add(song.id);
                if (page === 1 && fresh.length && fresh[0].artist && fresh[0].artist.length) {
                    API._ytLastArtist = String(fresh[0].artist[0] || "").trim();
                }
                // YouTube Music 搜索没有续页（接口不返回 continuation），只有首页结果
                API._ytHasMore = false;
                debugLog(`YouTube 去重后新增 ${fresh.length} 条（第 ${page} 页）`);
                list.length = 0;
                list.push(...fresh);
            }
            return list.map(song => ({
                id: song.id,
                name: song.name,
                artist: song.artist,
                album: song.album,
                duration: song.duration || "",
                pic_id: song.pic_id,
                url_id: song.url_id,
                lyric_id: song.lyric_id,
                source: song.source,
                preview: !!song.preview,
            }));
        }
        const signature = API.generateSignature();
        const url = `${API.baseUrl}?types=search&source=${source}&name=${encodeURIComponent(keyword)}&count=${count}&pages=${page}&s=${signature}`;

        try {
            debugLog(`API请求: ${url}`);
            const data = await API.fetchJson(url);
            debugLog(`API响应: ${JSON.stringify(data).substring(0, 200)}...`);

            if (!Array.isArray(data)) throw new Error("搜索结果格式错误");

            return data.map(song => ({
                id: song.id,
                name: song.name,
                artist: song.artist,
                album: song.album,
                pic_id: song.pic_id,
                url_id: song.url_id,
                lyric_id: song.lyric_id,
                source: song.source,
            }));
        } catch (error) {
            debugLog(`API错误: ${error.message}`);
            throw error;
        }
    },

    getRadarPlaylist: async (playlistId = "3778678", options = {}) => {
        const signature = API.generateSignature();

        let limit = 50;
        let offset = 0;

        if (typeof options === "number") {
            limit = options;
        } else if (options && typeof options === "object") {
            if (Number.isFinite(options.limit)) {
                limit = options.limit;
            } else if (Number.isFinite(options.count)) {
                limit = options.count;
            }
            if (Number.isFinite(options.offset)) {
                offset = options.offset;
            }
        }

        limit = Math.max(1, Math.min(200, Math.trunc(limit)) || 50);
        offset = Math.max(0, Math.trunc(offset) || 0);

        const params = new URLSearchParams({
            types: "playlist",
            id: playlistId,
            limit: String(limit),
            offset: String(offset),
            s: signature,
        });
        const url = `${API.baseUrl}?${params.toString()}`;

        try {
            const data = await API.fetchJson(url);
            const tracks = data && data.playlist && Array.isArray(data.playlist.tracks)
                ? data.playlist.tracks.slice(0, limit)
                : [];

            if (tracks.length === 0) throw new Error("No tracks found");

            return tracks.map(track => ({
                id: track.id,
                name: track.name,
                artist: Array.isArray(track.ar) ? track.ar.map(artist => artist.name).join(" / ") : "",
                source: "netease",
                lyric_id: track.id,
                pic_id: track.al?.pic_str || track.al?.pic || track.al?.picUrl || "",
            }));
        } catch (error) {
            console.error("API request failed:", error);
            throw error;
        }
    },

    getSongUrl: (song, quality = "320") => {
        const src = song.source || "netease";
        if (src === "kuwo" || src === "youtube" || src === "bilibili") {
            return `/api/music?type=url&source=${src}&id=${encodeURIComponent(song.url_id || song.id)}&br=${quality}`;
        }
        const signature = API.generateSignature();
        return `${API.baseUrl}?types=url&id=${song.id}&source=${src}&br=${quality}&s=${signature}`;
    },

    getLyric: (song) => {
        const src = song.source || "netease";
        if (src === "kuwo" || src === "youtube" || src === "bilibili") {
            return `/api/music?type=lyric&source=${src}&id=${encodeURIComponent(song.lyric_id || song.id)}`;
        }
        const signature = API.generateSignature();
        return `${API.baseUrl}?types=lyric&id=${song.lyric_id || song.id}&source=${src}&s=${signature}`;
    },

    getPicUrl: (song) => {
        const src = song.source || "netease";
        if (src === "kuwo" || src === "youtube" || src === "bilibili") {
            return `/api/music?type=pic&source=${src}&id=${encodeURIComponent(song.pic_id || song.id)}`;
        }
        const signature = API.generateSignature();
        return `${API.baseUrl}?types=pic&id=${song.pic_id}&source=${src}&size=300&s=${signature}`;
    },

    searchPlaylist: async (keyword, limit = 30) => {
        const signature = API.generateSignature();
        const url = `${API.baseUrl}?types=search&source=netease&searchType=playlist&name=${encodeURIComponent(keyword)}&count=${limit}&s=${signature}`;
        try {
            const data = await API.fetchJson(url);
            if (Array.isArray(data) && data.length > 0) {
                const first = data[0];
                return first.id || (first.playlist && first.playlist.id) || null;
            }
            if (data && data.playlists && Array.isArray(data.playlists) && data.playlists.length > 0) {
                return data.playlists[0].id || null;
            }
            if (data && data.result && data.result.playlists && Array.isArray(data.result.playlists) && data.result.playlists.length > 0) {
                return data.result.playlists[0].id;
            }
            return null;
        } catch (e) {
            debugLog(`搜索歌单失败: ${e.message}`);
            return null;
        }
    }
};

Object.freeze(API);

const state = {
    onlineSongs: [],
    searchResults: cloneSearchResults(savedLastSearchState?.results) || [],
    renderedSearchCount: 0,
    currentTrackIndex: savedCurrentTrackIndex,
    currentAudioUrl: null,
    lyricsData: [],
    currentLyricLine: -1,
    currentPlaylist: savedCurrentPlaylist, // 'online', 'search', or 'playlist'
    searchPage: savedLastSearchState?.page || 1,
    searchKeyword: savedLastSearchState?.keyword || "", // 确保这里有初始值
    searchSource: savedLastSearchState ? savedLastSearchState.source : savedSearchSource,
    hasMoreResults: typeof savedLastSearchState?.hasMore === "boolean" ? savedLastSearchState.hasMore : true,
    currentSong: savedCurrentSong,
    currentArtworkUrl: null,
    debugMode: false,
    isSearchMode: false, // 新增：搜索模式状态
    playlistSongs: savedPlaylistSongs, // 新增：统一播放列表
    playMode: savedPlayMode, // 新增：播放模式 'list', 'single', 'random'
    playlistLastNonRandomMode: savedPlayMode === "random" ? "list" : savedPlayMode,
    favoriteSongs: savedFavoriteSongs,
    currentFavoriteIndex: savedCurrentFavoriteIndex,
    currentList: savedCurrentList,
    favoritePlayMode: savedFavoritePlayMode,
    favoriteLastNonRandomMode: savedFavoritePlayMode === "random" ? "list" : savedFavoritePlayMode,
    favoritePlaybackTime: savedFavoritePlaybackTime,
    playbackQuality: savedPlaybackQuality,
    volume: savedVolume,
    currentPlaybackTime: savedPlaybackTime,
    lastSavedPlaybackTime: savedPlaybackTime,
    favoriteLastSavedPlaybackTime: savedFavoritePlaybackTime,
    pendingSeekTime: null,
    isSeeking: false,
    qualityMenuOpen: false,
    sourceMenuOpen: false,
    userScrolledLyrics: false, // 新增：用户是否手动滚动歌词
    lyricsScrollTimeout: null, // 新增：歌词滚动超时
    themeDefaultsCaptured: false,
    dynamicPalette: null,
    currentPaletteImage: null,
    pendingPaletteData: null,
    pendingPaletteImage: null,
    pendingPaletteImmediate: false,
    pendingPaletteReady: false,
    audioReadyForPalette: true,
    currentGradient: '',
    isMobileInlineLyricsOpen: false,
    selectedSearchResults: new Set(),
    heartbeatMode: false,
    lastRadarGenre: null,
    _heartbeatLoading: false,
    _radarPage: 1,
    _radarFallbackIndex: 0,
};

let importSelectedMenuOutsideHandler = null;

/**
 * 状态自洽性检查：
 * 如果当前指向的播放列表为空，则清除当前歌曲状态，防止“幽灵播放”
 */
function validateStateConsistency() {
    const isPlaylistEmpty = () => {
        if (state.currentPlaylist === 'playlist') return state.playlistSongs.length === 0;
        if (state.currentPlaylist === 'favorites') return state.favoriteSongs.length === 0;
        if (state.currentPlaylist === 'search') return state.searchResults.length === 0;
        if (state.currentPlaylist === 'online') return state.onlineSongs.length === 0;
        return false;
    };

    if (isPlaylistEmpty() && state.currentSong !== null) {
        debugLog("检测到列表为空，清除幽灵播放歌曲");
        state.currentSong = null;
        state.currentTrackIndex = -1;
        state.currentAudioUrl = null;
        state.currentPlaybackTime = 0;
        
        // 更新本地持久化
        safeRemoveLocalStorage("currentSong", { skipRemote: true });
        safeSetLocalStorage("currentTrackIndex", "-1", { skipRemote: true });
        
        // 更新 UI (如果 DOM 已加载)
        if (dom.currentSongTitle) dom.currentSongTitle.textContent = "选择一首歌曲开始播放";
        if (dom.currentSongArtist) dom.currentSongArtist.textContent = "未知艺术家";
        if (dom.nowPlayingTitle) dom.nowPlayingTitle.textContent = "未在播放";
        if (dom.nowPlayingArtist) dom.nowPlayingArtist.textContent = "未知艺术家";
        if (dom.controlAlbumArt) dom.controlAlbumArt.src = "";
        if (typeof showAlbumCoverPlaceholder === "function") showAlbumCoverPlaceholder();
        if (typeof updateMobileToolbarTitle === "function") updateMobileToolbarTitle();
        if (typeof updatePlayPauseButton === "function") updatePlayPauseButton();
    }
}

// 规范化收藏夹数据
state.favoriteSongs = (typeof ensureFavoriteSongsArray === "function" ? ensureFavoriteSongsArray() : (state.favoriteSongs || []))
    .map((song) => (typeof sanitizeImportedSong === "function" ? sanitizeImportedSong(song) : song) || song)
    .filter((song) => song && typeof song === "object");

// 确保 currentList 状态正确
if (state.currentList === "favorite" && state.favoriteSongs.length === 0) {
    state.currentList = "playlist";
}
if (state.currentList === "favorite") {
    state.currentPlaylist = "favorites";
}

// 修正收藏夹索引
if (state.favoriteSongs.length === 0) {
    state.currentFavoriteIndex = 0;
} else if (state.currentFavoriteIndex >= state.favoriteSongs.length) {
    state.currentFavoriteIndex = state.favoriteSongs.length - 1;
}

// 启动时执行一次自洽性检查
validateStateConsistency();
saveFavoriteState();

async function bootstrapPersistentStorage() {
    try {
        const remoteKeys = Array.from(STORAGE_KEYS_TO_SYNC);
        const snapshot = await persistentStorage.getItems(remoteKeys);
        if (!snapshot || !snapshot.d1Available || !snapshot.data) {
            return;
        }
        applyPersistentSnapshotFromRemote(snapshot.data);
        // 远程同步后再次检查自洽性
        validateStateConsistency();
    } catch (error) {
        console.warn("加载远程存储失败", error);
    } finally {
        remoteSyncEnabled = true;
    }
}

function applyPersistentSnapshotFromRemote(data) {
    if (!data || typeof data !== "object") {
        return;
    }

    let playlistUpdated = false;

    if (typeof data.playlistSongs === "string") {
        const playlist = parseJSON(data.playlistSongs, []);
        if (Array.isArray(playlist)) {
            state.playlistSongs = playlist;
            safeSetLocalStorage("playlistSongs", data.playlistSongs, { skipRemote: true });
            playlistUpdated = true;
        }
    }

    if (typeof data.radarSettings === "string") {
        const radarSettings = parseJSON(data.radarSettings, null);
        if (radarSettings) {
            state.radarSettings = radarSettings;
            safeSetLocalStorage("radarSettings", data.radarSettings, { skipRemote: true });
            if (typeof applySettingsToUI === "function") {
                applySettingsToUI();
            }
        }
    }

    if (typeof data.currentTrackIndex === "string") {
        const index = Number.parseInt(data.currentTrackIndex, 10);
        if (Number.isInteger(index)) {
            state.currentTrackIndex = index;
            safeSetLocalStorage("currentTrackIndex", data.currentTrackIndex, { skipRemote: true });
        }
    }

    if (typeof data.playMode === "string") {
        state.playMode = ["list", "single", "random"].includes(data.playMode) ? data.playMode : state.playMode;
        safeSetLocalStorage("playMode", state.playMode, { skipRemote: true });
    }

    if (typeof data.playbackQuality === "string") {
        state.playbackQuality = normalizeQuality(data.playbackQuality);
        safeSetLocalStorage("playbackQuality", state.playbackQuality, { skipRemote: true });
    }

    if (typeof data.playerVolume === "string") {
        const volume = Number.parseFloat(data.playerVolume);
        if (Number.isFinite(volume)) {
            const clamped = Math.min(Math.max(volume, 0), 1);
            state.volume = clamped;
            safeSetLocalStorage("playerVolume", String(clamped), { skipRemote: true });
        }
    }

    if (typeof data.currentPlaylist === "string") {
        state.currentPlaylist = data.currentPlaylist;
        safeSetLocalStorage("currentPlaylist", data.currentPlaylist, { skipRemote: true });
    }

    if (typeof data.currentList === "string") {
        state.currentList = data.currentList === "favorite" ? "favorite" : "playlist";
        safeSetLocalStorage("currentList", state.currentList, { skipRemote: true });
    }

    if (typeof data.currentSong === "string" && data.currentSong) {
        const currentSong = parseJSON(data.currentSong, null);
        if (currentSong) {
            state.currentSong = currentSong;
            safeSetLocalStorage("currentSong", data.currentSong, { skipRemote: true });
        }
    }

    if (typeof data.currentPlaybackTime === "string") {
        const playbackTime = Number.parseFloat(data.currentPlaybackTime);
        if (Number.isFinite(playbackTime) && playbackTime >= 0) {
            state.currentPlaybackTime = playbackTime;
            safeSetLocalStorage("currentPlaybackTime", data.currentPlaybackTime, { skipRemote: true });
        }
    }

    if (typeof data.favoriteSongs === "string") {
        const favorites = parseJSON(data.favoriteSongs, []);
        if (Array.isArray(favorites)) {
            state.favoriteSongs = favorites;
            safeSetLocalStorage("favoriteSongs", data.favoriteSongs, { skipRemote: true });
        }
    }

    if (typeof data.currentFavoriteIndex === "string") {
        const favoriteIndex = Number.parseInt(data.currentFavoriteIndex, 10);
        if (Number.isInteger(favoriteIndex)) {
            state.currentFavoriteIndex = favoriteIndex;
            safeSetLocalStorage("currentFavoriteIndex", data.currentFavoriteIndex, { skipRemote: true });
        }
    }

    if (state.currentList === "favorite" && (!Array.isArray(state.favoriteSongs) || state.favoriteSongs.length === 0)) {
        state.currentList = "playlist";
    }

    if (typeof data.favoritePlayMode === "string") {
        state.favoritePlayMode = ["list", "single", "random"].includes(data.favoritePlayMode)
            ? data.favoritePlayMode
            : state.favoritePlayMode;
        safeSetLocalStorage("favoritePlayMode", state.favoritePlayMode, { skipRemote: true });
    }

    if (typeof data.favoritePlaybackTime === "string") {
        const favoritePlaybackTime = Number.parseFloat(data.favoritePlaybackTime);
        if (Number.isFinite(favoritePlaybackTime) && favoritePlaybackTime >= 0) {
            state.favoritePlaybackTime = favoritePlaybackTime;
            safeSetLocalStorage("favoritePlaybackTime", data.favoritePlaybackTime, { skipRemote: true });
        }
    }

    if (typeof data.searchSource === "string") {
        state.searchSource = normalizeSource(data.searchSource);
        safeSetLocalStorage("searchSource", state.searchSource, { skipRemote: true });
        updateSourceLabel();
        buildSourceMenu();
    }

    if (typeof data[LAST_SEARCH_STATE_STORAGE_KEY] === "string") {
        const restoredSearch = parseJSON(data[LAST_SEARCH_STATE_STORAGE_KEY], null);
        const restored = restoreStateFromSnapshot(restoredSearch);
        if (restored) {
            safeSetLocalStorage(LAST_SEARCH_STATE_STORAGE_KEY, data[LAST_SEARCH_STATE_STORAGE_KEY], { skipRemote: true });
            restoreSearchResultsList();
        }
    }

    dom.audioPlayer.volume = state.volume;
    dom.volumeSlider.value = state.volume;
    updateVolumeSliderBackground(state.volume);
    updateVolumeIcon(state.volume);

    renderFavorites();
    switchLibraryTab(state.currentList === "favorite" ? "favorites" : "playlist");
    updatePlayModeUI();
    updateQualityLabel();
    updatePlayPauseButton();

    if (state.favoriteSongs.length === 0) {
        state.currentFavoriteIndex = 0;
    } else if (state.currentFavoriteIndex >= state.favoriteSongs.length) {
        state.currentFavoriteIndex = state.favoriteSongs.length - 1;
    }

    if (playlistUpdated) {
        let restoredIndex = state.currentTrackIndex;
        if (!Number.isInteger(restoredIndex) || restoredIndex < 0 || restoredIndex >= state.playlistSongs.length) {
            restoredIndex = 0;
            state.currentTrackIndex = restoredIndex;
        }
        state.currentPlaylist = "playlist";
        renderPlaylist();

        const restoredSong = state.playlistSongs[restoredIndex];
        if (restoredSong) {
            state.currentSong = restoredSong;
            updatePlaylistHighlight();
            updateCurrentSongInfo(restoredSong).catch((error) => {
                console.error("恢复远程歌曲信息失败:", error);
            });
        }
    } else if (dom.playlist) {
        dom.playlist.classList.add("empty");
        if (dom.playlistItems) {
            dom.playlistItems.innerHTML = "";
        }
    }

    savePlayerState({ skipRemote: true });
    saveFavoriteState({ skipRemote: true });
    updatePlaylistActionStates();
    updateMobileClearPlaylistVisibility();
}

bootstrapPersistentStorage();

// ==== Media Session integration (Safari/iOS Lock Screen) ====
(() => {
    const audio = dom.audioPlayer;
    if (!('mediaSession' in navigator) || !audio) return;

    let handlersBound = false;
    let lastPositionUpdateTime = 0;
    const MEDIA_SESSION_ENDED_FLAG = '__solaraHiyoriRemixMediaSessionHandledEnded';

    const preferLockScreenTrackControls = (() => {
        if (typeof navigator === 'undefined') {
            return false;
        }
        const ua = navigator.userAgent || '';
        const platform = navigator.platform || '';
        const isIOS = /iP(ad|hone|od)/.test(ua);
        const isTouchMac = !isIOS && platform === 'MacIntel' && typeof navigator.maxTouchPoints === 'number' && navigator.maxTouchPoints > 1;
        return isIOS || isTouchMac;
    })();
    const allowLockScreenScrubbing = typeof navigator.mediaSession.setPositionState === 'function' && !preferLockScreenTrackControls;

    function triggerMediaSessionMetadataRefresh() {
        let refreshed = false;
        if (typeof window.__SOLARA_UPDATE_MEDIA_METADATA === 'function') {
            try {
                window.__SOLARA_UPDATE_MEDIA_METADATA();
                refreshed = true;
            } catch (error) {
                console.warn('刷新媒体信息失败:', error);
            }
        }
        if (!refreshed) {
            updateMediaMetadata();
        }
    }

    function getArtworkMime(url) {
        if (!url) {
            return 'image/png';
        }

        const normalized = url.split('?')[0].toLowerCase();
        if (normalized.endsWith('.jpg') || normalized.endsWith('.jpeg')) {
            return 'image/jpeg';
        }
        if (normalized.endsWith('.webp')) {
            return 'image/webp';
        }
        if (normalized.endsWith('.gif')) {
            return 'image/gif';
        }
        if (normalized.endsWith('.bmp')) {
            return 'image/bmp';
        }
        if (normalized.endsWith('.svg')) {
            return 'image/svg+xml';
        }
        return 'image/png';
    }

    function getArtworkList(url) {
        // iOS/Safari 建议多尺寸封面；你的 API 已有 pic_id -> pic url（300），这里做兜底多尺寸
        // 注意：尽量提供 https 链接；你的项目里已有 preferHttpsUrl/buildAudioProxyUrl 工具函数
        const src = (typeof preferHttpsUrl === 'function') ? preferHttpsUrl(url) : (url || '');
        // 如果没有封面，用默认封面兜底
        const fallback = '/favicon.png';
        const baseSrc = src || fallback;
        const base = toAbsoluteUrl(baseSrc);
        const type = getArtworkMime(base);
        return [
            { src: base, sizes: '1024x1024', type },
            { src: base, sizes: '640x640', type },
            { src: base, sizes: '512x512', type },
            { src: base, sizes: '384x384', type },
            { src: base, sizes: '256x256', type },
            { src: base, sizes: '192x192', type },
            { src: base, sizes: '128x128', type },
            { src: base, sizes: '96x96',  type }
        ];
    }

    function updateMediaMetadata() {
        // 依赖现有全局 state.currentSong；已在项目中使用 localStorage 保存/恢复。:contentReference[oaicite:7]{index=7}
        const song = state.currentSong || {};
        const title = song.name || dom.currentSongTitle?.textContent || 'Solara Hiyori Remix';
        const artist = song.artist || dom.currentSongArtist?.textContent || '';
        const artworkUrl = state.currentArtworkUrl || '';

        try {
            navigator.mediaSession.metadata = new MediaMetadata({
                title,
                artist,
                album: song.album || '',
                artwork: getArtworkList(artworkUrl)
            });
        } catch (e) {
            // 某些旧 iOS 可能对 artwork 尺寸挑剔，失败时用最小配置重试
            try {
                navigator.mediaSession.metadata = new MediaMetadata({ title, artist });
            } catch (_) {}
        }
    }

    function updatePositionState() {
        // iOS 15+ 支持 setPositionState；用于让锁屏进度条可拖动与显示
        if (!allowLockScreenScrubbing) return;
        const duration = Number.isFinite(audio.duration) ? audio.duration : 0;
        const position = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
        const playbackRate = Number.isFinite(audio.playbackRate) ? audio.playbackRate : 1;
        navigator.mediaSession.setPositionState({ duration, position, playbackRate });
    }

    ['currentSong', 'currentArtworkUrl'].forEach((key) => {
        if (!Object.prototype.hasOwnProperty.call(state, key)) {
            return;
        }
        let internalValue = state[key];
        Object.defineProperty(state, key, {
            configurable: true,
            enumerable: true,
            get() {
                return internalValue;
            },
            set(nextValue) {
                internalValue = nextValue;
                triggerMediaSessionMetadataRefresh();
            }
        });
    });

    function bindActionHandlersOnce() {
        if (handlersBound) return;
        handlersBound = true;

        // 播放/暂停交给 <audio> 默认行为即可
        try {
            navigator.mediaSession.setActionHandler('previoustrack', () => {
                // 直接复用你已有的全局函数（HTML 里也在用）:contentReference[oaicite:9]{index=9}
                if (typeof window.playPrevious === 'function') {
                    const result = window.playPrevious();
                    if (result && typeof result.then === 'function') {
                        result.finally(triggerMediaSessionMetadataRefresh);
                    } else {
                        triggerMediaSessionMetadataRefresh();
                    }
                }
            });
            navigator.mediaSession.setActionHandler('nexttrack', () => {
                if (typeof window.playNext === 'function') {
                    const result = window.playNext();
                    if (result && typeof result.then === 'function') {
                        result.finally(triggerMediaSessionMetadataRefresh);
                    } else {
                        triggerMediaSessionMetadataRefresh();
                    }
                }
            });

            navigator.mediaSession.setActionHandler('seekbackward', null);
            navigator.mediaSession.setActionHandler('seekforward', null);

            if (allowLockScreenScrubbing) {
                // 关键：让锁屏支持拖动进度到任意位置
                navigator.mediaSession.setActionHandler('seekto', (e) => {
                    if (!e || typeof e.seekTime !== 'number') return;
                    audio.currentTime = Math.max(0, Math.min(audio.duration || 0, e.seekTime));
                    if (e.fastSeek && typeof audio.fastSeek === 'function') {
                        audio.fastSeek(audio.currentTime);
                    }
                    updatePositionState();
                });
            } else {
                try {
                    navigator.mediaSession.setActionHandler('seekto', null);
                } catch (_) {}
            }

            // 可选：切换播放状态（大部分系统自己会处理）
            navigator.mediaSession.setActionHandler('play', async () => {
                try { await audio.play(); } catch(_) {}
            });
            navigator.mediaSession.setActionHandler('pause', () => audio.pause());
        } catch (_) {
            // 某些平台不支持全部动作
        }
    }

    // 监听 audio 事件，同步锁屏信息与进度
    audio.addEventListener('loadedmetadata', () => {
        triggerMediaSessionMetadataRefresh();
        updatePositionState();
        lastPositionUpdateTime = Date.now();
        bindActionHandlersOnce();
    });

    audio.addEventListener('play', () => {
        navigator.mediaSession.playbackState = 'playing';
        updatePositionState();
        lastPositionUpdateTime = Date.now();
    });

    audio.addEventListener('pause', () => {
        navigator.mediaSession.playbackState = 'paused';
        updatePositionState();
        lastPositionUpdateTime = Date.now();
    });

    audio.addEventListener('timeupdate', () => {
        const now = Date.now();
        if (now - lastPositionUpdateTime >= 1000) {
            lastPositionUpdateTime = now;
            updatePositionState();
        }
    });

    audio.addEventListener('durationchange', updatePositionState);
    audio.addEventListener('ratechange', updatePositionState);
    audio.addEventListener('seeking', updatePositionState);
    audio.addEventListener('seeked', updatePositionState);

    audio.addEventListener('ended', () => {
        navigator.mediaSession.playbackState = 'paused';
        updatePositionState();
        const refresh = () => {
            triggerMediaSessionMetadataRefresh();
            audio[MEDIA_SESSION_ENDED_FLAG] = false;
        };
        if (typeof autoPlayNext === 'function') {
            try {
                audio[MEDIA_SESSION_ENDED_FLAG] = 'handling';
                autoPlayNext();
                audio[MEDIA_SESSION_ENDED_FLAG] = 'skip';
                Promise.resolve().then(refresh);
                return;
            } catch (error) {
                console.warn('自动播放下一首失败:', error);
            }
        }
        audio[MEDIA_SESSION_ENDED_FLAG] = 'skip';
        if (typeof window.playNext === 'function') {
            try {
                const result = window.playNext();
                if (typeof updatePlayPauseButton === 'function') {
                    updatePlayPauseButton();
                }
                if (result && typeof result.then === 'function') {
                    result.finally(refresh);
                } else {
                    Promise.resolve().then(refresh);
                }
                return;
            } catch (error) {
                console.warn('自动播放下一首失败:', error);
            }
        }
        refresh();
    });

    // 当你在应用内切歌（更新 state.currentSong / 封面 / 标题）时，也调用一次：
    // window.__SOLARA_UPDATE_MEDIA_METADATA = updateMediaMetadata;
    // 这样在你现有的切歌逻辑里，设置完新的 audio.src 后手动调用它可立即更新锁屏封面/文案。
    if (typeof window.__SOLARA_UPDATE_MEDIA_METADATA !== 'function') {
        window.__SOLARA_UPDATE_MEDIA_METADATA = updateMediaMetadata;
    }

    triggerMediaSessionMetadataRefresh();
})();

let sourceMenuPositionFrame = null;
let qualityMenuPositionFrame = null;
let floatingMenuListenersAttached = false;
let qualityMenuAnchor = null;

function runWithoutTransition(element, callback) {
    if (!element || typeof callback !== "function") return;
    const previousTransition = element.style.transition;
    element.style.transition = "none";
    callback();
    void element.offsetHeight;
    if (previousTransition) {
        element.style.transition = previousTransition;
    } else {
        element.style.removeProperty("transition");
    }
}

function cancelSourceMenuPositionUpdate() {
    if (sourceMenuPositionFrame !== null) {
        window.cancelAnimationFrame(sourceMenuPositionFrame);
        sourceMenuPositionFrame = null;
    }
}

function scheduleSourceMenuPositionUpdate() {
    if (!state.sourceMenuOpen) {
        cancelSourceMenuPositionUpdate();
        return;
    }
    if (sourceMenuPositionFrame !== null) {
        return;
    }
    sourceMenuPositionFrame = window.requestAnimationFrame(() => {
        sourceMenuPositionFrame = null;
        updateSourceMenuPosition();
    });
}

function cancelPlayerQualityMenuPositionUpdate() {
    if (qualityMenuPositionFrame !== null) {
        window.cancelAnimationFrame(qualityMenuPositionFrame);
        qualityMenuPositionFrame = null;
    }
}

function schedulePlayerQualityMenuPositionUpdate() {
    if (!state.qualityMenuOpen) {
        cancelPlayerQualityMenuPositionUpdate();
        return;
    }
    if (qualityMenuPositionFrame !== null) {
        return;
    }
    qualityMenuPositionFrame = window.requestAnimationFrame(() => {
        qualityMenuPositionFrame = null;
        updatePlayerQualityMenuPosition();
    });
}

function handleFloatingMenuResize() {
    if (state.sourceMenuOpen) {
        scheduleSourceMenuPositionUpdate();
    }
    if (state.qualityMenuOpen) {
        schedulePlayerQualityMenuPositionUpdate();
    }
}

function handleFloatingMenuScroll() {
    if (state.sourceMenuOpen) {
        scheduleSourceMenuPositionUpdate();
    }
    if (state.qualityMenuOpen) {
        schedulePlayerQualityMenuPositionUpdate();
    }
}

function ensureFloatingMenuListeners() {
    if (floatingMenuListenersAttached) {
        return;
    }
    window.addEventListener("resize", handleFloatingMenuResize);
    window.addEventListener("scroll", handleFloatingMenuScroll, { passive: true, capture: true });
    floatingMenuListenersAttached = true;
}

function releaseFloatingMenuListenersIfIdle() {
    if (state.sourceMenuOpen || state.qualityMenuOpen) {
        return;
    }
    if (!floatingMenuListenersAttached) {
        return;
    }
    window.removeEventListener("resize", handleFloatingMenuResize);
    window.removeEventListener("scroll", handleFloatingMenuScroll, true);
    floatingMenuListenersAttached = false;
}

state.currentGradient = getComputedStyle(document.documentElement)
    .getPropertyValue("--bg-gradient")
    .trim();

function setGlobalThemeProperty(name, value) {
    if (typeof name !== "string") {
        return;
    }
    document.documentElement.style.setProperty(name, value);
    if (document.body) {
        document.body.style.setProperty(name, value);
    }
}

function removeGlobalThemeProperty(name) {
    if (typeof name !== "string") {
        return;
    }
    document.documentElement.style.removeProperty(name);
    if (document.body) {
        document.body.style.removeProperty(name);
    }
}

if (state.currentGradient) {
    setGlobalThemeProperty("--bg-gradient-next", state.currentGradient);
}

function captureThemeDefaults() {
    if (state.themeDefaultsCaptured) {
        return;
    }

    const initialIsDark = document.body.classList.contains("dark-mode");
    document.body.classList.remove("dark-mode");

    const oldBg = document.documentElement.style.getPropertyValue("--bg-gradient");
    const oldPrimary = document.documentElement.style.getPropertyValue("--primary-color");
    const oldPrimaryDark = document.documentElement.style.getPropertyValue("--primary-color-dark");
    
    document.documentElement.style.removeProperty("--bg-gradient");
    document.documentElement.style.removeProperty("--primary-color");
    document.documentElement.style.removeProperty("--primary-color-dark");

    const lightStyles = getComputedStyle(document.body);
    themeDefaults.light.gradient = lightStyles.getPropertyValue("--bg-gradient").trim();
    themeDefaults.light.primaryColor = lightStyles.getPropertyValue("--primary-color").trim();
    themeDefaults.light.primaryColorDark = lightStyles.getPropertyValue("--primary-color-dark").trim();

    document.body.classList.add("dark-mode");
    const darkStyles = getComputedStyle(document.body);
    themeDefaults.dark.gradient = darkStyles.getPropertyValue("--bg-gradient").trim();
    themeDefaults.dark.primaryColor = darkStyles.getPropertyValue("--primary-color").trim();
    themeDefaults.dark.primaryColorDark = darkStyles.getPropertyValue("--primary-color-dark").trim();

    if (!initialIsDark) {
        document.body.classList.remove("dark-mode");
    }

    if (oldBg) document.documentElement.style.setProperty("--bg-gradient", oldBg);
    if (oldPrimary) document.documentElement.style.setProperty("--primary-color", oldPrimary);
    if (oldPrimaryDark) document.documentElement.style.setProperty("--primary-color-dark", oldPrimaryDark);

    state.themeDefaultsCaptured = true;
}

function applyThemeTokens(tokens) {
    if (!tokens) return;
    if (tokens.primaryColor) {
        setGlobalThemeProperty("--primary-color", tokens.primaryColor);
    }
    if (tokens.primaryColorDark) {
        setGlobalThemeProperty("--primary-color-dark", tokens.primaryColorDark);
    }
}

function setDocumentGradient(gradient, { immediate = false } = {}) {
    const normalized = (gradient || "").trim();
    const current = (state.currentGradient || "").trim();
    const shouldSkipTransition = immediate || normalized === current;

    if (!dom.backgroundTransitionLayer || !dom.backgroundBaseLayer) {
        if (normalized) {
            setGlobalThemeProperty("--bg-gradient", normalized);
            setGlobalThemeProperty("--bg-gradient-next", normalized);
            removeGlobalThemeProperty("--bg-image");
            removeGlobalThemeProperty("--bg-image-next");
        } else {
            removeGlobalThemeProperty("--bg-gradient");
            removeGlobalThemeProperty("--bg-gradient-next");
        }
        state.currentGradient = normalized;
        return;
    }

    window.clearTimeout(backgroundTransitionTimer);

    if (shouldSkipTransition) {
        if (normalized) {
            setGlobalThemeProperty("--bg-gradient", normalized);
            setGlobalThemeProperty("--bg-gradient-next", normalized);
            removeGlobalThemeProperty("--bg-image");
            removeGlobalThemeProperty("--bg-image-next");
        } else {
            removeGlobalThemeProperty("--bg-gradient");
            removeGlobalThemeProperty("--bg-gradient-next");
        }
        document.body.classList.remove("background-transitioning");
        state.currentGradient = normalized;
        return;
    }

    if (normalized) {
        setGlobalThemeProperty("--bg-gradient-next", normalized);
        removeGlobalThemeProperty("--bg-image-next");
    } else {
        removeGlobalThemeProperty("--bg-gradient-next");
    }

    requestAnimationFrame(() => {
        document.body.classList.add("background-transitioning");
        backgroundTransitionTimer = window.setTimeout(() => {
            if (normalized) {
                setGlobalThemeProperty("--bg-gradient", normalized);
                setGlobalThemeProperty("--bg-gradient-next", normalized);
                removeGlobalThemeProperty("--bg-image");
                removeGlobalThemeProperty("--bg-image-next");
            } else {
                removeGlobalThemeProperty("--bg-gradient");
                removeGlobalThemeProperty("--bg-gradient-next");
            }
            document.body.classList.remove("background-transitioning");
            state.currentGradient = normalized;
        }, BACKGROUND_TRANSITION_DURATION);
    });
}

function dynamicWallpaperEnabled() {
    try {
        return localStorage.getItem("dynamicWallpaper") === "1";
    } catch (error) {
        return false;
    }
}

function clearDynamicWallpaper() {
    removeGlobalThemeProperty("--bg-image");
    removeGlobalThemeProperty("--bg-image-next");
}

function refreshBackground() {
    // 默认关闭：不开就不请求网络壁纸，直接用夜空渐变
    if (!dynamicWallpaperEnabled()) {
        clearDynamicWallpaper();
        return;
    }
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
        const url = "url('" + img.src.replace(/'/g, "\\'") + "')";
        const prevBg = document.documentElement.style.getPropertyValue("--bg-image") ||
                       document.documentElement.style.getPropertyValue("--bg-gradient") ||
                       "none";
        if (prevBg === url) return;
        setGlobalThemeProperty("--bg-image-next", url);
        window.clearTimeout(backgroundTransitionTimer);
        requestAnimationFrame(() => {
            document.body.classList.add("background-transitioning");
            backgroundTransitionTimer = window.setTimeout(() => {
                setGlobalThemeProperty("--bg-image", url);
                setGlobalThemeProperty("--bg-image-next", url);
                document.body.classList.remove("background-transitioning");
            }, 850);
        });
    };
    // 走同源代理：loliapi 对 background-image 直连返回挑战页，Worker 转发真图
    img.src = "/api/wallpaper?_=" + Date.now();
}

function applyDynamicGradient(options = {}) {
    if (!state.themeDefaultsCaptured) {
        captureThemeDefaults();
    }
    const isDark = document.body.classList.contains("dark-mode");
    const mode = isDark ? "dark" : "light";
    const defaults = themeDefaults[mode];

    applyThemeTokens(defaults);

    const palette = state.dynamicPalette;
    if (palette && palette.tokens) {
        const tokens = palette.tokens[mode] || palette.tokens[Object.keys(palette.tokens)[0]];
        if (tokens) {
            applyThemeTokens(tokens);
        }
    }

    setDocumentGradient("", options);
}

function queueDefaultPalette(options = {}) {
    window.clearTimeout(pendingPaletteTimer);
    pendingPaletteTimer = null;
    cancelDeferredPaletteUpdate();
    state.pendingPaletteData = null;
    state.pendingPaletteImage = null;
    state.pendingPaletteImmediate = Boolean(options.immediate);
    state.pendingPaletteReady = true;
    attemptPaletteApplication();
}

function resetDynamicBackground(options = {}) {
    paletteRequestId += 1;
    cancelDeferredPaletteUpdate();
    if (paletteAbortController) {
        paletteAbortController.abort();
        paletteAbortController = null;
    }
    state.dynamicPalette = null;
    state.currentPaletteImage = null;
    queueDefaultPalette(options);
}

function queuePaletteApplication(palette, imageUrl, options = {}) {
    window.clearTimeout(pendingPaletteTimer);
    pendingPaletteTimer = null;
    state.pendingPaletteData = palette || null;
    state.pendingPaletteImage = imageUrl || null;
    state.pendingPaletteImmediate = Boolean(options.immediate);
    state.pendingPaletteReady = true;
    attemptPaletteApplication();
}

function cancelDeferredPaletteUpdate() {
    if (deferredPaletteHandle === null) {
        return;
    }
    if (deferredPaletteType === "idle" && typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(deferredPaletteHandle);
    } else {
        window.clearTimeout(deferredPaletteHandle);
    }
    deferredPaletteHandle = null;
    deferredPaletteType = "";
    deferredPaletteUrl = null;
}

function scheduleDeferredPaletteUpdate(imageUrl, options = {}) {
    const immediate = Boolean(options.immediate);
    if (!imageUrl) {
        cancelDeferredPaletteUpdate();
        if (immediate) {
            resetDynamicBackground();
        }
        return;
    }

    if (immediate) {
        cancelDeferredPaletteUpdate();
        updateDynamicBackground(imageUrl);
        return;
    }

    if (deferredPaletteHandle !== null) {
        if (deferredPaletteType === "idle" && typeof window.cancelIdleCallback === "function") {
            window.cancelIdleCallback(deferredPaletteHandle);
        } else {
            window.clearTimeout(deferredPaletteHandle);
        }
    }

    deferredPaletteUrl = imageUrl;
    const runner = () => {
        deferredPaletteHandle = null;
        deferredPaletteType = "";
        const targetUrl = deferredPaletteUrl;
        deferredPaletteUrl = null;
        if (targetUrl) {
            updateDynamicBackground(targetUrl);
        }
    };

    if (typeof window.requestIdleCallback === "function") {
        deferredPaletteType = "idle";
        deferredPaletteHandle = window.requestIdleCallback(runner, { timeout: 800 });
    } else {
        deferredPaletteType = "timeout";
        deferredPaletteHandle = window.setTimeout(runner, 120);
    }
}

function attemptPaletteApplication() {
    if (!state.pendingPaletteReady || !state.audioReadyForPalette) {
        return;
    }

    const palette = state.pendingPaletteData || null;
    const imageUrl = state.pendingPaletteImage || null;
    const immediate = state.pendingPaletteImmediate;

    state.pendingPaletteData = null;
    state.pendingPaletteImage = null;
    state.pendingPaletteImmediate = false;
    state.pendingPaletteReady = false;

    const apply = () => {
        pendingPaletteTimer = null;
        state.dynamicPalette = palette;
        state.currentPaletteImage = imageUrl;
        applyDynamicGradient({ immediate: false });
    };

    if (immediate) {
        pendingPaletteTimer = null;
        state.dynamicPalette = palette;
        state.currentPaletteImage = imageUrl;
        applyDynamicGradient({ immediate: true });
        return;
    }

    pendingPaletteTimer = window.setTimeout(apply, PALETTE_APPLY_DELAY);
}

function showAlbumCoverPlaceholder() {
    dom.albumCover.innerHTML = PLACEHOLDER_HTML;
    dom.albumCover.classList.remove("loading");
    if (dom.controlAlbumArt) dom.controlAlbumArt.src = "";
    state.currentArtworkUrl = toAbsoluteUrl('/favicon.png');
    queueDefaultPalette();
    if (typeof window.__SOLARA_UPDATE_MEDIA_METADATA === 'function') {
        window.__SOLARA_UPDATE_MEDIA_METADATA();
    }
}

function setAlbumCoverImage(url) {
    const safeUrl = toAbsoluteUrl(preferHttpsUrl(url));
    state.currentArtworkUrl = safeUrl;
    dom.albumCover.innerHTML = `<img src="${safeUrl}" alt="专辑封面">`;
    if (dom.controlAlbumArt) dom.controlAlbumArt.src = safeUrl;
    dom.albumCover.classList.remove("loading");
    if (typeof window.__SOLARA_UPDATE_MEDIA_METADATA === 'function') {
        window.__SOLARA_UPDATE_MEDIA_METADATA();
    }
}

// --- 客户端调色板提取核心算法 (从 palette.ts 移植) ---
const PALETTE_MAX_DIMENSION = 96;
const PALETTE_TARGET_SAMPLE_COUNT = 2400;

function paletteClamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
}

function paletteComponentToHex(value) {
    const clamped = paletteClamp(Math.round(value), 0, 255);
    return clamped.toString(16).padStart(2, "0");
}

function paletteRgbToHex({ r, g, b }) {
    return `#${paletteComponentToHex(r)}${paletteComponentToHex(g)}${paletteComponentToHex(b)}`;
}

function paletteRgbToHsl(r, g, b) {
    const rNorm = paletteClamp(r / 255, 0, 1);
    const gNorm = paletteClamp(g / 255, 0, 1);
    const bNorm = paletteClamp(b / 255, 0, 1);

    const max = Math.max(rNorm, gNorm, bNorm);
    const min = Math.min(rNorm, gNorm, bNorm);
    const delta = max - min;

    let h = 0;
    if (delta !== 0) {
        if (max === rNorm) {
            h = ((gNorm - bNorm) / delta) % 6;
        } else if (max === gNorm) {
            h = (bNorm - rNorm) / delta + 2;
        } else {
            h = (rNorm - gNorm) / delta + 4;
        }
        h *= 60;
        if (h < 0) {
            h += 360;
        }
    }

    const l = (max + min) / 2;
    const s = delta === 0 ? 0 : delta / (1 - Math.abs(2 * l - 1));

    return { h, s, l };
}

function paletteHueToRgb(p, q, t) {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
}

function paletteHslToRgb(h, s, l) {
    const saturation = paletteClamp(s, 0, 1);
    const lightness = paletteClamp(l, 0, 1);

    const normalizedHue = ((h % 360) + 360) % 360 / 360;

    if (saturation === 0) {
        const value = lightness * 255;
        return { r: value, g: value, b: value };
    }

    const q = lightness < 0.5
        ? lightness * (1 + saturation)
        : lightness + saturation - lightness * saturation;
    const p = 2 * lightness - q;

    const r = paletteHueToRgb(p, q, normalizedHue + 1 / 3) * 255;
    const g = paletteHueToRgb(p, q, normalizedHue) * 255;
    const b = paletteHueToRgb(p, q, normalizedHue - 1 / 3) * 255;

    return { r, g, b };
}

function paletteHslToHex(color) {
    const rgb = paletteHslToRgb(color.h, color.s, color.l);
    return paletteRgbToHex(rgb);
}

function paletteRelativeLuminance(r, g, b) {
    const normalize = (value) => {
        const channel = paletteClamp(value / 255, 0, 1);
        return channel <= 0.03928
            ? channel / 12.92
            : Math.pow((channel + 0.055) / 1.055, 2.4);
    };

    const rLin = normalize(r);
    const gLin = normalize(g);
    const bLin = normalize(b);

    return 0.2126 * rLin + 0.7152 * gLin + 0.0722 * bLin;
}

function palettePickContrastColor(color) {
    const luminance = paletteRelativeLuminance(color.r, color.g, color.b);
    return luminance > 0.45 ? "#1f2937" : "#f8fafc";
}

function paletteAdjustSaturation(base, factor, offset = 0) {
    return paletteClamp(base * factor + offset, 0, 1);
}

function paletteAdjustLightness(base, offset, factor = 1) {
    return paletteClamp(base * factor + offset, 0, 1);
}

function analyzeImageDataColors(imageData) {
    const { data } = imageData;
    const totalPixels = data.length / 4;
    const step = Math.max(1, Math.floor(totalPixels / PALETTE_TARGET_SAMPLE_COUNT));

    let totalR = 0;
    let totalG = 0;
    let totalB = 0;
    let count = 0;

    let accent = null;

    for (let index = 0; index < data.length; index += step * 4) {
        const alpha = data[index + 3];
        if (alpha < 48) {
            continue;
        }

        const r = data[index];
        const g = data[index + 1];
        const b = data[index + 2];

        totalR += r;
        totalG += g;
        totalB += b;
        count++;

        const hsl = paletteRgbToHsl(r, g, b);
        const vibrance = hsl.s;
        const balance = 1 - Math.abs(hsl.l - 0.5);
        const score = vibrance * 0.65 + balance * 0.35;

        if (!accent || score > accent.score) {
            accent = { color: hsl, score };
        }
    }

    if (count === 0) {
        throw new Error("No opaque pixels available for analysis");
    }

    const averageR = totalR / count;
    const averageG = totalG / count;
    const averageB = totalB / count;
    const average = paletteRgbToHsl(averageR, averageG, averageB);

    const accentColor = accent ? accent.color : average;

    return {
        average,
        accent: accentColor,
    };
}

function buildPaletteFromAccent(accent, average) {
    const lightColors = [
        paletteHslToHex({ h: accent.h, s: paletteAdjustSaturation(accent.s, 0.4, 0.08), l: paletteAdjustLightness(accent.l, 0.42, 0.52) }),
        paletteHslToHex({ h: accent.h, s: paletteAdjustSaturation(accent.s, 0.52, 0.05), l: paletteAdjustLightness(accent.l, 0.26, 0.62) }),
        paletteHslToHex({ h: accent.h, s: paletteAdjustSaturation(accent.s, 0.65), l: paletteAdjustLightness(accent.l, 0.12, 0.72) }),
    ];

    const darkColors = [
        paletteHslToHex({ h: accent.h, s: paletteAdjustSaturation(accent.s, 0.55, 0.04), l: paletteAdjustLightness(accent.l, 0.14, 0.38) }),
        paletteHslToHex({ h: accent.h, s: paletteAdjustSaturation(accent.s, 0.62, 0.02), l: paletteAdjustLightness(accent.l, 0.04, 0.3) }),
        paletteHslToHex({ h: accent.h, s: paletteAdjustSaturation(accent.s, 0.72), l: paletteAdjustLightness(accent.l, -0.04, 0.22) }),
    ];

    const accentRgb = paletteHslToRgb(accent.h, accent.s, accent.l);

    return {
        source: "client",
        baseColor: paletteHslToHex(accent),
        averageColor: paletteHslToHex(average),
        accentColor: paletteHslToHex(accent),
        contrastColor: palettePickContrastColor(accentRgb),
        gradients: {
            light: {
                colors: lightColors,
                gradient: `linear-gradient(140deg, ${lightColors[0]} 0%, ${lightColors[1]} 45%, ${lightColors[2]} 100%)`,
            },
            dark: {
                colors: darkColors,
                gradient: `linear-gradient(135deg, ${darkColors[0]} 0%, ${darkColors[1]} 55%, ${darkColors[2]} 100%)`,
            },
        },
        tokens: {
            light: {
                primaryColor: paletteHslToHex({ h: accent.h, s: paletteAdjustSaturation(accent.s, 0.6, 0.06), l: paletteAdjustLightness(accent.l, 0.22, 0.6) }),
                primaryColorDark: paletteHslToHex({ h: accent.h, s: paletteAdjustSaturation(accent.s, 0.72, 0.02), l: paletteAdjustLightness(accent.l, 0.06, 0.52) }),
            },
            dark: {
                primaryColor: paletteHslToHex({ h: accent.h, s: paletteAdjustSaturation(accent.s, 0.58, 0.04), l: paletteAdjustLightness(accent.l, 0.16, 0.42) }),
                primaryColorDark: paletteHslToHex({ h: accent.h, s: paletteAdjustSaturation(accent.s, 0.68), l: paletteAdjustLightness(accent.l, 0.02, 0.32) }),
            },
        },
    };
}

async function extractPaletteFromCanvas(imageUrl) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
            try {
                const canvas = document.createElement("canvas");
                const ctx = canvas.getContext("2d");
                
                const maxSide = Math.max(img.width, img.height);
                const scale = PALETTE_MAX_DIMENSION / maxSide;
                const w = Math.max(1, Math.round(img.width * scale));
                const h = Math.max(1, Math.round(img.height * scale));
                
                canvas.width = w;
                canvas.height = h;
                ctx.drawImage(img, 0, 0, w, h);
                
                const imageData = ctx.getImageData(0, 0, w, h);
                const analyzed = analyzeImageDataColors(imageData);
                const palette = buildPaletteFromAccent(analyzed.accent, analyzed.average);
                palette.source = imageUrl;
                
                resolve(palette);
            } catch (err) {
                reject(err);
            }
        };
        img.onerror = () => reject(new Error("Failed to load image for canvas analysis"));
        img.src = imageUrl;
    });
}

loadStoredPalettes();

async function fetchPaletteData(imageUrl, signal) {
    if (paletteCache.has(imageUrl)) {
        const cached = paletteCache.get(imageUrl);
        paletteCache.delete(imageUrl);
        paletteCache.set(imageUrl, cached);
        return cached;
    }

    const response = await fetch(`/palette?image=${encodeURIComponent(imageUrl)}`, { signal, credentials: "same-origin" });
    const raw = await response.text();
    let payload = null;
    try {
        payload = raw ? JSON.parse(raw) : null;
    } catch (parseError) {
        console.warn("解析调色板响应失败:", parseError);
    }

    if (!response.ok) {
        const detail = payload && payload.error ? ` (${payload.error})` : "";
        throw new Error(`Palette request failed: ${response.status}${detail}`);
    }

    if (payload === null) {
        throw new Error("Palette response missing body");
    }

    const data = payload;
    if (paletteCache.has(imageUrl)) {
        paletteCache.delete(imageUrl);
    }
    paletteCache.set(imageUrl, data);
    persistPaletteCache();
    return data;
}

async function updateDynamicBackground(imageUrl) {
    paletteRequestId += 1;
    const requestId = paletteRequestId;

    if (!imageUrl) {
        resetDynamicBackground();
        return;
    }

    debugLog(`动态背景: 更新至新的图片 ${imageUrl}`);

    if (paletteAbortController) {
        paletteAbortController.abort();
        paletteAbortController = null;
    }

    if (paletteCache.has(imageUrl)) {
        const cached = paletteCache.get(imageUrl);
        paletteCache.delete(imageUrl);
        paletteCache.set(imageUrl, cached);
        queuePaletteApplication(cached, imageUrl);
        debugLog("[本地缓存] 动态背景提取成功");
        console.log(`[Palette CACHE] Loaded colors from local cache: ${imageUrl}`);
        return;
    }

    if (state.currentPaletteImage === imageUrl && state.dynamicPalette) {
        queuePaletteApplication(state.dynamicPalette, imageUrl);
        debugLog("[内存复用] 动态背景提取成功");
        return;
    }

    let controller = null;
    try {
        // 优先使用前端 Canvas 提取（支持所有图片格式，不依赖服务器解码）
        console.log(`[Palette FRONTEND] Attempting extraction using Frontend Canvas API...`);
        const clientPalette = await extractPaletteFromCanvas(imageUrl);
        if (requestId !== paletteRequestId) {
            return;
        }

        if (paletteCache.has(imageUrl)) {
            paletteCache.delete(imageUrl);
        }
        paletteCache.set(imageUrl, clientPalette);
        persistPaletteCache();

        queuePaletteApplication(clientPalette, imageUrl);
        debugLog("[前端提取] 动态背景提取成功");
        console.log(`[Palette FRONTEND] Successfully extracted colors using Frontend Canvas API: ${imageUrl}`);
    } catch (canvasError) {
        console.warn(`[Palette FRONTEND] Canvas extraction failed:`, canvasError);
        debugLog("[前端提取] 失败，尝试后端解析");

        if (paletteAbortController) {
            paletteAbortController.abort();
        }

        controller = new AbortController();
        paletteAbortController = controller;

        try {
            const palette = await fetchPaletteData(imageUrl, controller.signal);
            if (requestId !== paletteRequestId) {
                return;
            }
            queuePaletteApplication(palette, imageUrl);
            debugLog("[后端解析] 动态背景提取成功");
            console.log(`[Palette BACKEND] Successfully extracted colors using Backend API: ${imageUrl}`);
        } catch (backendError) {
            if (backendError?.name === "AbortError") {
                return;
            }
            console.warn(`[Palette ERROR] Backend extraction also failed:`, backendError);
            debugLog("[后端解析] 失败: 使用默认背景");
            if (requestId === paletteRequestId) {
                resetDynamicBackground();
            }
        }
    } finally {
        if (controller && paletteAbortController === controller) {
            paletteAbortController = null;
        }
    }
}

function savePlayerState(options = {}) {
    const { skipRemote = false } = options;
    safeSetLocalStorage("playlistSongs", JSON.stringify(state.playlistSongs), { skipRemote });
    safeSetLocalStorage("currentTrackIndex", String(state.currentTrackIndex), { skipRemote });
    safeSetLocalStorage("playMode", state.playMode, { skipRemote });
    safeSetLocalStorage("playbackQuality", state.playbackQuality, { skipRemote });
    safeSetLocalStorage("playerVolume", String(state.volume), { skipRemote });
    safeSetLocalStorage("currentPlaylist", state.currentPlaylist, { skipRemote });
    safeSetLocalStorage("currentList", state.currentList, { skipRemote });
    if (state.currentSong) {
        safeSetLocalStorage("currentSong", JSON.stringify(state.currentSong), { skipRemote });
    } else {
        safeSetLocalStorage("currentSong", "", { skipRemote });
    }
    safeSetLocalStorage("currentPlaybackTime", String(state.currentPlaybackTime || 0), { skipRemote });
}

function saveFavoriteState(options = {}) {
    const { skipRemote = false } = options;
    safeSetLocalStorage("favoriteSongs", JSON.stringify(state.favoriteSongs), { skipRemote });
    safeSetLocalStorage("currentFavoriteIndex", String(state.currentFavoriteIndex), { skipRemote });
    safeSetLocalStorage("favoritePlayMode", state.favoritePlayMode, { skipRemote });
    safeSetLocalStorage("favoritePlaybackTime", String(state.favoritePlaybackTime || 0), { skipRemote });
}

// 调试日志函数
function debugLog(message) {
    console.log(`[DEBUG] ${message}`);
    if (state.debugMode) {
        const debugInfo = dom.debugInfo;
        const entry = document.createElement("div");
        entry.textContent = `${new Date().toLocaleTimeString()}: ${message}`;
        debugInfo.appendChild(entry);

        while (debugInfo.childNodes.length > 50) {
            debugInfo.removeChild(debugInfo.firstChild);
        }

        debugInfo.classList.add("show");
        debugInfo.scrollTop = debugInfo.scrollHeight;
    }
}

// 启用调试模式（按Ctrl+D）
document.addEventListener("keydown", (e) => {
    if (e.ctrlKey && e.key === "d") {
        e.preventDefault();
        state.debugMode = !state.debugMode;
        if (state.debugMode) {
            dom.debugInfo.classList.add("show");
            debugLog("调试模式已启用");
        } else {
            dom.debugInfo.classList.remove("show");
        }
    }
});

// 新增：切换搜索模式
function toggleSearchMode(enable) {
    state.isSearchMode = enable;
    if (enable) {
        dom.container.classList.add("search-mode");
        debugLog("进入搜索模式");
    } else {
        dom.container.classList.remove("search-mode");
        debugLog("退出搜索模式");
    }
}

// 新增：显示搜索结果
function showSearchResults(options = {}) {
    const { restore = false } = options;
    toggleSearchMode(true);
    if (state.sourceMenuOpen) {
        scheduleSourceMenuPositionUpdate();
    }
    if (state.qualityMenuOpen) {
        schedulePlayerQualityMenuPositionUpdate();
    }
    if (restore) {
        restoreSearchResultsList();
    }
}

// 新增：隐藏搜索结果 - 优化立即收起
function hideSearchResults() {
    toggleSearchMode(false);
    if (state.sourceMenuOpen) {
        scheduleSourceMenuPositionUpdate();
    }
    if (state.qualityMenuOpen) {
        schedulePlayerQualityMenuPositionUpdate();
    }
    // 立即清空搜索结果内容
    const container = dom.searchResultsList || dom.searchResults;
    if (container) {
        container.innerHTML = "";
    }
    state.renderedSearchCount = 0;
    resetSelectedSearchResults();
    closeImportSelectedMenu();
}

function createSearchStateSnapshot() {
    return {
        keyword: typeof state.searchKeyword === "string" ? state.searchKeyword : "",
        source: normalizeSource(state.searchSource),
        page: Number.isInteger(state.searchPage) && state.searchPage > 0 ? state.searchPage : 1,
        hasMore: Boolean(state.hasMoreResults),
        results: cloneSearchResults(state.searchResults),
    };
}

function persistLastSearchState() {
    const snapshot = createSearchStateSnapshot();
    if (!snapshot.keyword) {
        lastSearchStateCache = null;
        safeRemoveLocalStorage(LAST_SEARCH_STATE_STORAGE_KEY);
        return;
    }
    lastSearchStateCache = { ...snapshot, results: cloneSearchResults(snapshot.results) };
    safeSetLocalStorage(LAST_SEARCH_STATE_STORAGE_KEY, JSON.stringify(snapshot));
}

function restoreStateFromSnapshot(snapshot) {
    const sanitized = sanitizeStoredSearchState(snapshot, state.searchSource || SOURCE_OPTIONS[0].value);
    if (!sanitized || !sanitized.keyword) {
        return false;
    }
    state.searchKeyword = sanitized.keyword;
    state.searchSource = sanitized.source;
    state.searchPage = sanitized.page;
    state.hasMoreResults = sanitized.hasMore;
    state.searchResults = cloneSearchResults(sanitized.results);
    lastSearchStateCache = { ...sanitized, results: cloneSearchResults(sanitized.results) };
    safeSetLocalStorage("searchSource", state.searchSource);
    updateSourceLabel();
    buildSourceMenu();
    return true;
}

function restoreSearchResultsList() {
    const container = dom.searchResultsList || dom.searchResults;
    if (!container) {
        return;
    }
    if (container.childElementCount > 0) {
        return;
    }
    const results = Array.isArray(state.searchResults) ? state.searchResults : [];
    state.renderedSearchCount = 0;
    displaySearchResults(results, {
        reset: true,
        totalCount: results.length,
    });
}

function handleSearchInputFocus() {
    if (!dom.searchInput) {
        return;
    }

    const currentValue = dom.searchInput.value.trim();
    if (currentValue && state.searchKeyword && currentValue !== state.searchKeyword) {
        return;
    }

    const hasKeyword = typeof state.searchKeyword === "string" && state.searchKeyword.length > 0;
    const hasResults = Array.isArray(state.searchResults) && state.searchResults.length > 0;

    if (!hasKeyword || !hasResults) {
        const restored = restoreStateFromSnapshot(lastSearchStateCache);
        if (!restored) {
            return;
        }
    }

    if (!dom.searchInput.value.trim()) {
        dom.searchInput.value = state.searchKeyword;
        window.requestAnimationFrame(() => {
            try {
                dom.searchInput.select();
            } catch (error) {
                console.warn("选择搜索文本失败", error);
            }
        });
    }

    showSearchResults({ restore: true });
}

const playModeTexts = {
    "list": "列表循环",
    "single": "单曲循环",
    "random": "随机播放"
};

const playModeIcons = {
    "list": "fa-repeat",
    "single": "fa-redo",
    "random": "fa-shuffle"
};

function getActivePlayMode() {
    return state.currentList === "favorite" ? state.favoritePlayMode : state.playMode;
}

function getLastNonRandomMode() {
    if (state.currentList === "favorite") {
        return state.favoriteLastNonRandomMode || "list";
    }
    return state.playlistLastNonRandomMode || "list";
}

function rememberLastNonRandomMode() {
    const currentMode = getActivePlayMode();
    if (currentMode === "random") {
        return;
    }
    const mode = currentMode || "list";
    if (state.currentList === "favorite") {
        state.favoriteLastNonRandomMode = mode;
    } else {
        state.playlistLastNonRandomMode = mode;
    }
}

function updateShuffleButtonUI() {
    const button = dom.shuffleToggleBtn;
    if (!button) {
        return;
    }
    const mode = getActivePlayMode();
    const isRandom = mode === "random";
    button.setAttribute("aria-pressed", isRandom ? "true" : "false");
    const iconClass = isRandom ? "shuffle-icon shuffle-icon--on" : "shuffle-icon shuffle-icon--off";
    button.innerHTML = `<i class="fas fa-shuffle ${iconClass}"></i>`;
    const label = isRandom ? "关闭随机播放" : "开启随机播放";
    button.title = label;
    button.setAttribute("aria-label", label);
}

function updatePlayModeUI() {
    const mode = getActivePlayMode();
    if (dom.playModeBtn) {
        dom.playModeBtn.innerHTML = `<i class="fas ${playModeIcons[mode] || playModeIcons.list}"></i>`;
        dom.playModeBtn.title = `播放模式: ${playModeTexts[mode] || playModeTexts.list}`;
    }
    updateShuffleButtonUI();
}

function setPlayMode(mode, { announce = true } = {}) {
    const validModes = ["list", "single", "random"];
    if (!validModes.includes(mode)) {
        return getActivePlayMode();
    }
    const isFavoriteList = state.currentList === "favorite";
    const key = isFavoriteList ? "favoritePlayMode" : "playMode";
    const previousMode = state[key];
    if (previousMode === mode) {
        updatePlayModeUI();
        return mode;
    }

    state[key] = mode;
    if (mode !== "random") {
        if (isFavoriteList) {
            state.favoriteLastNonRandomMode = mode;
        } else {
            state.playlistLastNonRandomMode = mode;
        }
    }

    if (isFavoriteList) {
        saveFavoriteState();
    } else {
        savePlayerState();
    }

    updatePlayModeUI();

    if (announce) {
        const modeText = playModeTexts[mode] || playModeTexts.list;
        showNotification(`播放模式: ${modeText}`);
        debugLog(`播放模式切换为: ${mode} (列表: ${state.currentList})`);
    }

    return mode;
}

// 新增：播放模式切换
function togglePlayMode() {
    const modes = isMobileView ? ["list", "single", "random"] : ["list", "single"];
    const currentMode = getActivePlayMode();
    let currentIndex = modes.indexOf(currentMode);
    if (currentIndex === -1) {
        currentIndex = 0;
    }
    const nextIndex = (currentIndex + 1) % modes.length;
    const nextMode = modes[nextIndex];
    if (nextMode === "random") {
        rememberLastNonRandomMode();
    }
    setPlayMode(nextMode);
}

function toggleShuffleMode() {
    const currentMode = getActivePlayMode();
    if (currentMode === "random") {
        const fallback = getLastNonRandomMode();
        setPlayMode(fallback);
        return;
    }
    rememberLastNonRandomMode();
    setPlayMode("random");
}

function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) {
        return "00:00";
    }
    const totalSeconds = Math.floor(seconds);
    const minutes = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function updatePlayPauseButton() {
    if (!dom.playPauseBtn) return;
    const isPlaying = !dom.audioPlayer.paused && !dom.audioPlayer.ended;
    dom.playPauseBtn.innerHTML = `<i class="fas ${isPlaying ? "fa-pause" : "fa-play"}"></i>`;
    dom.playPauseBtn.title = isPlaying ? "暂停" : "播放";
    if (document.body) {
        document.body.classList.toggle("is-playing", isPlaying);
    }
}

function updateProgressBarBackground(value = Number(dom.progressBar.value), max = Number(dom.progressBar.max)) {
    const duration = Number.isFinite(max) && max > 0 ? max : 0;
    const progressValue = Number.isFinite(value) ? Math.max(value, 0) : 0;
    const percent = duration > 0 ? Math.min(progressValue / duration, 1) * 100 : 0;
    const fill = document.getElementById("controlsProgressFill");
    if (fill) fill.style.width = `${percent}%`;
}

function updateVolumeSliderBackground(volume = dom.audioPlayer.volume) {
    const clamped = Math.min(Math.max(Number.isFinite(volume) ? volume : 0, 0), 1);
    dom.volumeSlider.style.setProperty("--volume-progress", `${clamped * 100}%`);
}

function updateVolumeIcon(volume) {
    if (!dom.volumeIcon) return;
    const clamped = Math.min(Math.max(Number.isFinite(volume) ? volume : 0, 0), 1);
    let icon = "fa-volume-high";
    if (clamped === 0) {
        icon = "fa-volume-xmark";
    } else if (clamped < 0.4) {
        icon = "fa-volume-low";
    }
    dom.volumeIcon.className = `fas ${icon}`;
}

function onAudioVolumeChange() {
    const volume = dom.audioPlayer.volume;
    state.volume = volume;
    dom.volumeSlider.value = volume;
    updateVolumeSliderBackground(volume);
    updateVolumeIcon(volume);
    savePlayerState();
}

function handleVolumeChange(event) {
    const volume = Number.parseFloat(event.target.value);
    const clamped = Number.isFinite(volume) ? Math.min(Math.max(volume, 0), 1) : dom.audioPlayer.volume;
    dom.audioPlayer.volume = clamped;
    state.volume = clamped;
    updateVolumeSliderBackground(clamped);
    updateVolumeIcon(clamped);
    safeSetLocalStorage("playerVolume", String(clamped));
}

function handleTimeUpdate() {
    const currentTime = dom.audioPlayer.currentTime || 0;
    if (!state.isSeeking) {
        dom.progressBar.value = currentTime;
        dom.currentTimeDisplay.textContent = formatTime(currentTime);
        updateProgressBarBackground(currentTime, Number(dom.progressBar.max));
    }

    syncLyrics();

    if (state.currentList === "favorite") {
        state.favoritePlaybackTime = currentTime;
        if (Math.abs(currentTime - state.favoriteLastSavedPlaybackTime) >= 2) {
            state.favoriteLastSavedPlaybackTime = currentTime;
            safeSetLocalStorage("favoritePlaybackTime", currentTime.toFixed(1));
        }
    } else {
        state.currentPlaybackTime = currentTime;
        if (Math.abs(currentTime - state.lastSavedPlaybackTime) >= 2) {
            state.lastSavedPlaybackTime = currentTime;
            safeSetLocalStorage("currentPlaybackTime", currentTime.toFixed(1));
        }
    }
}

function handleLoadedMetadata() {
    const duration = dom.audioPlayer.duration || 0;
    dom.progressBar.max = duration;
    dom.durationDisplay.textContent = formatTime(duration);
    const storedTime = state.currentList === "favorite"
        ? state.favoritePlaybackTime
        : state.currentPlaybackTime;
    dom.progressBar.value = storedTime;
    dom.currentTimeDisplay.textContent = formatTime(storedTime);
    updateProgressBarBackground(storedTime, duration);

    if (state.pendingSeekTime != null) {
        setAudioCurrentTime(state.pendingSeekTime);
        state.pendingSeekTime = null;
    }
}

function setAudioCurrentTime(time) {
    if (!Number.isFinite(time)) return;
    const duration = dom.audioPlayer.duration || Number(dom.progressBar.max) || 0;
    const clamped = duration > 0 ? Math.min(Math.max(time, 0), duration) : Math.max(time, 0);
    try {
        dom.audioPlayer.currentTime = clamped;
    } catch (error) {
        console.warn("设置播放进度失败", error);
    }
    dom.progressBar.value = clamped;
    dom.currentTimeDisplay.textContent = formatTime(clamped);
    updateProgressBarBackground(clamped, duration);
    if (state.currentList === "favorite") {
        state.favoritePlaybackTime = clamped;
    } else {
        state.currentPlaybackTime = clamped;
    }
}

function handleProgressInput() {
    state.isSeeking = true;
    const value = Number(dom.progressBar.value);
    dom.currentTimeDisplay.textContent = formatTime(value);
    updateProgressBarBackground(value, Number(dom.progressBar.max));
}

function handleProgressChange() {
    const value = Number(dom.progressBar.value);
    state.isSeeking = false;
    seekAudio(value);
}

function seekAudio(value) {
    if (!Number.isFinite(value)) return;
    setAudioCurrentTime(value);
    if (state.currentList === "favorite") {
        state.favoriteLastSavedPlaybackTime = state.favoritePlaybackTime;
        safeSetLocalStorage("favoritePlaybackTime", state.favoritePlaybackTime.toFixed(1));
    } else {
        state.lastSavedPlaybackTime = state.currentPlaybackTime;
        safeSetLocalStorage("currentPlaybackTime", state.currentPlaybackTime.toFixed(1));
    }
}

async function performManualSync() {
    const btn = document.getElementById("manualSyncBtn");
    if (btn) btn.disabled = true;
    showNotification("正在同步云端数据...");
    try {
        await syncDataToCloud();
        showNotification("同步成功", "success");
    } catch (e) {
        showNotification("同步失败", "error");
    } finally {
        if (btn) btn.disabled = false;
    }
}

async function togglePlayPause() {
    if (!state.currentSong) {
        if (state.playlistSongs.length > 0) {
            const targetIndex = state.currentTrackIndex >= 0 && state.currentTrackIndex < state.playlistSongs.length
                ? state.currentTrackIndex
                : 0;
            await playPlaylistSong(targetIndex);
        } else {
            showNotification("播放列表为空，请先添加歌曲", "error");
        }
        return;
    }

    if (!dom.audioPlayer.src) {
        try {
            await playSong(state.currentSong, {
                autoplay: true,
                startTime: state.currentPlaybackTime,
                preserveProgress: true,
            });
        } catch (error) {
            console.error("恢复播放失败:", error);
            showNotification("播放失败，请稍后重试", "error");
        }
        return;
    }

    if (dom.audioPlayer.paused) {
        const playPromise = dom.audioPlayer.play();
        if (playPromise !== undefined) {
            playPromise.catch(error => {
                console.error("播放失败:", error);
                showNotification("播放失败，请检查网络连接", "error");
            });
        }
    } else {
        dom.audioPlayer.pause();
    }
}

function buildSourceMenu() {
    if (!dom.sourceMenu) return;
    const optionsHtml = SOURCE_OPTIONS.map(option => {
        const isActive = option.value === state.searchSource;
        return `
            <div class="source-option${isActive ? " active" : ""}" data-source="${option.value}" role="option" aria-selected="${isActive}">
                <span>${option.label}</span>
                ${isActive ? '<i class="fas fa-check" aria-hidden="true"></i>' : ""}
            </div>
        `;
    }).join("");
    dom.sourceMenu.innerHTML = optionsHtml;
    if (state.sourceMenuOpen) {
        scheduleSourceMenuPositionUpdate();
    }
}

function updateSourceLabel() {
    const option = SOURCE_OPTIONS.find(item => item.value === state.searchSource) || SOURCE_OPTIONS[0];
    if (!option || !dom.sourceSelectLabel || !dom.sourceSelectButton) return;
    dom.sourceSelectLabel.textContent = option.label;
    dom.sourceSelectButton.dataset.source = option.value;
    dom.sourceSelectButton.setAttribute("aria-expanded", state.sourceMenuOpen ? "true" : "false");
    dom.sourceSelectButton.setAttribute("aria-label", `当前音源：${option.label}，点击切换音源`);
    dom.sourceSelectButton.setAttribute("title", `音源：${option.label}`);
}

function updateSourceMenuPosition() {
    if (!state.sourceMenuOpen || !dom.sourceMenu || !dom.sourceSelectButton) return;

    const menu = dom.sourceMenu;
    const button = dom.sourceSelectButton;
    const spacing = 10;
    const buttonWidth = Math.ceil(button.getBoundingClientRect().width);
    const effectiveWidth = Math.max(buttonWidth, 140);

    menu.style.left = "0px";
    menu.style.width = `${effectiveWidth}px`;
    menu.style.minWidth = `${effectiveWidth}px`;
    menu.style.maxWidth = `${effectiveWidth}px`;

    const menuHeight = Math.max(menu.scrollHeight, 0);
    const buttonRect = button.getBoundingClientRect();
    const viewportHeight = Math.max(window.innerHeight || 0, document.documentElement.clientHeight || 0);
    const spaceBelow = Math.max(viewportHeight - buttonRect.bottom - spacing, 0);
    const canOpenUpwards = buttonRect.top - spacing - menuHeight >= 0;
    const shouldOpenUpwards = menuHeight > spaceBelow && canOpenUpwards;

    if (shouldOpenUpwards) {
        menu.classList.add("open-upwards");
        menu.classList.remove("open-downwards");
        menu.style.top = "";
        menu.style.bottom = `${button.offsetHeight + spacing}px`;
    } else {
        menu.classList.add("open-downwards");
        menu.classList.remove("open-upwards");
        menu.style.bottom = "";
        menu.style.top = `${button.offsetHeight + spacing}px`;
    }
}

function resetSourceMenuPosition() {
    if (!dom.sourceMenu) return;
    dom.sourceMenu.classList.remove("open-upwards", "open-downwards");
    dom.sourceMenu.style.top = "";
    dom.sourceMenu.style.left = "";
    dom.sourceMenu.style.bottom = "";
    dom.sourceMenu.style.minWidth = "";
    dom.sourceMenu.style.maxWidth = "";
    dom.sourceMenu.style.width = "";
}

function openSourceMenu() {
    if (!dom.sourceMenu || !dom.sourceSelectButton) return;
    state.sourceMenuOpen = true;
    ensureFloatingMenuListeners();
    buildSourceMenu();
    dom.sourceMenu.classList.add("show");
    dom.sourceSelectButton.classList.add("active");
    dom.sourceSelectButton.setAttribute("aria-expanded", "true");
    updateSourceMenuPosition();
    scheduleSourceMenuPositionUpdate();
}

function closeSourceMenu() {
    if (!dom.sourceMenu) return;
    dom.sourceMenu.classList.remove("show");
    dom.sourceSelectButton.classList.remove("active");
    dom.sourceSelectButton.setAttribute("aria-expanded", "false");
    state.sourceMenuOpen = false;
    cancelSourceMenuPositionUpdate();
    resetSourceMenuPosition();
    releaseFloatingMenuListenersIfIdle();
}

function toggleSourceMenu(event) {
    event.preventDefault();
    event.stopPropagation();
    if (state.sourceMenuOpen) {
        closeSourceMenu();
    } else {
        openSourceMenu();
    }
}

function handleSourceSelection(event) {
    const option = event.target.closest(".source-option");
    if (!option) return;
    event.preventDefault();
    event.stopPropagation();
    const { source } = option.dataset;
    if (source) {
        selectSearchSource(source);
    }
}

function selectSearchSource(source) {
    const normalized = normalizeSource(source);
    if (normalized === state.searchSource) {
        closeSourceMenu();
        return;
    }
    state.searchSource = normalized;
    safeSetLocalStorage("searchSource", normalized);
    updateSourceLabel();
    buildSourceMenu();
    closeSourceMenu();
}

function buildQualityMenu() {
    if (!dom.playerQualityMenu) return;
    const optionsHtml = QUALITY_OPTIONS.map(option => {
        const isActive = option.value === state.playbackQuality;
        return `
            <div class="player-quality-option${isActive ? " active" : ""}" data-quality="${option.value}">
                <span>${option.label}</span>
                <small>${option.description}</small>
            </div>
        `;
    }).join("");
    dom.playerQualityMenu.innerHTML = optionsHtml;
    if (state.qualityMenuOpen) {
        schedulePlayerQualityMenuPositionUpdate();
    }
}

function isElementNode(value) {
    return Boolean(value) && typeof value === "object" && value.nodeType === 1;
}

function resolveQualityAnchor(anchor) {
    if (isElementNode(anchor)) {
        return anchor;
    }
    if (isElementNode(dom.qualityToggle)) {
        return dom.qualityToggle;
    }
    if (isElementNode(dom.mobileQualityToggle)) {
        return dom.mobileQualityToggle;
    }
    return null;
}

function setQualityAnchorState(anchor, expanded) {
    if (!isElementNode(anchor)) {
        return;
    }
    anchor.classList.toggle("active", Boolean(expanded));
    if (typeof anchor.setAttribute === "function") {
        anchor.setAttribute("aria-expanded", expanded ? "true" : "false");
    }
}

function getQualityMenuAnchor() {
    if (isElementNode(qualityMenuAnchor) && (!document.body || document.body.contains(qualityMenuAnchor))) {
        return qualityMenuAnchor;
    }
    const fallback = resolveQualityAnchor();
    qualityMenuAnchor = fallback;
    return fallback;
}

function updateQualityLabel() {
    const option = QUALITY_OPTIONS.find(item => item.value === state.playbackQuality) || QUALITY_OPTIONS[0];
    if (!option) return;
    dom.qualityLabel.textContent = option.label;
    dom.qualityToggle.title = `音质: ${option.label} (${option.description})`;
    if (dom.mobileQualityLabel) {
        dom.mobileQualityLabel.textContent = option.label;
    }
    if (dom.mobileQualityToggle) {
        dom.mobileQualityToggle.title = `音质: ${option.label} (${option.description})`;
    }
}

function togglePlayerQualityMenu(event) {
    if (event) {
        event.preventDefault();
        event.stopPropagation();
    }
    const anchor = resolveQualityAnchor(event && event.currentTarget ? event.currentTarget : qualityMenuAnchor);
    if (!anchor) {
        return;
    }
    if (state.qualityMenuOpen && qualityMenuAnchor === anchor) {
        closePlayerQualityMenu();
    } else {
        openPlayerQualityMenu(anchor);
    }
}

function updatePlayerQualityMenuPosition() {
    if (!state.qualityMenuOpen || !dom.playerQualityMenu) return;

    const anchor = getQualityMenuAnchor();
    if (!isElementNode(anchor)) {
        return;
    }
    const menu = dom.playerQualityMenu;
    const toggleRect = anchor.getBoundingClientRect();
    const viewportWidth = Math.max(window.innerWidth || 0, document.documentElement.clientWidth || 0);
    const viewportHeight = Math.max(window.innerHeight || 0, document.documentElement.clientHeight || 0);
    const spacing = 10;

    menu.classList.add("floating");

    const targetWidth = Math.max(Math.round(toggleRect.width), 180);
    menu.style.minWidth = `${targetWidth}px`;
    menu.style.maxWidth = `${targetWidth}px`;
    menu.style.width = `${targetWidth}px`;
    menu.style.right = "auto";

    const menuRect = menu.getBoundingClientRect();
    const menuHeight = Math.round(menuRect.height);
    const menuWidth = Math.round(menuRect.width) || targetWidth;

    let top = Math.round(toggleRect.bottom + spacing);
    let openUpwards = false;
    if (top + menuHeight > viewportHeight - spacing) {
        const upwardTop = Math.round(toggleRect.top - spacing - menuHeight);
        if (upwardTop >= spacing) {
            top = upwardTop;
            openUpwards = true;
        } else {
            top = Math.max(spacing, viewportHeight - spacing - menuHeight);
        }
    }

    const isPortraitOrientation = (() => {
        if (typeof window.matchMedia === "function") {
            const portraitQuery = window.matchMedia("(orientation: portrait)");
            if (typeof portraitQuery.matches === "boolean") {
                return portraitQuery.matches;
            }
        }
        return viewportHeight >= viewportWidth;
    })();

    let left;
    if (isMobileView && isPortraitOrientation) {
        left = Math.round(toggleRect.left + (toggleRect.width - menuWidth) / 2);
    } else {
        left = Math.round(toggleRect.right - menuWidth);
    }

    const minLeft = spacing;
    const maxLeft = Math.max(minLeft, viewportWidth - spacing - menuWidth);
    left = Math.min(Math.max(left, minLeft), maxLeft);

    menu.style.top = `${top}px`;
    menu.style.left = `${left}px`;
    menu.classList.toggle("open-upwards", openUpwards);
    menu.classList.toggle("open-downwards", !openUpwards);
}

function resetPlayerQualityMenuPosition() {
    if (!dom.playerQualityMenu) return;
    dom.playerQualityMenu.classList.remove("floating", "open-upwards", "open-downwards");
    dom.playerQualityMenu.style.top = "";
    dom.playerQualityMenu.style.left = "";
    dom.playerQualityMenu.style.right = "";
    dom.playerQualityMenu.style.minWidth = "";
    dom.playerQualityMenu.style.maxWidth = "";
    dom.playerQualityMenu.style.width = "";
}

function openPlayerQualityMenu(anchor) {
    if (!dom.playerQualityMenu) return;
    const targetAnchor = resolveQualityAnchor(anchor);
    if (!targetAnchor) {
        return;
    }
    if (qualityMenuAnchor && qualityMenuAnchor !== targetAnchor) {
        setQualityAnchorState(qualityMenuAnchor, false);
    }
    qualityMenuAnchor = targetAnchor;
    state.qualityMenuOpen = true;
    ensureFloatingMenuListeners();
    const menu = dom.playerQualityMenu;
    setQualityAnchorState(qualityMenuAnchor, true);
    menu.classList.add("floating");
    menu.classList.remove("show");

    runWithoutTransition(menu, () => {
        updatePlayerQualityMenuPosition();
    });

    requestAnimationFrame(() => {
        if (!state.qualityMenuOpen) return;
        menu.classList.add("show");
    });

    schedulePlayerQualityMenuPositionUpdate();
}

function closePlayerQualityMenu() {
    if (!dom.playerQualityMenu) return;
    const menu = dom.playerQualityMenu;
    const wasOpen = state.qualityMenuOpen || menu.classList.contains("show");

    if (!wasOpen) {
        resetPlayerQualityMenuPosition();
        setQualityAnchorState(qualityMenuAnchor, false);
        qualityMenuAnchor = null;
        releaseFloatingMenuListenersIfIdle();
        return;
    }

    const finalizeClose = () => {
        if (finalizeClose._timeout) {
            window.clearTimeout(finalizeClose._timeout);
            finalizeClose._timeout = null;
        }
        menu.removeEventListener("transitionend", handleTransitionEnd);
        if (state.qualityMenuOpen || menu.classList.contains("show")) {
            return;
        }
        resetPlayerQualityMenuPosition();
        releaseFloatingMenuListenersIfIdle();
    };

    const handleTransitionEnd = (event) => {
        if (event.target !== menu) {
            return;
        }
        if (event.propertyName && !["opacity", "transform"].includes(event.propertyName)) {
            return;
        }
        finalizeClose();
    };

    menu.addEventListener("transitionend", handleTransitionEnd);
    finalizeClose._timeout = window.setTimeout(finalizeClose, 250);

    menu.classList.remove("show");
    state.qualityMenuOpen = false;
    cancelPlayerQualityMenuPositionUpdate();
    setQualityAnchorState(qualityMenuAnchor, false);
    qualityMenuAnchor = null;
}

function handlePlayerQualitySelection(event) {
    const option = event.target.closest(".player-quality-option");
    if (!option) return;
    event.preventDefault();
    event.stopPropagation();
    const { quality } = option.dataset;
    if (quality) {
        selectPlaybackQuality(quality);
    }
}

async function selectPlaybackQuality(quality) {
    const normalized = normalizeQuality(quality);
    if (normalized === state.playbackQuality) {
        closePlayerQualityMenu();
        return;
    }

    state.playbackQuality = normalized;
    updateQualityLabel();
    buildQualityMenu();
    savePlayerState();
    closePlayerQualityMenu();

    const option = QUALITY_OPTIONS.find(item => item.value === normalized);
    if (option) {
        showNotification(`音质已切换为 ${option.label} (${option.description})`);
    }

    if (state.currentSong) {
        const success = await reloadCurrentSong();
        if (!success) {
            showNotification("切换音质失败，请稍后重试", "error");
        }
    }
}

async function reloadCurrentSong() {
    if (!state.currentSong) return true;
    const wasPlaying = !dom.audioPlayer.paused;
    const targetTime = dom.audioPlayer.currentTime || state.currentPlaybackTime || 0;
    try {
        await playSong(state.currentSong, {
            autoplay: wasPlaying,
            startTime: targetTime,
            preserveProgress: true,
        });
        if (!wasPlaying) {
            dom.audioPlayer.pause();
            updatePlayPauseButton();
        }
        return true;
    } catch (error) {
        console.error("切换音质失败:", error);
        return false;
    }
}

async function restoreCurrentSongState() {
    if (!state.currentSong) return;
    try {
        await playSong(state.currentSong, {
            autoplay: false,
            startTime: state.currentPlaybackTime,
            preserveProgress: true,
        });
        dom.audioPlayer.pause();
        updatePlayPauseButton();
    } catch (error) {
        console.warn("恢复音频失败:", error);
    }
}

window.addEventListener("load", setupInteractions);
// 仅在浏览器不支持 Media Session API 时监听 ended 事件，
// 避免与媒体会话的结束回调重复触发自动播放。
if (!("mediaSession" in navigator)) {
    dom.audioPlayer.addEventListener("ended", autoPlayNext);
}

function setupInteractions() {
    function ensureQualityMenuPortal() {
        if (!dom.playerQualityMenu || !document.body) {
            return;
        }
        const currentParent = dom.playerQualityMenu.parentElement;
        if (!currentParent || currentParent === document.body) {
            return;
        }
        currentParent.removeChild(dom.playerQualityMenu);
        document.body.appendChild(dom.playerQualityMenu);
    }

    function initializePlaylistEventHandlers() {
        if (!dom.playlistItems) {
            return;
        }

        const activatePlaylistItem = (index) => {
            if (typeof index !== "number" || Number.isNaN(index)) {
                return;
            }
            playPlaylistSong(index);
        };

        const handlePlaylistAction = (event, actionButton) => {
            const index = Number(actionButton.dataset.index);
            if (Number.isNaN(index)) {
                return;
            }

            const action = actionButton.dataset.playlistAction;
            if (action === "remove") {
                event.preventDefault();
                event.stopPropagation();
                removeFromPlaylist(index);
            } else if (action === "favorite") {
                event.preventDefault();
                event.stopPropagation();
                const song = state.playlistSongs[index];
                if (song) {
                    toggleFavorite(song);
                }
            } else if (action === "download") {
                event.preventDefault();
                event.stopPropagation();
                showQualityMenu(event, index, "playlist");
            }
        };

        const handleClick = (event) => {
            const actionButton = event.target.closest("[data-playlist-action]");
            if (actionButton) {
                handlePlaylistAction(event, actionButton);
                return;
            }
            const item = event.target.closest(".playlist-item");
            if (!item || !dom.playlistItems.contains(item)) {
                return;
            }

            const index = Number(item.dataset.index);
            if (Number.isNaN(index)) {
                return;
            }

            activatePlaylistItem(index);

            if (event.detail !== 0 && typeof item.blur === "function") {
                item.blur();
            }
        };

        const handleKeydown = (event) => {
            if (event.key !== "Enter" && event.key !== " ") {
                return;
            }
            if (event.target.closest("[data-playlist-action]")) {
                return;
            }
            const item = event.target.closest(".playlist-item");
            if (!item || !dom.playlistItems.contains(item)) {
                return;
            }
            const index = Number(item.dataset.index);
            if (Number.isNaN(index)) {
                return;
            }
            event.preventDefault();
            activatePlaylistItem(index);
        };

        dom.playlistItems.addEventListener("click", handleClick);
        dom.playlistItems.addEventListener("keydown", handleKeydown);
    }

    function initializeFavoritesEventHandlers() {
        if (!dom.favoriteItems) {
            return;
        }

        const activateFavoriteItem = (index) => {
            if (typeof index !== "number" || Number.isNaN(index)) {
                return;
            }
            playFavoriteSong(index);
        };

        const handleFavoriteAction = (event, actionButton) => {
            const index = Number(actionButton.dataset.index);
            if (Number.isNaN(index)) {
                return;
            }

            const action = actionButton.dataset.favoriteAction;
            if (action === "add") {
                event.preventDefault();
                event.stopPropagation();
                const song = state.favoriteSongs[index];
                if (!song) {
                    return;
                }
                const added = addSongToPlaylist(song);
                if (added) {
                    renderPlaylist();
                    showNotification("已添加到播放列表", "success");
                } else {
                    showNotification("播放列表已包含该歌曲", "warning");
                }
            } else if (action === "download") {
                event.preventDefault();
                event.stopPropagation();
                showQualityMenu(event, index, "favorites");
            } else if (action === "remove") {
                event.preventDefault();
                event.stopPropagation();
                const removed = removeFavoriteAtIndex(index);
                if (removed) {
                    showNotification("已从收藏列表移除", "success");
                }
            }
        };

        const handleClick = (event) => {
            const actionButton = event.target.closest("[data-favorite-action]");
            if (actionButton) {
                handleFavoriteAction(event, actionButton);
                return;
            }
            const item = event.target.closest(".playlist-item");
            if (!item || !dom.favoriteItems.contains(item)) {
                return;
            }

            const index = Number(item.dataset.index);
            if (Number.isNaN(index)) {
                return;
            }

            event.preventDefault();
            activateFavoriteItem(index);
        };

        const handleKeydown = (event) => {
            const actionButton = event.target.closest("[data-favorite-action]");
            if (actionButton) {
                if (event.key === "Enter" || event.key === " ") {
                    handleFavoriteAction(event, actionButton);
                }
                return;
            }
            if (event.key !== "Enter" && event.key !== " ") {
                return;
            }
            const item = event.target.closest(".playlist-item");
            if (!item || !dom.favoriteItems.contains(item)) {
                return;
            }
            const index = Number(item.dataset.index);
            if (Number.isNaN(index)) {
                return;
            }
            event.preventDefault();
            activateFavoriteItem(index);
        };

        dom.favoriteItems.addEventListener("click", handleClick);
        dom.favoriteItems.addEventListener("keydown", handleKeydown);
    }

    function applyTheme(isDark) {
        if (!state.themeDefaultsCaptured) {
            captureThemeDefaults();
        }
        document.body.classList.toggle("dark-mode", isDark);
        dom.themeToggleButton.classList.toggle("is-dark", isDark);
        const label = isDark ? "切换为浅色模式" : "切换为深色模式";
        dom.themeToggleButton.setAttribute("aria-label", label);
        dom.themeToggleButton.setAttribute("title", label);
        applyDynamicGradient();
    }

    captureThemeDefaults();
    const savedTheme = safeGetLocalStorage("theme");
    const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    const initialIsDark = savedTheme ? savedTheme === "dark" : prefersDark;
    applyTheme(initialIsDark);

    /* 供吊绳开关（js/cord-theme.js）复用同一套主题应用逻辑 */
    window.__hyThemeApply = function (isDark) { applyTheme(!!isDark); };
    window.__hyThemeCurrent = function () { return document.body.classList.contains("dark-mode"); };

    dom.themeToggleButton.addEventListener("click", () => {
        const isDark = !document.body.classList.contains("dark-mode");
        applyTheme(isDark);
        safeSetLocalStorage("theme", isDark ? "dark" : "light");
    });

    dom.audioPlayer.volume = state.volume;
    dom.volumeSlider.value = state.volume;
    updateVolumeSliderBackground(state.volume);
    updateVolumeIcon(state.volume);

    buildSourceMenu();
    updateSourceLabel();
    buildQualityMenu();
    ensureQualityMenuPortal();
    initializePlaylistEventHandlers();
    initializeFavoritesEventHandlers();
    updateQualityLabel();
    updatePlayPauseButton();
    const initialTime = state.currentList === "favorite"
        ? state.favoritePlaybackTime
        : state.currentPlaybackTime;
    dom.progressBar.value = initialTime;
    dom.currentTimeDisplay.textContent = formatTime(initialTime);
    updateProgressBarBackground(initialTime, Number(dom.progressBar.max));
    renderFavorites();
    switchLibraryTab(state.currentList === "favorite" ? "favorites" : "playlist");
    updatePlayModeUI();

    dom.playPauseBtn.addEventListener("click", togglePlayPause);
    dom.audioPlayer.addEventListener("timeupdate", handleTimeUpdate);
    dom.audioPlayer.addEventListener("loadedmetadata", handleLoadedMetadata);
    dom.audioPlayer.addEventListener("play", updatePlayPauseButton);
    dom.audioPlayer.addEventListener("pause", updatePlayPauseButton);
    dom.audioPlayer.addEventListener("volumechange", onAudioVolumeChange);

    dom.progressBar.addEventListener("input", handleProgressInput);
    dom.progressBar.addEventListener("change", handleProgressChange);
    dom.progressBar.addEventListener("pointerup", handleProgressChange);

    dom.volumeSlider.addEventListener("input", handleVolumeChange);

    if (dom.sourceSelectButton && dom.sourceMenu) {
        dom.sourceSelectButton.addEventListener("click", toggleSourceMenu);
        dom.sourceMenu.addEventListener("click", handleSourceSelection);
    }
    dom.qualityToggle.addEventListener("click", togglePlayerQualityMenu);
    if (dom.mobileQualityToggle) {
        dom.mobileQualityToggle.addEventListener("click", togglePlayerQualityMenu);
    }
    setQualityAnchorState(dom.qualityToggle, false);
    if (dom.mobileQualityToggle) {
        setQualityAnchorState(dom.mobileQualityToggle, false);
    }
    dom.playerQualityMenu.addEventListener("click", handlePlayerQualitySelection);

    if (dom.albumCover) {
        dom.albumCover.addEventListener("click", () => {
            toggleMobileInlineLyrics();
        });
    }

    if (dom.mobileInlineLyrics) {
        dom.mobileInlineLyrics.addEventListener("click", (event) => {
            event.preventDefault();
            event.stopPropagation();
            if (!state.isMobileInlineLyricsOpen) {
                return;
            }
            // On desktop the sheet has a scrollable transcript; only its return hint dismisses it.
            if (!isMobileView && !event.target.closest(".mobile-inline-lyrics__hint")) {
                return;
            }
            closeMobileInlineLyrics();
        });
    }

    if (dom.desktopLyricsToggle) {
        dom.desktopLyricsToggle.addEventListener("click", () => {
            if (!isMobileView && supportsInlineLyrics()) {
                toggleMobileInlineLyrics();
            }
        });
    }

    dom.loadOnlineBtn.addEventListener("click", () => exploreOnlineMusic());
    if (dom.mobileExploreButton) {
        dom.mobileExploreButton.addEventListener("click", (event) => {
            event.preventDefault();
            event.stopPropagation();
            closeAllMobileOverlays();
            exploreOnlineMusic();
        });
    }

    if (dom.importPlaylistBtn && dom.importPlaylistInput) {
        dom.importPlaylistBtn.addEventListener("click", () => {
            dom.importPlaylistInput.value = "";
            dom.importPlaylistInput.click();
        });
        dom.importPlaylistInput.addEventListener("change", handleImportPlaylistChange);
    }

    if (dom.exportPlaylistBtn) {
        dom.exportPlaylistBtn.addEventListener("click", exportPlaylist);
    }

    if (dom.mobileImportPlaylistBtn && dom.importPlaylistInput) {
        dom.mobileImportPlaylistBtn.addEventListener("click", () => {
            dom.importPlaylistInput.value = "";
            dom.importPlaylistInput.click();
        });
    }

    if (dom.mobileExportPlaylistBtn) {
        dom.mobileExportPlaylistBtn.addEventListener("click", exportPlaylist);
    }

    if (dom.addAllFavoritesBtn) {
        dom.addAllFavoritesBtn.addEventListener("click", addAllFavoritesToPlaylist);
    }

    if (dom.importFavoritesBtn && dom.importFavoritesInput) {
        dom.importFavoritesBtn.addEventListener("click", () => {
            dom.importFavoritesInput.value = "";
            dom.importFavoritesInput.click();
        });
        dom.importFavoritesInput.addEventListener("change", handleImportFavoritesChange);
    }

    if (dom.exportFavoritesBtn) {
        dom.exportFavoritesBtn.addEventListener("click", exportFavorites);
    }

    if (dom.clearFavoritesBtn) {
        dom.clearFavoritesBtn.addEventListener("click", clearFavorites);
    }

    if (dom.mobileAddAllFavoritesBtn) {
        dom.mobileAddAllFavoritesBtn.addEventListener("click", addAllFavoritesToPlaylist);
    }

    if (dom.mobileImportFavoritesBtn && dom.importFavoritesInput) {
        dom.mobileImportFavoritesBtn.addEventListener("click", () => {
            dom.importFavoritesInput.value = "";
            dom.importFavoritesInput.click();
        });
    }

    if (dom.mobileExportFavoritesBtn) {
        dom.mobileExportFavoritesBtn.addEventListener("click", exportFavorites);
    }

    if (dom.mobileClearFavoritesBtn) {
        dom.mobileClearFavoritesBtn.addEventListener("click", clearFavorites);
    }

    if (dom.currentFavoriteToggle) {
        dom.currentFavoriteToggle.addEventListener("click", () => {
            if (!state.currentSong) {
                return;
            }
            toggleFavorite(state.currentSong);
        });
    }

    if (Array.isArray(dom.libraryTabs) && dom.libraryTabs.length > 0) {
        dom.libraryTabs.forEach((tab) => {
            if (!(tab instanceof HTMLElement)) {
                return;
            }
            tab.addEventListener("click", () => {
                const target = tab.dataset.target === "favorites" || tab.dataset.target === "lyrics"
                    ? tab.dataset.target
                    : "playlist";
                switchLibraryTab(target);
            });
        });
    }

    if (dom.importSelectedBtn) {
        dom.importSelectedBtn.addEventListener("click", (event) => {
            event.preventDefault();
            event.stopPropagation();
            if (dom.importSelectedBtn.disabled) {
                return;
            }
            const isOpen = dom.importSelectedMenu && !dom.importSelectedMenu.hasAttribute("hidden");
            if (isOpen) {
                closeImportSelectedMenu();
            } else {
                openImportSelectedMenu();
            }
        });
    }

    if (dom.importToPlaylist) {
        dom.importToPlaylist.addEventListener("click", (event) => {
            event.preventDefault();
            closeImportSelectedMenu();
            importSelectedSearchResults("playlist");
        });
    }

    if (dom.importToFavorites) {
        dom.importToFavorites.addEventListener("click", (event) => {
            event.preventDefault();
            closeImportSelectedMenu();
            importSelectedSearchResults("favorites");
        });
    }

    if (dom.showPlaylistBtn) {
        dom.showPlaylistBtn.addEventListener("click", () => {
            if (isMobileView) {
                openMobilePanel("playlist");
            } else {
                switchMobileView("playlist");
            }
        });
    }
    if (dom.showLyricsBtn) {
        dom.showLyricsBtn.addEventListener("click", () => {
            if (isMobileView) {
                openMobilePanel("lyrics");
            } else {
                switchMobileView("lyrics");
            }
        });
    }

    // 播放模式按钮事件
    updatePlayModeUI();
    if (dom.playModeBtn) {
        dom.playModeBtn.addEventListener("click", togglePlayMode);
    }
    if (dom.shuffleToggleBtn) {
        dom.shuffleToggleBtn.addEventListener("click", toggleShuffleMode);
    }

    // 搜索相关事件 - 修复搜索下拉框显示问题
    dom.searchBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        debugLog("搜索按钮被点击");
        performSearch();
    });

    dom.searchInput.addEventListener("focus", () => {
        debugLog("搜索输入框获得焦点，尝试恢复上次搜索结果");
        handleSearchInputFocus();
    });

    dom.searchInput.addEventListener("keypress", (e) => {
        if (e.key === "Enter") {
            e.preventDefault();
            e.stopPropagation();
            debugLog("搜索输入框回车键被按下");
            performSearch();
        }
    });

    updateImportSelectedButton();

    // 修复：点击搜索区域外部时隐藏搜索结果
    document.addEventListener("click", (e) => {
        const searchArea = document.querySelector(".search-area");
        // Desktop keeps the listening library open while the listener uses the player or header.
        // Mobile keeps its original focus/overlay dismissal semantics.
        const desktopPlayerSurface = !isMobileView && e.target instanceof Element
            && e.target.closest(".controls, aside.app-now, #playlistPopup, .app-nav, .modal-overlay, .hy-cord, .app-footer");
        if (searchArea && !searchArea.contains(e.target) && state.isSearchMode && !desktopPlayerSurface) {
            debugLog("点击搜索区域外部，隐藏搜索结果");
            hideSearchResults();
        }
    });

    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && state.sourceMenuOpen) {
            closeSourceMenu();
        }
        if (isMobileView && e.key === "Escape") {
            closeAllMobileOverlays();
        }
    });

    // 搜索结果相关事件处理 - 修复加载更多按钮点击问题
    document.addEventListener("click", (e) => {
        const qualityMenus = document.querySelectorAll(".quality-menu");
        qualityMenus.forEach(menu => {
            if (!menu.contains(e.target) &&
                !e.target.closest(".playlist-item-download")) {
                menu.classList.remove("show");
                const parentItem = menu.closest(".search-result-item");
                if (parentItem) parentItem.classList.remove("menu-active");
            }
        });

        if (state.qualityMenuOpen &&
            dom.playerQualityMenu &&
            !dom.playerQualityMenu.contains(e.target)) {
            const anchor = isElementNode(qualityMenuAnchor) ? qualityMenuAnchor : resolveQualityAnchor();
            if (anchor && anchor.contains(e.target)) {
                return;
            }
            closePlayerQualityMenu();
        }

        if (state.sourceMenuOpen &&
            dom.sourceMenu &&
            dom.sourceSelectButton &&
            !dom.sourceMenu.contains(e.target) &&
            !dom.sourceSelectButton.contains(e.target)) {
            closeSourceMenu();
        }
    });

    // 修复：使用更强健的事件委托处理加载更多按钮点击
    dom.searchResults.addEventListener("click", (e) => {
        debugLog(`点击事件触发: ${e.target.tagName} ${e.target.className} ${e.target.id}`);

        // 检查多种可能的目标元素
        const loadMoreBtn = e.target.closest(".load-more-btn") || 
                           e.target.closest("#loadMoreBtn") ||
                           (e.target.id === "loadMoreBtn" ? e.target : null) ||
                           (e.target.classList.contains("load-more-btn") ? e.target : null);

        if (loadMoreBtn) {
            debugLog("检测到加载更多按钮点击");
            e.preventDefault();
            e.stopPropagation();
            loadMoreResults();
        }
    });

    // 额外的直接事件监听器作为备用
    document.addEventListener("click", (e) => {
        if (e.target.id === "loadMoreBtn" || e.target.closest("#loadMoreBtn")) {
            debugLog("备用事件监听器触发");
            e.preventDefault();
            e.stopPropagation();
            loadMoreResults();
        }
    });

    // 新增：歌词滚动监听
    const attachLyricScrollHandler = (scrollElement, getCurrentElement) => {
        if (!scrollElement) {
            return;
        }
        scrollElement.addEventListener("scroll", () => {
            state.userScrolledLyrics = true;
            clearTimeout(state.lyricsScrollTimeout);
            state.lyricsScrollTimeout = setTimeout(() => {
                state.userScrolledLyrics = false;
                const currentLyricElement = typeof getCurrentElement === "function"
                    ? getCurrentElement()
                    : dom.lyricsContent?.querySelector(".current");
                if (currentLyricElement) {
                    scrollToCurrentLyric(currentLyricElement, scrollElement);
                }
            }, 3000);
        }, { passive: true });
    };

    attachLyricScrollHandler(dom.lyricsScroll, () => dom.lyricsContent?.querySelector(".current"));
    attachLyricScrollHandler(dom.mobileInlineLyricsScroll, () => dom.mobileInlineLyricsContent?.querySelector(".current"));

    updatePlaylistActionStates();

    if (state.playlistSongs.length > 0) {
        let restoredIndex = state.currentTrackIndex;
        if (restoredIndex < 0 || restoredIndex >= state.playlistSongs.length) {
            restoredIndex = 0;
        }

        state.currentTrackIndex = restoredIndex;
        state.currentPlaylist = "playlist";
        renderPlaylist();

        const restoredSong = state.playlistSongs[restoredIndex];
        if (restoredSong) {
            state.currentSong = restoredSong;
            updatePlaylistHighlight();
            // 注意：不在这里调用 updateCurrentSongInfo，
            // restoreCurrentSongState() 会通过 playSong → scheduleDeferredSongAssets
            // 正确完成封面加载和动态背景应用，避免竞态条件重置 audioReadyForPalette
        }

        savePlayerState();
    } else {
        dom.playlist.classList.add("empty");
        if (dom.playlistItems) {
            dom.playlistItems.innerHTML = "";
        }
        updateMobileClearPlaylistVisibility();
    }

    if (state.currentSong) {
        restoreCurrentSongState();
    } else {
        refreshBackground();
    }

    if (isMobileView) {
        initializeMobileUI();
        updateMobileClearPlaylistVisibility();
    }

    /* ===== Desktop: Move playlist to popup + toggle ===== */
    if (!isMobileView) {
        const popup = document.getElementById("playlistPopup");
        const toggleBtn = document.getElementById("playlistToggleBtn");
        if (popup && toggleBtn) {
            if (dom.playlist && dom.playlist.parentNode) {
                popup.appendChild(dom.playlist);
            }
            if (dom.favorites && dom.favorites.parentNode) {
                popup.appendChild(dom.favorites);
            }

            toggleBtn.addEventListener("click", () => {
                const isOpen = popup.classList.contains("show");
                popup.classList.toggle("show");
                toggleBtn.classList.toggle("active");
                popup.setAttribute("aria-hidden", isOpen ? "true" : "false");
            });

            document.addEventListener("click", (e) => {
                if (popup.classList.contains("show") &&
                    !popup.contains(e.target) &&
                    !toggleBtn.contains(e.target)) {
                    popup.classList.remove("show");
                    toggleBtn.classList.remove("active");
                    popup.setAttribute("aria-hidden", "true");
                }
            });
        }
    }
}

// 修复：更新当前歌曲信息和封面
function updateCurrentSongInfo(song, options = {}) {
    const { loadArtwork = true } = options;
    state.currentSong = song;
    dom.currentSongTitle.textContent = song.name;
    if (dom.nowPlayingTitle) dom.nowPlayingTitle.textContent = song.name;
    updateMobileToolbarTitle();
    updateFavoriteIcons();

    // 修复艺人名称显示问题 - 使用正确的字段名
    const artistText = Array.isArray(song.artist) ? song.artist.join(', ') : (song.artist || '未知艺术家');
    dom.currentSongArtist.textContent = artistText;
    if (dom.nowPlayingArtist) dom.nowPlayingArtist.textContent = artistText;

    cancelDeferredPaletteUpdate();

    if (!loadArtwork) {
        dom.albumCover.classList.add("loading");
        dom.albumCover.innerHTML = PLACEHOLDER_HTML;
        state.currentArtworkUrl = null;
        return Promise.resolve();
    }

    // 加载封面
    if (song.pic_id) {
        cancelDeferredPaletteUpdate();
        dom.albumCover.classList.add("loading");
        const picUrl = API.getPicUrl(song);

        API.fetchJson(picUrl)
            .then(data => {
                if (!data || !data.url) {
                    dom.albumCover.classList.remove("loading");
                    // 酷我 / Spotify 无封面时静默回退到占位图，不报错
                    if (song.source === "kuwo" || song.source === "youtube" || song.source === "bilibili") return;
                    throw new Error("封面地址缺失");
                }

                const img = new Image();
                const imageUrl = preferHttpsUrl(data.url);
                const absoluteImageUrl = toAbsoluteUrl(imageUrl);
                if (state.currentSong === song) {
                    state.currentArtworkUrl = absoluteImageUrl;
                    if (typeof window.__SOLARA_UPDATE_MEDIA_METADATA === 'function') {
                        window.__SOLARA_UPDATE_MEDIA_METADATA();
                    }
                }
                img.crossOrigin = "anonymous";
                img.onload = () => {
                    if (state.currentSong !== song) {
                        return;
                    }
                    setAlbumCoverImage(imageUrl);
                    const shouldApplyImmediately = paletteCache.has(imageUrl) ||
                        (state.currentPaletteImage === imageUrl && state.dynamicPalette);
                    scheduleDeferredPaletteUpdate(imageUrl, { immediate: shouldApplyImmediately });
                };
                img.onerror = () => {
                    if (state.currentSong !== song) {
                        return;
                    }
                    cancelDeferredPaletteUpdate();
                    showAlbumCoverPlaceholder();
                };
                img.src = imageUrl;
            })
            .catch(error => {
                console.error("加载封面失败:", error);
                if (state.currentSong === song) {
                    cancelDeferredPaletteUpdate();
                    showAlbumCoverPlaceholder();
                }
            });
    } else {
        cancelDeferredPaletteUpdate();
        showAlbumCoverPlaceholder();
    }

    return Promise.resolve();
}

// 搜索功能 - 修复搜索下拉框显示问题
async function performSearch(isLiveSearch = false) {
    const query = dom.searchInput.value.trim();
    if (!query) {
        showNotification("请输入搜索关键词", "error");
        return;
    }

    if (state.sourceMenuOpen) {
        closeSourceMenu();
    }

    const source = normalizeSource(state.searchSource);
    state.searchSource = source;
    safeSetLocalStorage("searchSource", source);
    updateSourceLabel();
    buildSourceMenu();

    // 重置搜索状态
    if (!isLiveSearch) {
        state.searchPage = 1;
        state.searchKeyword = query;
        state.searchSource = source;
        state.searchResults = [];
        state.hasMoreResults = true;
        state.renderedSearchCount = 0;
        resetSelectedSearchResults();
        const listContainer = dom.searchResultsList || dom.searchResults;
        if (listContainer) {
            listContainer.innerHTML = "";
        }
        debugLog(`开始新搜索: ${query}, 来源: ${source}`);
    } else {
        state.searchKeyword = query;
        state.searchSource = source;
    }

    try {
        // 禁用搜索按钮并显示加载状态
        dom.searchBtn.disabled = true;
        dom.searchBtn.innerHTML = '<span class="loader"></span><span>搜索中...</span>';

        // 立即显示搜索模式
        showSearchResults();
        debugLog("已切换到搜索模式");

        // 执行搜索
        const results = await API.search(query, source, 20, state.searchPage);
        debugLog(`API返回结果数量: ${results.length}`);

        if (state.searchPage === 1) {
            state.searchResults = results;
        } else {
            state.searchResults = [...state.searchResults, ...results];
        }

        state.hasMoreResults = source === "youtube" ? !!API._ytHasMore : results.length === 20;

        // 显示搜索结果：新搜索把列表滚回顶部
        if (state.searchPage === 1) {
            const listEl = dom.searchResultsList || dom.searchResults;
            if (listEl) listEl.scrollTop = 0;
        }
        displaySearchResults(results, {
            reset: state.searchPage === 1,
            totalCount: state.searchResults.length,
        });
        persistLastSearchState();
        debugLog(`搜索完成: 总共显示 ${state.searchResults.length} 个结果`);

        // 如果没有结果，显示提示
        if (state.searchResults.length === 0) {
            showNotification("未找到相关歌曲", "error");
        }

    } catch (error) {
        console.error("搜索失败:", error);
        showNotification("搜索失败，请稍后重试", "error");
        hideSearchResults();
        debugLog(`搜索失败: ${error.message}`);
    } finally {
        // 恢复搜索按钮状态
        dom.searchBtn.disabled = false;
        dom.searchBtn.innerHTML = '<i class="fas fa-search"></i><span>搜索</span>';
    }
}

// 加载更多搜索结果
async function loadMoreResults() {
    if (!state.hasMoreResults || !state.searchKeyword) {
        debugLog("没有更多结果或搜索关键词为空");
        return;
    }

    const loadMoreBtn = document.getElementById("loadMoreBtn");
    if (!loadMoreBtn) {
        debugLog("找不到加载更多按钮");
        return;
    }

    try {
        loadMoreBtn.disabled = true;
        loadMoreBtn.innerHTML = '<span class="loader"></span><span>加载中...</span>';

        state.searchPage++;
        debugLog(`加载第 ${state.searchPage} 页结果`);

        const source = normalizeSource(state.searchSource);
        state.searchSource = source;
        safeSetLocalStorage("searchSource", source);
        const results = await API.search(state.searchKeyword, source, 20, state.searchPage);

        if (results.length > 0) {
            state.searchResults = [...state.searchResults, ...results];
            state.hasMoreResults = source === "youtube" ? !!API._ytHasMore : results.length === 20;
            displaySearchResults(results, {
                totalCount: state.searchResults.length,
            });
            persistLastSearchState();
            debugLog(`加载完成: 新增 ${results.length} 个结果`);
        } else {
            state.hasMoreResults = false;
            showNotification("没有更多结果了");
            debugLog("没有更多结果");
        }
    } catch (error) {
        console.error("加载更多失败:", error);
        showNotification("加载失败，请稍后重试", "error");
        state.searchPage--; // 回退页码
    } finally {
        if (loadMoreBtn) {
            loadMoreBtn.disabled = false;
            loadMoreBtn.innerHTML = "<i class=\"fas fa-plus\"></i><span>加载更多</span>";
        }
    }
}

function createSearchResultItem(song, index) {
    const item = document.createElement("div");
    item.className = "search-result-item";
    item.dataset.index = String(index);

    // 选择圆圈 (替代封面位置)
    const selectionToggle = document.createElement("button");
    selectionToggle.className = "search-result-select";
    selectionToggle.type = "button";
    selectionToggle.innerHTML = '<i class="fas fa-check"></i>';
    selectionToggle.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        toggleSearchResultSelection(index);
    });

    // 行内封面（YouTube 走同源图片代理）
    const cover = document.createElement("div");
    cover.className = "search-result-cover";
    let coverSrc = "";
    if (song.source === "youtube" && song.id) {
        coverSrc = `/api/music?type=img&u=${encodeURIComponent(`https://i.ytimg.com/vi/${song.id}/mqdefault.jpg`)}`;
    } else if (song.source === "kuwo") {
        const coverPath = String(song.cover_path || song.pic_id || "").trim();
        if (coverPath) {
            const sourceUrl = /^https?:\/\//i.test(coverPath)
                ? coverPath
                : `https://img1.kuwo.cn/star/albumcover/${coverPath.replace(/^\/+/, "")}`;
            coverSrc = `/api/music?type=img&u=${encodeURIComponent(sourceUrl)}`;
        }
    } else if (typeof song.pic_id === "string" && /^https?:/i.test(song.pic_id)) {
        coverSrc = `/api/music?type=img&u=${encodeURIComponent(song.pic_id)}`;
    }
    if (coverSrc) {
        const coverImg = document.createElement("img");
        coverImg.src = coverSrc;
        coverImg.alt = "";
        coverImg.loading = "lazy";
        cover.appendChild(coverImg);
    } else {
        cover.classList.add("is-empty");
        cover.innerHTML = '<i class="fas fa-music"></i>';
    }
    item.appendChild(cover);

    const info = document.createElement("div");
    info.className = "search-result-info";

    const title = document.createElement("div");
    title.className = "search-result-title";
    title.textContent = song.name || "未知歌曲";

    // Spotify 来源：标注 30 秒官方试听
    if (song.preview) {
        const badge = document.createElement("span");
        badge.className = "search-result-badge";
        badge.textContent = "30s 试听";
        title.appendChild(badge);
    }

    // 交错入场延迟
    item.style.animationDelay = `${Math.min(index, 12) * 30}ms`;

    const artist = document.createElement("div");
    artist.className = "search-result-artist";
    const artistName = Array.isArray(song.artist)
        ? song.artist.join(', ')
        : (song.artist || "未知艺术家");
    const albumText = song.album ? ` - ${song.album}` : "";
    artist.textContent = `${artistName}${albumText}`;

    info.appendChild(title);
    info.appendChild(artist);

    const meta = document.createElement("div");
    meta.className = "search-result-meta";
    if (song.source === "youtube" || song.source === "bilibili") {
        const srcBadge = document.createElement("span");
        srcBadge.className = "search-result-source";
        srcBadge.textContent = song.source === "youtube" ? "YT" : "BILI";
        meta.appendChild(srcBadge);
    }
    if (song.duration) {
        const durEl = document.createElement("span");
        durEl.className = "search-result-duration";
        durEl.textContent = String(song.duration);
        meta.appendChild(durEl);
    }
    item.appendChild(meta);

    const actions = document.createElement("div");
    actions.className = "search-result-actions";

    const favoriteButton = document.createElement("button");
    favoriteButton.className = "action-btn favorite favorite-toggle";
    favoriteButton.type = "button";
    favoriteButton.title = "收藏";
    favoriteButton.dataset.favoriteKey = getSongKey(song) || `search-${index}`;
    favoriteButton.innerHTML = '<i class="far fa-heart"></i>';
    favoriteButton.addEventListener("click", (event) => {
        event.stopPropagation();
        toggleFavorite(song);
    });

    const playButton = document.createElement("button");
    playButton.className = "action-btn play";
    playButton.type = "button";
    playButton.title = "播放";
    playButton.innerHTML = '<i class="fas fa-play"></i>';
    playButton.addEventListener("click", (event) => {
        event.stopPropagation();
        playSearchResult(index);
    });

    const downloadButton = document.createElement("button");
    downloadButton.className = "action-btn download";
    downloadButton.type = "button";
    downloadButton.title = "下载";
    downloadButton.innerHTML = '<i class="fas fa-download"></i>';
    downloadButton.addEventListener("click", (event) => {
        event.stopPropagation();
        showQualityMenu(event, index, "search");
    });

    actions.appendChild(favoriteButton);
    actions.appendChild(playButton);
    actions.appendChild(downloadButton);

    item.appendChild(selectionToggle);
    item.appendChild(info);
    item.appendChild(actions);

    applySelectionStateToElement(item, state.selectedSearchResults.has(index));

    item.addEventListener("click", (event) => {
        if (event.target.closest(".search-result-actions") || event.target.closest(".search-result-select")) {
            return;
        }
        toggleSearchResultSelection(index);
    });

    return item;
}

function ensureSelectedSearchResultsSet() {
    if (!(state.selectedSearchResults instanceof Set)) {
        state.selectedSearchResults = new Set();
    }
}

function applySelectionStateToElement(item, isSelected) {
    if (!item) {
        return;
    }
    item.classList.toggle("selected", Boolean(isSelected));
    const toggle = item.querySelector(".search-result-select");
    if (toggle) {
        toggle.setAttribute("aria-pressed", isSelected ? "true" : "false");
        toggle.setAttribute("aria-label", isSelected ? "取消选择" : "选择歌曲");
    }
}

function updateSearchResultSelectionUI(index) {
    const container = dom.searchResultsList || dom.searchResults;
    if (!container) {
        return;
    }
    const numericIndex = Number(index);
    const item = container.querySelector(`.search-result-item[data-index="${numericIndex}"]`);
    ensureSelectedSearchResultsSet();
    applySelectionStateToElement(item, state.selectedSearchResults.has(numericIndex));
}

function updateImportSelectedButton() {
    const button = dom.importSelectedBtn;
    if (!button) {
        return;
    }
    ensureSelectedSearchResultsSet();
    const count = state.selectedSearchResults.size;
    button.disabled = count === 0;
    button.setAttribute("aria-disabled", count === 0 ? "true" : "false");
    if (count === 0) {
        closeImportSelectedMenu();
    }
    const countLabel = dom.importSelectedCount;
    if (countLabel) {
        countLabel.textContent = count > 0 ? `(${count})` : "";
    }
    const label = count > 0 ? `导入已选 (${count})` : "导入已选";
    button.title = label;
    button.setAttribute("aria-label", count > 0 ? `导入已选 ${count} 首歌曲` : "导入已选");
}

function toggleSearchResultSelection(index) {
    const numericIndex = Number(index);
    if (!Number.isInteger(numericIndex) || numericIndex < 0) {
        return;
    }
    ensureSelectedSearchResultsSet();
    if (state.selectedSearchResults.has(numericIndex)) {
        state.selectedSearchResults.delete(numericIndex);
    } else {
        state.selectedSearchResults.add(numericIndex);
    }
    updateSearchResultSelectionUI(numericIndex);
    updateImportSelectedButton();
}

function resetSelectedSearchResults() {
    ensureSelectedSearchResultsSet();
    if (state.selectedSearchResults.size === 0) {
        updateImportSelectedButton();
        return;
    }
    const indices = Array.from(state.selectedSearchResults);
    state.selectedSearchResults.clear();
    indices.forEach(updateSearchResultSelectionUI);
    updateImportSelectedButton();
}

function closeImportSelectedMenu() {
    if (!dom.importSelectedMenu || !dom.importSelectedBtn) {
        return;
    }
    if (!dom.importSelectedMenu.hasAttribute("hidden")) {
        dom.importSelectedMenu.setAttribute("hidden", "");
        dom.importSelectedBtn.setAttribute("aria-expanded", "false");
    }
    if (importSelectedMenuOutsideHandler) {
        document.removeEventListener("click", importSelectedMenuOutsideHandler);
        importSelectedMenuOutsideHandler = null;
    }
}

function openImportSelectedMenu() {
    if (!dom.importSelectedMenu || !dom.importSelectedBtn || dom.importSelectedBtn.disabled) {
        return;
    }
    dom.importSelectedMenu.removeAttribute("hidden");
    dom.importSelectedBtn.setAttribute("aria-expanded", "true");
    if (importSelectedMenuOutsideHandler) {
        document.removeEventListener("click", importSelectedMenuOutsideHandler);
    }
    importSelectedMenuOutsideHandler = (event) => {
        if (!dom.importSelectedMenu || !dom.importSelectedBtn) {
            return;
        }
        if (dom.importSelectedMenu.contains(event.target) || dom.importSelectedBtn.contains(event.target)) {
            return;
        }
        closeImportSelectedMenu();
    };
    window.requestAnimationFrame(() => {
        document.addEventListener("click", importSelectedMenuOutsideHandler);
    });
}

function importSelectedSearchResults(target = "playlist") {
    ensureSelectedSearchResultsSet();
    if (state.selectedSearchResults.size === 0) {
        return;
    }

    const indices = Array.from(state.selectedSearchResults).filter((value) => Number.isInteger(value) && value >= 0);
    if (indices.length === 0) {
        resetSelectedSearchResults();
        return;
    }

    const songsToAdd = indices
        .map((index) => state.searchResults[index])
        .filter((song) => song && typeof song === "object");

    if (songsToAdd.length === 0) {
        resetSelectedSearchResults();
        showNotification("未找到可导入的歌曲", "warning");
        return;
    }

    const processedIndices = [...indices];
    state.selectedSearchResults.clear();
    processedIndices.forEach(updateSearchResultSelectionUI);
    updateImportSelectedButton();

    if (target === "favorites") {
        const favorites = ensureFavoriteSongsArray();
        const existingKeys = new Set(
            favorites
                .map(getSongKey)
                .filter((key) => typeof key === "string" && key !== "")
        );

        let added = 0;
        let duplicates = 0;

        songsToAdd.forEach((song) => {
            const normalized = sanitizeImportedSong(song) || song;
            const key = getSongKey(normalized);
            if (key && existingKeys.has(key)) {
                duplicates++;
                return;
            }
            favorites.push(normalized);
            if (key) {
                existingKeys.add(key);
            }
            added++;
        });

        if (added > 0) {
            saveFavoriteState();
            renderFavorites();
            const duplicateHint = duplicates > 0 ? `，${duplicates} 首已存在` : "";
            showNotification(`成功导入 ${added} 首收藏歌曲${duplicateHint}`, "success");
        } else {
            updateFavoriteActionStates();
            showNotification("选中的歌曲已在收藏列表中", "warning");
        }
        updateFavoriteIcons();
        return;
    }

    if (!Array.isArray(state.playlistSongs)) {
        state.playlistSongs = [];
    }

    const existingKeys = new Set(
        state.playlistSongs
            .map(getSongKey)
            .filter((key) => typeof key === "string" && key !== "")
    );

    let added = 0;
    let duplicates = 0;

    songsToAdd.forEach((song) => {
        const key = getSongKey(song);
        if (key && existingKeys.has(key)) {
            duplicates++;
            return;
        }
        state.playlistSongs.push(song);
        if (key) {
            existingKeys.add(key);
        }
        added++;
    });

    if (added > 0) {
        renderPlaylist();
        const duplicateHint = duplicates > 0 ? `，${duplicates} 首已存在` : "";
        showNotification(`成功导入 ${added} 首歌曲${duplicateHint}`, "success");
    } else {
        updatePlaylistActionStates();
        showNotification("选中的歌曲已在播放列表中", "warning");
    }
    updateFavoriteIcons();
}

function createLoadMoreButton() {
    const button = document.createElement("button");
    button.id = "loadMoreBtn";
    button.className = "load-more-btn";
    button.type = "button";
    button.innerHTML = '<i class="fas fa-plus"></i><span>加载更多</span>';
    button.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        loadMoreResults();
    });
    return button;
}

function displaySearchResults(newItems, options = {}) {
    dom.playlist.classList.remove("empty");
    const container = dom.searchResultsList || dom.searchResults;
    if (!container) {
        return;
    }

    const { reset = false, totalCount = state.searchResults.length } = options;

    if (reset) {
        container.innerHTML = "";
        state.renderedSearchCount = 0;
        resetSelectedSearchResults();
        const head = document.createElement("div");
        head.className = "search-results-head";
        const total = Number(options.totalCount ?? state.searchResults.length ?? newItems.length) || newItems.length;
        const srcLabel = ({ youtube: "YouTube Music", kuwo: "酷我音乐", netease: "网易云音乐", bilibili: "哔哩哔哩" })[state.searchSource] || "音乐";
        head.innerHTML = `<span><b>${total}</b> 首</span><span>${srcLabel}</span>`;
        container.appendChild(head);
    }

    const existingLoadMore = container.querySelector("#loadMoreBtn");
    if (existingLoadMore) {
        existingLoadMore.remove();
    }

    const itemsToAppend = Array.isArray(newItems) ? newItems : [];

    if (itemsToAppend.length === 0 && state.renderedSearchCount === 0 && totalCount === 0) {
        container.innerHTML = '<div class="search-no-results search-state-message"><b>未找到相關歌曲</b><span>換個關鍵詞，或試試其他音源。</span></div>';
        state.renderedSearchCount = 0;
        debugLog("显示搜索结果: 0 个结果, 无可用数据");
        return;
    }

    if (itemsToAppend.length > 0) {
        const fragment = document.createDocumentFragment();
        const startIndex = state.renderedSearchCount;
        itemsToAppend.forEach((song, offset) => {
            fragment.appendChild(createSearchResultItem(song, startIndex + offset));
        });
        container.appendChild(fragment);
        state.renderedSearchCount += itemsToAppend.length;
    }

    if (state.hasMoreResults) {
        container.appendChild(createLoadMoreButton());
    }

    const appendedCount = itemsToAppend.length;
    const totalRendered = state.renderedSearchCount;
    debugLog(`显示搜索结果: 新增 ${appendedCount} 个结果, 总计 ${totalRendered} 个, 加载更多按钮: ${state.hasMoreResults ? "显示" : "隐藏"}`);
    updateFavoriteIcons();
}

// 显示质量选择菜单
function showQualityMenu(event, index, type) {
    event.stopPropagation();

    // 移除现有的质量菜单
    const existingMenu = document.querySelector(".dynamic-quality-menu");
    if (existingMenu) {
        existingMenu.remove();
    }

    // 创建新的质量菜单（YouTube 曲目为浏览器端转码，只提供 MP3 档位）
    const songForMenu = type === "search" ? state.searchResults[index]
        : type === "online" ? state.onlineSongs[index]
        : type === "playlist" ? state.playlistSongs[index]
        : type === "favorites" ? state.favoriteSongs[index] : null;
    const isYoutubeSong = !!(songForMenu && songForMenu.source === "youtube");
    const menu = document.createElement("div");
    menu.className = "dynamic-quality-menu";
    menu.innerHTML = isYoutubeSong
        ? `
        <div class="quality-option" onclick="downloadWithQuality(event, ${index}, '${type}', '128')">MP3 (128k)</div>
        <div class="quality-option" onclick="downloadWithQuality(event, ${index}, '${type}', '192')">MP3 (192k)</div>
        <div class="quality-option" onclick="downloadWithQuality(event, ${index}, '${type}', '320')">MP3 (320k)</div>
    `
        : `
        <div class="quality-option" onclick="downloadWithQuality(event, ${index}, '${type}', '128')">标准音质 (128k)</div>
        <div class="quality-option" onclick="downloadWithQuality(event, ${index}, '${type}', '192')">高音质 (192k)</div>
        <div class="quality-option" onclick="downloadWithQuality(event, ${index}, '${type}', '320')">超高音质 (320k)</div>
        <div class="quality-option" onclick="downloadWithQuality(event, ${index}, '${type}', '999')">无损音质</div>
    `;

    // 设置菜单位置
    const button = event.target.closest("button");
    const rect = button.getBoundingClientRect();
    menu.style.position = "fixed";
    menu.style.left = (rect.left - 50) + "px";
    menu.style.zIndex = "2147483647";

    // 添加到body后测量高度，再决定向上还是向下展开
    document.body.appendChild(menu);
    const menuHeight = menu.offsetHeight;
    const spaceBelow = window.innerHeight - rect.bottom - 5;
    const spaceAbove = rect.top - 5;
    if (menuHeight > spaceBelow && spaceAbove > spaceBelow) {
        menu.style.top = (rect.top - 5 - menuHeight) + "px";
    } else {
        menu.style.top = (rect.bottom + 5) + "px";
    }

    // 点击其他地方关闭菜单
    setTimeout(() => {
        document.addEventListener("click", function closeMenu(e) {
            if (!menu.contains(e.target)) {
                menu.remove();
                document.removeEventListener("click", closeMenu);
            }
        });
    }, 0);
}

// 根据质量下载 - 支持播放列表模式
async function downloadWithQuality(event, index, type, quality) {
    event.stopPropagation();
    let song;

    if (type === "search") {
        song = state.searchResults[index];
    } else if (type === "online") {
        song = state.onlineSongs[index];
    } else if (type === "playlist") {
        song = state.playlistSongs[index];
    } else if (type === "favorites") {
        song = state.favoriteSongs[index];
    }

    if (!song) return;

    // 关闭菜单并移除 menu-active 类
    document.querySelectorAll(".quality-menu").forEach(menu => {
        menu.classList.remove("show");
        const parentItem = menu.closest(".search-result-item");
        if (parentItem) parentItem.classList.remove("menu-active");
    });

    // 关闭动态质量菜单
    const dynamicMenu = document.querySelector(".dynamic-quality-menu");
    if (dynamicMenu) {
        dynamicMenu.remove();
    }

    try {
        await downloadSong(song, quality);
    } catch (error) {
        console.error("下载失败:", error);
        showNotification("下载失败，请稍后重试", "error");
    }
}

// 修复：播放搜索结果 - 添加到播放列表而不是清空
async function playSearchResult(index) {
    const song = state.searchResults[index];
    if (!song) return;

    try {
        // 保留本次搜索结果与关键词，方便连续挑歌；移动端只收起搜索层。
        if (isMobileView) {
            closeMobileSearch();
        }

        // 检查歌曲是否已在播放列表中
        const existingIndex = state.playlistSongs.findIndex(s => s.id === song.id && s.source === song.source);

        if (existingIndex !== -1) {
            // 如果歌曲已存在，直接播放
            state.currentTrackIndex = existingIndex;
            state.currentPlaylist = "playlist";
            state.currentList = "playlist";
        } else {
            // 如果歌曲不存在，添加到播放列表
            state.playlistSongs.push(song);
            state.currentTrackIndex = state.playlistSongs.length - 1;
            state.currentPlaylist = "playlist";
            state.currentList = "playlist";
        }

        // 更新播放列表显示
        renderPlaylist();

        // 播放歌曲
        await playSong(song);
        updatePlayModeUI();
        document.querySelectorAll(".search-result-item.is-playing").forEach(item => item.classList.remove("is-playing"));
        const playingItem = dom.searchResultsList?.querySelector(`.search-result-item[data-index="${index}"]`);
        if (playingItem) playingItem.classList.add("is-playing");

        showNotification(`正在播放: ${song.name}`);

    } catch (error) {
        console.error("播放失败:", error);
        showNotification("播放失败，请稍后重试", "error");
    }
}

function resolveSongId(song) {
    if (!song || typeof song !== "object") {
        return null;
    }
    const candidates = [
        "id",
        "songId",
        "songid",
        "songmid",
        "mid",
        "hash",
        "sid",
        "rid",
        "trackId"
    ];
    for (const key of candidates) {
        if (Object.prototype.hasOwnProperty.call(song, key)) {
            const value = song[key];
            if (typeof value === "number" && Number.isFinite(value)) {
                return String(value);
            }
            if (typeof value === "string" && value.trim() !== "") {
                return value.trim();
            }
        }
    }
    return null;
}

function normalizeArtistValue(value) {
    if (Array.isArray(value)) {
        const names = value.map((item) => {
            if (typeof item === "string") {
                return item.trim();
            }
            if (item && typeof item === "object" && typeof item.name === "string") {
                return item.name.trim();
            }
            return "";
        }).filter(Boolean);
        if (names.length === 0) {
            return undefined;
        }
        if (names.length === 1) {
            return names[0];
        }
        return names;
    }
    if (value && typeof value === "object" && typeof value.name === "string") {
        const name = value.name.trim();
        return name || undefined;
    }
    if (typeof value === "string") {
        const trimmed = value.trim();
        return trimmed || undefined;
    }
    return undefined;
}

function getSongKey(song) {
    if (!song || typeof song !== "object") {
        return null;
    }
    const source = typeof song.source === "string" && song.source.trim() !== ""
        ? song.source.trim().toLowerCase()
        : (typeof song.platform === "string" && song.platform.trim() !== ""
            ? song.platform.trim().toLowerCase()
            : "netease");
    const id = resolveSongId(song);
    if (id) {
        return `${source}:${id}`;
    }
    const name = typeof song.name === "string" ? song.name.trim().toLowerCase() : "";
    if (!name) {
        return null;
    }
    const artistValue = song.artist ?? song.artists ?? song.singers ?? song.singer;
    let artistText = "";
    if (Array.isArray(artistValue)) {
        artistText = artistValue.map((item) => {
            if (typeof item === "string") {
                return item.trim().toLowerCase();
            }
            if (item && typeof item === "object" && typeof item.name === "string") {
                return item.name.trim().toLowerCase();
            }
            return "";
        }).filter(Boolean).join(",");
    } else if (artistValue && typeof artistValue === "object" && typeof artistValue.name === "string") {
        artistText = artistValue.name.trim().toLowerCase();
    } else if (typeof artistValue === "string") {
        artistText = artistValue.trim().toLowerCase();
    }
    return `${source}:${name}::${artistText}`;
}

function sanitizeImportedSong(rawSong) {
    if (!rawSong || typeof rawSong !== "object") {
        return null;
    }
    const name = typeof rawSong.name === "string" ? rawSong.name.trim() : "";
    if (!name) {
        return null;
    }

    const normalized = { ...rawSong, name };
    const sourceCandidate = rawSong.source || rawSong.platform || rawSong.provider || rawSong.vendor;
    normalized.source = typeof sourceCandidate === "string" && sourceCandidate.trim() !== ""
        ? sourceCandidate.trim()
        : "netease";

    const resolvedId = resolveSongId(rawSong);
    if (resolvedId) {
        normalized.id = resolvedId;
    }

    const artistValue = rawSong.artist ?? rawSong.artists ?? rawSong.singers ?? rawSong.singer;
    const normalizedArtist = normalizeArtistValue(artistValue);
    if (normalizedArtist !== undefined) {
        normalized.artist = normalizedArtist;
    }

    if (normalized.album && typeof normalized.album === "object" && typeof normalized.album.name === "string") {
        normalized.album = normalized.album.name.trim();
    }

    return normalized;
}

function extractPlaylistItems(payload) {
    if (Array.isArray(payload)) {
        return payload;
    }
    if (payload && typeof payload === "object") {
        const possibleKeys = ["items", "songs", "playlist", "tracks", "data"];
        for (const key of possibleKeys) {
            if (Array.isArray(payload[key])) {
                return payload[key];
            }
        }
    }
    return [];
}

function updatePlaylistActionStates() {
    const hasSongs = Array.isArray(state.playlistSongs) && state.playlistSongs.length > 0;
    if (dom.exportPlaylistBtn) {
        dom.exportPlaylistBtn.disabled = !hasSongs;
        dom.exportPlaylistBtn.setAttribute("aria-disabled", hasSongs ? "false" : "true");
    }
    if (dom.mobileExportPlaylistBtn) {
        dom.mobileExportPlaylistBtn.disabled = !hasSongs;
        dom.mobileExportPlaylistBtn.setAttribute("aria-disabled", hasSongs ? "false" : "true");
    }
    if (dom.clearPlaylistBtn) {
        dom.clearPlaylistBtn.disabled = !hasSongs;
        dom.clearPlaylistBtn.setAttribute("aria-disabled", hasSongs ? "false" : "true");
    }
    if (dom.mobileClearPlaylistBtn) {
        dom.mobileClearPlaylistBtn.disabled = !hasSongs;
        dom.mobileClearPlaylistBtn.setAttribute("aria-disabled", hasSongs ? "false" : "true");
    }
}

function exportPlaylist() {
    if (!Array.isArray(state.playlistSongs) || state.playlistSongs.length === 0) {
        showNotification("播放列表为空，无法导出", "warning");
        return;
    }

    try {
        const payload = {
            meta: {
                app: "Solara Hiyori Remix",
                version: PLAYLIST_EXPORT_VERSION,
                exportedAt: new Date().toISOString(),
                itemCount: state.playlistSongs.length
            },
            items: state.playlistSongs
        };

        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const now = new Date();
        const formattedTimestamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}-${String(now.getHours()).padStart(2, "0")}${String(now.getMinutes()).padStart(2, "0")}${String(now.getSeconds()).padStart(2, "0")}`;
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = `solara-hiyori-remix-playlist-${formattedTimestamp}.json`;
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
        URL.revokeObjectURL(url);
        showNotification(`已导出 ${state.playlistSongs.length} 首歌曲`, "success");
    } catch (error) {
        console.error("导出播放列表失败:", error);
        showNotification("导出失败，请稍后重试", "error");
    }
}

function handleImportedPlaylistItems(rawItems) {
    if (!Array.isArray(state.playlistSongs)) {
        state.playlistSongs = [];
    }

    const sanitizedSongs = rawItems
        .map(sanitizeImportedSong)
        .filter((song) => song && typeof song === "object");

    if (sanitizedSongs.length === 0) {
        throw new Error("NO_VALID_SONGS");
    }

    const existingKeys = new Set(
        state.playlistSongs
            .map(getSongKey)
            .filter((key) => typeof key === "string" && key !== "")
    );

    let added = 0;
    let duplicates = 0;

    sanitizedSongs.forEach((song) => {
        const key = getSongKey(song);
        if (key && existingKeys.has(key)) {
            duplicates++;
            return;
        }
        state.playlistSongs.push(song);
        if (key) {
            existingKeys.add(key);
        }
        added++;
    });

    if (added > 0) {
        renderPlaylist();
    } else {
        updatePlaylistActionStates();
    }

    return { added, duplicates };
}

function handleImportPlaylistChange(event) {
    const input = event?.target;
    const file = input?.files?.[0];
    if (!file) {
        return;
    }

    const reader = new FileReader();
    reader.onload = () => {
        try {
            const text = typeof reader.result === "string" ? reader.result : "";
            if (!text) {
                throw new Error("EMPTY_FILE");
            }

            const payload = parseJSON(text, null);
            if (!payload) {
                throw new Error("INVALID_JSON");
            }

            const items = extractPlaylistItems(payload);
            if (!Array.isArray(items) || items.length === 0) {
                throw new Error("NO_SONGS");
            }

            const { added, duplicates } = handleImportedPlaylistItems(items);
            if (added > 0) {
                const duplicateHint = duplicates > 0 ? `，${duplicates} 首已存在` : "";
                showNotification(`成功导入 ${added} 首歌曲${duplicateHint}`, "success");
            } else {
                showNotification("文件中的歌曲已在播放列表中", "warning");
            }
        } catch (error) {
            console.error("导入播放列表失败:", error);
            showNotification("导入失败，请确认文件格式", "error");
        } finally {
            if (input) {
                input.value = "";
            }
        }
    };

    reader.onerror = () => {
        console.error("读取播放列表文件失败:", reader.error);
        showNotification("无法读取播放列表文件", "error");
        if (input) {
            input.value = "";
        }
    };

    reader.readAsText(file, "utf-8");
}

// 新增：渲染统一播放列表
function renderPlaylist() {
    if (!dom.playlistItems) return;

    if (state.playlistSongs.length === 0) {
        dom.playlist.classList.add("empty");
        dom.playlistItems.innerHTML = "";
        savePlayerState();
        updateFavoriteIcons();
        updatePlaylistHighlight();
        updateMobileClearPlaylistVisibility();
        updatePlaylistActionStates();
        return;
    }

    dom.playlist.classList.remove("empty");
    const playlistHtml = state.playlistSongs.map((song, index) => {
        const artistValue = Array.isArray(song.artist)
            ? song.artist.join(", ")
            : (song.artist || "未知艺术家");
        const songKey = getSongKey(song) || `playlist-${index}`;
        return `
        <div class="playlist-item" data-index="${index}" role="button" tabindex="0" aria-label="播放 ${song.name}" data-favorite-key="${songKey}">
            <div class="track-copy">
                <div class="track-title">${song.name}</div>
                <div class="track-artist">${artistValue}</div>
            </div>
            <button class="playlist-item-favorite favorite-toggle" type="button" data-playlist-action="favorite" data-index="${index}" data-favorite-key="${songKey}" title="收藏" aria-label="收藏">
                <i class="fa-regular fa-heart"></i>
            </button>
            <button class="playlist-item-download" type="button" data-playlist-action="download" data-index="${index}" title="下载">
                <i class="fas fa-download"></i>
            </button>
            <button class="playlist-item-remove" type="button" data-playlist-action="remove" data-index="${index}" title="从播放列表移除">
                <i class="fas fa-times"></i>
            </button>
        </div>`;
    }).join("");

    dom.playlistItems.innerHTML = playlistHtml;
    savePlayerState();
    updateFavoriteIcons();
    updatePlaylistHighlight();
    updateMobileClearPlaylistVisibility();
    updatePlaylistActionStates();
}

function ensureFavoriteSongsArray() {
    if (!Array.isArray(state.favoriteSongs)) {
        state.favoriteSongs = [];
    }
    return state.favoriteSongs;
}

function isSongFavorited(song) {
    const key = getSongKey(song);
    if (!key) {
        return false;
    }
    return ensureFavoriteSongsArray().some((item) => getSongKey(item) === key);
}

function updateFavoriteIcons() {
    const favorites = ensureFavoriteSongsArray();
    const favoriteKeys = new Set(
        favorites
            .map(getSongKey)
            .filter((key) => typeof key === "string" && key !== "")
    );

    const toggleButtons = document.querySelectorAll('.favorite-toggle[data-favorite-key]');
    toggleButtons.forEach((button) => {
        const key = button.dataset.favoriteKey;
        const isActive = key && favoriteKeys.has(key);
        button.classList.toggle('is-active', Boolean(isActive));
        button.setAttribute('aria-pressed', isActive ? 'true' : 'false');
        const icon = button.querySelector('i');
        if (icon) {
            icon.classList.toggle('fas', Boolean(isActive));
            icon.classList.toggle('far', !isActive);
            icon.classList.toggle('fa-solid', Boolean(isActive));
            icon.classList.toggle('fa-regular', !isActive);
        }
        if (isActive) {
            button.setAttribute('title', '取消收藏');
            button.setAttribute('aria-label', '取消收藏');
        } else {
            button.setAttribute('title', '收藏');
            button.setAttribute('aria-label', '收藏');
        }
    });

    if (dom.currentFavoriteToggle) {
        const currentSong = state.currentSong;
        const key = currentSong ? getSongKey(currentSong) : null;
        const isActive = key && favoriteKeys.has(key);
        dom.currentFavoriteToggle.disabled = !currentSong;
        dom.currentFavoriteToggle.setAttribute('aria-disabled', currentSong ? 'false' : 'true');
        dom.currentFavoriteToggle.classList.toggle('is-active', Boolean(isActive));
        dom.currentFavoriteToggle.setAttribute('aria-pressed', isActive ? 'true' : 'false');
        const label = isActive ? '取消收藏当前歌曲' : '收藏当前歌曲';
        dom.currentFavoriteToggle.setAttribute('aria-label', label);
        dom.currentFavoriteToggle.setAttribute('title', label);
        const icon = dom.currentFavoriteToggle.querySelector('i');
        if (icon) {
            icon.classList.toggle('fas', Boolean(isActive));
            icon.classList.toggle('far', !isActive);
            icon.classList.toggle('fa-solid', Boolean(isActive));
            icon.classList.toggle('fa-regular', !isActive);
        }
    }
}

function switchLibraryTab(target) {
    if (Array.isArray(dom.libraryTabs) && dom.libraryTabs.length > 0) {
        dom.libraryTabs.forEach((tab) => {
            if (!(tab instanceof HTMLElement)) return;
            const tabTarget = tab.dataset.target;
            const isActive = tabTarget === target;
            tab.classList.toggle("active", isActive);
            tab.setAttribute("aria-selected", isActive ? "true" : "false");
        });
    }

    const showPlaylist = target === "playlist";
    const showFavorites = target === "favorites";
    const showLyrics = target === "lyrics";

    if (dom.playlist) {
        dom.playlist.classList.toggle("active", showPlaylist);
        dom.playlist.toggleAttribute("hidden", !showPlaylist);
    }

    if (dom.favorites) {
        dom.favorites.classList.toggle("active", showFavorites);
        dom.favorites.toggleAttribute("hidden", !showFavorites);
    }

    if (dom.lyrics) {
        dom.lyrics.classList.toggle("active", showLyrics);
        dom.lyrics.toggleAttribute("hidden", !showLyrics);
    }

    if (isMobileView && document.body) {
        document.body.setAttribute("data-mobile-panel-view", target);
        updateMobileLibraryActionVisibility(target);
        updateMobileClearPlaylistVisibility();
        if (showLyrics && dom.lyricsContent) {
            const current = dom.lyricsContent.querySelector(".current");
            if (current) {
                scrollToCurrentLyric(current, dom.lyricsScroll || dom.lyrics);
            }
        }
    }
    closeImportSelectedMenu();
}

// 新增：从播放列表移除歌曲
function removeFromPlaylist(index) {
    if (index < 0 || index >= state.playlistSongs.length) return;

    const removingCurrent = state.currentPlaylist === "playlist" && state.currentTrackIndex === index;

    if (removingCurrent) {
        if (state.playlistSongs.length === 1) {
            dom.audioPlayer.pause();
            dom.audioPlayer.src = "";
            state.currentTrackIndex = -1;
            state.currentSong = null;
            state.currentAudioUrl = null;
            state.currentPlaybackTime = 0;
            state.lastSavedPlaybackTime = 0;
            dom.progressBar.value = 0;
            dom.progressBar.max = 0;
            dom.currentTimeDisplay.textContent = "00:00";
            dom.durationDisplay.textContent = "00:00";
            updateProgressBarBackground(0, 1);
            dom.currentSongTitle.textContent = "选择一首歌曲开始播放";
            updateMobileToolbarTitle();
            dom.currentSongArtist.textContent = "未知艺术家";
            if (dom.nowPlayingTitle) dom.nowPlayingTitle.textContent = "未在播放";
            if (dom.nowPlayingArtist) dom.nowPlayingArtist.textContent = "未知艺术家";
            if (dom.controlAlbumArt) dom.controlAlbumArt.src = "";
            showAlbumCoverPlaceholder();
            clearLyricsContent();
            if (dom.lyrics) {
                dom.lyrics.dataset.placeholder = "default";
            }
            dom.lyrics.classList.add("empty");
            updatePlayPauseButton();
        } else if (index === state.playlistSongs.length - 1) {
            state.currentTrackIndex = index - 1;
        }
    } else if (state.currentPlaylist === "playlist" && state.currentTrackIndex > index) {
        state.currentTrackIndex--;
    }

    state.playlistSongs.splice(index, 1);

    if (state.playlistSongs.length === 0) {
        dom.playlist.classList.add("empty");
        if (dom.playlistItems) {
            dom.playlistItems.innerHTML = "";
        }
        state.currentPlaylist = "playlist";
        updateMobileClearPlaylistVisibility();
    } else {
        if (state.currentPlaylist === "playlist" && state.currentTrackIndex < 0) {
            state.currentTrackIndex = 0;
        }

        renderPlaylist();

        if (removingCurrent && state.currentPlaylist === "playlist" && state.currentTrackIndex >= 0) {
            const targetIndex = Math.min(state.currentTrackIndex, state.playlistSongs.length - 1);
            state.currentTrackIndex = targetIndex;
            playPlaylistSong(targetIndex);
        } else {
            updatePlaylistHighlight();
        }
    }

    updatePlaylistActionStates();
    savePlayerState();
    showNotification("已从播放列表移除", "success");
    clearLyricsIfLibraryEmpty();
}

function addSongToPlaylist(song) {
    if (!song || typeof song !== "object") {
        return false;
    }
    if (!Array.isArray(state.playlistSongs)) {
        state.playlistSongs = [];
    }
    const key = getSongKey(song);
    const exists = state.playlistSongs.some((item) => getSongKey(item) === key);
    if (exists) {
        return false;
    }
    state.playlistSongs.push(song);
    return true;
}

function updateFavoriteActionStates() {
    const hasFavorites = Array.isArray(state.favoriteSongs) && state.favoriteSongs.length > 0;
    if (dom.exportFavoritesBtn) {
        dom.exportFavoritesBtn.disabled = !hasFavorites;
        dom.exportFavoritesBtn.setAttribute("aria-disabled", hasFavorites ? "false" : "true");
    }
    if (dom.mobileExportFavoritesBtn) {
        dom.mobileExportFavoritesBtn.disabled = !hasFavorites;
        dom.mobileExportFavoritesBtn.setAttribute("aria-disabled", hasFavorites ? "false" : "true");
    }
    if (dom.clearFavoritesBtn) {
        dom.clearFavoritesBtn.disabled = !hasFavorites;
        dom.clearFavoritesBtn.setAttribute("aria-disabled", hasFavorites ? "false" : "true");
    }
    if (dom.mobileClearFavoritesBtn) {
        dom.mobileClearFavoritesBtn.disabled = !hasFavorites;
        dom.mobileClearFavoritesBtn.setAttribute("aria-disabled", hasFavorites ? "false" : "true");
    }
    if (dom.addAllFavoritesBtn) {
        dom.addAllFavoritesBtn.disabled = !hasFavorites;
        dom.addAllFavoritesBtn.setAttribute("aria-disabled", hasFavorites ? "false" : "true");
    }
    if (dom.mobileAddAllFavoritesBtn) {
        dom.mobileAddAllFavoritesBtn.disabled = !hasFavorites;
        dom.mobileAddAllFavoritesBtn.setAttribute("aria-disabled", hasFavorites ? "false" : "true");
    }
}

function renderFavorites() {
    if (!dom.favoriteItems || !dom.favorites) {
        return;
    }

    const favorites = ensureFavoriteSongsArray();

    if (favorites.length === 0) {
        dom.favorites.classList.add("empty");
        dom.favoriteItems.innerHTML = "";
        updateFavoriteIcons();
        updateFavoriteActionStates();
        return;
    }

    dom.favorites.classList.remove("empty");
    const favoritesHtml = favorites.map((song, index) => {
        const artistValue = Array.isArray(song.artist)
            ? song.artist.join(", ")
            : (song.artist || "未知艺术家");
        const isCurrent = state.currentList === "favorite" && index === state.currentFavoriteIndex;
        const songKey = getSongKey(song) || `favorite-${index}`;
        return `
        <div class="playlist-item${isCurrent ? " current" : ""}" data-index="${index}" role="button" tabindex="0" aria-label="播放 ${song.name}" data-favorite-key="${songKey}">
            <div class="track-copy">
                <div class="track-title">${song.name}</div>
                <div class="track-artist">${artistValue}</div>
            </div>
            <button class="favorite-item-action favorite-item-action--add" type="button" data-favorite-action="add" data-index="${index}" title="添加到播放列表" aria-label="添加到播放列表">
                <i class="fas fa-plus"></i>
            </button>
            <button class="favorite-item-action favorite-item-action--download" type="button" data-favorite-action="download" data-index="${index}" title="下载" aria-label="下载">
                <i class="fas fa-download"></i>
            </button>
            <button class="favorite-item-action favorite-item-action--remove" type="button" data-favorite-action="remove" data-index="${index}" title="从收藏列表移除" aria-label="从收藏列表移除">
                <i class="fas fa-trash"></i>
            </button>
        </div>`;
    }).join("");

    dom.favoriteItems.innerHTML = favoritesHtml;
    updateFavoriteHighlight();
    updateFavoriteIcons();
    updateFavoriteActionStates();
}

function updateFavoriteHighlight() {
    if (!dom.favoriteItems) {
        return;
    }
    const items = dom.favoriteItems.querySelectorAll(".playlist-item");
    items.forEach((item, index) => {
        const isCurrent = state.currentList === "favorite" && index === state.currentFavoriteIndex;
        item.classList.toggle("current", isCurrent);
        item.setAttribute("aria-current", isCurrent ? "true" : "false");
        item.setAttribute("aria-pressed", isCurrent ? "true" : "false");
    });
}

function removeFavoriteAtIndex(index) {
    const favorites = ensureFavoriteSongsArray();
    if (index < 0 || index >= favorites.length) {
        return null;
    }
    const [removed] = favorites.splice(index, 1);

    if (state.currentList === "favorite") {
        if (state.currentFavoriteIndex === index) {
            if (favorites.length === 0) {
                state.currentFavoriteIndex = 0;
                state.favoritePlaybackTime = 0;
                state.favoriteLastSavedPlaybackTime = 0;
                state.currentList = "playlist";
                state.currentPlaylist = "playlist";
                savePlayerState();
            } else if (state.currentFavoriteIndex >= favorites.length) {
                state.currentFavoriteIndex = favorites.length - 1;
            }
        } else if (state.currentFavoriteIndex > index) {
            state.currentFavoriteIndex--;
        }
    }

    saveFavoriteState();
    renderFavorites();
    updatePlayModeUI();
    clearLyricsIfLibraryEmpty();
    return removed;
}

function toggleFavorite(song) {
    if (!song || typeof song !== "object") {
        return;
    }

    const normalizedSong = sanitizeImportedSong(song) || { ...song };
    const key = getSongKey(normalizedSong);
    if (!key) {
        showNotification("无法收藏该歌曲", "error");
        return;
    }

    const favorites = ensureFavoriteSongsArray();
    const existingIndex = favorites.findIndex((item) => getSongKey(item) === key);

    if (existingIndex >= 0) {
        removeFavoriteAtIndex(existingIndex);
        showNotification("已从收藏列表移除", "success");
    } else {
        favorites.push(normalizedSong);
        saveFavoriteState();
        renderFavorites();
        showNotification("已添加到收藏列表", "success");
    }
}

async function playFavoriteSong(index) {
    const favorites = ensureFavoriteSongsArray();
    if (index < 0 || index >= favorites.length) {
        return;
    }

    const song = favorites[index];
    state.currentFavoriteIndex = index;
    state.currentList = "favorite";
    state.currentPlaylist = "favorites";

    try {
        await playSong(song);
        updateFavoriteHighlight();
        updatePlayModeUI();
        saveFavoriteState();
        if (isMobileView) {
            closeMobilePanel();
        }
    } catch (error) {
        console.error("播放收藏歌曲失败:", error);
        showNotification("播放收藏歌曲失败", "error");
    }
}

function addAllFavoritesToPlaylist() {
    const favorites = ensureFavoriteSongsArray();
    if (favorites.length === 0) {
        showNotification("收藏列表为空", "warning");
        return;
    }

    if (!Array.isArray(state.playlistSongs)) {
        state.playlistSongs = [];
    }

    const existingKeys = new Set(
        state.playlistSongs
            .map(getSongKey)
            .filter((key) => typeof key === "string" && key !== "")
    );

    let added = 0;
    let duplicates = 0;

    favorites.forEach((song) => {
        const key = getSongKey(song);
        if (key && existingKeys.has(key)) {
            duplicates++;
            return;
        }
        state.playlistSongs.push(song);
        if (key) {
            existingKeys.add(key);
        }
        added++;
    });

    if (added > 0) {
        renderPlaylist();
        const duplicateHint = duplicates > 0 ? `，${duplicates} 首已存在` : "";
        showNotification(`已添加 ${added} 首收藏歌曲到播放列表${duplicateHint}`, "success");
    } else {
        updatePlaylistActionStates();
        showNotification("收藏歌曲均已在播放列表中", "warning");
    }
}

function clearFavorites() {
    const favorites = ensureFavoriteSongsArray();
    if (favorites.length === 0) {
        showNotification("收藏列表为空", "warning");
        return;
    }

    if (!window.confirm("确定清空收藏列表吗？")) {
        return;
    }

    state.favoriteSongs = [];
    state.currentFavoriteIndex = 0;
    state.favoritePlaybackTime = 0;
    state.favoriteLastSavedPlaybackTime = 0;
    if (state.currentList === "favorite") {
        state.currentList = "playlist";
        state.currentPlaylist = "playlist";
        // 如果清空时正在播放收藏列表的歌，停止播放
        dom.audioPlayer.pause();
        dom.audioPlayer.src = "";
        state.currentTrackIndex = -1;
        state.currentSong = null;
        state.currentAudioUrl = null;
        state.currentPlaybackTime = 0;
        state.lastSavedPlaybackTime = 0;
        dom.progressBar.value = 0;
        dom.progressBar.max = 0;
        dom.currentTimeDisplay.textContent = "00:00";
        dom.durationDisplay.textContent = "00:00";
        updateProgressBarBackground(0, 1);
        dom.currentSongTitle.textContent = "选择一首歌曲开始播放";
        updateMobileToolbarTitle();
        dom.currentSongArtist.textContent = "未知艺术家";
        showAlbumCoverPlaceholder();
        clearLyricsContent();
        if (dom.lyrics) {
            dom.lyrics.dataset.placeholder = "default";
        }
        dom.lyrics.classList.add("empty");
        updatePlayPauseButton();
    }
    saveFavoriteState();
    savePlayerState();
    renderFavorites();
    updateFavoriteIcons();
    updatePlayModeUI();
    showNotification("收藏列表已清空", "success");
    clearLyricsIfLibraryEmpty();
}

function exportFavorites() {
    const favorites = ensureFavoriteSongsArray();
    if (favorites.length === 0) {
        showNotification("收藏列表为空，无法导出", "warning");
        return;
    }

    try {
        const payload = {
            meta: {
                app: "Solara Hiyori Remix",
                version: FAVORITE_EXPORT_VERSION,
                exportedAt: new Date().toISOString(),
                itemCount: favorites.length,
                type: "favorites"
            },
            items: favorites
        };

        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const now = new Date();
        const formattedTimestamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}-${String(now.getHours()).padStart(2, "0")}${String(now.getMinutes()).padStart(2, "0")}${String(now.getSeconds()).padStart(2, "0")}`;
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = `solara-hiyori-remix-favorites-${formattedTimestamp}.json`;
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
        URL.revokeObjectURL(url);
        showNotification(`已导出 ${favorites.length} 首收藏歌曲`, "success");
    } catch (error) {
        console.error("导出收藏列表失败:", error);
        showNotification("导出收藏列表失败", "error");
    }
}

function handleImportedFavoriteItems(rawItems) {
    const favorites = ensureFavoriteSongsArray();

    const sanitizedSongs = rawItems
        .map(sanitizeImportedSong)
        .filter((song) => song && typeof song === "object");

    if (sanitizedSongs.length === 0) {
        throw new Error("NO_VALID_SONGS");
    }

    const existingKeys = new Set(
        favorites
            .map(getSongKey)
            .filter((key) => typeof key === "string" && key !== "")
    );

    let added = 0;
    let duplicates = 0;

    sanitizedSongs.forEach((song) => {
        const key = getSongKey(song);
        if (key && existingKeys.has(key)) {
            duplicates++;
            return;
        }
        favorites.push(song);
        if (key) {
            existingKeys.add(key);
        }
        added++;
    });

    if (added > 0) {
        saveFavoriteState();
        renderFavorites();
    } else {
        updateFavoriteActionStates();
        updateFavoriteIcons();
    }

    return { added, duplicates };
}

function handleImportFavoritesChange(event) {
    const input = event?.target;
    const file = input?.files?.[0];
    if (!file) {
        return;
    }

    const reader = new FileReader();
    reader.onload = () => {
        try {
            const text = typeof reader.result === "string" ? reader.result : "";
            if (!text) {
                throw new Error("EMPTY_FILE");
            }

            const payload = parseJSON(text, null);
            if (!payload) {
                throw new Error("INVALID_JSON");
            }

            const meta = payload.meta || {};
            if (meta.version && Number(meta.version) > FAVORITE_EXPORT_VERSION) {
                console.warn("收藏列表文件版本较新，尝试兼容导入");
            }

            const items = Array.isArray(payload.items)
                ? payload.items
                : extractPlaylistItems(payload);

            if (!Array.isArray(items) || items.length === 0) {
                throw new Error("NO_SONGS");
            }

            const { added, duplicates } = handleImportedFavoriteItems(items);
            if (added > 0) {
                const duplicateHint = duplicates > 0 ? `，${duplicates} 首已存在` : "";
                showNotification(`成功导入 ${added} 首收藏歌曲${duplicateHint}`, "success");
            } else {
                showNotification("文件中的歌曲已在收藏列表中", "warning");
            }
        } catch (error) {
            console.error("导入收藏列表失败:", error);
            showNotification("导入收藏列表失败，请确认文件格式", "error");
        } finally {
            if (input) {
                input.value = "";
            }
        }
    };

    reader.onerror = () => {
        console.error("读取收藏列表文件失败:", reader.error);
        showNotification("无法读取收藏列表文件", "error");
        if (input) {
            input.value = "";
        }
    };

    reader.readAsText(file, "utf-8");
}

// 新增：清空播放列表
function clearPlaylist() {
    if (state.playlistSongs.length === 0) return;

    // 无论当前是从哪个列表播放，只要播放列表清空，
    // 都需要重置播放器 UI 到空态
    const wasPlayingFromPlaylist = state.currentPlaylist === "playlist";

    dom.audioPlayer.pause();
    dom.audioPlayer.src = "";
    state.currentTrackIndex = -1;
    state.currentSong = null;
    state.currentAudioUrl = null;
    state.currentPlaybackTime = 0;
    state.lastSavedPlaybackTime = 0;
    dom.progressBar.value = 0;
    dom.progressBar.max = 0;
    dom.currentTimeDisplay.textContent = "00:00";
    dom.durationDisplay.textContent = "00:00";
    updateProgressBarBackground(0, 1);
    dom.currentSongTitle.textContent = "选择一首歌曲开始播放";
    updateMobileToolbarTitle();
    dom.currentSongArtist.textContent = "未知艺术家";
    showAlbumCoverPlaceholder();
    clearLyricsContent();
    if (dom.lyrics) {
        dom.lyrics.dataset.placeholder = "default";
    }
    dom.lyrics.classList.add("empty");
    updatePlayPauseButton();
    updateFavoriteIcons();

    state.playlistSongs = [];
    dom.playlist.classList.add("empty");
    if (dom.playlistItems) {
        dom.playlistItems.innerHTML = "";
    }
    state.currentPlaylist = "playlist";
    updateMobileClearPlaylistVisibility();
    updatePlaylistActionStates();

    savePlayerState();
    showNotification("播放列表已清空", "success");
    clearLyricsIfLibraryEmpty();
}

// 新增：播放播放列表中的歌曲
async function playPlaylistSong(index) {
    if (index < 0 || index >= state.playlistSongs.length) return;

    const song = state.playlistSongs[index];
    state.currentTrackIndex = index;
    state.currentPlaylist = "playlist";
    state.currentList = "playlist";

    try {
        await playSong(song);
        updatePlaylistHighlight();
        updatePlayModeUI();
        if (isMobileView) {
            closeMobilePanel();
        }
    } catch (error) {
        console.error("播放失败:", error);
        showNotification("播放失败，请稍后重试", "error");
    }
}

// 新增：更新播放列表高亮
function updatePlaylistHighlight() {
    if (!dom.playlistItems) return;
    const playlistItems = dom.playlistItems.querySelectorAll(".playlist-item");
    playlistItems.forEach((item, index) => {
        const isCurrent = state.currentPlaylist === "playlist" && index === state.currentTrackIndex;
        item.classList.toggle("current", isCurrent);
        item.setAttribute("aria-current", isCurrent ? "true" : "false");
        item.setAttribute("aria-pressed", isCurrent ? "true" : "false");
    });
}

// 修复：播放歌曲函数 - 支持统一播放列表
function waitForAudioReady(player) {
    if (!player) return Promise.resolve();
    if (player.readyState >= 1) {
        return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
        const cleanup = () => {
            player.removeEventListener('loadedmetadata', onLoaded);
            player.removeEventListener('error', onError);
        };
        const onLoaded = () => {
            cleanup();
            resolve();
        };
        const onError = () => {
            cleanup();
            reject(new Error('音频加载失败'));
        };
        player.addEventListener('loadedmetadata', onLoaded, { once: true });
        player.addEventListener('error', onError, { once: true });
    });
}

async function playSong(song, options = {}) {
    const { autoplay = true, startTime = 0, preserveProgress = false } = options;

    const songKey = getSongIdentity(song);
    const isSameSong = songKey && songKey === _lastPlayedSongKey;

    _lastPlayedSongKey = null;

    window.clearTimeout(pendingPaletteTimer);
    state.audioReadyForPalette = false;
    state.pendingPaletteData = null;
    state.pendingPaletteImage = null;
    state.pendingPaletteImmediate = false;
    state.pendingPaletteReady = false;

    if (!isSameSong) {
        refreshBackground();
    }

    try {
        updateCurrentSongInfo(song, { loadArtwork: false });

        const quality = state.playbackQuality || '320';
        const audioUrl = API.getSongUrl(song, quality);
        debugLog(`获取音频URL: ${audioUrl}`);

        // YouTube：直接走服务器音频流（Worker 取票 → VPS 中继），不再先试直连 iframe
        let audioData;
        if (song && song.source === "youtube") {
            const videoId = song.url_id || song.id;
            const mode = await resolveYouTubePlaybackMode();
            if (mode === "direct") {
                debugLog(`[YouTube] 按 IP 判定直连 iframe: ${videoId}`);
                audioData = { url: `yt:${videoId}` };
            } else {
                const streamUrl = `/api/music?type=stream&source=youtube&id=${encodeURIComponent(videoId)}&br=${quality}`;
                debugLog(`[YouTube] 按 IP 判定服务器流: ${streamUrl}`);
                audioData = { url: streamUrl };
            }
        } else {
            audioData = await API.fetchJson(audioUrl);
        }

        if (!audioData || !audioData.url) {
            throw new Error('无法获取音频播放地址');
        }

        const originalAudioUrl = audioData.url;
        const proxiedAudioUrl = buildAudioProxyUrl(originalAudioUrl);
        const preferredAudioUrl = preferHttpsUrl(originalAudioUrl);
        const candidateAudioUrls = Array.from(
            new Set([proxiedAudioUrl, preferredAudioUrl, originalAudioUrl].filter(Boolean))
        );

        const primaryAudioUrl = candidateAudioUrls[0] || originalAudioUrl;

        if (proxiedAudioUrl && proxiedAudioUrl !== originalAudioUrl) {
            debugLog(`音频地址已通过代理转换为 HTTPS: ${proxiedAudioUrl}`);
        } else if (preferredAudioUrl && preferredAudioUrl !== originalAudioUrl) {
            debugLog(`音频地址由 HTTP 升级为 HTTPS: ${preferredAudioUrl}`);
        }

        state.currentSong = song;
        state.currentAudioUrl = null;

        dom.audioPlayer.pause();

        if (state.currentList === "favorite") {
            if (!preserveProgress) {
                state.favoritePlaybackTime = 0;
                state.favoriteLastSavedPlaybackTime = 0;
                safeSetLocalStorage('favoritePlaybackTime', '0');
            } else if (startTime > 0) {
                state.favoritePlaybackTime = startTime;
                state.favoriteLastSavedPlaybackTime = startTime;
            }
        } else {
            if (!preserveProgress) {
                state.currentPlaybackTime = 0;
                state.lastSavedPlaybackTime = 0;
                safeSetLocalStorage('currentPlaybackTime', '0');
            } else if (startTime > 0) {
                state.currentPlaybackTime = startTime;
                state.lastSavedPlaybackTime = startTime;
            }
        }

        state.pendingSeekTime = startTime > 0 ? startTime : null;

        let selectedAudioUrl = null;
        let lastAudioError = null;
        let usedFallbackAudio = false;

        for (const candidateUrl of candidateAudioUrls) {
            dom.audioPlayer.src = candidateUrl;
            dom.audioPlayer.load();

            try {
                await waitForAudioReady(dom.audioPlayer);
                selectedAudioUrl = candidateUrl;
                usedFallbackAudio = candidateUrl !== primaryAudioUrl && candidateAudioUrls.length > 1;
                break;
            } catch (error) {
                lastAudioError = error;
                console.warn('音频元数据加载异常', error);

                if (candidateUrl === primaryAudioUrl && candidateAudioUrls.length > 1) {
                    debugLog('主音频地址加载失败，尝试使用备用地址');
                }
            }
        }

        if (!selectedAudioUrl) {
            throw lastAudioError || new Error('音频加载失败');
        }

        if (usedFallbackAudio) {
            debugLog(`已回退至备用音频地址: ${selectedAudioUrl}`);
            showNotification('主音频加载失败，已切换到备用音源', 'warning');
        }

        state.currentAudioUrl = selectedAudioUrl;

        if (state.pendingSeekTime != null) {
            setAudioCurrentTime(state.pendingSeekTime);
            state.pendingSeekTime = null;
        } else {
            setAudioCurrentTime(dom.audioPlayer.currentTime || 0);
        }

        state.lastSavedPlaybackTime = state.currentPlaybackTime;

        let playPromise = null;

        if (autoplay) {
            playPromise = dom.audioPlayer.play();
            if (playPromise !== undefined) {
                playPromise.catch(error => {
                    console.error('播放失败:', error);
                    showNotification('播放失败，请检查网络连接', 'error');
                });
            } else {
                playPromise = null;
            }
        } else {
            dom.audioPlayer.pause();
            updatePlayPauseButton();
        }

        scheduleDeferredSongAssets(song, playPromise);

        _lastPlayedSongKey = songKey;

        debugLog(`开始播放: ${song.name} @${quality}`);

        if (typeof window.__SOLARA_UPDATE_MEDIA_METADATA === 'function') {
            window.__SOLARA_UPDATE_MEDIA_METADATA();
        }
    } catch (error) {
        console.error('播放歌曲失败:', error);
        throw error;
    } finally {
        savePlayerState();
    }
}

function scheduleDeferredSongAssets(song, playPromise) {
    const run = () => {
        if (state.currentSong !== song) {
            return;
        }

        updateCurrentSongInfo(song, { loadArtwork: true });
        loadLyrics(song);
        state.audioReadyForPalette = true;
        attemptPaletteApplication();
    };

    const kickoff = () => {
        if (state.currentSong !== song) {
            return;
        }

        if (typeof window.requestAnimationFrame === "function") {
            window.requestAnimationFrame(() => {
                if (state.currentSong !== song) {
                    return;
                }

                if (typeof window.requestIdleCallback === "function") {
                    window.requestIdleCallback(() => {
                        if (state.currentSong !== song) {
                            return;
                        }
                        run();
                    }, { timeout: 600 });
                } else {
                    run();
                }
            });
        } else {
            window.setTimeout(run, 0);
        }
    };

    if (playPromise && typeof playPromise.finally === "function") {
        playPromise.finally(kickoff);
    } else {
        kickoff();
    }
}

// 修复：自动播放下一首 - 支持播放模式
function autoPlayNext() {
    if (dom.audioPlayer && dom.audioPlayer.__solaraHiyoriRemixMediaSessionHandledEnded === 'skip') {
        dom.audioPlayer.__solaraHiyoriRemixMediaSessionHandledEnded = false;
        return;
    }
    const mode = getActivePlayMode();
    if (mode === "single") {
        // 单曲循环
        dom.audioPlayer.currentTime = 0;
        dom.audioPlayer.play();
        return;
    }

    playNext();
    updatePlayPauseButton();
}

// 修复：播放下一首 - 支持播放模式和统一播放列表
function playNext() {
    if (state.currentList === "favorite") {
        const favorites = ensureFavoriteSongsArray();
        if (favorites.length === 0) {
            clearLyricsIfLibraryEmpty();
            return;
        }
        const mode = state.favoritePlayMode || "list";
        let nextIndex = state.currentFavoriteIndex;
        if (mode === "random") {
            nextIndex = Math.floor(Math.random() * favorites.length);
        } else if (mode === "list") {
            nextIndex = (state.currentFavoriteIndex + 1) % favorites.length;
        }
        if (mode !== "single") {
            state.currentFavoriteIndex = nextIndex;
        }
        playFavoriteSong(state.currentFavoriteIndex);
        return;
    }

    let nextIndex = -1;
    let playlist = [];

    if (state.currentPlaylist === "playlist") {
        playlist = state.playlistSongs;
    } else if (state.currentPlaylist === "online") {
        playlist = state.onlineSongs;
    } else if (state.currentPlaylist === "search") {
        playlist = state.searchResults;
    }

    // 列表空了：若开着心动模式且有当前歌曲，就按「这首歌的音源」继续；否则收摊
    const canSeedHeartbeat = state.heartbeatMode && !!state.currentSong;
    if (playlist.length === 0 && !canSeedHeartbeat) {
        clearLyricsIfLibraryEmpty();
        return;
    }

    if (state.heartbeatMode && !state._heartbeatLoading) {
        const remaining = playlist.length - state.currentTrackIndex - 1;
        debugLog(`[心跳] 检查触发条件: 列表=${state.currentPlaylist} remaining=${remaining}, _heartbeatLoading=${state._heartbeatLoading}, lastRadarGenre=${state.lastRadarGenre}`);
        if (remaining <= 3) {
            if (!state.lastRadarGenre) {
                state.lastRadarGenre = pickRandomExploreGenre();
                debugLog(`[心跳] lastRadarGenre 为空，随机选取: ${state.lastRadarGenre}`);
            }
            const wasEmpty = playlist.length === 0;
            state._heartbeatLoading = true;
            debugLog(`[心跳] 触发补充，genre=${state.lastRadarGenre}`);
            heartbeatFillSimilar().then((added) => {
                debugLog(`[心跳] 补充完成，新增 ${added} 首`);
                if (!state.heartbeatMode) return;
                if (added > 0 && wasEmpty) {
                    // 原本列表是空的：从头开始播新补进来的这首
                    state.currentTrackIndex = 0;
                    playIndexInCurrentList(0);
                    return;
                }
                // 如果心跳加载期间播放停在了末尾，补完后自动继续
                const pl = getActivePlaylistSongs();
                if (pl.length > 0 && state.currentTrackIndex >= pl.length - 1) {
                    setTimeout(() => playNext(), 100);
                }
            }).catch((error) => {
                debugLog(`[心跳] 补充失败: ${error.message}`);
            }).finally(() => {
                state._heartbeatLoading = false;
            });
        }
    }

    const mode = state.playMode || "list";
    if (mode === "random") {
        // 随机播放
        nextIndex = Math.floor(Math.random() * playlist.length);
    } else if (mode === "list") {
        // 列表循环 — 心跳加载中时不绕回开头
        if (state._heartbeatLoading && state.currentTrackIndex >= playlist.length - 1) {
            nextIndex = -1;
        } else {
            nextIndex = (state.currentTrackIndex + 1) % playlist.length;
        }
    } else if (mode === "single") {
        nextIndex = state.currentTrackIndex >= 0 ? state.currentTrackIndex : 0;
    }

    if (mode !== "single") {
        state.currentTrackIndex = nextIndex;
    }

    const targetIndex = mode === "single" ? state.currentTrackIndex : nextIndex;

    if (state.currentPlaylist === "playlist") {
        playPlaylistSong(targetIndex);
    } else if (state.currentPlaylist === "online") {
        playOnlineSong(targetIndex);
    } else if (state.currentPlaylist === "search") {
        playSearchResult(targetIndex);
    }
}

// 修复：播放上一首 - 支持播放模式和统一播放列表
function playPrevious() {
    if (state.currentList === "favorite") {
        const favorites = ensureFavoriteSongsArray();
        if (favorites.length === 0) {
            return;
        }
        const mode = state.favoritePlayMode || "list";
        let prevIndex = state.currentFavoriteIndex;
        if (mode === "random") {
            prevIndex = Math.floor(Math.random() * favorites.length);
        } else if (mode === "list") {
            prevIndex = state.currentFavoriteIndex - 1;
            if (prevIndex < 0) {
                prevIndex = favorites.length - 1;
            }
        }
        if (mode !== "single") {
            state.currentFavoriteIndex = prevIndex;
        }
        playFavoriteSong(state.currentFavoriteIndex);
        return;
    }

    let prevIndex = -1;
    let playlist = [];

    if (state.currentPlaylist === "playlist") {
        playlist = state.playlistSongs;
    } else if (state.currentPlaylist === "online") {
        playlist = state.onlineSongs;
    } else if (state.currentPlaylist === "search") {
        playlist = state.searchResults;
    }

    if (playlist.length === 0) return;

    const mode = state.playMode || "list";
    if (mode === "random") {
        // 随机播放
        prevIndex = Math.floor(Math.random() * playlist.length);
    } else if (mode === "list") {
        // 列表循环
        prevIndex = state.currentTrackIndex - 1;
        if (prevIndex < 0) prevIndex = playlist.length - 1;
    } else if (mode === "single") {
        prevIndex = state.currentTrackIndex >= 0 ? state.currentTrackIndex : 0;
    }

    if (mode !== "single") {
        state.currentTrackIndex = prevIndex;
    }

    const targetIndex = mode === "single" ? state.currentTrackIndex : prevIndex;

    if (state.currentPlaylist === "playlist") {
        playPlaylistSong(targetIndex);
    } else if (state.currentPlaylist === "online") {
        playOnlineSong(targetIndex);
    } else if (state.currentPlaylist === "search") {
        playSearchResult(targetIndex);
    }
}

// 修复：在线音乐播放函数
async function playOnlineSong(index) {
    const song = state.onlineSongs[index];
    if (!song) return;

    // 检查歌曲是否已在播放列表中
    const existingIndex = state.playlistSongs.findIndex(s => getSongKey(s) === getSongKey(song));

    if (existingIndex !== -1) {
        state.currentTrackIndex = existingIndex;
        state.currentPlaylist = "playlist";
        state.currentList = "playlist";
    } else {
        state.playlistSongs.push(song);
        state.currentTrackIndex = state.playlistSongs.length - 1;
        state.currentPlaylist = "playlist";
        state.currentList = "playlist";
    }

    try {
        await playSong(song);
        updatePlaylistHighlight();
        updatePlayModeUI();
        renderPlaylist();
        updatePlaylistActionStates();
        
        // 可选：如果希望继续高亮“探索雷达”中的项，保留对 updateOnlineHighlight 的调用
        // updateOnlineHighlight();
    } catch (error) {
        console.error("播放失败:", error);
        showNotification("播放失败，请稍后重试", "error");
    }
}

// 修复：更新在线音乐高亮
function updateOnlineHighlight() {
    if (!dom.playlistItems) return;
    const playlistItems = dom.playlistItems.querySelectorAll(".playlist-item");
    playlistItems.forEach((item, index) => {
        if (state.currentPlaylist === "online" && index === state.currentTrackIndex) {
            item.classList.add("current");
        } else {
            item.classList.remove("current");
        }
    });
}

const EXPLORE_RADAR_GENRES = [
    "流行",
    "摇滚",
    "古典音乐",
    "民谣",
    "电子",
    "爵士",
    "说唱",
    "乡村",
    "蓝调",
    "R&B",
    "金属",
    "嘻哈",
    "轻音乐",
    "古风",
    "ACG",
    "动漫",
    "影视原声",
    "OST",
    "后摇",
    "舞曲",
    "朋克",
    "雷鬼",
    "灵魂乐",
    "放克",
    "K-pop",
];

function pickRandomExploreGenre() {
    const genres = (state.radarSettings && state.radarSettings.genres && state.radarSettings.genres.length > 0)
        ? state.radarSettings.genres
        : EXPLORE_RADAR_GENRES;
    
    const index = Math.floor(Math.random() * genres.length);
    return genres[index];
}

const EXPLORE_RADAR_SOURCES = ["netease", "kuwo", "youtube"];

function shuffleArray(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

async function verifySourceHasUrl(song) {
    try {
        const audioUrl = API.getSongUrl({ id: song.id, source: song.source }, '128');
        const audioData = await API.fetchJson(audioUrl);
        const valid = !!(audioData && audioData.url && typeof audioData.url === 'string' && audioData.url.length > 0);
        return valid;
    } catch (error) {
        debugLog(`验证音源 URL 失败: ${error.message}`);
        return false;
    }
}

// 探索雷达：通过代理后端随机搜歌并刷新播放列表
// genre - 可选，指定搜索风格；若不传则随机挑选
async function exploreOnlineMusic(genre) {
    const desktopButton = dom.loadOnlineBtn;
    const mobileButton = dom.mobileExploreButton;
    const btnText = desktopButton ? desktopButton.querySelector(".btn-text") : null;
    const loader = desktopButton ? desktopButton.querySelector(".loader") : null;

    const setLoadingState = (isLoading) => {
        if (desktopButton) {
            desktopButton.disabled = isLoading;
            desktopButton.classList.toggle("is-loading", Boolean(isLoading));
            if (btnText) {
                btnText.style.display = isLoading ? "none" : "";
            }
            if (loader) {
                loader.style.display = isLoading ? "inline-flex" : "none";
            }
        }
        if (mobileButton) {
            mobileButton.disabled = isLoading;
            mobileButton.setAttribute("aria-disabled", isLoading ? "true" : "false");
        }
    };

    try {
        setLoadingState(true);

        const randomGenre = genre || pickRandomExploreGenre();
        state.lastRadarGenre = randomGenre;

        if (!genre) {
            state._radarPage = 1;
        }
        const page = state._radarPage;

        const sourcesToTry = shuffleArray(EXPLORE_RADAR_SOURCES);
        let lastError = null;
        let anySourceHadResults = false;

        for (const source of sourcesToTry) {
            let results;
            try {
                results = await API.search(randomGenre, source, 30, page);
            } catch (searchError) {
                debugLog(`探索雷达音源 ${source} 搜索失败: ${searchError.message}`);
                lastError = searchError;
                continue;
            }

            if (!Array.isArray(results) || results.length === 0) {
                debugLog(`探索雷达音源 ${source} 无搜索结果`);
                continue;
            }

            const testSong = results[0];
            const sourceValid = await verifySourceHasUrl({ id: testSong.id, source });
            if (!sourceValid) {
                debugLog(`探索雷达音源 ${source} 无法获取播放地址，尝试下一个`);
                continue;
            }

            const normalizedSongs = results.map((song) => ({
                id: song.id,
                name: song.name,
                artist: Array.isArray(song.artist) ? song.artist.join(" / ") : (song.artist || "未知艺术家"),
                album: song.album || "",
                source: song.source || source,
                lyric_id: song.lyric_id || song.id,
                pic_id: song.pic_id || song.pic || "",
                url_id: song.url_id,
            }));

            const existingSongs = Array.isArray(state.playlistSongs) ? state.playlistSongs.slice() : [];
            const existingKeys = new Set(existingSongs
                .map((song) => getSongKey(song))
                .filter((key) => typeof key === "string" && key.length > 0));

            const appendedSongs = [];
            for (const song of normalizedSongs) {
                const key = getSongKey(song);
                if (key && existingKeys.has(key)) {
                    continue;
                }
                appendedSongs.push(song);
                if (key) {
                    existingKeys.add(key);
                }
            }

            if (appendedSongs.length === 0) {
                anySourceHadResults = true;
                debugLog(`探索雷达音源 ${source} 结果已全部在列表中，尝试下一个音源`);
                continue;
            }

            state.playlistSongs = existingSongs.concat(appendedSongs);
            state.onlineSongs = state.playlistSongs.slice();
            state.currentPlaylist = "playlist";
            state.currentList = "playlist";

            renderPlaylist();
            updatePlaylistHighlight();

            showNotification(`探索雷达：新增${appendedSongs.length}首 ${randomGenre} 歌曲`);
            debugLog(`探索雷达加载成功，关键词：${randomGenre}，音源：${source}，新增歌曲数：${appendedSongs.length}`);

            state._radarPage = page + 1;

            const shouldAutoplay = existingSongs.length === 0 && state.playlistSongs.length > 0;
            if (shouldAutoplay) {
                await playPlaylistSong(0);
            } else {
                savePlayerState();
            }
            return;
        }

        state._radarPage = 1;

        // 心动模式：所有音源的结果都已重复，重置页面继续搜
        if (genre && anySourceHadResults) {
            debugLog(`探索雷达心跳模式：当前 "${genre}" 所有结果均在列表中`);
        }

        // 随机探索：所有结果重复时友好提示
        if (!genre && anySourceHadResults) {
            showNotification("探索雷达：本次未找到新的歌曲，当前列表已包含这些曲目", "info");
            debugLog(`探索雷达无新增歌曲，关键词：${randomGenre}`);
            return;
        }

        // 兜底：自定义歌单 → 动态搜歌单 → 默认歌单
        async function tryPlaylistFallback(playlistIds) {
            for (let i = 0; i < playlistIds.length; i++) {
                const idx = (state._radarFallbackIndex + i) % playlistIds.length;
                const playlistId = playlistIds[idx];
                debugLog(`探索雷达尝试歌单兜底: ${playlistId}`);
                const tracks = await API.getRadarPlaylist(playlistId, { limit: 30 });
                if (!Array.isArray(tracks) || tracks.length === 0) continue;
                const existingKeys = new Set((state.playlistSongs || [])
                    .map(s => getSongKey(s))
                    .filter(k => typeof k === "string" && k.length > 0));
                const appendedSongs = [];
                for (const track of tracks) {
                    const key = getSongKey(track);
                    if (key && existingKeys.has(key)) continue;
                    appendedSongs.push(track);
                    if (key) existingKeys.add(key);
                }
                if (appendedSongs.length > 0) {
                    state._radarFallbackIndex = (idx + 1) % playlistIds.length;
                    state.playlistSongs = (state.playlistSongs || []).concat(appendedSongs);
                    state.onlineSongs = state.playlistSongs.slice();
                    state.currentPlaylist = "playlist";
                    state.currentList = "playlist";
                    renderPlaylist();
                    updatePlaylistHighlight();
                    showNotification(`探索雷达：歌单补充${appendedSongs.length}首新歌`, "success");
                    debugLog(`探索雷达歌单兜底成功，歌单ID：${playlistId}，新增歌曲数：${appendedSongs.length}`);
                    const shouldAutoplay = state.playlistSongs.length === appendedSongs.length;
                    if (shouldAutoplay) {
                        await playPlaylistSong(0);
                    } else {
                        savePlayerState();
                    }
                    return true;
                }
            }
            return false;
        }

        if (!state._radarFallbacking && genre) {
            state._radarFallbacking = true;
            try {
                // 1. 动态搜索歌单
                const dynamicId = await API.searchPlaylist(randomGenre);
                if (dynamicId) {
                    debugLog(`探索雷达动态搜到歌单: ${dynamicId}`);
                    if (await tryPlaylistFallback([dynamicId])) {
                        return;
                    }
                }

                // 3. 默认歌单
                if (await tryPlaylistFallback(RADAR_FALLBACK_PLAYLISTS)) {
                    return;
                }
            } catch (fbError) {
                debugLog(`探索雷达歌单兜底失败: ${fbError.message}`);
            } finally {
                state._radarFallbacking = false;
            }
        }

        throw lastError || new Error('所有音源均无法获取可播放的歌曲');
    } catch (error) {
        console.error("探索雷达错误:", error);
        showNotification("探索雷达获取失败，请稍后重试", "error");
    } finally {
        setLoadingState(false);
    }
}

// ---------- 心动模式：音源选择 ----------
// 规则（按优先级）：
//   1) 列表为空 → 用刚搜索/当前播放这首歌的音源
//   2) 列表里只有一个音源 → 直接走这个音源的「心动模式」
//   3) 列表里混合多音源 → 看访问者 IP：中国 → 网易云/酷我，境外 → YouTube
let _visitorRegionCache = null;

async function getVisitorRegion() {
    if (_visitorRegionCache) return _visitorRegionCache;
    try {
        const res = await fetch("/api/geo", { credentials: "same-origin", cache: "no-store" });
        if (res.ok) {
            const data = await res.json();
            const country = String(data.country || "").toUpperCase();
            _visitorRegionCache = {
                country,
                cn: typeof data.cn === "boolean" ? data.cn : country === "CN",
                via: data.via || "edge",
            };
            debugLog(`[心跳] 访问者地区: ${country || "?"} (${_visitorRegionCache.via}) cn=${_visitorRegionCache.cn}`);
            return _visitorRegionCache;
        }
    } catch (error) {
        debugLog(`[心跳] 地区接口不可用: ${error.message}`);
    }
    // 兜底：浏览器语言
    const lang = String(navigator.language || "").toLowerCase();
    _visitorRegionCache = { country: "", cn: lang.startsWith("zh"), via: "language" };
    return _visitorRegionCache;
}

function getActivePlaylistSongs() {
    if (state.currentPlaylist === "playlist") return state.playlistSongs || [];
    if (state.currentPlaylist === "online") return state.onlineSongs || [];
    if (state.currentPlaylist === "search") return state.searchResults || [];
    if (state.currentPlaylist === "favorites") return state.favoriteSongs || [];
    return [];
}

function playIndexInCurrentList(index) {
    if (state.currentPlaylist === "playlist") return playPlaylistSong(index);
    if (state.currentPlaylist === "online") return playOnlineSong(index);
    if (state.currentPlaylist === "search") return playSearchResult(index);
    return undefined;
}

function resolveHeartbeatSource(list, currentSong, region) {
    const sources = new Set();
    (list || []).forEach((song) => {
        if (song && song.source) sources.add(normalizeSource(song.source));
    });

    // 1) 列表为空 → 刚搜索/当前这首歌的音源
    if (sources.size === 0) {
        if (currentSong && currentSong.source) return normalizeSource(currentSong.source);
        return normalizeSource(state.searchSource || SOURCE_OPTIONS[0].value);
    }
    // 2) 单一音源 → 就是它
    if (sources.size === 1) return [...sources][0];
    // 3) 混合音源 → 按访问者地区
    if (region && region.cn) {
        if (sources.has("netease")) return "netease";
        if (sources.has("kuwo")) return "kuwo";
        return "netease";
    }
    return "youtube";
}

function appendHeartbeatSongs(songs) {
    if (!songs || songs.length === 0) return 0;
    state.playlistSongs = (state.playlistSongs || []).concat(songs);
    state.onlineSongs = state.playlistSongs.slice();
    if (state.currentPlaylist === "search") {
        state.searchResults = (state.searchResults || []).concat(songs);
    }
    renderPlaylist();
    updatePlaylistHighlight();
    return songs.length;
}

// 心动模式：按当前歌曲补充同歌手/同风格歌曲（音源按上面的规则选定）
async function heartbeatFillSimilar() {
    const cur = state.currentSong;
    const active = getActivePlaylistSongs();
    if (!cur && active.length === 0) return 0;

    const region = await getVisitorRegion();
    const targetSource = resolveHeartbeatSource(active, cur, region);
    const sourceLabel = (SOURCE_OPTIONS.find((o) => o.value === targetSource) || {}).label || targetSource;
    debugLog(`[心跳] 选定音源: ${targetSource} (${sourceLabel})`);

    const existing = new Set(active.map((song) => getSongKey(song)).filter(Boolean));
    if (cur) existing.add(getSongKey(cur));
    let picked = [];

    const artists = Array.isArray(cur && cur.artist) ? cur.artist : String((cur && cur.artist) || "").split(/[,，、&/]/);
    const artistName = String(artists[0] || "").trim();
    const songName = String((cur && cur.name) || "").trim();

    // ① 优先用音源原厂推荐（YouTube 电台 / 网易云相似歌曲 / 酷我同歌手）
    const seedId = String((cur && (cur.url_id || cur.id)) || "");
    if (seedId) {
        try {
            const related = await API.fetchJson(
                `/api/music?type=related&source=${encodeURIComponent(targetSource)}&id=${encodeURIComponent(seedId)}`
            );
            if (Array.isArray(related)) {
                picked = related.filter((song) => !existing.has(getSongKey(song))).slice(0, 10);
                debugLog(`[心跳] 原厂推荐(${sourceLabel}) 返回 ${picked.length} 首`);
            }
        } catch (error) {
            debugLog(`[心跳] 原厂推荐不可用: ${error.message}`);
        }
    }

    if (picked.length < 5 && (artistName || songName)) {
        // ② 降级：按同歌手/歌名搜索
        const query = artistName || songName;
        try {
            const res = await API.search(query, targetSource, 30, 1);
            const list = (res || []).filter((song) => {
                if (existing.has(getSongKey(song))) return false;
                if (!artistName) return true;
                const names = Array.isArray(song.artist) ? song.artist.join(" ") : String(song.artist || "");
                return names.includes(artistName);
            });
            picked = picked.concat(shuffleArray(list).slice(0, Math.max(0, 10 - picked.length)));
            debugLog(`[心跳] ${sourceLabel} 同歌手补充至 ${picked.length} 首 (${query})`);
        } catch (error) {
            debugLog(`[心跳] ${sourceLabel} 同歌手搜索失败: ${error.message}`);
        }
    }

    if (picked.length < 5) {
        const genre = state.lastRadarGenre || pickRandomExploreGenre();
        try {
            const res = await API.search(genre, targetSource, 30, 1);
            const extra = (res || []).filter((song) => !existing.has(getSongKey(song)));
            picked = picked.concat(shuffleArray(extra).slice(0, 10 - picked.length));
            debugLog(`[心跳] ${sourceLabel} 同风格补充至 ${picked.length} 首 (${genre})`);
        } catch (error) {
            debugLog(`[心跳] ${sourceLabel} 同风格搜索失败: ${error.message}`);
        }
    }

    if (picked.length === 0) {
        showNotification(`心动模式：${sourceLabel} 没有找到可补充的歌曲`, "warning");
        return 0;
    }

    const added = appendHeartbeatSongs(picked);
    showNotification(`心动模式：已从 ${sourceLabel} 补充 ${added} 首相似歌曲`, "success");
    return added;
}

// 修复：加载歌词
async function loadLyrics(song) {
    try {
        if (song && song.source === "youtube") {
            setLyricsContentHtml("<div>不支持歌词</div>");
            dom.lyrics.classList.add("empty");
            dom.lyrics.dataset.placeholder = "message";
            state.lyricsData = [];
            state.currentLyricLine = -1;
            return;
        }
        const lyricUrl = API.getLyric(song);
        debugLog(`获取歌词URL: ${lyricUrl}`);

        const lyricData = await API.fetchJson(lyricUrl);

        if (lyricData && lyricData.lyric) {
            parseLyrics(lyricData.lyric);
            dom.lyrics.classList.remove("empty");
            dom.lyrics.dataset.placeholder = "default";
            debugLog(`歌词加载成功: ${state.lyricsData.length} 行`);
        } else {
            setLyricsContentHtml("<div>暂无歌词</div>");
            dom.lyrics.classList.add("empty");
            dom.lyrics.dataset.placeholder = "message";
            state.lyricsData = [];
            state.currentLyricLine = -1;
            debugLog("歌词加载失败: 无歌词数据");
        }
    } catch (error) {
        console.error("加载歌词失败:", error);
        setLyricsContentHtml("<div>歌词加载失败</div>");
        dom.lyrics.classList.add("empty");
        dom.lyrics.dataset.placeholder = "message";
        state.lyricsData = [];
        state.currentLyricLine = -1;
        debugLog(`歌词加载失败: ${error}`);
    }
}

// 修复：解析歌词
function parseLyrics(lyricText) {
    const lines = lyricText.split('\n');
    const lyrics = [];

    lines.forEach(line => {
        const match = line.match(/\[(\d{2}):(\d{2})\.(\d{2,3})\](.*)/);
        if (match) {
            const minutes = parseInt(match[1]);
            const seconds = parseInt(match[2]);
            const milliseconds = parseInt(match[3].padEnd(3, '0'));
            const time = minutes * 60 + seconds + milliseconds / 1000;
            const text = match[4].trim();

            if (text) {
                lyrics.push({ time, text });
            }
        }
    });

    state.lyricsData = lyrics.sort((a, b) => a.time - b.time);
    displayLyrics();
    debugLog(`解析歌词完成: ${state.lyricsData.length} 行`);
}

function setLyricsContentHtml(html) {
    if (dom.lyricsContent) {
        dom.lyricsContent.innerHTML = html;
    }
    if (dom.mobileInlineLyricsContent) {
        dom.mobileInlineLyricsContent.innerHTML = html;
    }
    updateDesktopLyricsToggle();
}

function clearLyricsContent() {
    setLyricsContentHtml("");
    state.lyricsData = [];
    state.currentLyricLine = -1;
    closeMobileInlineLyrics({ force: true });
}

function clearLyricsIfLibraryEmpty() {
    const playlistEmpty = !Array.isArray(state.playlistSongs) || state.playlistSongs.length === 0;
    const favoritesEmpty = !Array.isArray(state.favoriteSongs) || state.favoriteSongs.length === 0;
    if (!playlistEmpty || !favoritesEmpty) {
        return;
    }

    const player = dom.audioPlayer;
    const hasActiveAudio = Boolean(player && player.src && !player.ended && !player.paused);
    if (hasActiveAudio) {
        return;
    }

    clearLyricsContent();
    if (dom.lyrics) {
        dom.lyrics.classList.add("empty");
        dom.lyrics.dataset.placeholder = "default";
    }
}

// 修复：显示歌词
function displayLyrics() {
    const lyricsHtml = state.lyricsData.map((lyric, index) =>
        `<div data-time="${lyric.time}" data-index="${index}">${lyric.text}</div>`
    ).join("");
    setLyricsContentHtml(lyricsHtml);
    if (dom.lyrics) {
        dom.lyrics.dataset.placeholder = "default";
    }
    if (state.isMobileInlineLyricsOpen) {
        syncLyrics();
    }
}

// 修复：同步歌词
function syncLyrics() {
    if (state.lyricsData.length === 0) return;

    const currentTime = dom.audioPlayer.currentTime;
    let currentIndex = -1;

    for (let i = 0; i < state.lyricsData.length; i++) {
        if (currentTime >= state.lyricsData[i].time) {
            currentIndex = i;
        } else {
            break;
        }
    }

    if (currentIndex !== state.currentLyricLine) {
        state.currentLyricLine = currentIndex;

        const lyricTargets = [];
        if (dom.lyricsContent) {
            lyricTargets.push({
                elements: dom.lyricsContent.querySelectorAll("div[data-index]"),
                container: dom.lyricsScroll || dom.lyrics,
            });
        }
        if (dom.mobileInlineLyricsContent) {
            lyricTargets.push({
                elements: dom.mobileInlineLyricsContent.querySelectorAll("div[data-index]"),
                container: dom.mobileInlineLyricsScroll || dom.mobileInlineLyrics,
                inline: true,
            });
        }

        lyricTargets.forEach(({ elements, container, inline }) => {
            elements.forEach((element, index) => {
                if (index === currentIndex) {
                    element.classList.add("current");
                    const shouldScroll = !state.userScrolledLyrics && (!inline || state.isMobileInlineLyricsOpen);
                    if (shouldScroll) {
                        scrollToCurrentLyric(element, container);
                    }
                } else {
                    element.classList.remove("current");
                }
            });
        });
    }
}

// 新增：滚动到当前歌词 - 修复居中显示问题
function scrollToCurrentLyric(element, containerOverride) {
    const container = containerOverride || dom.lyricsScroll || dom.lyrics;
    if (!container || !element) {
        return;
    }
    const containerHeight = container.clientHeight;
    const elementRect = element.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();

    // 计算元素在容器内部的可视位置，避免受到 offsetParent 影响
    const elementOffsetTop = elementRect.top - containerRect.top + container.scrollTop;
    const elementHeight = elementRect.height;

    // 目标滚动位置：让当前歌词的中心与容器中心对齐
    const targetScrollTop = elementOffsetTop - (containerHeight / 2) + (elementHeight / 2);

    const maxScrollTop = container.scrollHeight - containerHeight;
    const finalScrollTop = Math.max(0, Math.min(targetScrollTop, maxScrollTop));

    if (Math.abs(container.scrollTop - finalScrollTop) > 1) {
        if (typeof container.scrollTo === "function") {
            container.scrollTo({
                top: finalScrollTop,
                behavior: 'smooth'
            });
        } else {
            container.scrollTop = finalScrollTop;
        }
    }

}

// YouTube 曲目：浏览器端 m4a(AAC) → MP3 转码下载（lamejs，纯前端）
async function downloadYouTubeAsMp3(song, quality = "320") {
    if (!window.lamejs || !window.lamejs.Mp3Encoder) {
        throw new Error("MP3 编码器未加载");
    }
    const kbps = String(quality) === "128" ? 128 : String(quality) === "192" ? 192 : 320;
    const videoId = song.url_id || song.id;
    const src = `/api/music?type=stream&source=youtube&id=${encodeURIComponent(videoId)}`;

    showNotification("正在获取音频…", "info");
    // Worker 单次子请求在 ~1MB 左右会被截断，这里 256KB 分片拉取再拼接
    const CHUNK = 256 * 1024;
    const first = await fetch(src, { headers: { Range: `bytes=0-${CHUNK - 1}` } });
    if (!first.ok) throw new Error(`音频获取失败 (${first.status})`);
    const rangeHeader = first.headers.get("content-range") || "";
    const totalMatch = rangeHeader.match(/\/(\d+)\s*$/);
    const total = totalMatch ? Number(totalMatch[1]) : 0;
    const parts = [new Uint8Array(await first.arrayBuffer())];
    if (total > CHUNK) {
        for (let offset = CHUNK; offset < total; offset += CHUNK) {
            const end = Math.min(offset + CHUNK - 1, total - 1);
            const resp = await fetch(src, { headers: { Range: `bytes=${offset}-${end}` } });
            if (!resp.ok) throw new Error(`音频分片获取失败 (${resp.status})`);
            parts.push(new Uint8Array(await resp.arrayBuffer()));
            const pct = Math.min(99, Math.round(((offset + CHUNK) / total) * 100));
            showNotification(`正在获取音频… ${pct}%`, "info");
        }
    }
    const totalLen = parts.reduce((n, p) => n + p.byteLength, 0);
    const raw = new Uint8Array(totalLen);
    {
        let pos = 0;
        for (const part of parts) { raw.set(part, pos); pos += part.byteLength; }
    }
    if (raw.byteLength < 1024) throw new Error("音频数据为空");

    showNotification("正在解码音频…", "info");
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioCtor();
    let audioBuf;
    try {
        audioBuf = await ctx.decodeAudioData(raw.buffer instanceof ArrayBuffer ? raw.buffer : raw.slice(0).buffer);
    } finally {
        try { ctx.close(); } catch (_) {}
    }

    let sampleRate = audioBuf.sampleRate;
    let channels = Math.min(2, audioBuf.numberOfChannels);
    let leftF32 = audioBuf.getChannelData(0);
    let rightF32 = channels > 1 ? audioBuf.getChannelData(1) : null;

    const supported = [8000, 11025, 12000, 16000, 22050, 24000, 32000, 44100, 48000];
    if (!supported.includes(sampleRate)) {
        showNotification("正在重采样…", "info");
        const offline = new OfflineAudioContext(channels, Math.ceil(audioBuf.duration * 44100), 44100);
        const srcNode = offline.createBufferSource();
        srcNode.buffer = audioBuf;
        srcNode.connect(offline.destination);
        srcNode.start();
        const rendered = await offline.startRendering();
        audioBuf = rendered;
        sampleRate = 44100;
        channels = Math.min(2, audioBuf.numberOfChannels);
        leftF32 = audioBuf.getChannelData(0);
        rightF32 = channels > 1 ? audioBuf.getChannelData(1) : null;
    }

    showNotification(`正在转码 MP3 (${kbps}k)…`, "info");
    const toInt16 = (f32) => {
        const out = new Int16Array(f32.length);
        for (let i = 0; i < f32.length; i++) {
            const v = Math.max(-1, Math.min(1, f32[i]));
            out[i] = v < 0 ? v * 0x8000 : v * 0x7fff;
        }
        return out;
    };
    const left16 = toInt16(leftF32);
    const right16 = rightF32 ? toInt16(rightF32) : null;

    const encoder = new window.lamejs.Mp3Encoder(channels, sampleRate, kbps);
    const blockSize = 1152;
    const chunks = [];
    for (let i = 0; i < left16.length; i += blockSize) {
        const l = left16.subarray(i, i + blockSize);
        const r = right16 ? right16.subarray(i, i + blockSize) : undefined;
        const buf = encoder.encodeBuffer(l, r);
        if (buf.length > 0) chunks.push(new Uint8Array(buf));
        if (i % (blockSize * 400) === 0 && i > 0) {
            const pct = Math.round((i / left16.length) * 100);
            showNotification(`正在转码 MP3… ${pct}%`, "info");
        }
    }
    const tail = encoder.flush();
    if (tail.length > 0) chunks.push(new Uint8Array(tail));

    const blob = new Blob(chunks, { type: "audio/mpeg" });
    const artistText = Array.isArray(song.artist) ? song.artist.join("、") : (song.artist || "");
    const baseName = `${song.name || "audio"}${artistText ? " - " + artistText : ""}`.replace(/[\/:*?"<>|]/g, "_");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${baseName}.mp3`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    showNotification("MP3 下载已开始", "success");
}

// 修复：下载歌曲
async function downloadSong(song, quality = "320") {
    try {
        if (song && song.source === "youtube") {
            return await downloadYouTubeAsMp3(song, quality);
        }
        showNotification("正在准备下载...");

        const audioUrl = API.getSongUrl(song, quality);
        const audioData = await API.fetchJson(audioUrl);

        if (audioData && audioData.url) {
            const proxiedAudioUrl = buildAudioProxyUrl(audioData.url);
            const preferredAudioUrl = preferHttpsUrl(audioData.url);

            if (proxiedAudioUrl !== audioData.url) {
                debugLog(`下载链接已通过代理转换为 HTTPS: ${proxiedAudioUrl}`);
            } else if (preferredAudioUrl !== audioData.url) {
                debugLog(`下载链接由 HTTP 升级为 HTTPS: ${preferredAudioUrl}`);
            }

            const downloadUrl = proxiedAudioUrl || preferredAudioUrl || audioData.url;

            const link = document.createElement("a");
            link.href = downloadUrl;
            const preferredExtension =
                quality === "999" ? "flac" : quality === "740" ? "ape" : "mp3";
            const fileExtension = (() => {
                try {
                    const url = new URL(audioData.url);
                    const pathname = url.pathname || "";
                    const match = pathname.match(/\.([a-z0-9]+)$/i);
                    if (match) {
                        return match[1];
                    }
                } catch (error) {
                    console.warn("无法从下载链接中解析扩展名:", error);
                }
                return preferredExtension;
            })();
            link.download = `${song.name} - ${Array.isArray(song.artist) ? song.artist.join(", ") : song.artist}.${fileExtension}`;
            link.target = "_blank";
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);

            showNotification("下载已开始", "success");
        } else {
            throw new Error("无法获取下载地址");
        }
    } catch (error) {
        console.error("下载失败:", error);
        showNotification("下载失败，请稍后重试", "error");
    }
}

// 修复：移动端视图切换
function switchMobileView(view) {
    if (view === "playlist") {
        if (dom.showPlaylistBtn) {
            dom.showPlaylistBtn.classList.add("active");
        }
        if (dom.showLyricsBtn) {
            dom.showLyricsBtn.classList.remove("active");
        }
        dom.playlist.classList.add("active");
        dom.lyrics.classList.remove("active");
    } else if (view === "lyrics") {
        if (dom.showLyricsBtn) {
            dom.showLyricsBtn.classList.add("active");
        }
        if (dom.showPlaylistBtn) {
            dom.showPlaylistBtn.classList.remove("active");
        }
        dom.lyrics.classList.add("active");
        dom.playlist.classList.remove("active");
    }
    if (isMobileView && document.body) {
        document.body.setAttribute("data-mobile-panel-view", view);
        updateMobileClearPlaylistVisibility();
    }
}

// 修复：显示通知
function showNotification(message, type = "success") {
    const notification = dom.notification;
    notification.textContent = message;
    notification.className = `notification ${type}`;
    notification.classList.add("show");

    setTimeout(() => {
        notification.classList.remove("show");
    }, 3000);
}

// --- 设置与探索雷达自定义 ---

function initSettings() {
    // 渲染风格列表
    renderGenreList();

    // 绑定 Logo 双击事件
    if (dom.logo) {
        dom.logo.addEventListener("dblclick", openSettingsModal);
    }
    
    // 移动端双击标题或图标打开设置 (优化移动端双击兼容性)
    let lastToolbarClick = 0;
    const handleDoubleTap = (e) => {
        const now = Date.now();
        if (now - lastToolbarClick < 300) {
            e.preventDefault();
            openSettingsModal();
        }
        lastToolbarClick = now;
    };

    if (dom.mobileToolbarTitle) {
        dom.mobileToolbarTitle.addEventListener("click", handleDoubleTap);
    }

    // 绑定按钮事件
    if (dom.closeSettingsBtn) {
        dom.closeSettingsBtn.addEventListener("click", closeSettingsModal);
    }
    if (dom.saveSettingsBtn) {
        dom.saveSettingsBtn.addEventListener("click", saveSettings);
    }

    document.querySelectorAll(".genre-quick-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
            if (!dom.radarGenreList) return;
            const action = btn.dataset.genreAction;
            dom.radarGenreList.querySelectorAll("input[type='checkbox']").forEach((cb) => {
                cb.checked = action === "all";
            });
        });
    });
    // 绑定齿轮图标按钮
    const openBtn = dom.openSettingsBtn || document.getElementById("openSettingsBtn");
    if (openBtn) {
        openBtn.addEventListener("click", openSettingsModal);
    }
    if (dom.settingsModal) {
        dom.settingsModal.addEventListener("click", (e) => {
            if (e.target === dom.settingsModal) closeSettingsModal();
        });
    }

    // 自定义歌单直接播放
    if (dom.loadCustomPlaylistBtn) {
        dom.loadCustomPlaylistBtn.addEventListener("click", loadCustomPlaylist);
    }

    // 加载设置
    loadSettings();
}

function renderGenreList() {
    if (!dom.radarGenreList) return;
    
    dom.radarGenreList.innerHTML = EXPLORE_RADAR_GENRES.map(genre => `
        <div class="genre-item">
            <input type="checkbox" id="genre-${genre}" value="${genre}" checked>
            <label for="genre-${genre}" class="genre-label">${genre}</label>
        </div>
    `).join("");
}

function openSettingsModal() {
    if (dom.settingsModal) {
        applySettingsToUI();
        dom.settingsModal.classList.add("show");
        dom.settingsModal.setAttribute("aria-hidden", "false");
    }
}

function closeSettingsModal() {
    if (dom.settingsModal) {
        dom.settingsModal.classList.remove("show");
        dom.settingsModal.setAttribute("aria-hidden", "true");
    }
}

async function saveSettings() {
    const selectedGenres = Array.from(dom.radarGenreList.querySelectorAll("input:checked")).map(cb => cb.value);
    
    if (selectedGenres.length === 0) {
        showNotification("请至少选择一个风格", "warning");
        return;
    }

    const heartbeatMode = dom.heartbeatModeCheckbox ? dom.heartbeatModeCheckbox.checked : false;

    const wallpaperToggle = document.getElementById("dynamicWallpaperToggle");
    const wallpaperOn = wallpaperToggle ? wallpaperToggle.checked : false;
    try { localStorage.setItem("dynamicWallpaper", wallpaperOn ? "1" : "0"); } catch (error) {}
    if (wallpaperOn) {
        refreshBackground();
    } else {
        clearDynamicWallpaper();
    }

    state.radarSettings = {
        genres: selectedGenres,
        heartbeatMode: heartbeatMode
    };
    state.heartbeatMode = heartbeatMode;

    // 本地保存
    safeSetLocalStorage("radarSettings", JSON.stringify(state.radarSettings));

    // 云同步会自动被 STORAGE_KEYS_TO_SYNC 机制处理，但我们这里手动触发一次以确保即时性
    if (typeof persistStorageItems === "function") {
        persistStorageItems({
            radarSettings: JSON.stringify(state.radarSettings)
        });
    }

    showNotification("设置已保存", "success");
    closeSettingsModal();
}

// 自定义歌单直接播放
function parseNeteasePlaylistId(input) {
    const trimmed = input.trim();
    if (/^\d+$/.test(trimmed)) return trimmed;
    const patterns = [
        /[?&]id=(\d+)/,
        /\/playlist\/(\d+)/,
        /\/share\/playlist\/(\d+)/,
    ];
    for (const p of patterns) {
        const m = trimmed.match(p);
        if (m) return m[1];
    }
    return null;
}

async function loadCustomPlaylist() {
    const raw = dom.fallbackPlaylistIds ? dom.fallbackPlaylistIds.value.trim() : "";
    const ids = raw.split(/\n|,/).map(s => parseNeteasePlaylistId(s)).filter(Boolean);
    if (ids.length === 0) {
        showNotification("请输入歌单 ID 或网易云歌单链接", "warning");
        return;
    }
    safeSetLocalStorage("neteasePlaylistInput", raw);
    const btn = dom.loadCustomPlaylistBtn;
    if (btn) {
        btn.disabled = true;
        btn.textContent = "加载中...";
    }
    closeSettingsModal();
    try {
        let allTracks = [];
        const existingKeys = new Set((state.playlistSongs || [])
            .map(s => getSongKey(s))
            .filter(k => typeof k === "string" && k.length > 0));
        for (const id of ids) {
            const tracks = await API.getRadarPlaylist(id, { limit: 50 });
            if (!Array.isArray(tracks)) continue;
            for (const track of tracks) {
                const key = getSongKey(track);
                if (key && existingKeys.has(key)) continue;
                allTracks.push(track);
                if (key) existingKeys.add(key);
            }
        }
        if (allTracks.length === 0) {
            showNotification("歌单中无新歌曲", "info");
            return;
        }
        const startIndex = state.playlistSongs.length;
        state.playlistSongs = (state.playlistSongs || []).concat(allTracks);
        state.onlineSongs = state.playlistSongs.slice();
        state.currentPlaylist = "playlist";
        state.currentList = "playlist";
        renderPlaylist();
        updatePlaylistHighlight();
        showNotification(`已加载歌单，新增${allTracks.length}首`, "success");
        debugLog(`[直接播放] 加载 ${allTracks.length} 首新歌，总 ${state.playlistSongs.length} 首，从索引 ${startIndex} 开始播放`);
        await playPlaylistSong(startIndex);
    } catch (e) {
        console.error("加载自定义歌单失败:", e);
        showNotification("加载歌单失败: " + e.message, "error");
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.textContent = "直接播放";
        }
    }
}

async function loadSettings() {
    // 1. 从本地加载 (作为兜底)
    let localSettings = safeGetLocalStorage("radarSettings");
    if (localSettings) {
        try {
            state.radarSettings = JSON.parse(localSettings);
            applySettingsToUI();
        } catch (e) {
            console.error("解析本地设置失败:", e);
        }
    }
    // 注意：云端加载已在 bootstrapPersistentStorage 中统一处理
}

function applySettingsToUI() {
    if (!state.radarSettings || !dom.radarGenreList) return;
    
    if (state.radarSettings.genres) {
        const checkboxes = dom.radarGenreList.querySelectorAll("input[type='checkbox']");
        checkboxes.forEach(cb => {
            cb.checked = state.radarSettings.genres.includes(cb.value);
        });
    }

    if (dom.heartbeatModeCheckbox && typeof state.radarSettings.heartbeatMode === "boolean") {
        dom.heartbeatModeCheckbox.checked = state.radarSettings.heartbeatMode;
        state.heartbeatMode = state.radarSettings.heartbeatMode;
    }

    const wallpaperToggle = document.getElementById("dynamicWallpaperToggle");
    if (wallpaperToggle) {
        wallpaperToggle.checked = dynamicWallpaperEnabled();
    }

    if (dom.fallbackPlaylistIds) {
        const savedInput = safeGetLocalStorage("neteasePlaylistInput");
        if (savedInput) dom.fallbackPlaylistIds.value = savedInput;
    }
}

// 在 bootstrapPersistentStorage 之后或期间初始化设置
(function() {
    const originalBootstrap = bootstrapPersistentStorage;
    bootstrapPersistentStorage = async function() {
        await originalBootstrap();
        initSettings();
    };
})();

// 如果页面没有启用云同步，也要初始化设置
document.addEventListener("DOMContentLoaded", () => {
    if (!remoteSyncEnabled) {
        initSettings();
    }
    if (!dynamicWallpaperEnabled()) clearDynamicWallpaper();
});

// 换歌壁纸开关：勾选即时生效
document.addEventListener("DOMContentLoaded", () => {
    const toggle = document.getElementById("dynamicWallpaperToggle");
    if (!toggle) return;
    toggle.checked = dynamicWallpaperEnabled();
    toggle.addEventListener("change", () => {
        try { localStorage.setItem("dynamicWallpaper", toggle.checked ? "1" : "0"); } catch (error) {}
        if (toggle.checked) {
            refreshBackground();
            showNotification("已开启换歌壁纸", "success");
        } else {
            clearDynamicWallpaper();
            showNotification("已关闭换歌壁纸", "info");
        }
    });
});

// 移动端播放页：把曲名/歌手移到封面上方（方向稿布局）
function enhanceMobilePlayer() {
    if (!document.body.classList.contains("mobile-view")) return;
    if (document.getElementById("mTrackTitle")) return;
    const turntable = document.getElementById("mobileTurntable");
    if (!turntable) return;
    const box = document.createElement("div");
    box.id = "mTrackTitle";
    box.className = "m-track-title";
    box.innerHTML = '<div class="m-track-title__name">未在播放</div><div class="m-track-title__artist">选择一首歌曲开始</div>';
    turntable.parentNode.insertBefore(box, turntable);
    const nameEl = document.getElementById("nowPlayingTitle");
    const artistEl = document.getElementById("nowPlayingArtist");
    const nameOut = box.querySelector(".m-track-title__name");
    const artistOut = box.querySelector(".m-track-title__artist");
    const sync = () => {
        const title = nameEl ? (nameEl.textContent || "").trim() : "";
        const artist = artistEl ? (artistEl.textContent || "").trim() : "";
        nameOut.textContent = title || "未在播放";
        artistOut.textContent = artist;
        // 空闲时不显示这条标题（面板里已有占位提示，避免重复）
        const idle = !title || title === "未在播放" || title === "选择一首歌曲开始";
        box.style.display = idle ? "none" : "";
    };
    [nameEl, artistEl].forEach((el) => {
        if (el && window.MutationObserver) {
            new MutationObserver(sync).observe(el, { childList: true, characterData: true, subtree: true });
        }
    });
    sync();
}

// 移动端底部导航（按方向稿：搜索 / 雷达 / 播放 / 收藏 / 设置）
(function initMobileNav() {
    function build() {
        if (!document.body.classList.contains("mobile-view")) return;
        if (document.getElementById("mBottomNav")) return;
        const nav = document.createElement("nav");
        nav.id = "mBottomNav";
        nav.className = "m-nav";
        const items = [
            { key: "search", icon: "fa-magnifying-glass", label: "搜索", run: () => document.getElementById("mobileSearchToggle")?.click() },
            { key: "radar", icon: "fa-satellite-dish", label: "雷达", run: () => document.getElementById("loadOnlineBtn")?.click() },
            { key: "play", icon: "fa-compact-disc", label: "播放", run: () => document.getElementById("mobileSearchClose")?.click() },
            { key: "fav", icon: "fa-heart", label: "收藏", run: () => { document.getElementById("favoritesTab")?.click(); const mobileBridge = window.SolaraHiyoriRemixMobileBridge; if (mobileBridge?.handlers?.openPanel) mobileBridge.handlers.openPanel("favorites"); } },
            { key: "settings", icon: "fa-gear", label: "设置", run: () => document.getElementById("openSettingsBtn")?.click() },
        ];
        items.forEach((it) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.dataset.key = it.key;
            btn.innerHTML = `<i class="fas ${it.icon}" aria-hidden="true"></i><span>${it.label}</span>`;
            btn.addEventListener("click", it.run);
            nav.appendChild(btn);
        });
        document.body.appendChild(nav);
        document.body.classList.add("has-m-nav");
    }
    function renameSearchTitle() {
        if (!document.body.classList.contains("mobile-view")) return;
        const title = document.querySelector(".search-title");
        if (title) title.textContent = "找一首歌";
        const barTitle = document.getElementById("mobileToolbarTitle");
        if (barTitle) {
            barTitle.textContent = "Solara";
            if (window.MutationObserver && !barTitle.__pinned) {
                barTitle.__pinned = true;
                new MutationObserver(() => {
                    if (barTitle.textContent !== "Solara") barTitle.textContent = "Solara";
                }).observe(barTitle, { childList: true, characterData: true, subtree: true });
            }
        }
    }
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", () => { setTimeout(build, 400); setTimeout(renameSearchTitle, 600); setTimeout(enhanceMobilePlayer, 700); });
    } else {
        setTimeout(build, 400);
        setTimeout(renameSearchTitle, 600);
        setTimeout(enhanceMobilePlayer, 700);
    }
})();
