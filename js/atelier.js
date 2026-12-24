/* Solara Atelier — progressive UI bridge. No framework, no dependencies. */
(function () {
  "use strict";
  const body = document.body;
  if (!body) return;
  const root = document.documentElement;
  root.classList.add("hy-root");
  body.classList.add("solara-atelier");

  // The wordmark is typography, not an image: Latin serif + small Chinese imprint.
  function typesetBrand() {
    const h1 = document.querySelector(".app-brand h1");
    if (!h1 || h1.querySelector(".brand-latin")) return;
    const raw = (h1.textContent || "").trim();
    const parts = raw.match(/^([A-Za-z0-9]+)\s+(.+)$/);
    h1.textContent = "";
    if (parts) {
      const latin = document.createElement("span");
      latin.className = "brand-latin"; latin.textContent = parts[1];
      const cn = document.createElement("span");
      cn.className = "brand-cn"; cn.textContent = parts[2];
      h1.append(latin, cn);
    } else {
      h1.textContent = raw;
    }
  }

  // Keep the single physical theme button for both layouts. Moving the node keeps its listeners.
  function relocateHeaderActions() {
    if (!body.classList.contains("mobile-view")) return;
    const actions = document.querySelector(".app-nav__actions");
    const tray = document.querySelector(".mobile-toolbar__actions");
    if (actions && tray && actions.parentElement !== tray) tray.appendChild(actions);
  }

  // Reflect the player state for composition rules. The text remains the source of truth.
  const idleTitles = new Set(["", "未在播放", "选择一首歌曲开始播放", "选择一首歌开始播放", "搜一首開始", "尚未播放"]);
  function syncPlayerState() {
    const now = document.getElementById("nowPlayingTitle");
    const title = now ? (now.textContent || "").trim() : "";
    body.classList.toggle("has-track", !idleTitles.has(title));
  }

  // Bottom navigation is also a state indicator for the three main rooms.
  function syncNavState() {
    const nav = document.getElementById("mBottomNav");
    if (!nav) return;
    let active = "play";
    if (body.classList.contains("mobile-search-open")) active = "search";
    else if (body.classList.contains("mobile-panel-open")) active = body.getAttribute("data-mobile-panel-view") === "favorites" ? "fav" : "play";
    else if (document.querySelector("#settingsModal.show")) active = "settings";
    nav.querySelectorAll("button[data-key]").forEach((button) => {
      const on = button.dataset.key === active;
      button.classList.toggle("is-active", on);
      if (on) button.setAttribute("aria-current", "page"); else button.removeAttribute("aria-current");
    });
  }

  let navQueued = false;
  function queueSyncNav() {
    if (navQueued) return;
    navQueued = true;
    requestAnimationFrame(() => { navQueued = false; syncNavState(); });
  }

  function bindObservers() {
    const now = document.getElementById("nowPlayingTitle");
    const current = document.getElementById("currentSongTitle");
    const playerObserver = new MutationObserver(syncPlayerState);
    [now, current].forEach((node) => { if (node) playerObserver.observe(node, { childList: true, characterData: true, subtree: true }); });
    syncPlayerState();

    new MutationObserver(() => { relocateHeaderActions(); queueSyncNav(); }).observe(body, { childList: true, attributes: true, attributeFilter: ["class", "data-mobile-panel-view"] });
    const settings = document.getElementById("settingsModal");
    if (settings) new MutationObserver(queueSyncNav).observe(settings, { attributes: true, attributeFilter: ["class"] });
    // A nav button click is handled by the original app; sync after that handler has run.
    document.addEventListener("click", (event) => {
      if (event.target.closest && event.target.closest("#mBottomNav button, #settingsModal, #mobileSearchClose, #mobilePanelClose")) queueSyncNav();
    });
    queueSyncNav();
  }

  // A missing upstream sleeve should read as a deliberate fallback, not a broken image icon.
  function replaceMissingCover(img) {
    const cover = img.closest(".search-result-cover");
    if (!cover || cover.classList.contains("is-empty")) return;
    cover.classList.add("is-empty");
    const glyph = document.createElement("i");
    glyph.className = "fas fa-music";
    glyph.setAttribute("aria-hidden", "true");
    cover.replaceChildren(glyph);
  }
  function bindArtworkFallback() {
    document.addEventListener("error", (event) => {
      if (event.target instanceof HTMLImageElement) replaceMissingCover(event.target);
    }, true);
    document.querySelectorAll(".search-result-cover img").forEach((img) => {
      if (img.complete && img.naturalWidth === 0) replaceMissingCover(img);
    });
  }

  typesetBrand();
  relocateHeaderActions();
  bindObservers();
  bindArtworkFallback();
})();
