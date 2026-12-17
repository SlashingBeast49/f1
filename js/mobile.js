(() => {
  const scriptEl = document.currentScript;
  const srcAttr = scriptEl ? scriptEl.getAttribute("src") || "" : "";
  const basePrefix = srcAttr.startsWith("../") ? "../" : "";

  const isIdleScreensaver =
    window.location.pathname.toLowerCase().endsWith("f1factss.html") &&
    new URLSearchParams(window.location.search).get("idle") === "1";

  if (isIdleScreensaver) return;

  const ROUTES = [
    { href: "index.html", label: "Hub", desc: "Suite home & all 6 modules" },
    { href: "f1-duel/index.html", label: "F1 Duel", desc: "2-player stopwatch battle" },
    { href: "f1-duel/waitlist.html", label: "Duel Waitlist", desc: "Queue next grid matchups" },
    { href: "f1-duel/index3.html", label: "Championship", desc: "Standings & race archive" },
    { href: "poster/index.html?premade", label: "Poster Studio (Premade)", desc: "Official team & driver prints" },
    { href: "poster/index.html?custom", label: "Poster Studio (Custom)", desc: "Upload your own car & portrait" },
    { href: "guess-lap-time/index.html", label: "BGS NPS F1", desc: "2D lap time predictor" },
    { href: "reaction-timer/index.html", label: "Reaction Test", desc: "5-light reflex telemetry" },
    { href: "F1-Race-Strategist/index.html", label: "Race Strategist", desc: "20-lap pit wall simulator" },
    { href: "f1factss.html", label: "F1 Facts", desc: "Live trivia broadcast" }
  ];

  function normalizePath(p) {
    return p.replace(/\\/g, "/").replace(/\/+$/, "");
  }

  function buildDrawer() {
    const header = document.querySelector(".site-header");
    if (!header) return;

    let actions = header.querySelector(".header-actions");
    if (!actions) {
      actions = document.createElement("div");
      actions.className = "header-actions";
      header.appendChild(actions);
    }

    const menuBtn = document.createElement("button");
    menuBtn.type = "button";
    menuBtn.className = "mobile-menu-btn";
    menuBtn.setAttribute("aria-expanded", "false");
    menuBtn.setAttribute("aria-controls", "mobile-nav-drawer");
    menuBtn.setAttribute("aria-label", "Open navigation menu");
    menuBtn.innerHTML =
      '<span class="mobile-menu-icon" aria-hidden="true"><span></span><span></span><span></span></span><span>MENU</span>';

    actions.appendChild(menuBtn);

    const backdrop = document.createElement("div");
    backdrop.className = "mobile-nav-backdrop";
    backdrop.hidden = true;

    const drawer = document.createElement("nav");
    drawer.id = "mobile-nav-drawer";
    drawer.className = "mobile-nav-drawer";
    drawer.setAttribute("aria-label", "Mobile suite navigation");
    drawer.hidden = true;

    const head = document.createElement("div");
    head.className = "mobile-drawer-head";

    const title = document.createElement("span");
    title.className = "mobile-drawer-title";
    title.textContent = "F1 DUEL SUITE";

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "mobile-drawer-close";
    closeBtn.setAttribute("aria-label", "Close navigation menu");
    closeBtn.innerHTML = "&times;";

    head.append(title, closeBtn);
    drawer.appendChild(head);

    const list = document.createElement("div");
    list.className = "mobile-drawer-links";

    const currentUrl = normalizePath(window.location.pathname);

    ROUTES.forEach((route) => {
      const a = document.createElement("a");
      a.className = "mobile-drawer-link";
      a.href = basePrefix + route.href;

      const resolvedPath = normalizePath(new URL(a.href, window.location.href).pathname);
      if (currentUrl === resolvedPath) {
        a.classList.add("is-active");
        a.setAttribute("aria-current", "page");
      }

      const textWrap = document.createElement("span");
      const nameEl = document.createElement("span");
      nameEl.textContent = route.label;
      const descEl = document.createElement("small");
      descEl.textContent = route.desc;
      textWrap.append(nameEl, descEl);

      const arrow = document.createElement("span");
      arrow.className = "mobile-drawer-arrow";
      arrow.setAttribute("aria-hidden", "true");
      arrow.textContent = "→";

      a.append(textWrap, arrow);
      a.addEventListener("click", closeDrawer);
      list.appendChild(a);
    });

    drawer.appendChild(list);
    document.body.append(backdrop, drawer);

    function openDrawer() {
      backdrop.hidden = false;
      drawer.hidden = false;
      requestAnimationFrame(() => drawer.classList.add("is-open"));
      menuBtn.setAttribute("aria-expanded", "true");
      document.body.style.overflow = "hidden";
    }

    function closeDrawer() {
      drawer.classList.remove("is-open");
      menuBtn.setAttribute("aria-expanded", "false");
      document.body.style.overflow = "";
      setTimeout(() => {
        if (!drawer.classList.contains("is-open")) {
          drawer.hidden = true;
          backdrop.hidden = true;
        }
      }, 220);
    }

    menuBtn.addEventListener("click", () => {
      const open = menuBtn.getAttribute("aria-expanded") === "true";
      if (open) closeDrawer();
      else openDrawer();
    });

    closeBtn.addEventListener("click", closeDrawer);
    backdrop.addEventListener("click", closeDrawer);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && menuBtn.getAttribute("aria-expanded") === "true") {
        closeDrawer();
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", buildDrawer);
  } else {
    buildDrawer();
  }
})();
