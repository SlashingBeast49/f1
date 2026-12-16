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
      const card = document.createElement("article");
      card.className = "history-card";
      const title = document.createElement("div");
      const heading = document.createElement("div");
      heading.className = "history-race-title";
      heading.textContent = `${r.player1} vs ${r.player2}`;
      const date = document.createElement("div");
      date.className = "history-date";
      date.textContent = safeDate(r.timestamp || r.date);
      title.append(heading, date);

      const winner = document.createElement("div");
      winner.className = "history-winner";
      const label = document.createElement("span");
      label.textContent = "CLASSIFICATION";
      const result = document.createElement("div");
      result.textContent = `🥇 ${r.firstPlace}  ·  🥈 ${r.secondPlace}`;
      winner.append(label, result);

      const times = document.createElement("div");
      times.className = "history-times";
      const p1 = document.createElement("span");
      p1.textContent = `${r.player1}: ${(r.player1Laps || []).map(fmt).join(" / ")}`;
      const p2 = document.createElement("span");
      p2.textContent = `${r.player2}: ${(r.player2Laps || []).map(fmt).join(" / ")}`;
      const total = document.createElement("span");
      total.textContent = `DUEL CLOCK: ${fmt(r.totalTime)}`;
      times.append(p1, p2, total);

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

  function syncProviderInputs() {
    const provider = $("cloud-provider").value;
    if ($("textdb-key-wrap")) $("textdb-key-wrap").hidden = provider !== "textdb";
    if ($("endpoint-url-wrap")) $("endpoint-url-wrap").hidden = provider !== "rest" && provider !== "supabase";
    if ($("supabase-key-wrap")) $("supabase-key-wrap").hidden = provider !== "supabase";
  }

  function syncCloudFormFields() {
    if (!window.F1GlobalLeaderboard) return;
    const cfg = window.F1GlobalLeaderboard.getConfig();
    $("cloud-provider").value = cfg.provider || "textdb";
    if ($("cloud-textdb-key")) $("cloud-textdb-key").value = cfg.textdbKey || "";
    $("cloud-endpoint").value = cfg.endpointUrl || "";
    $("cloud-anon-key").value = cfg.supabaseAnonKey || "";
    syncProviderInputs();
  }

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
      $("cloud-setup-panel").hidden = false;
      $("cloud-form-status").textContent = "Connect a cloud endpoint first to push local races.";
      return;
    }
    showBoardLoader(true, "UPLOADING LOCAL RACES TO GLOBAL GRID…");
    const res = await window.F1GlobalLeaderboard.syncLocalRaces(localChampionship.races);
    await refreshGlobal();
    $("tool-message").textContent = `Synced ${res.synced} local races to global leaderboard${res.failed ? ` (${res.failed} failed)` : ""}.`;
  });

  $("toggle-cloud-setup-btn").addEventListener("click", () => {
    const panel = $("cloud-setup-panel");
    panel.hidden = !panel.hidden;
    if (!panel.hidden) syncCloudFormFields();
  });

  $("cloud-provider").addEventListener("change", syncProviderInputs);

  $("cloud-setup-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!window.F1GlobalLeaderboard) return;
    const cfg = window.F1GlobalLeaderboard.saveConfig({
      provider: $("cloud-provider").value,
      textdbKey: $("cloud-textdb-key") ? $("cloud-textdb-key").value : "",
      endpointUrl: $("cloud-endpoint").value,
      supabaseAnonKey: $("cloud-anon-key").value
    });
    $("cloud-form-status").textContent = cfg.provider === "none" ? "Switched to local mode." : "Testing connection…";
    await refreshGlobal();
    $("cloud-form-status").textContent = globalChampionship.error
      ? `Error: ${globalChampionship.error}`
      : (globalChampionship.configured ? "Connected! Global standings synced." : "Saved local-only mode.");
  });

  $("cloud-reset-btn").addEventListener("click", async () => {
    if (!window.F1GlobalLeaderboard) return;
    window.F1GlobalLeaderboard.resetConfig();
    syncCloudFormFields();
    $("cloud-form-status").textContent = "Cloud settings cleared.";
    await refreshGlobal();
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
      if (!confirm(`Import ${races.length} races? This replaces the current local championship.`)) return;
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
    syncCloudFormFields();
    render();
  }

  load().catch(err => {
    showBoardLoader(false);
    $("tool-message").textContent = `Database error: ${err.message}`;
    body.innerHTML = '<tr><td colspan="6" class="empty-cell">Unable to load championship data.</td></tr>';
  });
})();
