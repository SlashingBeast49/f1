/* Interactive F1 Poster Studio controller + Custom Poster Generator + QR access + High-Res PNG Export */
(() => {
  const data = window.F1PosterData;
  if (!data) return;
  const $ = id => document.getElementById(id);

  const DUMMY_CARS = {
    red: {
      id: "red",
      name: "CRIMSON RED F1",
      tag: "SPEC-R01 · TWIN-TURBO V6",
      accent: "#dc143c",
      secondary: "#facc15",
      image: "assets/dummy-car-red.svg"
    },
    turquoise: {
      id: "turquoise",
      name: "TURQUOISE BLUE F1",
      tag: "SPEC-T02 · AERO HYBRID",
      accent: "#00d2be",
      secondary: "#38f2e0",
      image: "assets/dummy-car-turquoise.svg"
    }
  };

  // Default custom driver silhouette SVG data URL so custom mode works cleanly before/without driver upload
  const DEFAULT_CUSTOM_DRIVER_SVG = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" width="400" height="500">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#1f242d"/>
        <stop offset="100%" stop-color="#0b0d12"/>
      </linearGradient>
    </defs>
    <rect width="400" height="500" fill="url(#g)"/>
    <circle cx="200" cy="175" r="76" fill="#2d3442" stroke="#475569" stroke-width="3"/>
    <path d="M136 168 L264 168 L254 198 L146 198 Z" fill="#090d16"/>
    <path d="M72 470 C80 340, 130 295, 200 295 C270 295, 320 340, 328 470 Z" fill="#252c38" stroke="#475569" stroke-width="3"/>
  </svg>`)}`;

  const DEFAULT_CUSTOM_LOGO_SVG = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 60" width="220" height="60">
    <rect x="2" y="6" width="54" height="48" rx="4" fill="#dc143c"/>
    <text x="29" y="39" text-anchor="middle" font-family="Arial, sans-serif" font-weight="900" font-style="italic" font-size="24" fill="#ffffff">F1</text>
    <text x="70" y="38" font-family="Arial, sans-serif" font-weight="800" font-size="22" fill="#ffffff" letter-spacing="2">CUSTOM</text>
  </svg>`)}`;

  const urlParams = new URLSearchParams(window.location.search);
  const initialMode = urlParams.get("mode") === "custom" ? "custom" : "official";

  const state = {
    mode: initialMode,
    teamId: "ferrari",
    driverId: "leclerc",
    bgId: "carbon-grid",
    layout: "editorial",
    ratio: "poster",
    showLogo: true,
    showDriver: true,
    showCar: true,
    tagline: "LAS VEGAS GRAND PRIX EDITION",
    custom: {
      dummyKey: "red",
      uploadedCarUrl: null,
      uploadedDriverUrl: null,
      uploadedLogoUrl: null,
      driverName: "CUSTOM RACER",
      driverNumber: "07",
      teamLabel: "APEX CUSTOM RACING · GP-26",
      accent: "#dc143c"
    }
  };

  function getTeam() {
    if (state.mode === "custom") {
      const dummy = DUMMY_CARS[state.custom.dummyKey] || DUMMY_CARS.red;
      return {
        id: "custom",
        code: "CST",
        name: state.custom.teamLabel.trim() || "APEX CUSTOM RACING",
        shortName: "CUSTOM",
        accent: state.custom.accent || dummy.accent,
        secondary: dummy.secondary,
        chassis: dummy.name,
        powerUnit: dummy.tag,
        base: "CUSTOM PADDOCK",
        logoUrl: state.custom.uploadedLogoUrl || DEFAULT_CUSTOM_LOGO_SVG,
        exportLogoUrl: state.custom.uploadedLogoUrl || DEFAULT_CUSTOM_LOGO_SVG,
        logoNeedsLightBadge: false,
        carImage: state.custom.uploadedCarUrl || dummy.image
      };
    }
    return data.teams.find(t => t.id === state.teamId) || data.teams[0];
  }

  function getDriver(team) {
    if (state.mode === "custom") {
      return {
        id: "custom-driver",
        name: state.custom.driverName.trim() || "CUSTOM RACER",
        number: (state.custom.driverNumber.trim() || "07").replace(/^#/, ""),
        nationality: "FIA",
        image: state.custom.uploadedDriverUrl || DEFAULT_CUSTOM_DRIVER_SVG
      };
    }
    return team.drivers.find(d => d.id === state.driverId) || team.drivers[0];
  }

  function getBackground() {
    return data.backgrounds.find(b => b.id === state.bgId) || data.backgrounds[0];
  }

  function computePosterCode() {
    const team = getTeam();
    const driver = getDriver(team);
    const bg = getBackground();
    const lCode = state.layout === "editorial" ? "L1" : state.layout === "split" ? "L2" : "L3";
    const rCode = state.ratio === "poster" ? "34" : "916";
    return `F1P-${team.code}-${driver.number}-${bg.code}-${lCode}-${rCode}`;
  }

  function setMode(newMode) {
    state.mode = newMode === "custom" ? "custom" : "official";
    const isCustom = state.mode === "custom";

    $("mode-official-btn").classList.toggle("active", !isCustom);
    $("mode-official-btn").setAttribute("aria-selected", String(!isCustom));
    $("mode-custom-btn").classList.toggle("active", isCustom);
    $("mode-custom-btn").setAttribute("aria-selected", String(isCustom));

    $("side-mode-official").classList.toggle("active", !isCustom);
    $("side-mode-custom").classList.toggle("active", isCustom);

    $("official-controls-group").hidden = isCustom;
    $("custom-controls-group").hidden = !isCustom;

    renderPoster();
  }

  function renderQR(urlText) {
    if (!window.F1QRCode) return;
    try {
      const svg = window.F1QRCode.renderQRToSVG(urlText, { fg: "#080808", bg: "#ffffff", quiet: 2 });
      $("qr-start-box").innerHTML = svg;
      $("qr-modal-box").innerHTML = svg;
    } catch (err) {
      $("qr-start-box").textContent = "QR";
    }
  }

  function buildPatternSVG(patternType, accent) {
    if (patternType === "grid") {
      return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='36' height='36'><path d='M36 0H0v36' fill='none' stroke='rgba(255,255,255,0.08)' stroke-width='1'/></svg>`)}")`;
    }
    if (patternType === "diagonal") {
      return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24'><path d='M-6,6 l12,-12 M0,24 l24,-24 M18,30 l12,-12' stroke='${accent}' stroke-opacity='0.22' stroke-width='2'/></svg>`)}")`;
    }
    if (patternType === "checker") {
      return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='40' height='40'><rect width='20' height='20' fill='rgba(255,255,255,0.05)'/><rect x='20' y='20' width='20' height='20' fill='rgba(255,255,255,0.05)'/></svg>`)}")`;
    }
    if (patternType === "speed") {
      return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='120' height='20'><line x1='0' y1='10' x2='85' y2='10' stroke='rgba(255,255,255,0.1)' stroke-width='1.5'/><line x1='30' y1='18' x2='118' y2='18' stroke='${accent}' stroke-opacity='0.25' stroke-width='1.5'/></svg>`)}")`;
    }
    return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><circle cx='90' cy='90' r='70' fill='none' stroke='${accent}' stroke-opacity='0.14' stroke-width='1.5'/></svg>`)}")`;
  }

  function renderTeamButtons() {
    const host = $("team-grid");
    host.innerHTML = "";
    data.teams.forEach(team => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `choice-btn${team.id === state.teamId ? " active" : ""}`;
      btn.innerHTML = `
        <span class="team-swatch" style="background:${team.accent}"></span>
        <span class="choice-meta">
          <small>${team.chassis} · ${team.code}</small>
          <strong>${team.shortName}</strong>
        </span>
      `;
      btn.addEventListener("click", () => {
        state.teamId = team.id;
        state.driverId = team.drivers[0].id;
        renderAll();
      });
      host.appendChild(btn);
    });
  }

  function renderDriverButtons() {
    const team = data.teams.find(t => t.id === state.teamId) || data.teams[0];
    const host = $("driver-grid");
    host.innerHTML = "";
    team.drivers.forEach(driver => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `choice-btn${driver.id === state.driverId ? " active" : ""}`;
      btn.innerHTML = `
        <span class="team-swatch" style="background:${team.accent}"></span>
        <span class="choice-meta">
          <small>#${driver.number} · ${driver.nationality}</small>
          <strong>${driver.name}</strong>
        </span>
      `;
      btn.addEventListener("click", () => {
        state.driverId = driver.id;
        renderPoster();
        renderDriverButtons();
      });
      host.appendChild(btn);
    });
  }

  function renderBackgroundButtons() {
    const host = $("bg-grid");
    host.innerHTML = "";
    data.backgrounds.forEach(bg => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `bg-chip${bg.id === state.bgId ? " active" : ""}`;
      btn.innerHTML = `<span class="bg-dot" style="background:${bg.swatch}"></span><span>${bg.name}</span>`;
      btn.addEventListener("click", () => {
        state.bgId = bg.id;
        renderPoster();
        renderBackgroundButtons();
      });
      host.appendChild(btn);
    });
  }

  function renderPoster() {
    const team = getTeam();
    const driver = getDriver(team);
    const bg = getBackground();
    const frame = $("poster-frame");

    frame.style.setProperty("--poster-accent", team.accent);
    frame.className = `poster-frame layout-${state.layout}${state.ratio === "wallpaper" ? " ratio-wallpaper" : ""}`;

    const bgLayer = $("poster-bg-layer");
    if (bg.cssBackground === "team-dynamic") {
      bgLayer.style.background = `radial-gradient(circle at 25% 25%, ${team.accent}55, transparent 58%), radial-gradient(circle at 80% 80%, ${team.secondary}30, transparent 55%), linear-gradient(155deg, #0b0b0f 0%, #14141a 55%, #070709 100%)`;
    } else {
      bgLayer.style.background = bg.cssBackground;
    }

    $("poster-bg-pattern").style.backgroundImage = buildPatternSVG(bg.pattern, team.accent);

    const logoWrap = $("poster-logo-wrap");
    logoWrap.hidden = !state.showLogo;
    logoWrap.className = `poster-logo-wrap${team.logoNeedsLightBadge ? " badge-light" : ""}`;
    const logoImg = $("poster-logo-img");
    logoImg.alt = `${team.name} logo`;
    logoImg.src = team.logoUrl;
    logoImg.onerror = () => {
      if (logoImg.src !== team.exportLogoUrl) logoImg.src = team.exportLogoUrl;
    };

    $("poster-team-kicker").textContent = state.mode === "custom"
      ? team.name
      : `${team.name} · ${team.chassis}`;
    $("poster-driver-number").textContent = `#${driver.number}`;

    const driverCard = $("poster-driver-card");
    driverCard.hidden = !state.showDriver;
    $("poster-driver-img").src = driver.image;
    $("poster-driver-img").alt = `${driver.name} portrait`;

    const carCard = $("poster-car-card");
    carCard.hidden = !state.showCar;
    $("poster-car-img").src = team.carImage;
    $("poster-car-img").alt = `${team.name} Formula 1 car`;
    $("poster-car-tag").textContent = state.mode === "custom" && state.custom.uploadedCarUrl
      ? "CUSTOM UPLOAD · BESPOKE SPEC"
      : `${team.chassis} · ${team.powerUnit}`;

    $("poster-driver-name").textContent = driver.name;
    $("poster-tagline").textContent = state.tagline.trim() || "FORMULA 1 STUDIO EDITION";
    $("poster-specs").innerHTML = `${team.base}<br>${computePosterCode()}`;
    $("poster-code-value").textContent = computePosterCode();
  }

  function renderSources() {
    const host = $("sources-grid");
    host.innerHTML = "";
    data.teams.forEach(team => {
      const card = document.createElement("div");
      card.className = "source-item";
      card.innerHTML = `
        <strong>${team.name}</strong>
        <a href="${team.website}" target="_blank" rel="noopener noreferrer">Team Logo / Official Site: ${team.website.replace("https://", "")} ↗</a>
        <a href="${team.carSource}" target="_blank" rel="noopener noreferrer">Car (${team.chassis}): Wikimedia Commons ↗</a>
        ${team.drivers.map(d => `<a href="${d.source}" target="_blank" rel="noopener noreferrer">Driver Portrait (${d.name}): Formula1.com ↗</a>`).join("")}
      `;
      host.appendChild(card);
    });
  }

  function renderAll() {
    renderTeamButtons();
    renderDriverButtons();
    renderBackgroundButtons();
    renderPoster();
  }

  // Canvas helper for object-fit: cover
  function drawCoverImage(ctx, img, dx, dy, dw, dh, alignTop = false) {
    const sw = img.naturalWidth || img.width;
    const sh = img.naturalHeight || img.height;
    if (!sw || !sh) return;
    const scale = Math.max(dw / sw, dh / sh);
    const rw = dw / scale;
    const rh = dh / scale;
    const sx = (sw - rw) * 0.5;
    const sy = alignTop ? Math.max(0, (sh - rh) * 0.14) : (sh - rh) * 0.5;
    ctx.drawImage(img, sx, sy, rw, rh, dx, dy, dw, dh);
  }

  function loadCorsImage(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      if (!url.startsWith("data:") && !url.startsWith("blob:")) {
        img.crossOrigin = "anonymous";
      }
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Image load failed"));
      img.src = url;
    });
  }

  async function exportPosterPNG() {
    const btn = $("download-poster-btn");
    const status = $("export-status");
    btn.disabled = true;
    status.textContent = "Rendering high-resolution poster PNG…";

    const team = getTeam();
    const driver = getDriver(team);
    const bg = getBackground();
    const isWall = state.ratio === "wallpaper";
    const W = isWall ? 1080 : 1200;
    const H = isWall ? 1920 : 1600;

    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");

    // 1. Background base gradient
    const baseGrad = ctx.createLinearGradient(0, 0, W, H);
    if (bg.id === "crimson-telemetry") {
      baseGrad.addColorStop(0, "#2b060f");
      baseGrad.addColorStop(0.55, "#10080c");
      baseGrad.addColorStop(1, "#070709");
    } else if (bg.id === "vegas-night") {
      baseGrad.addColorStop(0, "#070b14");
      baseGrad.addColorStop(0.55, "#120d1b");
      baseGrad.addColorStop(1, "#08080b");
    } else if (bg.id === "stealth-mono") {
      baseGrad.addColorStop(0, "#121215");
      baseGrad.addColorStop(1, "#050507");
    } else {
      baseGrad.addColorStop(0, "#09090c");
      baseGrad.addColorStop(0.55, "#15151a");
      baseGrad.addColorStop(1, "#08080a");
    }
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, W, H);

    // Glow radial
    const glow = ctx.createRadialGradient(W * 0.78, H * 0.22, 30, W * 0.78, H * 0.22, W * 0.72);
    glow.addColorStop(0, bg.id === "vegas-night" ? "rgba(34,211,238,0.22)" : `${team.accent}44`);
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // Pattern overlay
    ctx.save();
    if (bg.pattern === "grid") {
      ctx.strokeStyle = "rgba(255,255,255,0.055)";
      ctx.lineWidth = 1.5;
      for (let x = 0; x < W; x += 48) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      for (let y = 0; y < H; y += 48) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    } else if (bg.pattern === "checker") {
      ctx.fillStyle = "rgba(255,255,255,0.04)";
      for (let x = 0; x < W; x += 64) {
        for (let y = 0; y < H; y += 64) {
          if (((x / 64) + (y / 64)) % 2 === 0) ctx.fillRect(x, y, 64, 64);
        }
      }
    } else {
      ctx.strokeStyle = `${team.accent}33`;
      ctx.lineWidth = 2;
      for (let i = -H; i < W + H; i += 44) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i - H * 0.5, H); ctx.stroke();
      }
    }
    ctx.restore();

    // Top accent stripe
    ctx.fillStyle = team.accent;
    ctx.fillRect(0, 0, W, 16);

    const pad = 68;

    // Load images in parallel
    const [logoImg, driverImg, carImg] = await Promise.all([
      state.showLogo ? loadCorsImage(team.exportLogoUrl || team.logoUrl).catch(() => null) : Promise.resolve(null),
      state.showDriver ? loadCorsImage(driver.image).catch(() => null) : Promise.resolve(null),
      state.showCar ? loadCorsImage(team.carImage).catch(() => null) : Promise.resolve(null)
    ]);

    // Header: logo + kicker + driver number
    let headerBottom = pad + 115;
    if (state.showLogo) {
      if (logoImg) {
        const maxLW = 360;
        const maxLH = 88;
        const sc = Math.min(maxLW / logoImg.width, maxLH / logoImg.height);
        ctx.drawImage(logoImg, pad, pad + 6, logoImg.width * sc, logoImg.height * sc);
      } else {
        ctx.fillStyle = "#ffffff";
        ctx.font = "700 42px 'Chakra Petch', sans-serif";
        ctx.fillText(team.shortName, pad, pad + 52);
      }
    }
    ctx.fillStyle = "rgba(255,255,255,0.78)";
    ctx.font = "700 22px 'JetBrains Mono', monospace";
    const kickerText = state.mode === "custom" ? team.name.toUpperCase() : `${team.name.toUpperCase()} · ${team.chassis}`;
    ctx.fillText(kickerText, pad, pad + 124);

    ctx.save();
    ctx.fillStyle = team.accent;
    ctx.font = "italic 700 132px 'Chakra Petch', sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(`#${driver.number}`, W - pad, pad + 106);
    ctx.restore();

    // Visual stage bounds
    const stageTop = headerBottom + 44;
    const stageBottom = H - 230;
    const stageW = W - pad * 2;
    const stageH = stageBottom - stageTop;

    let dRect, cRect;
    if (state.layout === "split") {
      dRect = { x: pad, y: stageTop + stageH * 0.02, w: stageW * 0.47, h: stageH * 0.92 };
      cRect = { x: pad + stageW * 0.44, y: stageTop + stageH * 0.36, w: stageW * 0.56, h: stageH * 0.60 };
    } else if (state.layout === "hero-car") {
      dRect = { x: pad + stageW * 0.60, y: stageTop + stageH * 0.02, w: stageW * 0.38, h: stageH * 0.45 };
      cRect = { x: pad, y: stageTop + stageH * 0.39, w: stageW, h: stageH * 0.58 };
    } else {
      dRect = { x: pad + stageW * 0.48, y: stageTop + stageH * 0.04, w: stageW * 0.52, h: stageH * 0.62 };
      cRect = { x: pad, y: stageTop + stageH * 0.48, w: stageW * 0.78, h: stageH * 0.48 };
    }

    if (state.showDriver && driverImg) {
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.65)";
      ctx.shadowBlur = 32;
      const drvGrad = ctx.createRadialGradient(
        dRect.x + dRect.w * 0.5, dRect.y + dRect.h * 0.35, 16,
        dRect.x + dRect.w * 0.5, dRect.y + dRect.h * 0.5, dRect.h * 0.75
      );
      drvGrad.addColorStop(0, `${team.accent}66`);
      drvGrad.addColorStop(1, "#0c0c10");
      ctx.fillStyle = drvGrad;
      ctx.fillRect(dRect.x, dRect.y, dRect.w, dRect.h);
      ctx.beginPath();
      ctx.rect(dRect.x, dRect.y, dRect.w, dRect.h);
      ctx.clip();
      drawCoverImage(ctx, driverImg, dRect.x, dRect.y, dRect.w, dRect.h, true);
      ctx.restore();
      ctx.strokeStyle = "rgba(255,255,255,0.22)";
      ctx.lineWidth = 2;
      ctx.strokeRect(dRect.x, dRect.y, dRect.w, dRect.h);
    }

    if (state.showCar && carImg) {
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.75)";
      ctx.shadowBlur = 38;
      ctx.fillStyle = "#0e0e12";
      ctx.fillRect(cRect.x, cRect.y, cRect.w, cRect.h);
      ctx.beginPath();
      ctx.rect(cRect.x, cRect.y, cRect.w, cRect.h);
      ctx.clip();
      drawCoverImage(ctx, carImg, cRect.x, cRect.y, cRect.w, cRect.h, false);
      ctx.restore();
      ctx.strokeStyle = "rgba(255,255,255,0.28)";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(cRect.x, cRect.y, cRect.w, cRect.h);

      // Car tag
      const tagLabel = state.mode === "custom" && state.custom.uploadedCarUrl
        ? "CUSTOM UPLOAD · BESPOKE SPEC"
        : `${team.chassis} · ${team.powerUnit}`;
      ctx.fillStyle = "rgba(8,8,8,0.88)";
      ctx.fillRect(cRect.x + 18, cRect.y + cRect.h - 54, 380, 36);
      ctx.fillStyle = team.accent;
      ctx.fillRect(cRect.x + 18, cRect.y + cRect.h - 54, 7, 36);
      ctx.fillStyle = "#ffffff";
      ctx.font = "700 20px 'JetBrains Mono', monospace";
      ctx.fillText(tagLabel, cRect.x + 36, cRect.y + cRect.h - 29);
    }

    // Poster footer
    ctx.strokeStyle = "rgba(255,255,255,0.25)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pad, H - 178);
    ctx.lineTo(W - pad, H - 178);
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.font = "700 68px 'Chakra Petch', sans-serif";
    ctx.fillText(driver.name.toUpperCase(), pad, H - 102);

    ctx.fillStyle = "rgba(255,255,255,0.76)";
    ctx.font = "700 23px 'JetBrains Mono', monospace";
    ctx.fillText((state.tagline.trim() || "FORMULA 1 STUDIO EDITION").toUpperCase(), pad, H - 62);

    ctx.save();
    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(255,255,255,0.72)";
    ctx.font = "700 20px 'JetBrains Mono', monospace";
    ctx.fillText(team.base, W - pad, H - 106);
    ctx.fillText(computePosterCode(), W - pad, H - 72);
    ctx.restore();

    canvas.toBlob(blob => {
      if (!blob) {
        status.textContent = "PNG export unavailable in this browser; try Print / Save PDF.";
        btn.disabled = false;
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `f1-poster-${team.id}-${driver.id}.png`;
      a.click();
      URL.revokeObjectURL(url);
      status.textContent = `Downloaded ${a.download} (${W}×${H}px).`;
      btn.disabled = false;
    }, "image/png");
  }

  // Mode toggle event bindings
  $("mode-official-btn").addEventListener("click", () => setMode("official"));
  $("mode-custom-btn").addEventListener("click", () => setMode("custom"));
  $("side-mode-official").addEventListener("click", () => setMode("official"));
  $("side-mode-custom").addEventListener("click", () => setMode("custom"));

  // Custom dummy car preset bindings
  function selectDummyCar(key) {
    state.custom.dummyKey = key;
    state.custom.uploadedCarUrl = null;
    $("dummy-red-btn").classList.toggle("active", key === "red");
    $("dummy-turquoise-btn").classList.toggle("active", key === "turquoise");
    const dummy = DUMMY_CARS[key];
    if (dummy) {
      state.custom.accent = dummy.accent;
      $("custom-accent-input").value = dummy.accent;
      $("custom-accent-hex").textContent = dummy.accent.toUpperCase();
    }
    renderPoster();
  }

  $("dummy-red-btn").addEventListener("click", () => selectDummyCar("red"));
  $("dummy-turquoise-btn").addEventListener("click", () => selectDummyCar("turquoise"));

  function readFileAsDataURL(file, callback) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = e => callback(e.target.result);
    reader.readAsDataURL(file);
  }

  $("custom-car-upload").addEventListener("change", e => {
    const file = e.target.files && e.target.files[0];
    readFileAsDataURL(file, dataUrl => {
      state.custom.uploadedCarUrl = dataUrl;
      $("dummy-red-btn").classList.remove("active");
      $("dummy-turquoise-btn").classList.remove("active");
      renderPoster();
    });
  });

  $("clear-car-upload-btn").addEventListener("click", () => {
    $("custom-car-upload").value = "";
    selectDummyCar(state.custom.dummyKey || "red");
  });

  $("custom-driver-upload").addEventListener("change", e => {
    const file = e.target.files && e.target.files[0];
    readFileAsDataURL(file, dataUrl => {
      state.custom.uploadedDriverUrl = dataUrl;
      renderPoster();
    });
  });

  $("custom-logo-upload").addEventListener("change", e => {
    const file = e.target.files && e.target.files[0];
    readFileAsDataURL(file, dataUrl => {
      state.custom.uploadedLogoUrl = dataUrl;
      renderPoster();
    });
  });

  $("custom-driver-input").addEventListener("input", e => {
    state.custom.driverName = e.target.value;
    renderPoster();
  });

  $("custom-number-input").addEventListener("input", e => {
    state.custom.driverNumber = e.target.value;
    renderPoster();
  });

  $("custom-team-input").addEventListener("input", e => {
    state.custom.teamLabel = e.target.value;
    renderPoster();
  });

  $("custom-accent-input").addEventListener("input", e => {
    state.custom.accent = e.target.value;
    $("custom-accent-hex").textContent = e.target.value.toUpperCase();
    renderPoster();
  });

  // Shared studio event bindings
  $("layout-select").addEventListener("change", e => { state.layout = e.target.value; renderPoster(); });
  $("ratio-select").addEventListener("change", e => { state.ratio = e.target.value; renderPoster(); });
  $("tagline-input").addEventListener("input", e => { state.tagline = e.target.value; renderPoster(); });

  [
    ["toggle-logo", "showLogo"],
    ["toggle-driver", "showDriver"],
    ["toggle-car", "showCar"]
  ].forEach(([id, key]) => {
    $(id).addEventListener("click", () => {
      state[key] = !state[key];
      $(id).classList.toggle("active", state[key]);
      renderPoster();
    });
  });

  $("randomize-btn").addEventListener("click", () => {
    const bg = data.backgrounds[Math.floor(Math.random() * data.backgrounds.length)];
    const layouts = ["editorial", "split", "hero-car"];
    state.bgId = bg.id;
    state.layout = layouts[Math.floor(Math.random() * layouts.length)];
    $("layout-select").value = state.layout;

    if (state.mode === "custom") {
      const dummyKeys = Object.keys(DUMMY_CARS);
      const pick = dummyKeys[Math.floor(Math.random() * dummyKeys.length)];
      selectDummyCar(pick);
      renderBackgroundButtons();
      return;
    }

    const team = data.teams[Math.floor(Math.random() * data.teams.length)];
    const driver = team.drivers[Math.floor(Math.random() * team.drivers.length)];
    state.teamId = team.id;
    state.driverId = driver.id;
    renderAll();
  });

  $("download-poster-btn").addEventListener("click", exportPosterPNG);
  $("print-poster-btn").addEventListener("click", () => window.print());

  // QR Access controls
  const currentUrl = window.location.href;
  $("qr-url-input").value = currentUrl;
  renderQR(currentUrl);

  $("qr-url-input").addEventListener("input", e => {
    const val = e.target.value.trim() || window.location.href;
    renderQR(val);
  });

  $("copy-qr-link-btn").addEventListener("click", async () => {
    const val = $("qr-url-input").value.trim() || window.location.href;
    try {
      await navigator.clipboard.writeText(val);
      $("copy-qr-link-btn").textContent = "COPIED ✓";
      setTimeout(() => { $("copy-qr-link-btn").textContent = "COPY URL"; }, 1600);
    } catch (_) {}
  });

  $("dismiss-qr-btn").addEventListener("click", () => {
    $("qr-start-banner").hidden = true;
  });
  $("open-qr-modal-btn").addEventListener("click", () => {
    $("qr-start-banner").hidden = false;
    $("qr-modal-backdrop").hidden = false;
  });
  $("close-qr-modal-btn").addEventListener("click", () => {
    $("qr-modal-backdrop").hidden = true;
  });
  $("qr-modal-backdrop").addEventListener("click", e => {
    if (e.target === $("qr-modal-backdrop")) $("qr-modal-backdrop").hidden = true;
  });

  renderAll();
  renderSources();
  setMode(state.mode);
})();
