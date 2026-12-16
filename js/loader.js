(() => {
  const F1_CAR_SVG = `<svg viewBox="0 0 140 44" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M12 29 L22 18 L48 16 L66 10 L88 11 L106 20 L132 24 L136 29 L126 32 L14 32 Z" fill="#dc143c"/>
    <path d="M52 16 L67 11 L82 12 L78 18 L54 18 Z" fill="#0d0d10"/>
    <rect x="6" y="12" width="12" height="17" rx="2" fill="#18181c" stroke="#dc143c" stroke-width="1.5"/>
    <path d="M118 25 L138 28 L138 32 L116 32 Z" fill="#222228"/>
    <circle cx="34" cy="32" r="9.5" fill="#0a0a0c" stroke="#ffffff" stroke-width="2"/>
    <circle cx="34" cy="32" r="3.5" fill="#dc143c"/>
    <circle cx="107" cy="32" r="9" fill="#0a0a0c" stroke="#ffffff" stroke-width="2"/>
    <circle cx="107" cy="32" r="3.5" fill="#dc143c"/>
  </svg>`;

  const isIdleScreensaver =
    window.location.pathname.toLowerCase().endsWith("f1factss.html") &&
    new URLSearchParams(window.location.search).get("idle") === "1";

  let overlay = null;
  let titleEl = null;
  let subEl = null;

  function buildMarkup(title, sub) {
    return `
      <div class="f1-loader-card" role="status" aria-live="polite">
        <div class="f1-loader-lights" aria-hidden="true">
          <span class="f1-loader-light"></span>
          <span class="f1-loader-light"></span>
          <span class="f1-loader-light"></span>
          <span class="f1-loader-light"></span>
          <span class="f1-loader-light"></span>
        </div>
        <div class="f1-track-lane" aria-hidden="true">
          <div class="f1-car-runner">
            <span class="f1-slipstream"></span>
            ${F1_CAR_SVG}
          </div>
        </div>
        <p class="f1-loader-title">${title}</p>
        <p class="f1-loader-sub">${sub}</p>
        <div class="f1-loader-bar"><span></span></div>
      </div>
    `;
  }

  function ensureOverlay() {
    if (overlay) return overlay;
    overlay = document.createElement("div");
    overlay.className = "f1-loader-overlay is-hidden";
    overlay.innerHTML = buildMarkup("F1 DUEL TELEMETRY", "CALIBRATING GRID SYSTEMS…");
    titleEl = overlay.querySelector(".f1-loader-title");
    subEl = overlay.querySelector(".f1-loader-sub");
    document.body.appendChild(overlay);
    return overlay;
  }

  function show(title = "ENTERING PIT LANE", sub = "LOADING TELEMETRY MODULE…") {
    if (!document.body) return;
    ensureOverlay();
    if (titleEl) titleEl.textContent = title;
    if (subEl) subEl.textContent = sub;
    overlay.classList.remove("is-hidden");
  }

  function hide() {
    if (!overlay) return;
    overlay.classList.add("is-hidden");
  }

  function renderInline(container, sub = "SYNCING TELEMETRY…") {
    if (!container) return;
    container.innerHTML = `
      <div class="f1-loader-lights" aria-hidden="true">
        <span class="f1-loader-light"></span>
        <span class="f1-loader-light"></span>
        <span class="f1-loader-light"></span>
        <span class="f1-loader-light"></span>
        <span class="f1-loader-light"></span>
      </div>
      <div class="f1-track-lane" aria-hidden="true">
        <div class="f1-car-runner">
          <span class="f1-slipstream"></span>
          ${F1_CAR_SVG}
        </div>
      </div>
      <p class="f1-loader-sub" style="margin:0">${sub}</p>
    `;
  }

  function init() {
    ensureOverlay();

    // Brief F1 pit-lane boot shimmer on initial load (skip during idle screensaver)
    if (!isIdleScreensaver) {
      show("F1 DUEL SUITE", "INITIALIZING TELEMETRY…");
      requestAnimationFrame(() => {
        setTimeout(hide, 320);
      });
    }

    // Intercept standard page-to-page navigation links to show F1 transition loader
    document.addEventListener("click", (event) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target.closest("a[href]");
      if (!link) return;
      const href = link.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) return;
      if (link.hasAttribute("download") || link.target === "_blank") return;

      try {
        const dest = new URL(link.href, window.location.href);
        if (dest.origin !== window.location.origin) return;
        if (dest.pathname === window.location.pathname && dest.search === window.location.search) return;
      } catch (_) {
        return;
      }

      const label = (link.textContent || "NEXT MODULE").replace(/[↗→]/g, "").trim();
      show(`LOADING ${label.toUpperCase()}`, "ENTERING PADDOCK SECTOR…");
    });

    window.addEventListener("pageshow", () => {
      hide();
    });
  }

  window.F1Loader = { show, hide, renderInline };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
