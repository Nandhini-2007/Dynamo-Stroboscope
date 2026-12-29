// ============================================================================
// Dynamo Stroboscope - Industrial Main Menu & Animated Turbine Background
// ============================================================================

const CONFIG = {
  LOGICAL_WIDTH: 1280,
  LOGICAL_HEIGHT: 720,
  MAX_DELTA_TIME: 0.05,
  BACKGROUND_COLOR: "#0d1118",
  ACCENT_CYAN: "#38bdf8",
  ACCENT_AMBER: "#f59e0b",
  TEXT_COLOR: "#e6edf3",
  MUTED_TEXT_COLOR: "#8b949e",
};

const GAME_STATES = Object.freeze({
  MENU: "MENU",
  PLAYING: "PLAYING",
  PAUSED: "PAUSED",
  GAME_OVER: "GAME_OVER",
});

// ============================================================================
// Canvas & State Initialization
// ============================================================================

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const game = {
  state: GAME_STATES.MENU,
  selectedLevel: 1,
  muted: false,
  volume: 0.7,
  lastTimestamp: 0,
  elapsedTime: 0,
  dpr: window.devicePixelRatio || 1,
};

// Background turbines for industrial atmosphere
const turbines = [
  { x: 240, y: 200, radius: 190, blades: 10, angle: 0, speed: 0.35, color: "#1a2230" },
  { x: 1060, y: 520, radius: 240, blades: 12, angle: 0.5, speed: -0.25, color: "#161d29" },
  { x: 980, y: 140, radius: 120, blades: 8, angle: 1.1, speed: 0.55, color: "#1d2636" },
  { x: 180, y: 580, radius: 140, blades: 8, angle: 0.2, speed: -0.45, color: "#171f2c" },
];

// ============================================================================
// DOM Elements (Main Menu)
// ============================================================================

const menuOverlay = document.getElementById("main-menu");
const btnStart = document.getElementById("btn-start");
const btnLevels = document.getElementById("btn-levels");
const btnInstructions = document.getElementById("btn-instructions");
const levelPanel = document.getElementById("level-panel");
const instructionsPanel = document.getElementById("instructions-panel");
const selectedLevelLabel = document.getElementById("selected-level-label");
const levelCards = document.querySelectorAll(".level-card");
const btnMute = document.getElementById("btn-mute");
const muteIcon = document.getElementById("mute-icon");
const muteText = document.getElementById("mute-text");
const volumeSlider = document.getElementById("volume-slider");
const volumeValue = document.getElementById("volume-value");

// ============================================================================
// State & Audio Helpers
// ============================================================================

function setGameState(newState) {
  if (!Object.values(GAME_STATES).includes(newState)) {
    return;
  }
  game.state = newState;

  if (newState === GAME_STATES.MENU) {
    menuOverlay.classList.remove("hidden");
  } else {
    menuOverlay.classList.add("hidden");
  }
}

function updateSoundUI() {
  muteIcon.textContent = game.muted || game.volume === 0 ? "🔇" : "🔊";
  muteText.textContent = game.muted ? "AUDIO: OFF" : "AUDIO: ON";
  btnMute.setAttribute("aria-pressed", String(game.muted));
  volumeValue.textContent = `${Math.round(game.volume * 100)}%`;
}

// ============================================================================
// Menu Event Listeners
// ============================================================================

btnStart.addEventListener("click", () => {
  game.elapsedTime = 0;
  setGameState(GAME_STATES.PLAYING);
});

btnLevels.addEventListener("click", () => {
  instructionsPanel.classList.add("hidden");
  levelPanel.classList.toggle("hidden");
});

btnInstructions.addEventListener("click", () => {
  levelPanel.classList.add("hidden");
  instructionsPanel.classList.toggle("hidden");
});

levelCards.forEach((card) => {
  card.addEventListener("click", () => {
    levelCards.forEach((c) => c.classList.remove("active"));
    card.classList.add("active");
    game.selectedLevel = Number(card.dataset.level);
    selectedLevelLabel.textContent = `SECTOR 0${game.selectedLevel}`;
  });
});

btnMute.addEventListener("click", () => {
  game.muted = !game.muted;
  updateSoundUI();
});

volumeSlider.addEventListener("input", (event) => {
  game.volume = Number(event.target.value) / 100;
  if (game.volume > 0 && game.muted) {
    game.muted = false;
  }
  updateSoundUI();
});

// ============================================================================
// Canvas Sizing & Keyboard Controls
// ============================================================================

function resizeCanvas() {
  const dpr = window.devicePixelRatio || 1;
  game.dpr = dpr;

  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const targetAspect = CONFIG.LOGICAL_WIDTH / CONFIG.LOGICAL_HEIGHT;
  const viewportAspect = viewportWidth / viewportHeight;

  let displayWidth;
  let displayHeight;

  if (viewportAspect > targetAspect) {
    displayHeight = viewportHeight;
    displayWidth = displayHeight * targetAspect;
  } else {
    displayWidth = viewportWidth;
    displayHeight = displayWidth / targetAspect;
  }

  canvas.style.width = `${Math.floor(displayWidth)}px`;
  canvas.style.height = `${Math.floor(displayHeight)}px`;

  canvas.width = Math.floor(CONFIG.LOGICAL_WIDTH * dpr);
  canvas.height = Math.floor(CONFIG.LOGICAL_HEIGHT * dpr);
}

window.addEventListener("keydown", (event) => {
  if (event.code === "Space" && game.state === GAME_STATES.GAME_OVER) {
    setGameState(GAME_STATES.PLAYING);
  } else if (event.code === "KeyP" || event.code === "Escape") {
    if (game.state === GAME_STATES.PLAYING) {
      setGameState(GAME_STATES.PAUSED);
    } else if (game.state === GAME_STATES.PAUSED) {
      setGameState(GAME_STATES.PLAYING);
    }
  } else if (event.code === "KeyM" && game.state === GAME_STATES.PAUSED) {
    setGameState(GAME_STATES.MENU);
  }
});

window.addEventListener("resize", resizeCanvas);

// ============================================================================
// Rendering Helpers (Industrial Grid & Animated Turbines)
// ============================================================================

function drawIndustrialGrid(context) {
  context.strokeStyle = "rgba(56, 189, 248, 0.04)";
  context.lineWidth = 1;
  const step = 64;

  for (let x = 0; x <= CONFIG.LOGICAL_WIDTH; x += step) {
    context.beginPath();
    context.moveTo(x, 0);
    context.lineTo(x, CONFIG.LOGICAL_HEIGHT);
    context.stroke();
  }
  for (let y = 0; y <= CONFIG.LOGICAL_HEIGHT; y += step) {
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(CONFIG.LOGICAL_WIDTH, y);
    context.stroke();
  }
}

function drawTurbine(context, turbine) {
  context.save();
  context.translate(turbine.x, turbine.y);
  context.rotate(turbine.angle);

  // Outer casing ring
  context.strokeStyle = "#263142";
  context.lineWidth = 8;
  context.beginPath();
  context.arc(0, 0, turbine.radius, 0, Math.PI * 2);
  context.stroke();

  // Turbine blades
  context.fillStyle = turbine.color;
  context.strokeStyle = "#2f3d52";
  context.lineWidth = 2;

  for (let i = 0; i < turbine.blades; i++) {
    context.save();
    context.rotate((i * Math.PI * 2) / turbine.blades);
    context.beginPath();
    context.moveTo(18, -8);
    context.lineTo(turbine.radius - 10, -22);
    context.lineTo(turbine.radius - 6, 12);
    context.lineTo(18, 10);
    context.closePath();
    context.fill();
    context.stroke();
    context.restore();
  }

  // Center hub
  context.fillStyle = "#0f141d";
  context.strokeStyle = CONFIG.ACCENT_AMBER;
  context.lineWidth = 3;
  context.beginPath();
  context.arc(0, 0, 26, 0, Math.PI * 2);
  context.fill();
  context.stroke();

  context.restore();
}

// ============================================================================
// Scalable Game Loop (Update & Render)
// ============================================================================

function update(dt) {
  // Always rotate background turbines for live industrial atmosphere
  for (const turbine of turbines) {
    turbine.angle += turbine.speed * dt;
  }

  if (game.state === GAME_STATES.PLAYING) {
    game.elapsedTime += dt;
  }
}

function render(context) {
  context.save();
  context.scale(game.dpr, game.dpr);

  // Background
  context.fillStyle = CONFIG.BACKGROUND_COLOR;
  context.fillRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);

  drawIndustrialGrid(context);
  for (const turbine of turbines) {
    drawTurbine(context, turbine);
  }

  // In-game / Paused / Game Over HUD placeholder
  if (game.state !== GAME_STATES.MENU) {
    context.textAlign = "center";
    context.textBaseline = "middle";
    const cx = CONFIG.LOGICAL_WIDTH / 2;
    const cy = CONFIG.LOGICAL_HEIGHT / 2;

    context.fillStyle = CONFIG.TEXT_COLOR;
    context.font = "bold 40px system-ui, sans-serif";
    context.fillText(`SECTOR 0${game.selectedLevel} — ${game.state}`, cx, cy - 20);

    context.fillStyle = CONFIG.ACCENT_CYAN;
    context.font = "18px system-ui, sans-serif";
    if (game.state === GAME_STATES.PLAYING) {
      context.fillText(
        `Elapsed: ${game.elapsedTime.toFixed(1)}s | Press P or ESC to Pause`,
        cx,
        cy + 25
      );
    } else if (game.state === GAME_STATES.PAUSED) {
      context.fillText("Press P/ESC to Resume | Press M for Main Menu", cx, cy + 25);
    }
  }

  context.restore();
}

function gameLoop(timestamp) {
  if (!game.lastTimestamp) {
    game.lastTimestamp = timestamp;
  }

  const rawDt = (timestamp - game.lastTimestamp) / 1000;
  const dt = Math.min(rawDt, CONFIG.MAX_DELTA_TIME);
  game.lastTimestamp = timestamp;

  update(dt);
  render(ctx);

  requestAnimationFrame(gameLoop);
}

function init() {
  resizeCanvas();
  updateSoundUI();
  requestAnimationFrame(gameLoop);
}

init();
