(() => {
  const MUTE_KEY = "f1-duel-sound-muted";
  const tracked = new Set();

  function isMuted() {
    try {
      return localStorage.getItem(MUTE_KEY) === "1";
    } catch (_) {
      return false;
    }
  }

  function setMuted(muted) {
    try {
      localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
    } catch (_) {}
    tracked.forEach((audio) => {
      audio.muted = muted;
      if (muted && !audio.paused) {
        audio.pause();
      }
    });
    updateToggleButtons();
  }

  function create(src, { loop = false, volume = 0.8 } = {}) {
    const audio = document.createElement("audio");
    audio.preload = "auto";
    audio.loop = loop;
    audio.volume = volume;
    audio.muted = isMuted();

    const source = document.createElement("source");
    source.src = src;
    source.type = "audio/mpeg";
    audio.appendChild(source);

    tracked.add(audio);
    return audio;
  }

  function playWithUnlock(audio, { canResume = () => true } = {}) {
    if (!audio || isMuted() || !canResume()) return;

    const cleanupUnlock = () => {
      document.removeEventListener("pointerdown", tryResume, true);
      document.removeEventListener("keydown", tryResume, true);
    };

    const tryResume = () => {
      if (isMuted() || !canResume()) {
        cleanupUnlock();
        return;
      }
      const attempt = audio.play();
      if (attempt && typeof attempt.then === "function") {
        attempt.then(cleanupUnlock).catch(() => {});
      } else {
        cleanupUnlock();
      }
    };

    const p = audio.play();
    if (p && typeof p.catch === "function") {
      p.catch(() => {
        document.addEventListener("pointerdown", tryResume, true);
        document.addEventListener("keydown", tryResume, true);
      });
    }
  }

  function updateToggleButtons() {
    const muted = isMuted();
    document.querySelectorAll("[data-sound-toggle]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(!muted));
      const icon = btn.querySelector("[data-sound-icon]");
      const label = btn.querySelector("[data-sound-label]");
      if (icon) icon.textContent = muted ? "🔇" : "🔊";
      if (label) label.textContent = muted ? "SOUND OFF" : "SOUND ON";
    });
  }

  function initToggleButtons(onUnmute) {
    updateToggleButtons();
    document.querySelectorAll("[data-sound-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextMuted = !isMuted();
        setMuted(nextMuted);
        if (!nextMuted && typeof onUnmute === "function") {
          onUnmute();
        }
      });
    });
  }

  window.F1Sound = {
    isMuted,
    setMuted,
    create,
    playWithUnlock,
    initToggleButtons
  };
})();
