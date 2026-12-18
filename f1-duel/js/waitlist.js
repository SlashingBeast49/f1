/* Shared queue storage & UI controller for F1 DUEL Waitlist */
(() => {
  const WAITLIST_KEY = "f1-duel-waitlist-v1";
  const QUEUED_MATCH_KEY = "f1-duel-queued-match";

  function readQueue() {
    try {
      const raw = JSON.parse(localStorage.getItem(WAITLIST_KEY) || "[]");
      return Array.isArray(raw) ? raw : [];
    } catch (_) {
      return [];
    }
  }

  function writeQueue(list) {
    try {
      localStorage.setItem(WAITLIST_KEY, JSON.stringify(list));
    } catch (_) {}
    return list;
  }

  function addEntry({ mode = "duel", player1, player2, totalLaps }) {
    const cleanMode = mode === "timelap" ? "timelap" : "duel";
    const p1 = String(player1 || "").trim().slice(0, 24);
    const p2 = cleanMode === "timelap" ? "" : String(player2 || "").trim().slice(0, 24);
    const laps = Number(totalLaps);
    if (cleanMode === "timelap") {
      if (!p1) throw new Error("Enter the driver name to queue a time lap run.");
    } else {
      if (!p1 || !p2) throw new Error("Enter both driver names to join the waitlist.");
      if (p1.toLocaleLowerCase() === p2.toLocaleLowerCase()) throw new Error("Drivers must have different names.");
    }
    if (!Number.isInteger(laps) || laps < 1 || laps > 999) throw new Error("Enter a valid number of laps (1–999).");

    const entry = {
      id: `wl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      mode: cleanMode,
      player1: p1,
      player2: p2,
      totalLaps: laps,
      addedAt: Date.now()
    };
    const list = readQueue();
    list.push(entry);
    writeQueue(list);
    return entry;
  }

  function removeEntry(id) {
    const next = readQueue().filter(item => item.id !== id);
    writeQueue(next);
    return next;
  }

  function moveToFront(id) {
    const list = readQueue();
    const idx = list.findIndex(item => item.id === id);
    if (idx <= 0) return list;
    const [picked] = list.splice(idx, 1);
    list.unshift(picked);
    writeQueue(list);
    return list;
  }

  function peekNext() {
    return readQueue()[0] || null;
  }

  function launchEntry(id) {
    const list = readQueue();
    const idx = id ? list.findIndex(item => item.id === id) : 0;
    if (idx < 0 || !list[idx]) return false;
    const [match] = list.splice(idx, 1);
    writeQueue(list);
    try {
      sessionStorage.setItem(QUEUED_MATCH_KEY, JSON.stringify(match));
    } catch (_) {
      return false;
    }
    if (window.F1Loader) {
      window.F1Loader.show("STAGING GRID", "LOADING STARTING TRAFFIC LIGHTS…");
    }
    window.location.href = "index.html?autostart=1";
    return true;
  }

  function clearQueue() {
    writeQueue([]);
  }

  window.F1Waitlist = {
    readQueue,
    addEntry,
    removeEntry,
    moveToFront,
    peekNext,
    launchEntry,
    clearQueue,
    QUEUED_MATCH_KEY
  };

  // Page controller for waitlist.html
  const form = document.getElementById("waitlist-form");
  if (!form) return;

  const $ = id => document.getElementById(id);
  const errorEl = $("waitlist-error");
  const listHost = $("waitlist-items");
  const countEl = $("waitlist-count");
  const nextBox = $("next-up-card");
  const lapInput = $("wl-laps");
  const lapPresets = [...document.querySelectorAll("[data-wl-laps]")];
  const wlModeButtons = [...document.querySelectorAll("[data-wl-mode]")];
  const wlP1Label = $("wl-p1-label");
  const wlP2Group = $("wl-p2-group");
  const wlP2Input = $("wl-p2");
  let wlMode = "duel";

  function applyWaitlistMode(mode) {
    wlMode = mode === "timelap" ? "timelap" : "duel";
    const isTimeLap = wlMode === "timelap";
    wlModeButtons.forEach(btn => {
      const active = btn.dataset.wlMode === wlMode;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    });
    if (wlP2Group) wlP2Group.hidden = isTimeLap;
    if (wlP2Input) wlP2Input.required = !isTimeLap;
    if (wlP1Label) {
      wlP1Label.innerHTML = isTimeLap
        ? 'DRIVER <span>SINGLE CAR · KEY [F] / [SPACE]</span>'
        : 'PLAYER 1 <span>RED GARAGE · KEY [F]</span>';
    }
    $("wl-p1").placeholder = isTimeLap ? "Enter driver name" : "Enter driver 1 name";
    errorEl.textContent = "";
  }

  wlModeButtons.forEach(btn => {
    btn.addEventListener("click", () => applyWaitlistMode(btn.dataset.wlMode));
  });

  function syncLapPresets() {
    const current = Number((lapInput.value || "").trim());
    lapPresets.forEach(btn => {
      btn.classList.toggle("is-active", Number(btn.dataset.wlLaps) === current);
    });
  }

  lapPresets.forEach(btn => {
    btn.addEventListener("click", () => {
      lapInput.value = btn.dataset.wlLaps;
      syncLapPresets();
    });
  });
  lapInput.addEventListener("input", syncLapPresets);

  const swapBtn = $("wl-swap-btn");
  if (swapBtn) {
    swapBtn.addEventListener("click", () => {
      const p1 = $("wl-p1").value;
      $("wl-p1").value = $("wl-p2").value;
      $("wl-p2").value = p1;
    });
  }

  function formatWaitTime(ts) {
    const d = new Date(ts);
    return Number.isNaN(d.getTime())
      ? ""
      : d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }

  function render() {
    const queue = readQueue();
    countEl.textContent = `${queue.length} MATCH${queue.length === 1 ? "" : "ES"} IN QUEUE`;

    // Render Next Up spotlight
    const next = queue[0];
    if (!next) {
      nextBox.innerHTML = `
        <div class="next-empty">
          <div class="section-kicker">GRID STATUS</div>
          <h3>No duels queued yet</h3>
          <p>Add two drivers below to stage the next starting lights showdown.</p>
        </div>
      `;
    } else {
      nextBox.innerHTML = "";
      const kicker = document.createElement("div");
      kicker.className = "section-kicker";
      kicker.textContent = "NEXT UP ON THE GRID · POLE POSITION";

      const matchup = document.createElement("div");
      matchup.className = "next-matchup";
      const p1Span = document.createElement("strong");
      p1Span.textContent = next.player1;
      if (next.mode === "timelap") {
        const tlSpan = document.createElement("span");
        tlSpan.className = "next-vs next-timelap";
        tlSpan.textContent = "TIME LAP";
        matchup.append(p1Span, tlSpan);
      } else {
        const vsSpan = document.createElement("span");
        vsSpan.className = "next-vs";
        vsSpan.textContent = "VS";
        const p2Span = document.createElement("strong");
        p2Span.textContent = next.player2;
        matchup.append(p1Span, vsSpan, p2Span);
      }

      const meta = document.createElement("p");
      meta.className = "next-meta";
      meta.textContent = `${next.totalLaps} ${next.totalLaps === 1 ? "LAP" : "LAPS"} · QUEUED AT ${formatWaitTime(next.addedAt)}`;

      const launchBtn = document.createElement("button");
      launchBtn.type = "button";
      launchBtn.className = "btn btn-primary next-launch-btn";
      launchBtn.innerHTML = 'START TRAFFIC LIGHTS &amp; RACE <span>→</span>';
      launchBtn.addEventListener("click", () => launchEntry(next.id));

      nextBox.append(kicker, matchup, meta, launchBtn);
    }

    // Render full queue
    listHost.innerHTML = "";
    if (!queue.length) {
      listHost.innerHTML = '<p class="empty-cell">The pit lane waitlist is empty. Add a matchup to queue the next race.</p>';
      return;
    }

    queue.forEach((item, index) => {
      const row = document.createElement("article");
      row.className = index === 0 ? "queue-card is-next" : "queue-card";

      const pos = document.createElement("div");
      pos.className = "queue-pos";
      pos.textContent = `P${index + 1}`;

      const info = document.createElement("div");
      info.className = "queue-info";
      const isTimeLap = item.mode === "timelap";
      const title = document.createElement("div");
      title.className = "queue-drivers";
      title.textContent = isTimeLap ? `${item.player1} · TIME LAP` : `${item.player1} vs ${item.player2}`;
      const sub = document.createElement("div");
      sub.className = "queue-meta";
      sub.textContent = `${item.totalLaps} ${item.totalLaps === 1 ? "LAP" : "LAPS"} · Added ${formatWaitTime(item.addedAt)}`;
      info.append(title, sub);

      const actions = document.createElement("div");
      actions.className = "queue-actions";

      const startBtn = document.createElement("button");
      startBtn.type = "button";
      startBtn.className = "btn btn-primary queue-btn";
      startBtn.textContent = "LIGHTS →";
      startBtn.title = isTimeLap ? "Launch this time lap run to the starting traffic lights" : "Launch this duel to the starting traffic lights";
      startBtn.addEventListener("click", () => launchEntry(item.id));
      actions.appendChild(startBtn);

      if (index > 0) {
        const upBtn = document.createElement("button");
        upBtn.type = "button";
        upBtn.className = "btn btn-secondary queue-btn";
        upBtn.textContent = "↑ NEXT";
        upBtn.title = "Move to front of waitlist";
        upBtn.addEventListener("click", () => {
          moveToFront(item.id);
          render();
        });
        actions.appendChild(upBtn);
      }

      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "btn btn-secondary queue-btn queue-remove";
      removeBtn.textContent = "✕";
      removeBtn.setAttribute("aria-label", isTimeLap ? `Remove ${item.player1} time lap` : `Remove ${item.player1} vs ${item.player2}`);
      removeBtn.addEventListener("click", () => {
        removeEntry(item.id);
        render();
      });
      actions.appendChild(removeBtn);

      row.append(pos, info, actions);
      listHost.appendChild(row);
    });
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    errorEl.textContent = "";
    try {
      addEntry({
        mode: wlMode,
        player1: $("wl-p1").value,
        player2: wlMode === "timelap" ? "" : $("wl-p2").value,
        totalLaps: $("wl-laps").value
      });
      $("wl-p1").value = "";
      $("wl-p2").value = "";
      $("wl-p1").focus();
      render();
    } catch (err) {
      errorEl.textContent = err.message || "Could not add to waitlist.";
    }
  });

  const clearBtn = $("clear-waitlist-btn");
  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      if (!readQueue().length) return;
      if (confirm("Clear all matchups from the grid waitlist?")) {
        clearQueue();
        render();
      }
    });
  }

  render();
})();
