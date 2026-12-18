(() => {
  const timer = document.getElementById("timer");
  if (!timer) return;
  const $ = id => document.getElementById(id);

  let active;
  try { active = JSON.parse(sessionStorage.getItem("f1-duel-active") || "null"); } catch (_) {}

  if (!active || !active.startEpochMs) {
    if (window.F1Sound) window.F1Sound.initToggleButtons();
    $("race-status").textContent = "NO ACTIVE RACE";
    $("timing-state").textContent = "SET UP A RACE FIRST";
    $("record-p1").disabled = true;
    $("record-p2").disabled = true;
    timer.textContent = "00:00.000";
    return;
  }

  const isTimeLap = active.mode === "timelap";
  const totalLaps = Math.max(1, Number(active.totalLaps) || 2);
  let p1Laps = Array.isArray(active.p1Laps) ? active.p1Laps : [];
  let p2Laps = Array.isArray(active.p2Laps) ? active.p2Laps : [];
  let frame = 0;
  let finished = false;
  let lastClickP1 = 0;
  let lastClickP2 = 0;
  let p1Total = 0;
  let p2Total = 0;
  let finalElapsed = 0;

  const bgAudio = window.F1Sound
    ? window.F1Sound.create("../sounds/bg.mp3.mpeg", { loop: true, volume: 0.55 })
    : null;
  const victoryAudio = window.F1Sound
    ? window.F1Sound.create("../sounds/scratchonix-victory-chime-366449.mp3.mpeg", { volume: 0.9 })
    : null;

  if (window.F1Sound) {
    window.F1Sound.initToggleButtons(() => {
      if (!finished && bgAudio) {
        window.F1Sound.playWithUnlock(bgAudio, { canResume: () => !finished });
      }
    });
  }

  $("driver-one").textContent = active.player1;
  $("p1-progress-name").textContent = active.player1;

  if (isTimeLap) {
    document.title = "F1 DUEL — Time Lap";
    $("race-shell").classList.add("is-timelap");
    $("race-status").textContent = "TIME LAP LIVE";
    $("p1-tag").textContent = "TL";
    $("p1-sub").textContent = "SINGLE CAR · KEY [F] / [SPACE]";
    $("driver-versus").hidden = true;
    $("driver-two-box").hidden = true;
    $("solo-best-box").hidden = false;
    $("telemetry-label").innerHTML = 'TIME LAP SESSION <span class="live-dot"></span>';
    $("timer-caption").textContent = "CURRENT LAP TIME";
    $("solo-live-metrics").hidden = false;
    $("p2-progress-box").hidden = true;
    $("timing-state").textContent = "TIME LAP ACTIVE";
    $("session-laps").textContent = `${totalLaps}-LAP TIME LAP`;
    $("record-p2").hidden = true;
    $("record-p2").disabled = true;
    const p1Hint = $("record-p1").querySelector(".button-hint");
    if (p1Hint) {
      p1Hint.dataset.desktopHint = "F / SPACE";
      p1Hint.textContent = "F / SPACE";
    }
    $("table-note").textContent = "KEYS: [F] OR [SPACE] TO RECORD LAP";
    $("race-footnote").textContent = "Press F or Space at each lap. Timed locally on this device.";
    $("lap-table-head").innerHTML = "<th>LAP</th><th>LAP TIME</th><th>VS BEST</th><th>SESSION TOTAL</th>";
  } else {
    $("driver-two").textContent = active.player2;
    $("p2-progress-name").textContent = active.player2;
    $("record-p2-label").textContent = active.player2;
    $("session-laps").textContent = `${totalLaps}-LAP SESSION`;
    $("th-p1-split").textContent = `${active.player1} LAP`;
    $("th-p1-total").textContent = `${active.player1} TOTAL`;
    $("th-p2-split").textContent = `${active.player2} LAP`;
    $("th-p2-total").textContent = `${active.player2} TOTAL`;
  }

  if (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) {
    document.querySelectorAll(".button-hint[data-mobile-hint]").forEach((el) => {
      el.textContent = el.dataset.mobileHint;
    });
  }

  const elapsedNow = () => Math.max(0, performance.timeOrigin + performance.now() - active.startEpochMs);

  const format = ms => {
    ms = Math.max(0, ms);
    const minutes = Math.floor(ms / 60000);
    const seconds = Math.floor(ms / 1000) % 60;
    const millis = Math.floor(ms % 1000);
    return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${String(millis).padStart(3, "0")}`;
  };

  function updateButtonStates() {
    const p1Done = p1Laps.length >= totalLaps;
    const p2Done = p2Laps.length >= totalLaps;
    $("record-p1").disabled = finished || p1Done;
    if (isTimeLap) {
      $("record-p1-label").textContent = p1Done ? `${active.player1} · FINISHED` : `${active.player1} · RECORD LAP`;
      return;
    }
    $("record-p2").disabled = finished || p2Done;
    $("record-p1-label").textContent = p1Done ? `${active.player1} · FINISHED` : active.player1;
    $("record-p2-label").textContent = p2Done ? `${active.player2} · FINISHED` : active.player2;
  }

  function renderLaps() {
    const p1Done = p1Laps.length >= totalLaps;
    const p2Done = p2Laps.length >= totalLaps;

    $("p1-progress-count").textContent = p1Done ? `${p1Laps.length} / ${totalLaps} · FINISHED` : `${p1Laps.length} / ${totalLaps}`;
    $("p1-progress-fill").style.width = `${Math.min(100, (p1Laps.length / totalLaps) * 100)}%`;

    if (isTimeLap) {
      $("lap-count").textContent = `LAP ${p1Laps.length}/${totalLaps}`;
      const bestSplit = p1Laps.length ? Math.min(...p1Laps.map(l => l.split)) : null;
      const lastSplit = p1Laps.length ? p1Laps[p1Laps.length - 1].split : null;
      $("solo-best-time").textContent = bestSplit == null ? "—" : format(bestSplit);
      $("solo-last-lap").textContent = lastSplit == null ? "—" : format(lastSplit);

      updateButtonStates();

      const tbody = $("lap-table");
      tbody.innerHTML = "";
      if (!p1Laps.length) {
        tbody.innerHTML = '<tr class="empty-row"><td colspan="4">Waiting for the first lap… Press F or Space to record a lap.</td></tr>';
        return;
      }

      p1Laps.forEach((lap, i) => {
        const row = document.createElement("tr");
        row.className = "lap-recorded";
        const isBest = lap.split === bestSplit;

        const numberCell = document.createElement("td");
        const numberBadge = document.createElement("span");
        numberBadge.className = "lap-num";
        numberBadge.textContent = String(i + 1);
        numberCell.appendChild(numberBadge);

        const splitCell = document.createElement("td");
        splitCell.className = "mono";
        splitCell.textContent = format(lap.split);
        if (isBest) {
          const badge = document.createElement("span");
          badge.className = "best-lap-badge";
          badge.textContent = "BEST";
          splitCell.appendChild(badge);
        }

        const deltaCell = document.createElement("td");
        deltaCell.className = isBest ? "mono delta-best" : "mono delta-slower";
        deltaCell.textContent = isBest ? "FASTEST" : `+${format(lap.split - bestSplit)}`;

        const totalCell = document.createElement("td");
        totalCell.className = "mono";
        totalCell.textContent = format(lap.total);

        row.append(numberCell, splitCell, deltaCell, totalCell);
        tbody.appendChild(row);
      });
      return;
    }

    $("lap-count").textContent = `P1 ${p1Laps.length}/${totalLaps} · P2 ${p2Laps.length}/${totalLaps}`;
    $("p2-progress-count").textContent = p2Done ? `${p2Laps.length} / ${totalLaps} · FINISHED` : `${p2Laps.length} / ${totalLaps}`;
    $("p2-progress-fill").style.width = `${Math.min(100, (p2Laps.length / totalLaps) * 100)}%`;

    updateButtonStates();

    const tbody = $("lap-table");
    tbody.innerHTML = "";
    const rowCount = Math.max(p1Laps.length, p2Laps.length);
    if (!rowCount) {
      tbody.innerHTML = '<tr class="empty-row"><td colspan="5">Waiting for the first lap… Press F for P1 or J for P2.</td></tr>';
      return;
    }

    for (let i = 0; i < rowCount; i++) {
      const row = document.createElement("tr");
      row.className = "lap-recorded";
      const numberCell = document.createElement("td");
      const numberBadge = document.createElement("span");
      numberBadge.className = "lap-num";
      numberBadge.textContent = String(i + 1);
      numberCell.appendChild(numberBadge);
      row.appendChild(numberCell);

      const p1 = p1Laps[i];
      const p2 = p2Laps[i];
      const cells = [
        p1 ? format(p1.split) : "—",
        p1 ? format(p1.total) : "—",
        p2 ? format(p2.split) : "—",
        p2 ? format(p2.total) : "—"
      ];
      cells.forEach(value => {
        const td = document.createElement("td");
        td.className = "mono";
        td.textContent = value;
        row.appendChild(td);
      });
      tbody.appendChild(row);
    }
  }

  function tick() {
    if (finished) return;
    const nowElapsed = elapsedNow();
    if (isTimeLap) {
      const prevTotal = p1Laps.length ? p1Laps[p1Laps.length - 1].total : 0;
      timer.textContent = format(Math.max(0, nowElapsed - prevTotal));
      $("solo-session-clock").textContent = format(nowElapsed);
    } else {
      timer.textContent = format(nowElapsed);
    }
    frame = requestAnimationFrame(tick);
  }

  function createSummaryCard(kickerText, mainText, subText, isHighlighted) {
    const item = document.createElement("div");
    item.className = isHighlighted ? "split-item is-leader" : "split-item";
    const small = document.createElement("small");
    small.textContent = kickerText;
    const strong = document.createElement("strong");
    strong.textContent = mainText;
    const meta = document.createElement("span");
    meta.className = "split-best";
    meta.textContent = subText;
    item.append(small, strong, meta);
    return item;
  }

  function finish() {
    finished = true;
    cancelAnimationFrame(frame);
    if (bgAudio) {
      bgAudio.pause();
      bgAudio.currentTime = 0;
    }
    p1Total = p1Laps[p1Laps.length - 1].total;
    p2Total = isTimeLap ? 0 : p2Laps[p2Laps.length - 1].total;
    finalElapsed = isTimeLap ? p1Total : Math.max(p1Total, p2Total);

    const p1Best = Math.min(...p1Laps.map(l => l.split));
    const p1Avg = p1Total / p1Laps.length;

    $("timing-state").textContent = "TIMING STOPPED";
    $("telemetry-controls").hidden = true;
    const quickActions = $("race-quick-actions");
    if (quickActions) quickActions.hidden = true;
    $("finish-panel").hidden = false;
    $("finish-total").textContent = format(finalElapsed);

    const winnerPopup = $("winner-popup");
    const winnerTitle = $("winner-title");
    const winnerKicker = $("winner-kicker");
    const winnerDetail = $("winner-detail");
    const splits = $("finish-splits");
    splits.innerHTML = "";

    if (isTimeLap) {
      timer.textContent = format(p1Best);
      $("timer-caption").textContent = totalLaps === 1 ? "LAP TIME" : "BEST LAP TIME";
      $("solo-session-clock").textContent = format(finalElapsed);
      $("race-status").textContent = "TIME LAP FINISHED";
      $("finish-heading").textContent = "TIME LAP COMPLETE";
      $("finish-total-label").textContent = "SESSION CLOCK";
      $("winner-eyebrow").textContent = "CHEQUERED FLAG · TIME LAP COMPLETE";
      $("winner-trophy").textContent = "⏱️";
      winnerKicker.textContent = totalLaps === 1 ? "LAP TIME RECORDED" : "BEST LAP TIME";
      winnerTitle.textContent = active.player1;
      winnerDetail.textContent = totalLaps === 1
        ? `Completed 1 lap in ${format(p1Total)}`
        : `Best lap ${format(p1Best)} · Avg ${format(p1Avg)} · Total ${format(p1Total)}`;

      splits.append(
        createSummaryCard(`${active.player1} · BEST LAP`, format(p1Best), `AVG LAP ${format(p1Avg)}`, true),
        createSummaryCard(`SESSION TOTAL · ${totalLaps} ${totalLaps === 1 ? "LAP" : "LAPS"}`, format(p1Total), `LAST LAP ${format(p1Laps[p1Laps.length - 1].split)}`, false)
      );
    } else {
      timer.textContent = format(finalElapsed);
      $("race-status").textContent = "RACE FINISHED";

      if (p1Total === p2Total) {
        winnerKicker.textContent = "PHOTO FINISH";
        winnerTitle.textContent = "IT'S A TIE!";
        winnerDetail.textContent = `${active.player1} and ${active.player2} finish on the same total time · ${format(p1Total)}`;
      } else {
        const winner = p1Total < p2Total ? active.player1 : active.player2;
        const winningTime = Math.min(p1Total, p2Total);
        const margin = Math.abs(p1Total - p2Total);
        winnerKicker.textContent = "RACE WINNER";
        winnerTitle.textContent = winner;
        winnerDetail.textContent = `Takes the victory by ${format(margin)} · Winning time ${format(winningTime)}`;
      }

      const p2Best = Math.min(...p2Laps.map(l => l.split));
      splits.append(
        createSummaryCard(p1Total <= p2Total ? `${active.player1} · P1 FINISH` : active.player1, format(p1Total), `BEST LAP ${format(p1Best)}`, p1Total <= p2Total),
        createSummaryCard(p2Total < p1Total ? `${active.player2} · P1 FINISH` : active.player2, format(p2Total), `BEST LAP ${format(p2Best)}`, p2Total < p1Total)
      );
    }

    winnerPopup.hidden = false;
    if (victoryAudio && window.F1Sound && !window.F1Sound.isMuted()) {
      victoryAudio.currentTime = 0;
      window.F1Sound.playWithUnlock(victoryAudio, { canResume: () => finished });
    }

    const nextWaitlistBtn = $("save-next-waitlist-btn");
    if (nextWaitlistBtn && window.F1Waitlist) {
      const nextQueued = window.F1Waitlist.peekNext();
      if (nextQueued) {
        nextWaitlistBtn.hidden = false;
        const nextLabel = nextQueued.mode === "timelap"
          ? `${nextQueued.player1} (TIME LAP)`
          : `${nextQueued.player1} vs ${nextQueued.player2}`;
        nextWaitlistBtn.textContent = `SAVE & LAUNCH NEXT: ${nextLabel} →`;
      } else {
        nextWaitlistBtn.hidden = true;
      }
    }
    updateButtonStates();
  }

  function recordPlayerLap(player) {
    if (isTimeLap && player !== "p1") return;
    const now = performance.now();
    const isP1 = player === "p1";
    const laps = isP1 ? p1Laps : p2Laps;
    const lastClick = isP1 ? lastClickP1 : lastClickP2;
    if (finished || laps.length >= totalLaps || now - lastClick < 350) return;

    if (isP1) lastClickP1 = now;
    else lastClickP2 = now;

    const total = elapsedNow();
    const previous = laps.length ? laps[laps.length - 1].total : 0;
    if (total <= previous) return;

    laps.push({ split: total - previous, total });
    active.p1Laps = p1Laps;
    active.p2Laps = p2Laps;
    sessionStorage.setItem("f1-duel-active", JSON.stringify(active));
    renderLaps();

    if (isTimeLap ? p1Laps.length >= totalLaps : (p1Laps.length >= totalLaps && p2Laps.length >= totalLaps)) finish();
  }

  $("record-p1").addEventListener("click", () => recordPlayerLap("p1"));
  $("record-p2").addEventListener("click", () => recordPlayerLap("p2"));
  $("winner-continue").addEventListener("click", () => {
    $("winner-popup").hidden = true;
    $("declare-results").focus();
  });

  async function saveFinishedRace(afterSaveAction, triggerBtn) {
    if (!finished) return;
    const buttons = [$("declare-results"), $("save-waitlist-btn"), $("save-next-waitlist-btn"), $("winner-waitlist")].filter(Boolean);
    const first = isTimeLap ? "" : (p1Total <= p2Total ? active.player1 : active.player2);
    const second = isTimeLap ? "" : (p1Total <= p2Total ? active.player2 : active.player1);
    const race = {
      id: `race-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      mode: isTimeLap ? "timelap" : "duel",
      player1: active.player1,
      player2: isTimeLap ? "" : active.player2,
      lapCount: totalLaps,
      player1Laps: p1Laps.map(l => l.split),
      player2Laps: isTimeLap ? [] : p2Laps.map(l => l.split),
      player1Total: p1Total,
      player2Total: isTimeLap ? 0 : p2Total,
      totalTime: finalElapsed,
      firstPlace: first,
      secondPlace: second,
      timestamp: Date.now(),
      date: new Date().toISOString()
    };
    $("result-error").textContent = "";
    buttons.forEach(b => { b.disabled = true; });
    if (triggerBtn) triggerBtn.textContent = "SAVING…";
    if (window.F1Loader) {
      window.F1Loader.show("SAVING TELEMETRY", "SYNCING LOCAL & GLOBAL LEADERBOARD…");
    }
    try {
      await F1Database.writeRace(race);
      if (window.F1GlobalLeaderboard) {
        await window.F1GlobalLeaderboard.submitRace(race).catch(() => {});
      }
      sessionStorage.removeItem("f1-duel-active");
      afterSaveAction();
    } catch (err) {
      if (window.F1Loader) window.F1Loader.hide();
      $("result-error").textContent = `Could not save race: ${err.message}`;
      buttons.forEach(b => { b.disabled = false; });
      $("declare-results").innerHTML = "FINISH RACE &amp; SAVE <span>→</span>";
      if ($("save-waitlist-btn")) $("save-waitlist-btn").innerHTML = "SAVE &amp; OPEN WAITLIST <span>↗</span>";
      if ($("winner-waitlist")) $("winner-waitlist").innerHTML = "SAVE &amp; GO TO WAITLIST <span>↗</span>";
      const nextBtn = $("save-next-waitlist-btn");
      if (nextBtn && !nextBtn.hidden && window.F1Waitlist) {
        const nextQueued = window.F1Waitlist.peekNext();
        if (nextQueued) {
          const nextLabel = nextQueued.mode === "timelap"
            ? `${nextQueued.player1} (TIME LAP)`
            : `${nextQueued.player1} vs ${nextQueued.player2}`;
          nextBtn.textContent = `SAVE & LAUNCH NEXT: ${nextLabel} →`;
        }
      }
    }
  }

  $("declare-results").addEventListener("click", () => {
    saveFinishedRace(() => { window.location.href = "index3.html"; }, $("declare-results"));
  });

  if ($("save-waitlist-btn")) {
    $("save-waitlist-btn").addEventListener("click", () => {
      saveFinishedRace(() => { window.location.href = "waitlist.html"; }, $("save-waitlist-btn"));
    });
  }

  if ($("winner-waitlist")) {
    $("winner-waitlist").addEventListener("click", () => {
      saveFinishedRace(() => { window.location.href = "waitlist.html"; }, $("winner-waitlist"));
    });
  }

  if ($("save-next-waitlist-btn")) {
    $("save-next-waitlist-btn").addEventListener("click", () => {
      saveFinishedRace(() => {
        if (window.F1Waitlist && window.F1Waitlist.launchEntry()) return;
        window.location.href = "waitlist.html";
      }, $("save-next-waitlist-btn"));
    });
  }

  document.addEventListener("keydown", e => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;

    const key = e.key ? e.key.toLowerCase() : "";
    if (e.code === "KeyF" || key === "f" || (isTimeLap && (e.code === "Space" || key === " "))) {
      e.preventDefault();
      recordPlayerLap("p1");
    } else if (!isTimeLap && (e.code === "KeyJ" || key === "j")) {
      e.preventDefault();
      recordPlayerLap("p2");
    }
  });

  renderLaps();
  if (isTimeLap ? p1Laps.length >= totalLaps : (p1Laps.length >= totalLaps && p2Laps.length >= totalLaps)) {
    finish();
  } else {
    if (window.F1Sound && bgAudio) {
      window.F1Sound.playWithUnlock(bgAudio, { canResume: () => !finished });
    }
    tick();
  }

  window.addEventListener("pagehide", () => {
    if (bgAudio) bgAudio.pause();
  });
})();
