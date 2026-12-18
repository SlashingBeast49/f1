(() => {
  const form = document.getElementById("setup-form");
  if (!form) return;
  const error = document.getElementById("setup-error");
  const card = document.querySelector(".setup-card");
  const sequence = document.getElementById("start-sequence");
  const lights = [...document.querySelectorAll(".light")];
  const status = document.getElementById("sequence-status");
  const banner = document.getElementById("start-banner");
  const startAudio = window.F1Sound
    ? window.F1Sound.create("../sounds/start%20sound%20new.mp3.mpeg", { volume: 0.9 })
    : null;

  const LIGHT_CUES = [0.45, 1.95, 3.30, 4.55, 6.05];
  const LIGHTS_OUT_CUE = 7.65;
  const LAUNCH_DELAY_SEC = 1.55;

  let running = false;
  let lightsOutTriggered = false;

  if (window.F1Sound) {
    window.F1Sound.initToggleButtons(() => {
      if (running && startAudio && !startAudio.ended) {
        startAudio.play().catch(() => {});
      }
    });
  }

  const lapInput = document.getElementById("lap-count");
  const lapPresets = [...document.querySelectorAll("[data-laps]")];
  const modeButtons = [...document.querySelectorAll(".mode-btn[data-mode]")];
  const p1Label = document.getElementById("p1-label");
  const p2Group = document.getElementById("p2-field-group");
  const p2Input = document.getElementById("player2");
  const setupHeading = document.getElementById("setup-heading");
  const heroSubtitle = document.getElementById("hero-subtitle");
  const heroDescription = document.getElementById("hero-description");
  const lapDistanceLabel = document.getElementById("lap-distance-label");
  const startBtn = document.getElementById("start-race-btn");
  const sequenceHeading = sequence ? sequence.querySelector("h2") : null;

  let sessionMode = "duel";

  function applyMode(mode) {
    sessionMode = mode === "timelap" ? "timelap" : "duel";
    const isTimeLap = sessionMode === "timelap";
    modeButtons.forEach((btn) => {
      const active = btn.dataset.mode === sessionMode;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    });
    if (p2Group) p2Group.hidden = isTimeLap;
    if (p2Input) p2Input.required = !isTimeLap;
    if (p1Label) {
      p1Label.innerHTML = isTimeLap
        ? 'DRIVER <span>SINGLE CAR · KEY [F] / [SPACE]</span>'
        : 'PLAYER 1 <span>RED GARAGE · KEY [F]</span>';
    }
    if (setupHeading) {
      setupHeading.textContent = isTimeLap ? "Solo time lap setup" : "Who's on the grid?";
    }
    if (heroSubtitle) {
      heroSubtitle.textContent = isTimeLap ? "SINGLE-CAR TIME LAP" : "HEAD-TO-HEAD RACING";
    }
    if (heroDescription) {
      heroDescription.innerHTML = isTimeLap
        ? "One car. Pure pace. Beat your best.<br>Set your lap count and chase the fastest split."
        : "Two drivers. Custom laps. One winner.<br>Set your grid and settle it on the stopwatch.";
    }
    if (lapDistanceLabel) {
      lapDistanceLabel.textContent = isTimeLap ? "TIME LAP RUN" : "RACE DISTANCE";
    }
    if (startBtn) {
      startBtn.innerHTML = isTimeLap
        ? 'START TIME LAP <span aria-hidden="true">→</span>'
        : 'START RACE <span aria-hidden="true">→</span>';
    }
    if (sequenceHeading) {
      sequenceHeading.textContent = isTimeLap ? "Get ready, driver." : "Get ready, drivers.";
    }
    error.textContent = "";
  }

  modeButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      if (running) return;
      applyMode(btn.dataset.mode);
    });
  });

  function syncLapPresets() {
    if (!lapInput) return;
    const current = Number(lapInput.value.trim());
    lapPresets.forEach((btn) => {
      btn.classList.toggle("is-active", Number(btn.dataset.laps) === current);
    });
  }
  if (lapInput && lapPresets.length) {
    lapPresets.forEach((btn) => {
      btn.addEventListener("click", () => {
        lapInput.value = btn.dataset.laps;
        syncLapPresets();
      });
    });
    lapInput.addEventListener("input", syncLapPresets);
  }

  function beginLightsSequence(p1, p2, totalLaps, mode = "duel") {
    if (running) return;
    running = true;
    const cleanMode = mode === "timelap" ? "timelap" : "duel";
    sessionStorage.setItem("f1-duel-active", JSON.stringify({
      mode: cleanMode,
      player1: p1,
      player2: cleanMode === "timelap" ? "" : p2,
      totalLaps,
      p1Laps: [],
      p2Laps: [],
      createdAt: Date.now()
    }));
    card.hidden = true;
    sequence.hidden = false;
    status.textContent = "LIGHTS SEQUENCE INITIATED";

    if (startAudio) {
      startAudio.currentTime = 0;
      if (window.F1Sound) {
        window.F1Sound.playWithUnlock(startAudio, { canResume: () => running && !startAudio.ended });
      } else {
        startAudio.play().catch(() => {});
      }
    }

    let litCount = 0;
    let fallbackStartMs = performance.now();

    function step() {
      let elapsedSec;
      if (startAudio && !startAudio.paused && !startAudio.ended && startAudio.currentTime > 0) {
        elapsedSec = startAudio.currentTime;
        fallbackStartMs = performance.now() - elapsedSec * 1000;
      } else {
        elapsedSec = (performance.now() - fallbackStartMs) / 1000;
      }

      while (litCount < lights.length && elapsedSec >= LIGHT_CUES[litCount]) {
        lights[litCount].classList.add("on");
        litCount++;
        if (litCount === lights.length) {
          status.textContent = "HOLD YOUR LINE";
        }
      }

      if (!lightsOutTriggered && elapsedSec >= LIGHTS_OUT_CUE) {
        lightsOutTriggered = true;
        lights.forEach(light => light.classList.remove("on"));
        banner.hidden = false;
        status.textContent = "LIGHTS OUT — AND AWAY WE GO";
        // Epoch-based high-resolution timestamp survives the page navigation.
        const startEpochMs = performance.timeOrigin + performance.now();
        const active = JSON.parse(sessionStorage.getItem("f1-duel-active"));
        active.startEpochMs = startEpochMs;
        sessionStorage.setItem("f1-duel-active", JSON.stringify(active));
      }

      if (elapsedSec >= LIGHTS_OUT_CUE + LAUNCH_DELAY_SEC) {
        window.location.href = "index2.html";
        return;
      }

      requestAnimationFrame(step);
    }

    requestAnimationFrame(step);
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    if (running) return;
    const isTimeLap = sessionMode === "timelap";
    const p1 = document.getElementById("player1").value.trim();
    const p2 = isTimeLap ? "" : document.getElementById("player2").value.trim();
    const rawLaps = document.getElementById("lap-count").value.trim();
    const totalLaps = Number(rawLaps);
    if (isTimeLap) {
      if (!p1) { error.textContent = "Enter the driver name to start your time lap."; return; }
    } else {
      if (!p1 || !p2) { error.textContent = "Enter both driver names to join the grid."; return; }
      if (p1.toLocaleLowerCase() === p2.toLocaleLowerCase()) { error.textContent = "Drivers must have different names."; return; }
    }
    if (!rawLaps || !Number.isInteger(totalLaps) || totalLaps < 1 || totalLaps > 999) {
      error.textContent = "Enter a valid number of laps (1–999).";
      return;
    }
    error.textContent = "";
    beginLightsSequence(p1, p2, totalLaps, sessionMode);
  });

  // Update Waitlist button badge & support ?autostart=1 from waitlist.html
  const waitlistLink = document.getElementById("setup-waitlist-link");
  if (waitlistLink && window.F1Waitlist) {
    const queue = window.F1Waitlist.readQueue();
    if (queue.length) {
      waitlistLink.textContent = `GRID WAITLIST (${queue.length} QUEUED) ↗`;
    }
  }

  const params = new URLSearchParams(window.location.search);
  if (params.get("mode") === "timelap") {
    applyMode("timelap");
  }

  if (params.has("autostart")) {
    let queued = null;
    try {
      const key = window.F1Waitlist ? window.F1Waitlist.QUEUED_MATCH_KEY : "f1-duel-queued-match";
      queued = JSON.parse(sessionStorage.getItem(key) || "null");
      sessionStorage.removeItem(key);
    } catch (_) {}

    if (queued && queued.player1 && (queued.mode === "timelap" || queued.player2)) {
      const mode = queued.mode === "timelap" ? "timelap" : "duel";
      const laps = Math.max(1, Math.min(999, Number(queued.totalLaps) || 2));
      applyMode(mode);
      document.getElementById("player1").value = queued.player1;
      if (mode === "duel") {
        document.getElementById("player2").value = queued.player2;
      }
      if (lapInput) {
        lapInput.value = String(laps);
        syncLapPresets();
      }
      beginLightsSequence(String(queued.player1).trim(), mode === "timelap" ? "" : String(queued.player2).trim(), laps, mode);
    }
  }
})();