const lights = document.querySelectorAll('.light');
const startBtn = document.getElementById('startBtn');
const gantryStage = document.getElementById('gantryStage');
const resetSessionBtn = document.getElementById('resetSessionBtn');
const instruction = document.getElementById('instruction');
const timeDisplay = document.getElementById('time');
const bestDisplay = document.getElementById('best');
const lapDisplay = document.getElementById('lap');
const resultLabel = document.getElementById('resultLabel');
const stateKicker = document.getElementById('state-kicker');

let state = 'ready';
let startTime = 0;
let timeoutIds = [];

let attempts = [];
let currentLap = 0;
const TOTAL_LAPS = 3;

let best = null;

function clearTimers() {
  timeoutIds.forEach(clearTimeout);
  timeoutIds = [];
}

function schedule(callback, delay) {
  const id = setTimeout(callback, delay);
  timeoutIds.push(id);
}

function resetLights() {
  lights.forEach((light) => {
    light.classList.remove('on', 'go');
  });
}

function setStatusStyle(variant) {
  instruction.classList.remove('status-go', 'status-false');
  startBtn.classList.remove('is-go');
  if (variant === 'go') {
    instruction.classList.add('status-go');
    startBtn.classList.add('is-go');
  } else if (variant === 'false') {
    instruction.classList.add('status-false');
  }
}

function updateLapDisplay() {
  for (let i = 0; i < TOTAL_LAPS; i++) {
    const display = document.getElementById(`lap${i + 1}`);
    const card = document.getElementById(`lap-card-${i + 1}`);

    display.textContent = attempts[i] !== undefined
      ? `${attempts[i]} ms`
      : '---';

    card.classList.toggle('done', attempts[i] !== undefined);
    card.classList.toggle('active', state === 'countdown' && i === currentLap);
  }
}

function beginRace() {
  clearTimers();
  resetLights();
  setStatusStyle(null);

  state = 'countdown';
  stateKicker.textContent = 'LIGHTS SEQUENCING';
  startBtn.textContent = 'WAIT FOR LIGHTS';
  instruction.textContent = `LAP ${currentLap + 1} OF ${TOTAL_LAPS} — GET READY!`;
  timeDisplay.innerHTML = '00<span>.</span>000';
  resultLabel.textContent = 'CURRENT REACTION TIME';
  updateLapDisplay();

  lights.forEach((light, index) => {
    schedule(() => {
      light.classList.add('on');
    }, 1000 + index * 1000);
  });

  const randomDelay = 1500 + Math.random() * 2000;

  schedule(() => {
    resetLights();
    lights.forEach((light) => light.classList.add('go'));

    state = 'go';
    startTime = performance.now();
    stateKicker.textContent = 'LIGHTS OUT';
    setStatusStyle('go');
    instruction.innerHTML = '<strong>LIGHTS OUT!</strong> CLICK OR PRESS SPACE NOW!';
    startBtn.textContent = 'REACT!';
  }, 5000 + randomDelay);
}

function falseStart() {
  clearTimers();
  resetLights();
  setStatusStyle('false');

  state = 'result';
  stateKicker.textContent = 'JUMP START';
  instruction.innerHTML = '<strong>JUMP START!</strong> TOO EARLY. TRY AGAIN.';
  timeDisplay.innerHTML = 'JUMP START<span>!</span>';
  startBtn.textContent = 'RETRY LAP';
  updateLapDisplay();
}

function recordReaction() {
  const reaction = Math.round(performance.now() - startTime);

  state = 'result';
  resetLights();
  setStatusStyle(null);

  attempts.push(reaction);
  currentLap++;

  if (best === null || reaction < best) {
    best = reaction;
    bestDisplay.textContent = `${best} ms`;
  }

  updateLapDisplay();

  lapDisplay.textContent = `${currentLap} / ${TOTAL_LAPS}`;
  timeDisplay.textContent = `${reaction} ms`;

  if (reaction < 200) {
    instruction.innerHTML = '<strong>INSANE REFLEXES!</strong> ELITE DRIVER!';
  } else if (reaction < 250) {
    instruction.innerHTML = '<strong>INCREDIBLE!</strong> RACE WINNER MATERIAL.';
  } else if (reaction < 300) {
    instruction.innerHTML = '<strong>GREAT REACTION!</strong> KEEP PUSHING.';
  } else if (reaction < 400) {
    instruction.innerHTML = 'SOLID LAP. YOU CAN GO FASTER.';
  } else {
    instruction.innerHTML = 'SLOW START! HIT THE TRACK AGAIN.';
  }

  if (currentLap < TOTAL_LAPS) {
    stateKicker.textContent = `LAP ${currentLap} RECORDED`;
    startBtn.textContent = 'NEXT LAP';
  } else {
    finishSession();
  }
}

function finishSession() {
  const total = attempts.reduce((sum, value) => sum + value, 0);
  const average = total / TOTAL_LAPS;

  stateKicker.textContent = 'SESSION COMPLETE';
  resultLabel.textContent = 'AVERAGE REACTION TIME';
  timeDisplay.textContent = `${average.toFixed(2)} ms`;
  instruction.innerHTML = '<strong>SESSION COMPLETE!</strong> ALL THREE LAPS FINISHED.';
  startBtn.textContent = 'NEW SESSION';
}

function newSession() {
  attempts = [];
  currentLap = 0;

  state = 'ready';
  resetLights();
  setStatusStyle(null);
  updateLapDisplay();

  stateKicker.textContent = 'READY ON GRID';
  lapDisplay.textContent = '0 / 3';
  timeDisplay.innerHTML = '00<span>.</span>000';
  resultLabel.textContent = 'AVERAGE REACTION TIME';
  instruction.innerHTML = 'PRESS <strong>START RACE</strong> OR <strong>SPACE</strong> TO BEGIN';
  startBtn.textContent = 'START RACE';
}

function handleAction() {
  if (state === 'ready') {
    beginRace();
    return;
  }

  if (state === 'countdown') {
    falseStart();
    return;
  }

  if (state === 'go') {
    recordReaction();
    return;
  }

  if (state === 'result') {
    if (currentLap === TOTAL_LAPS) {
      newSession();
    } else {
      beginRace();
    }
  }
}

let lastPointerTrigger = 0;

function triggerFromPointer(event) {
  if (event.button !== undefined && event.button !== 0 && event.pointerType === 'mouse') return;
  event.preventDefault();
  lastPointerTrigger = performance.now();
  handleAction();
}

startBtn.addEventListener('pointerdown', triggerFromPointer);

startBtn.addEventListener('click', () => {
  // Ignore synthetic click immediately following pointerdown; keep keyboard activation working.
  if (performance.now() - lastPointerTrigger < 600) return;
  handleAction();
});

if (gantryStage) {
  gantryStage.addEventListener('pointerdown', triggerFromPointer);
}

if (resetSessionBtn) {
  resetSessionBtn.addEventListener('click', () => {
    clearTimers();
    best = null;
    bestDisplay.textContent = '---';
    newSession();
  });
}

document.addEventListener('keydown', (event) => {
  if (event.code === 'Space' && !event.repeat) {
    event.preventDefault();
    handleAction();
  }
});
