(() => {
  const canvas = document.getElementById("circuit-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const $ = id => document.getElementById(id);

  // BGS NPS F1 Circuit normalized control points (clockwise/anti-clockwise visual fidelity)
  // Start/Finish at bottom center -> Turn 1 hairpin -> Koval straight -> Sphere loop -> Sands -> BGS NPS F1 Strip -> Turn 14 chicane
  const CONTROL_POINTS = [
    [0.44, 0.80], // Start/Finish straight entry
    [0.64, 0.80], // Start/Finish line -> Turn 1 braking
    [0.72, 0.78], // Turn 1 apex
    [0.68, 0.68], // Turn 2-3 sweep
    [0.78, 0.65], // Turn 4 exit onto Koval Lane
    [0.84, 0.56], // Koval Lane straight
    [0.85, 0.41], // Braking for Sphere Turn 5
    [0.89, 0.30], // Sphere outer sweep (T6)
    [0.82, 0.19], // Sphere north (T7)
    [0.71, 0.23], // Sphere exit (T8-9)
    [0.63, 0.32], // Sands Avenue (T10)
    [0.49, 0.25], // Sands kink (T11)
    [0.32, 0.19], // Turn 12 onto BGS NPS F1 Blvd (The Strip)
    [0.24, 0.28], // Strip entry DRS
    [0.19, 0.47], // Strip mid (340+ km/h)
    [0.14, 0.66], // Strip end braking zone
    [0.11, 0.79], // Turn 14 hairpin
    [0.20, 0.83], // Turn 15-16 chicane
    [0.31, 0.79]  // Turn 17 onto main straight
  ];

  const LANDMARKS = [
    { name: "T1 HAIRPIN", x: 0.74, y: 0.83 },
    { name: "KOVAL DRS", x: 0.89, y: 0.50 },
    { name: "THE SPHERE", x: 0.79, y: 0.30, isSphere: true },
    { name: "BGS NPS F1 STRIP (DRS)", x: 0.29, y: 0.46 },
    { name: "T14 CHICANE", x: 0.13, y: 0.88 },
    { name: "START / FINISH", x: 0.52, y: 0.86 }
  ];

  const COMPOUNDS = {
    soft: { label: "SOFT C5", className: "tire-soft", baseMin: 91600, baseMax: 94100, color: "#dc143c" },
    medium: { label: "MEDIUM C4", className: "tire-medium", baseMin: 94300, baseMax: 97400, color: "#f59e0b" },
    hard: { label: "HARD C3", className: "tire-hard", baseMin: 97600, baseMax: 101200, color: "#e5e7eb" }
  };

  function catmullRom(p0, p1, p2, p3, t) {
    const t2 = t * t;
    const t3 = t2 * t;
    return [
      0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
      0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
    ];
  }

  function buildTrackSamples(stepsPerSeg = 32) {
    const pts = [];
    const n = CONTROL_POINTS.length;
    for (let i = 0; i < n; i++) {
      const p0 = CONTROL_POINTS[(i - 1 + n) % n];
      const p1 = CONTROL_POINTS[i];
      const p2 = CONTROL_POINTS[(i + 1) % n];
      const p3 = CONTROL_POINTS[(i + 2) % n];
      for (let s = 0; s < stepsPerSeg; s++) {
        pts.push(catmullRom(p0, p1, p2, p3, s / stepsPerSeg));
      }
    }
    // Compute arc lengths & curvature-based speed profile
    const total = pts.length;
    const cumLen = [0];
    for (let i = 1; i <= total; i++) {
      const a = pts[i - 1];
      const b = pts[i % total];
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      cumLen.push(cumLen[i - 1] + d);
    }
    const perimeter = cumLen[total];

    const samples = pts.map((pt, i) => {
      const prev = pts[(i - 4 + total) % total];
      const next = pts[(i + 4) % total];
      const v1x = pt[0] - prev[0];
      const v1y = pt[1] - prev[1];
      const v2x = next[0] - pt[0];
      const v2y = next[1] - pt[1];
      const angle1 = Math.atan2(v1y, v1x);
      const angle2 = Math.atan2(v2y, v2x);
      let diff = Math.abs(angle2 - angle1);
      if (diff > Math.PI) diff = 2 * Math.PI - diff;

      const u = cumLen[i] / perimeter;
      const drs = (u > 0.19 && u < 0.27) || (u > 0.65 && u < 0.83);
      // Speed factor: high on straights, low on sharp turns
      const cornerPenalty = Math.min(1, diff / 0.65);
      const rawSpeed = 344 - cornerPenalty * 238 + (drs ? 12 : 0);
      return {
        x: pt[0],
        y: pt[1],
        u,
        heading: Math.atan2(pts[(i + 1) % total][1] - pt[1], pts[(i + 1) % total][0] - pt[0]),
        drs,
        rawSpeed: Math.max(82, Math.min(352, rawSpeed))
      };
    });

    // Smooth rawSpeed forward & backward for realistic braking/acceleration
    for (let pass = 0; pass < 14; pass++) {
      for (let i = 0; i < total; i++) {
        const prev = samples[(i - 1 + total) % total].rawSpeed;
        const next = samples[(i + 1) % total].rawSpeed;
        samples[i].rawSpeed = samples[i].rawSpeed * 0.5 + (prev + next) * 0.25;
      }
    }

    // Build normalized time progression along samples proportional to 1 / speed
    const dtWeights = samples.map(s => 1 / s.rawSpeed);
    const cumTime = [0];
    for (let i = 0; i < total; i++) cumTime.push(cumTime[i] + dtWeights[i]);
    const totalWeight = cumTime[total];
    samples.forEach((s, i) => {
      s.tStart = cumTime[i] / totalWeight;
      s.tEnd = cumTime[i + 1] / totalWeight;
    });

    return samples;
  }

  const TRACK = buildTrackSamples(34);
  const STORAGE_KEY = "f1-bgs-nps-lap-history";

  let state = {
    running: false,
    awaitingFinalGuess: false,
    lockedEarly: false,
    guessMs: 95000,
    actualLapMs: 94200,
    s1Ratio: 0.305,
    s2Ratio: 0.355,
    compoundKey: "soft",
    speedScale: 2,
    startPerfMs: 0,
    elapsedSimMs: 0,
    carSampleIdx: 0,
    trail: [],
    rafId: 0,
    score: 0,
    rounds: 0,
    bestDeltaMs: null,
    history: []
  };

  function loadHistory() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (saved && Array.isArray(saved.history)) {
        state.history = saved.history;
        state.score = Number(saved.score) || 0;
        state.rounds = Number(saved.rounds) || saved.history.length;
        state.bestDeltaMs = saved.bestDeltaMs != null ? Number(saved.bestDeltaMs) : null;
      }
    } catch (_) {}
  }

  function saveHistory() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        history: state.history.slice(0, 20),
        score: state.score,
        rounds: state.rounds,
        bestDeltaMs: state.bestDeltaMs
      }));
    } catch (_) {}
  }

  function fmtTime(ms) {
    ms = Math.max(0, Math.round(ms));
    const min = Math.floor(ms / 60000);
    const sec = Math.floor(ms / 1000) % 60;
    const mil = ms % 1000;
    return `${String(min).padStart(2, "0")}:${String(sec).padStart(2, "0")}.${String(mil).padStart(3, "0")}`;
  }

  function syncGuessUI(ms) {
    state.guessMs = Math.max(88000, Math.min(105000, Math.round(ms)));
    $("guess-display").textContent = fmtTime(state.guessMs);
    $("guess-slider").value = String(state.guessMs);
    $("input-min").value = String(Math.floor(state.guessMs / 60000));
    $("input-sec").value = String(Math.floor(state.guessMs / 1000) % 60);
    $("input-ms").value = String(state.guessMs % 1000);
  }

  function updateManualFromInputs() {
    const m = Math.max(1, Math.min(2, Number($("input-min").value) || 1));
    const s = Math.max(0, Math.min(59, Number($("input-sec").value) || 0));
    const ms = Math.max(0, Math.min(999, Number($("input-ms").value) || 0));
    syncGuessUI(m * 60000 + s * 1000 + ms);
  }

  function updateScoreStrip() {
    $("stat-best-delta").textContent = state.bestDeltaMs == null ? "—" : `±${(state.bestDeltaMs / 1000).toFixed(3)}s`;
    $("stat-score").textContent = state.score.toLocaleString();
    $("stat-rounds").textContent = String(state.rounds);
  }

  function renderHistoryTable() {
    const tbody = $("history-body");
    if (!state.history.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="empty-cell">Complete a flying lap around BGS NPS F1 to record your first prediction.</td></tr>';
      return;
    }
    tbody.innerHTML = "";
    state.history.forEach((item, idx) => {
      const tr = document.createElement("tr");
      const cells = [
        String(state.history.length - idx).padStart(2, "0"),
        item.compound,
        fmtTime(item.actualMs),
        fmtTime(item.guessMs),
        `${item.signedDelta >= 0 ? "+" : "-"}${(Math.abs(item.signedDelta) / 1000).toFixed(3)} s`,
        item.grade,
        `+${item.points}`
      ];
      cells.forEach(txt => {
        const td = document.createElement("td");
        td.textContent = txt;
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
  }

  function getSampleAtTimeRatio(t) {
    const clamped = Math.max(0, Math.min(0.99999, t));
    let lo = 0;
    let hi = TRACK.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const s = TRACK[mid];
      if (clamped < s.tStart) hi = mid - 1;
      else if (clamped > s.tEnd) lo = mid + 1;
      else return { sample: s, index: mid };
    }
    return { sample: TRACK[TRACK.length - 1], index: TRACK.length - 1 };
  }

  function drawScene(tProgress = 0, speedKmh = 0, drsActive = false) {
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    // Subtle BGS NPS F1 night grid
    ctx.strokeStyle = "rgba(255,255,255,0.035)";
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 48) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 0; y < H; y += 48) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }

    // BGS NPS F1 ambient glow
    const stripGlow = ctx.createRadialGradient(W * 0.24, H * 0.47, 10, W * 0.24, H * 0.47, 210);
    stripGlow.addColorStop(0, "rgba(220, 20, 60, 0.14)");
    stripGlow.addColorStop(1, "rgba(220, 20, 60, 0)");
    ctx.fillStyle = stripGlow;
    ctx.fillRect(0, 0, W, H);

    // MSG Sphere landmark animation inside Turn 5-9 loop
    const sphereX = W * 0.79;
    const sphereY = H * 0.30;
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.004);
    const spGrad = ctx.createRadialGradient(sphereX, sphereY, 4, sphereX, sphereY, 34);
    spGrad.addColorStop(0, `rgba(34, 211, 238, ${0.42 + pulse * 0.22})`);
    spGrad.addColorStop(0.6, `rgba(220, 20, 60, ${0.28 + pulse * 0.18})`);
    spGrad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = spGrad;
    ctx.beginPath();
    ctx.arc(sphereX, sphereY, 34, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(34, 211, 238, 0.55)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(sphereX, sphereY, 15, 0, Math.PI * 2);
    ctx.stroke();

    // Outer track curb / glow
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    TRACK.forEach((p, idx) => {
      const px = p.x * W;
      const py = p.y * H;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.strokeStyle = "rgba(220, 20, 60, 0.25)";
    ctx.lineWidth = 28;
    ctx.stroke();

    // Asphalt surface
    ctx.strokeStyle = "#202229";
    ctx.lineWidth = 18;
    ctx.stroke();

    // Center racing line
    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Highlight DRS Zones
    ctx.lineWidth = 5;
    ctx.strokeStyle = "rgba(33, 214, 107, 0.5)";
    let drawingDrs = false;
    for (let i = 0; i < TRACK.length; i++) {
      const p = TRACK[i];
      if (p.drs && !drawingDrs) {
        ctx.beginPath();
        ctx.moveTo(p.x * W, p.y * H);
        drawingDrs = true;
      } else if (p.drs && drawingDrs) {
        ctx.lineTo(p.x * W, p.y * H);
      } else if (!p.drs && drawingDrs) {
        ctx.stroke();
        drawingDrs = false;
      }
    }
    if (drawingDrs) ctx.stroke();

    // Start/Finish Chequered Line at TRACK[0]
    const sf = TRACK[0];
    ctx.save();
    ctx.translate(sf.x * W, sf.y * H);
    ctx.rotate(sf.heading);
    for (let r = -2; r <= 2; r++) {
      for (let c = 0; c < 2; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? "#ffffff" : "#111111";
        ctx.fillRect(c * 5 - 5, r * 4 - 2, 5, 4);
      }
    }
    ctx.restore();

    // Sector dividers
    [state.s1Ratio, state.s1Ratio + state.s2Ratio].forEach((ratio, idx) => {
      const { sample } = getSampleAtTimeRatio(ratio);
      ctx.save();
      ctx.translate(sample.x * W, sample.y * H);
      ctx.fillStyle = idx === 0 ? "#22d3ee" : "#f59e0b";
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = "700 10px 'JetBrains Mono', monospace";
      ctx.fillText(idx === 0 ? "S1/S2" : "S2/S3", 8, -8);
      ctx.restore();
    });

    // Landmark labels
    ctx.font = "700 11px 'Chakra Petch', sans-serif";
    ctx.textAlign = "center";
    LANDMARKS.forEach(lm => {
      ctx.fillStyle = lm.isSphere ? "#67e8f9" : "rgba(255,255,255,0.62)";
      ctx.fillText(lm.name, lm.x * W, lm.y * H);
    });

    // Car trail
    if (state.trail.length > 1) {
      for (let i = 1; i < state.trail.length; i++) {
        const alpha = i / state.trail.length;
        ctx.strokeStyle = `rgba(220, 20, 60, ${alpha * 0.65})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(state.trail[i - 1].x * W, state.trail[i - 1].y * H);
        ctx.lineTo(state.trail[i].x * W, state.trail[i].y * H);
        ctx.stroke();
      }
    }

    // Draw 2D F1 Car
    const { sample } = getSampleAtTimeRatio(tProgress);
    ctx.save();
    ctx.translate(sample.x * W, sample.y * H);
    ctx.rotate(sample.heading);

    // Glow
    ctx.shadowColor = drsActive ? "#21d66b" : "#dc143c";
    ctx.shadowBlur = 16;

    // Rear wing
    ctx.fillStyle = "#111";
    ctx.fillRect(-13, -6, 3, 12);
    // Body / sidepods
    ctx.fillStyle = COMPOUNDS[state.compoundKey].color;
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(2, -4.5);
    ctx.lineTo(-10, -4.5);
    ctx.lineTo(-10, 4.5);
    ctx.lineTo(2, 4.5);
    ctx.closePath();
    ctx.fill();
    // Front wing
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(11, -6.5, 3, 13);
    // Tires
    ctx.fillStyle = "#080808";
    ctx.fillRect(5, -7, 4, 2.5);
    ctx.fillRect(5, 4.5, 4, 2.5);
    ctx.fillRect(-9, -7, 4.5, 2.5);
    ctx.fillRect(-9, 4.5, 4.5, 2.5);
    ctx.restore();

    // Top-left live mini telemetry watermark on canvas
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.font = "700 12px 'JetBrains Mono', monospace";
    ctx.textAlign = "left";
    ctx.fillText(`BGS NPS F1 NIGHT TELEMETRY · ${Math.round(speedKmh)} KM/H`, 18, 26);
  }

  function pickCompound() {
    const sel = $("compound-select").value;
    if (sel !== "random") return sel;
    const keys = Object.keys(COMPOUNDS);
    return keys[Math.floor(Math.random() * keys.length)];
  }

  function startFlyingLap() {
    cancelAnimationFrame(state.rafId);
    state.compoundKey = pickCompound();
    state.speedScale = Number($("pace-select").value) || 2;
    const comp = COMPOUNDS[state.compoundKey];
    state.actualLapMs = Math.round(comp.baseMin + Math.random() * (comp.baseMax - comp.baseMin));
    state.s1Ratio = 0.295 + Math.random() * 0.02;
    state.s2Ratio = 0.35 + Math.random() * 0.02;
    state.running = true;
    state.awaitingFinalGuess = false;
    state.lockedEarly = false;
    state.trail = [];
    state.startPerfMs = performance.now();

    const badge = $("compound-badge");
    badge.textContent = comp.label;
    badge.className = `tag ${comp.className}`;

    $("result-card").hidden = true;
    $("start-lap-btn").disabled = true;
    $("lock-guess-btn").disabled = false;
    $("lock-guess-btn").textContent = "LOCK PREDICTION (+150 LIVE BONUS)";
    $("track-status").textContent = `FLYING LAP (${state.speedScale}× SIM)`;
    $("hud-clock").classList.remove("encrypted");
    $("status-banner").textContent = "Car is on a flying lap! Sector 1 is live — Sectors 2 & 3 will encrypt so you judge from track speed.";

    ["sec-box-1", "sec-box-2", "sec-box-3"].forEach(id => $(id).classList.remove("active", "done"));
    $("sec-1-val").textContent = "TIMING…";
    $("sec-2-val").textContent = "—";
    $("sec-3-val").textContent = "—";

    tick();
  }

  function evaluateGuess(liveBonus) {
    state.running = false;
    state.awaitingFinalGuess = false;
    cancelAnimationFrame(state.rafId);

    const actual = state.actualLapMs;
    const guess = state.guessMs;
    const signedDelta = guess - actual;
    const absDelta = Math.abs(signedDelta);

    let grade = "OUT OF Q1";
    if (absDelta <= 250) grade = "POLE POSITION";
    else if (absDelta <= 650) grade = "FRONT ROW";
    else if (absDelta <= 1250) grade = "PODIUM PACE";
    else if (absDelta <= 2500) grade = "POINTS FINISH";

    const accuracyPts = Math.max(50, Math.round(1000 - absDelta * 0.28));
    const totalPts = accuracyPts + (liveBonus ? 150 : 0);

    state.score += totalPts;
    state.rounds += 1;
    if (state.bestDeltaMs == null || absDelta < state.bestDeltaMs) state.bestDeltaMs = absDelta;

    const s1Ms = Math.round(actual * state.s1Ratio);
    const s2Ms = Math.round(actual * state.s2Ratio);
    const s3Ms = actual - s1Ms - s2Ms;
    $("sec-1-val").textContent = `${(s1Ms / 1000).toFixed(3)}s`;
    $("sec-2-val").textContent = `${(s2Ms / 1000).toFixed(3)}s`;
    $("sec-3-val").textContent = `${(s3Ms / 1000).toFixed(3)}s`;
    ["sec-box-1", "sec-box-2", "sec-box-3"].forEach(id => {
      $(id).classList.remove("active");
      $(id).classList.add("done");
    });

    $("hud-clock").classList.remove("encrypted");
    $("hud-clock").textContent = fmtTime(actual);
    $("track-status").textContent = "CHEQUERED FLAG";
    $("start-lap-btn").disabled = false;
    $("start-lap-btn").innerHTML = 'NEXT FLYING LAP <span aria-hidden="true">→</span>';
    $("lock-guess-btn").disabled = true;

    $("result-summary").textContent = liveBonus ? "Locked live before chequered flag (+150 bonus)" : "Chequered flag prediction submitted";
    $("result-grade").textContent = grade;
    $("res-actual").textContent = fmtTime(actual);
    $("res-guess").textContent = fmtTime(guess);
    $("res-delta").textContent = `${signedDelta >= 0 ? "+" : "-"}${(absDelta / 1000).toFixed(3)} s`;
    $("res-points").textContent = `+${totalPts} PTS`;
    $("result-card").hidden = false;

    state.history.unshift({
      compound: COMPOUNDS[state.compoundKey].label,
      actualMs: actual,
      guessMs: guess,
      signedDelta,
      grade,
      points: totalPts
    });
    saveHistory();
    updateScoreStrip();
    renderHistoryTable();
    $("status-banner").textContent = `Official lap time: ${fmtTime(actual)} — you were ${absDelta === 0 ? "SPOT ON!" : `${(absDelta / 1000).toFixed(3)}s off.`}`;
  }

  function tick() {
    if (!state.running) return;
    const realElapsed = performance.now() - state.startPerfMs;
    const simElapsed = realElapsed * state.speedScale;
    const progress = Math.min(1, simElapsed / state.actualLapMs);
    const { sample } = getSampleAtTimeRatio(progress);

    // Adjust displayed speed slightly based on compound pace
    const paceBoost = state.compoundKey === "soft" ? 6 : state.compoundKey === "medium" ? 0 : -6;
    const speedKmh = sample.rawSpeed + paceBoost;
    const gear = Math.max(1, Math.min(8, Math.ceil((speedKmh - 55) / 36)));

    state.trail.push({ x: sample.x, y: sample.y });
    if (state.trail.length > 42) state.trail.shift();

    $("hud-speed").textContent = `${Math.round(speedKmh)} KM/H · G${gear}`;
    $("hud-progress").textContent = `${(progress * 100).toFixed(1)}%`;

    const drsBadge = $("drs-badge");
    drsBadge.textContent = sample.drs ? "DRS OPEN" : "DRS CLOSED";
    drsBadge.className = sample.drs ? "tag drs-on" : "tag";

    const s1End = state.s1Ratio;
    const s2End = state.s1Ratio + state.s2Ratio;

    if (progress < s1End) {
      $("hud-sector").textContent = "SECTOR 1";
      $("hud-clock").textContent = fmtTime(simElapsed);
      $("sec-box-1").classList.add("active");
    } else if (progress < s2End) {
      $("hud-sector").textContent = "SECTOR 2";
      $("sec-box-1").classList.remove("active");
      $("sec-box-1").classList.add("done");
      $("sec-1-val").textContent = `${((state.actualLapMs * s1End) / 1000).toFixed(3)}s`;
      $("sec-box-2").classList.add("active");
      $("sec-2-val").textContent = "ENCRYPTED";
      $("hud-clock").textContent = "??:??.???";
      $("hud-clock").classList.add("encrypted");
    } else {
      $("hud-sector").textContent = "SECTOR 3";
      $("sec-box-2").classList.remove("active");
      $("sec-box-2").classList.add("done");
      $("sec-2-val").textContent = "HIDDEN";
      $("sec-box-3").classList.add("active");
      $("sec-3-val").textContent = "ENCRYPTED";
      $("hud-clock").textContent = "??:??.???";
      $("hud-clock").classList.add("encrypted");
    }

    drawScene(progress, speedKmh, sample.drs);

    if (progress >= 1) {
      state.running = false;
      $("hud-sector").textContent = "FINISH";
      $("hud-progress").textContent = "100.0%";
      if (state.lockedEarly) {
        evaluateGuess(true);
      } else {
        state.awaitingFinalGuess = true;
        $("track-status").textContent = "AWAITING PREDICTION";
        $("lock-guess-btn").textContent = "SUBMIT FINAL PREDICTION";
        $("status-banner").textContent = "Chequered flag! Dial in your final lap time estimate and click SUBMIT FINAL PREDICTION.";
      }
      return;
    }

    state.rafId = requestAnimationFrame(tick);
  }

  $("guess-slider").addEventListener("input", e => syncGuessUI(Number(e.target.value)));
  document.querySelectorAll(".nudge-btn").forEach(btn => {
    btn.addEventListener("click", () => syncGuessUI(state.guessMs + Number(btn.dataset.delta)));
  });
  ["input-min", "input-sec", "input-ms"].forEach(id => {
    $(id).addEventListener("change", updateManualFromInputs);
  });

  $("start-lap-btn").addEventListener("click", startFlyingLap);
  $("lock-guess-btn").addEventListener("click", () => {
    if (state.running) {
      state.lockedEarly = true;
      $("lock-guess-btn").disabled = true;
      $("lock-guess-btn").textContent = `LOCKED: ${fmtTime(state.guessMs)} (+150 BONUS)`;
      $("status-banner").textContent = `Prediction locked at ${fmtTime(state.guessMs)}! Watch the car cross the line to reveal official time.`;
    } else if (state.awaitingFinalGuess) {
      evaluateGuess(false);
    }
  });

  $("clear-history-btn").addEventListener("click", () => {
    state.history = [];
    state.score = 0;
    state.rounds = 0;
    state.bestDeltaMs = null;
    saveHistory();
    updateScoreStrip();
    renderHistoryTable();
  });

  loadHistory();
  updateScoreStrip();
  renderHistoryTable();
  syncGuessUI(95000);
  drawScene(0, 0, false);
})();
