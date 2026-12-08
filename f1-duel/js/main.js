(() => {
  const form = document.getElementById("setup-form");
  if (!form) return;
  const error = document.getElementById("setup-error");
  const card = document.querySelector(".setup-card");
  const sequence = document.getElementById("start-sequence");
  const lights = [...document.querySelectorAll(".light")];
  const status = document.getElementById("sequence-status");
  const banner = document.getElementById("start-banner");
  let running = false;
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  form.addEventListener("submit", async event => {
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
    card.hidden = true; sequence.hidden = false;
    status.textContent = "LIGHTS SEQUENCE INITIATED";
    for (let i = 0; i < lights.length; i++) { await wait(650); lights[i].classList.add("on"); }
    status.textContent = "HOLD YOUR LINE";
    await wait(950);
    lights.forEach(light => light.classList.remove("on"));
    await wait(250);
    banner.hidden = false; status.textContent = "LIGHTS OUT — AND AWAY WE GO";
    // Epoch-based high-resolution timestamp survives the page navigation.
    const startEpochMs = performance.timeOrigin + performance.now();
    const active = JSON.parse(sessionStorage.getItem("f1-duel-active"));
    active.startEpochMs = startEpochMs;
    sessionStorage.setItem("f1-duel-active", JSON.stringify(active));
    await wait(700);
    window.location.href = "index2.html";
  });
})();