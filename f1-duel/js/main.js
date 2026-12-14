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

  form.addEventListener("submit", event => {
    event.preventDefault();
    if (running) return;
    const p1 = document.getElementById("player1").value.trim();
    const p2 = document.getElementById("player2").value.trim();
    const rawLaps = document.getElementById("lap-count").value.trim();
    const totalLaps = Number(rawLaps);
    if (!p1 || !p2) { error.textContent = "Enter both driver names to join the grid."; return; }
    if (p1.toLocaleLowerCase() === p2.toLocaleLowerCase()) { error.textContent = "Drivers must have different names."; return; }
    if (!rawLaps || !Number.isInteger(totalLaps) || totalLaps < 1 || totalLaps > 999) {
      error.textContent = "Enter a valid number of laps (1–999).";
      return;
    }
    error.textContent = "";
    running = true;
    sessionStorage.setItem("f1-duel-active", JSON.stringify({
      player1: p1,
      player2: p2,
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
      if (!window.F1Sound || !window.F1Sound.isMuted()) {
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
  });
})();