/* 吊绳式深浅色开关（cord knob）通用版 —— 与 www.hiyori.xx.kg 首页同一套手感：
 * 软绳会弯会荡、鼠标靠近会躲、点一下换主题、拖长了慢慢收回。
 *
 * 用法：
 *   <div class="hy-cord" data-mode="attr" data-key="theme" data-domain=".hiyori.xx.kg" data-len="152" data-icons="fa">
 *     <svg width="1" height="1"><path d="M0,0 L0,152"></path></svg>
 *     <button class="hy-cord__knob" aria-label="切换至浅色主题"><i class="fas fa-sun"></i></button>
 *   </div>
 *   <script src="/js/cord-theme.js" defer></script>
 *
 * data-mode  : attr  → html[data-theme="light|dark"]（MYweb 那套）
 *              class → 在 html 或 body 上加/去 data-off 指定的类（默认 dark），目标由 data-target 定
 * data-target: html（默认）| body
 * data-len   : 绳长，默认 152
 * data-key   : localStorage 键，默认 theme
 * data-domain: 写了就额外用 cookie 同步（跨子域同一套主题），默认 .hiyori.xx.kg
 * data-icons : fa（FontAwesome <i>）| swap（按钮里自带两套图标，用 .is-light 切）| none
 */
(function () {
  var wrap = document.querySelector('.hy-cord');
  if (!wrap) return;
  var root = document.documentElement;
  var d = wrap.dataset || {};
  var MODE = d.mode || 'attr';
  var TARGET = d.target === 'body' ? document.body || root : root;
  var OFF = d.off || 'dark';
  var KEY = d.key || 'theme';
  var LEN = parseInt(d.len || '152', 10) || 152;
  if (d.lenMobile && window.matchMedia('(max-width:' + (d.mobileMax || '720') + 'px)').matches) LEN = parseInt(d.lenMobile, 10) || LEN;
  var ICONS = d.icons || 'fa';
  var COOKIE = 'hy-theme';
  var hostOk = /(^|\.)hiyori\.xx\.kg$/.test(location.hostname);
  var DOMAIN = d.domain === '' ? '' : (d.domain || '.hiyori.xx.kg');

  var svg = wrap.querySelector('svg');
  var path = wrap.querySelector('path');
  var knob = wrap.querySelector('.hy-cord__knob');
  if (!svg || !path || !knob) return;
  var icon = knob.querySelector('i');

  /* —— 可选：横向锚定到某个元素（data-anchor="选择器" data-anchor-dx="34"）
   * 只改 left、不改 top；窄屏（<=data-mobile-max，默认 720）交回 CSS 变量 --hy-cord-left-mobile —— */
  var anchorEl = d.anchor ? document.querySelector(d.anchor) : null;
  var mobileMax = parseInt(d.mobileMax || '720', 10) || 720;
  function place() {
    if (!anchorEl) return;
    if (window.innerWidth <= mobileMax) { wrap.style.left = ''; return; }
    var ar = anchorEl.getBoundingClientRect();
    var dx = parseFloat(d.anchorDx || '0') || 0;
    wrap.style.left = Math.round(ar.left + dx) + 'px';
  }
  if (anchorEl) {
    place();
    window.addEventListener('resize', place);
    window.addEventListener('load', place);
  }

  var L = LEN, MAX = 1.02;
  var th = 0.16, om = 0, dragging = false, moved = 0, lastX = 0, lastY = 0;
  var px = 0, py = L;
  var rLen = L;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var canHover = window.matchMedia('(hover: hover)').matches;

  var glow = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  glow.setAttribute('class', 'hy-cord__glow');
  glow.setAttribute('d', 'M0,0 L0,' + L);
  svg.insertBefore(glow, path);

  /* —— 主题读写 —— */
  function cookieGet() {
    if (!hostOk) return null;
    var m = document.cookie.match(new RegExp('(?:^|; )' + COOKIE + '=([^;]*)'));
    return m ? decodeURIComponent(m[1]) : null;
  }
  function cookieSet(t) {
    if (!hostOk) return;
    try {
      document.cookie = COOKIE + '=' + t + '; path=/; max-age=31536000; samesite=lax' + (DOMAIN ? '; domain=' + DOMAIN : '');
    } catch (e) {}
  }
  function stored() {
    var c = cookieGet();
    if (c === 'light' || c === 'dark') return c;
    try {
      var v = localStorage.getItem(KEY);
      if (v === 'light' || v === 'dark') return v;
    } catch (e) {}
    return document.documentElement.classList.contains(OFF) || root.getAttribute('data-theme') === 'dark' ? 'dark' : null;
  }
  function hasAdapter() { return typeof window.__hyThemeApply === 'function'; }
  function current() {
    if (typeof window.__hyThemeCurrent === 'function') return window.__hyThemeCurrent() ? 'dark' : 'light';
    if (MODE === 'class') return TARGET.classList.contains(OFF) ? 'dark' : 'light';
    return root.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
  }
  function apply(t) {
    if (hasAdapter()) { try { window.__hyThemeApply(t === 'dark'); } catch (e) {} }
    else if (MODE === 'class') TARGET.classList.toggle(OFF, t === 'dark');
    else root.setAttribute('data-theme', t);
    knob.classList.toggle('is-light', t === 'light');
    knob.classList.toggle('is-dark', t === 'dark');
    setIcon(t);
    document.dispatchEvent(new CustomEvent('hycord:theme', { detail: { theme: t } }));
  }
  function persist(t) {
    try { localStorage.setItem(KEY, t); } catch (e) {}
    cookieSet(t);
  }

  var LBL = {
    ja: { light: 'ライトテーマに切り替える', dark: 'ダークテーマに切り替える' },
    zh: { light: '切换至浅色主题', dark: '切换至深色主题' },
    en: { light: 'Switch to light theme', dark: 'Switch to dark theme' }
  };
  function label(theme) {
    var lang = (root.lang || 'zh').split('-')[0];
    var m = LBL[lang] || LBL.zh;
    return theme === 'light' ? m.dark : m.light;
  }
  function setIcon(theme) {
    var txt = label(theme);
    knob.setAttribute('aria-label', txt);
    knob.setAttribute('title', txt);
    if (ICONS === 'fa' && icon) icon.className = theme === 'light' ? 'fas fa-moon' : 'fas fa-sun';
  }
  function toggle() {
    var next = current() === 'light' ? 'dark' : 'light';
    apply(next);
    persist(next);
    om += (next === 'light' ? -1 : 1) * 1.7;
  }

  function knobCenter() {
    var r = knob.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 };
  }

  function paint() {
    var x, y;
    if (dragging) { x = px; y = py; }
    else { x = Math.sin(th) * rLen; y = Math.cos(th) * rLen; }
    var selfDist = Math.sqrt(x * x + y * y);
    var slack = Math.max(0, L - selfDist);
    var droop = Math.min(slack * 1.15, 88);
    var cx = x * 0.3 + 3.2 - om * 12;
    var cy = y * 0.5 + droop + 9;
    var dd = 'M0,0 Q' + cx.toFixed(2) + ',' + cy.toFixed(2) + ' ' + x.toFixed(2) + ',' + y.toFixed(2);
    path.setAttribute('d', dd);
    glow.setAttribute('d', dd);
    knob.style.transform = 'translate(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px)';
  }

  /* —— 躲鼠标 —— */
  var lastDodge = 0, dodges = 0, dizzyUntil = 0, startleTimer = 0, dizzyTimer = 0;
  var DODGE_R = 84, DODGE_CD = 230;
  function startle() {
    knob.classList.add('is-startled');
    clearTimeout(startleTimer);
    startleTimer = setTimeout(function () { knob.classList.remove('is-startled'); }, 280);
  }
  function dodge(e) {
    if (dragging || reduce || !canHover) return;
    var c = knobCenter();
    var dx = c.x - e.clientX, dy = c.y - e.clientY;
    var dist = Math.sqrt(dx * dx + dy * dy);
    if (dist > DODGE_R) return;
    var now = performance.now();
    if (now < dizzyUntil || now - lastDodge < DODGE_CD) return;
    if (now - lastDodge > 1500) dodges = 0;
    lastDodge = now;
    dodges++;
    var dir = dx >= 0 ? 1 : -1;
    var power = (1 - dist / DODGE_R);
    om += dir * (0.3 + power * 0.7);
    th += dir * 0.006;
    startle();
    if (dodges >= 3) {
      dodges = 0;
      dizzyUntil = now + 1600;
      knob.classList.add('is-dizzy');
      clearTimeout(dizzyTimer);
      dizzyTimer = setTimeout(function () { knob.classList.remove('is-dizzy'); }, 1600);
    }
  }

  var last = performance.now();
  function tick(now) {
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!dragging) {
      om += (-5.1 * Math.sin(th) - 1.12 * om) * dt;
      om += Math.sin(now / 1500) * 0.0007;
      th += om * dt;
      if (rLen !== L) {
        rLen += (L - rLen) * Math.min(1, dt * 5.5);
        if (Math.abs(rLen - L) < 0.4) rLen = L;
      }
      if (th > MAX) { th = MAX; om = -Math.abs(om) * 0.35; }
      if (th < -MAX) { th = -MAX; om = Math.abs(om) * 0.35; }
      paint();
    }
    requestAnimationFrame(tick);
  }

  function down(e) {
    dragging = true; moved = 0;
    lastX = e.clientX; lastY = e.clientY;
    om = 0; rLen = L;
    px = Math.sin(th) * L; py = Math.cos(th) * L;
    knob.classList.add('is-held');
    document.body.classList.add('cord-dragging');
    try { var s = window.getSelection(); if (s) s.removeAllRanges(); } catch (err) {}
    knob.classList.remove('is-dizzy', 'is-startled');
    try { knob.setPointerCapture && knob.setPointerCapture(e.pointerId); } catch (err) {}
    e.preventDefault();
  }
  function move(e) {
    if (!dragging) return;
    var r = wrap.getBoundingClientRect();
    var dx = e.clientX - r.left;
    var dy = Math.max(-40, e.clientY - r.top);
    moved += Math.abs(e.clientX - lastX) + Math.abs(e.clientY - lastY);
    lastX = e.clientX; lastY = e.clientY;
    px = dx; py = dy;
    om = 0;
    paint();
  }
  function up(e) {
    if (!dragging) return;
    dragging = false;
    knob.classList.remove('is-held');
    document.body.classList.remove('cord-dragging');
    th = Math.max(-MAX, Math.min(MAX, Math.atan2(px, Math.max(8, py))));
    rLen = Math.max(6, Math.sqrt(px * px + py * py));
    if (moved < 8) toggle();
    else om = Math.max(-3, Math.min(3, -th * 2.2));
    paint();
  }

  knob.addEventListener('pointerdown', down);
  knob.addEventListener('pointermove', move);
  knob.addEventListener('pointerup', up);
  knob.addEventListener('pointercancel', up);
  knob.addEventListener('click', function (e) { e.preventDefault(); });
  knob.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); }
  });
  document.addEventListener('pointermove', dodge, { passive: true });
  document.addEventListener('selectstart', function (e) { if (dragging) e.preventDefault(); });
  knob.addEventListener('mousedown', function (e) { e.preventDefault(); });
  window.addEventListener('scroll', function () {
    if (dragging) return;
    var y = window.scrollY;
    var dd = y - (window.__hyLastY || 0); window.__hyLastY = y;
    om += Math.max(-3, Math.min(3, dd * 0.0042));
  }, { passive: true });
  window.addEventListener('storage', function (e) {
    if (e.key !== KEY) return;
    if (e.newValue === 'light' || e.newValue === 'dark') apply(e.newValue);
  });

  var start = stored();
  var now = current();
  if (hasAdapter() && start && start !== now) apply(start);
  else if (!hasAdapter() && start) apply(start);
  else setIcon(now);
  knob.classList.toggle('is-light', current() === 'light');
  knob.classList.toggle('is-dark', current() === 'dark');
  paint();
  if (!reduce) requestAnimationFrame(tick);
})();