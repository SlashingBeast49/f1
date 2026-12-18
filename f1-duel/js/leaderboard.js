(() => {
  const body = document.getElementById("standings-body");
  if (!body) return;
  const $ = id => document.getElementById(id);

  let localChampionship = { players: [], races: [] };
  let globalChampionship = { configured: false, players: [], races: [], error: null };
  let activeScope = "global";

  const victoryAudio = window.F1Sound
    ? window.F1Sound.create("../sounds/scratchonix-victory-chime-366449.mp3.mpeg", { loop: false, volume: 0.85 })
    : null;

  if (window.F1Sound) {
    window.F1Sound.initToggleButtons(() => {
      if (victoryAudio) {
        victoryAudio.currentTime = 0;
        window.F1Sound.playWithUnlock(victoryAudio);
      }
    });
    if (victoryAudio) {
      window.F1Sound.playWithUnlock(victoryAudio);
    }
  }

  const fmt = ms => ms == null ? "—" : `${String(Math.floor(ms / 60000)).padStart(2, "0")}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}.${String(Math.floor(ms % 1000)).padStart(3, "0")}`;
  const safeDate = value => {
    const d = new Date(value);
    return Number.isNaN(d.getTime())
      ? "Unknown date"
      : d.toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  };

  function getActiveData() {
    if (activeScope === "global" && globalChampionship.configured && !globalChampionship.error) {
      return globalChampionship;
    }
    return localChampionship;
  }

  function updateScopeChrome() {
    const isGlobal = activeScope === "global";
    $("tab-global").classList.toggle("is-active", isGlobal);
    $("tab-global").setAttribute("aria-selected", String(isGlobal));
    $("tab-local").classList.toggle("is-active", !isGlobal);
    $("tab-local").setAttribute("aria-selected", String(!isGlobal));

    const badge = $("global-sync-badge");
    if (!globalChampionship.configured) {
      badge.className = "sync-badge is-warn";
      badge.textContent = "LOCAL ONLY · CLOUD DISABLED";
    } else if (globalChampionship.error) {
      badge.className = "sync-badge is-warn";
      badge.textContent = `SYNC ERROR · ${globalChampionship.error}`;
    } else {
      badge.className = "sync-badge is-online";
      badge.textContent = `CLOUD LIVE · ${globalChampionship.races.length} GLOBAL RACES`;
    }

    if (isGlobal && globalChampionship.configured && !globalChampionship.error) {
      $("board-kicker").textContent = "01 / GLOBAL DRIVER STANDINGS";
      $("board-title").textContent = "Global leaderboard";
      $("history-kicker").textContent = "02 / GLOBAL ARCHIVE";
      $("history-title").textContent = "Global race history";
      $("kpi-races-sub").textContent = "IN GLOBAL CLOUD";
    } else if (isGlobal) {
      $("board-kicker").textContent = "01 / STANDINGS (LOCAL FALLBACK)";
      $("board-title").textContent = "Global leaderboard (local preview)";
      $("history-kicker").textContent = "02 / RACE ARCHIVE";
      $("history-title").textContent = "Race history";
      $("kpi-races-sub").textContent = "LOCAL DEVICE";
    } else {
      $("board-kicker").textContent = "01 / DRIVER STANDINGS";
      $("board-title").textContent = "Local championship table";
      $("history-kicker").textContent = "02 / THE ARCHIVE";
      $("history-title").textContent = "Local race history";
      $("kpi-races-sub").textContent = "ON THIS DEVICE";
    }
  }

  function render() {
    updateScopeChrome();
    const { players, races } = getActiveData();

    $("kpi-races").textContent = races.length;
    const leader = [...players].sort((a, b) => b.wins - a.wins || (a.bestLap ?? Infinity) - (b.bestLap ?? Infinity))[0];
    $("kpi-leader").textContent = leader ? leader.name : "—";
    $("kpi-wins").textContent = leader ? `${leader.wins} ${leader.wins === 1 ? "WIN" : "WINS"}` : "NO WINS YET";

    const allLaps = races.flatMap(r => [...(r.player1Laps || []), ...(r.player2Laps || [])]);
    const fastest = allLaps.length ? Math.min(...allLaps) : null;
    const fastestRace = fastest == null ? null : races.find(r => [...(r.player1Laps || []), ...(r.player2Laps || [])].includes(fastest));
    const fastestName = fastestRace ? ((fastestRace.player1Laps || []).includes(fastest) ? fastestRace.player1 : fastestRace.player2) : "";
    $("kpi-fastest").textContent = fmt(fastest);
    $("kpi-fastest-player").textContent = fastest == null ? "NO LAP DATA" : fastestName.toUpperCase();
    $("kpi-average").textContent = allLaps.length ? fmt(allLaps.reduce((a, b) => a + b, 0) / allLaps.length) : "—";

    renderStandings(players);
    renderHistory(races);
  }

  function renderStandings(players) {
    const query = $("player-search").value.trim().toLocaleLowerCase();
    const sort = $("sort-select").value;
    const sorters = {
      wins: (a, b) => b.wins - a.wins || (a.bestLap ?? Infinity) - (b.bestLap ?? Infinity),
      fastest: (a, b) => (a.bestLap ?? Infinity) - (b.bestLap ?? Infinity) || b.wins - a.wins,
      average: (a, b) => (a.averageLap ?? Infinity) - (b.averageLap ?? Infinity) || b.wins - a.wins
    };
    const list = players.filter(p => p.name.toLocaleLowerCase().includes(query)).sort(sorters[sort]);
    body.innerHTML = "";
    if (!list.length) {
      body.innerHTML = `<tr><td colspan="6" class="empty-cell">${players.length ? "No drivers match that search." : "No standings yet. Complete a race to score the first win."}</td></tr>`;
    }
    list.forEach((p, i) => {
      const tr = document.createElement("tr");
      if (i === 0 && !query) tr.className = "leader-row";
      const values = [String(i + 1).padStart(2, "0"), p.name, p.wins, p.races, fmt(p.bestLap), fmt(p.averageLap)];
      values.forEach((v, j) => {
        const td = document.createElement("td");
        td.textContent = v;
        if (j === 0) td.className = "rank-number";
        if (j === 1) td.className = "driver-name";
        tr.appendChild(td);
      });
      body.appendChild(tr);
    });
    $("standings-count").textContent = `${list.length} DRIVER${list.length === 1 ? "" : "S"} CLASSIFIED`;
  }

  function renderHistory(races) {
    $("history-count").textContent = `${races.length} RACES`;
    const host = $("race-history");
    host.innerHTML = "";
    if (!races.length) {
      host.innerHTML = '<p class="empty-cell">No races recorded yet. Start the first duel.</p>';
      return;
    }
    races.forEach(r => {
      const isTimeLap = r.mode === "timelap" || !r.player2;
      const card = document.createElement("article");
      card.className = isTimeLap ? "history-card history-card-timelap" : "history-card";
      const title = document.createElement("div");
      const heading = document.createElement("div");
      heading.className = "history-race-title";
      if (isTimeLap) {
        heading.textContent = r.player1;
        const badge = document.createElement("span");
        badge.className = "history-mode-badge";
        badge.textContent = "TIME LAP";
        heading.appendChild(badge);
      } else {
        heading.textContent = `${r.player1} vs ${r.player2}`;
      }
      const date = document.createElement("div");
      date.className = "history-date";
      date.textContent = safeDate(r.timestamp || r.date);
      title.append(heading, date);

      const winner = document.createElement("div");
      winner.className = "history-winner";
      const label = document.createElement("span");
      const result = document.createElement("div");
      const times = document.createElement("div");
      times.className = "history-times";

      if (isTimeLap) {
        const laps = r.player1Laps || [];
        const lapCount = r.lapCount || laps.length;
        const bestLap = laps.length ? Math.min(...laps) : null;
        label.textContent = `TIME LAP · ${lapCount} ${lapCount === 1 ? "LAP" : "LAPS"}`;
        result.textContent = `⏱️ BEST LAP ${fmt(bestLap)}`;

        const p1 = document.createElement("span");
        p1.textContent = `LAPS: ${laps.map(fmt).join(" / ")}`;
        const total = document.createElement("span");
        total.textContent = `SESSION CLOCK: ${fmt(r.totalTime)}`;
        times.append(p1, total);
      } else {
        label.textContent = "CLASSIFICATION";
        result.textContent = `🥇 ${r.firstPlace}  ·  🥈 ${r.secondPlace}`;

        const p1 = document.createElement("span");
        p1.textContent = `${r.player1}: ${(r.player1Laps || []).map(fmt).join(" / ")}`;
        const p2 = document.createElement("span");
        p2.textContent = `${r.player2}: ${(r.player2Laps || []).map(fmt).join(" / ")}`;
        const total = document.createElement("span");
        total.textContent = `DUEL CLOCK: ${fmt(r.totalTime)}`;
        times.append(p1, p2, total);
      }

      winner.append(label, result);
      card.append(title, winner, times);
      host.appendChild(card);
    });
  }

  function showBoardLoader(show, message = "SYNCING GLOBAL TELEMETRY…") {
    const loader = $("board-loader");
    if (!loader) return;
    if (show) {
      if (window.F1Loader) window.F1Loader.renderInline(loader, message);
      loader.hidden = false;
    } else {
      loader.hidden = true;
    }
  }

  let pendingAuthResolver = null;

  function requestAdminPassword(description) {
    return new Promise((resolve) => {
      const backdrop = $("admin-auth-backdrop");
      const input = $("admin-auth-input");
      const error = $("admin-auth-error");
      const desc = $("admin-auth-desc");
      if (!backdrop || !input) {
        resolve(null);
        return;
      }
      desc.textContent = description;
      error.textContent = "";
      input.value = "";
      backdrop.hidden = false;
      requestAnimationFrame(() => input.focus());
      pendingAuthResolver = resolve;
    });
  }

  function closeAuthModal(passwordValue) {
    const backdrop = $("admin-auth-backdrop");
    if (backdrop) backdrop.hidden = true;
    const resolver = pendingAuthResolver;
    pendingAuthResolver = null;
    if (resolver) resolver(passwordValue);
  }

  $("admin-auth-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const val = $("admin-auth-input").value;
    if (!window.F1GlobalLeaderboard || !window.F1GlobalLeaderboard.isPasswordConfigured()) {
      $("admin-auth-error").textContent = "Admin password is not configured in the build environment.";
      return;
    }
    if (!window.F1GlobalLeaderboard.verifyPassword(val)) {
      $("admin-auth-error").textContent = "Incorrect password.";
      $("admin-auth-input").focus();
      $("admin-auth-input").select();
      return;
    }
    closeAuthModal(val);
  });

  $("admin-auth-cancel").addEventListener("click", () => closeAuthModal(null));
  $("admin-auth-backdrop").addEventListener("click", (e) => {
    if (e.target === $("admin-auth-backdrop")) closeAuthModal(null);
  });

  async function refreshGlobal() {
    if (!window.F1GlobalLeaderboard) return;
    showBoardLoader(true, "FETCHING GLOBAL PADDOCK STANDINGS…");
    globalChampionship = await window.F1GlobalLeaderboard.fetchGlobalChampionship();
    showBoardLoader(false);
    render();
  }

  $("tab-global").addEventListener("click", () => {
    activeScope = "global";
    render();
  });

  $("tab-local").addEventListener("click", () => {
    activeScope = "local";
    render();
  });

  $("refresh-global-btn").addEventListener("click", refreshGlobal);

  $("sync-local-btn").addEventListener("click", async () => {
    if (!window.F1GlobalLeaderboard) return;
    if (!window.F1GlobalLeaderboard.isConfigured()) {
      $("tool-message").textContent = "Global cloud leaderboard is not configured.";
      return;
    }
    const password = await requestAdminPassword("Enter the admin password to update the public leaderboard with local races.");
    if (!password) return;

    showBoardLoader(true, "UPLOADING LOCAL RACES TO GLOBAL GRID…");
    try {
      const res = await window.F1GlobalLeaderboard.syncLocalRaces(localChampionship.races, password);
      await refreshGlobal();
      $("tool-message").textContent = `Synced ${res.synced} local races to global leaderboard${res.failed ? ` (${res.failed} failed)` : ""}.`;
    } catch (err) {
      showBoardLoader(false);
      $("tool-message").textContent = `Sync blocked: ${err.message}`;
    }
  });

  $("player-search").addEventListener("input", () => renderStandings(getActiveData().players));
  $("sort-select").addEventListener("change", () => renderStandings(getActiveData().players));

  $("export-json").addEventListener("click", () => {
    const payload = { app: "F1 DUEL", version: 1, exportedAt: new Date().toISOString(), races: localChampionship.races };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `f1-duel-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    $("tool-message").textContent = "Championship backup exported.";
  });

  $("import-json").addEventListener("change", async e => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!data || !Array.isArray(data.races)) throw new Error("This file does not contain a valid races array.");
      const races = data.races.map(F1Database.normalizeRace);
      const password = await requestAdminPassword(`Enter the admin password to import ${races.length} races and replace local standings.`);
      if (!password) return;
      await F1Database.replaceAll(races);
      await load();
      $("tool-message").textContent = `Imported ${races.length} races and rebuilt driver stats.`;
    } catch (err) {
      $("tool-message").textContent = `Import failed: ${err.message}`;
    } finally {
      e.target.value = "";
    }
  });

  async function load() {
    showBoardLoader(true, "LOADING PADDOCK & GLOBAL TELEMETRY…");
    localChampionship = await F1Database.getChampionship();
    if (window.F1GlobalLeaderboard) {
      globalChampionship = await window.F1GlobalLeaderboard.fetchGlobalChampionship();
    }
    showBoardLoader(false);
    render();
  }

  load().catch(err => {
    showBoardLoader(false);
    $("tool-message").textContent = `Database error: ${err.message}`;
    body.innerHTML = '<tr><td colspan="6" class="empty-cell">Unable to load championship data.</td></tr>';
  });
})();
