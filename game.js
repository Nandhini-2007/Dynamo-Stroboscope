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

// Background turbines & rotating machinery
const turbines = [
  { x: 640, y: 430, radius: 135, blades: 12, angle: 0, speed: 1.4, color: "#1e293b", isMain: true },
  { x: 260, y: 480, radius: 68, blades: 8, angle: 0.4, speed: -2.1, color: "#1a2230", isMain: false },
  { x: 1020, y: 480, radius: 68, blades: 8, angle: 1.1, speed: -2.1, color: "#1a2230", isMain: false },
];

const warningLights = [
  { x: 170, y: 205, color: "#f59e0b", phase: 0 },
  { x: 1110, y: 205, color: "#ef4444", phase: Math.PI },
  { x: 515, y: 155, color: "#f59e0b", phase: 0.8 },
  { x: 765, y: 155, color: "#f59e0b", phase: 2.4 },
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
// Rendering Helpers (Hydroelectric Turbine Pit)
// ============================================================================

function drawIndustrialBackground(context) {
  // Deep pit gradient
  const bgGrad = context.createLinearGradient(0, 0, 0, CONFIG.LOGICAL_HEIGHT);
  bgGrad.addColorStop(0, "#0b0f17");
  bgGrad.addColorStop(0.55, "#111824");
  bgGrad.addColorStop(1, "#090d14");
  context.fillStyle = bgGrad;
  context.fillRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);

  // Subtle blueprint grid
  context.strokeStyle = "rgba(56, 189, 248, 0.035)";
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

  // Structural steel I-beams
  const beamPositions = [110, 390, 890, 1170];
  for (const bx of beamPositions) {
    context.fillStyle = "#161e2b";
    context.fillRect(bx - 16, 0, 32, CONFIG.LOGICAL_HEIGHT);
    context.fillStyle = "#1e293b";
    context.fillRect(bx - 4, 0, 8, CONFIG.LOGICAL_HEIGHT);

    // Rivets along beams
    context.fillStyle = "#334155";
    for (let ry = 24; ry < CONFIG.LOGICAL_HEIGHT; ry += 48) {
      context.beginPath();
      context.arc(bx - 10, ry, 2, 0, Math.PI * 2);
      context.arc(bx + 10, ry, 2, 0, Math.PI * 2);
      context.fill();
    }
  }
}

function drawWaterChannels(context, time) {
  // Lower tailrace water channel
  const waterTop = 585;
  const waterGrad = context.createLinearGradient(0, waterTop, 0, CONFIG.LOGICAL_HEIGHT);
  waterGrad.addColorStop(0, "rgba(14, 116, 144, 0.65)");
  waterGrad.addColorStop(1, "rgba(8, 47, 73, 0.92)");
  context.fillStyle = waterGrad;
  context.fillRect(0, waterTop, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT - waterTop);

  // Animated water surface waves
  context.strokeStyle = "rgba(56, 189, 248, 0.55)";
  context.lineWidth = 2.5;
  context.beginPath();
  for (let x = 0; x <= CONFIG.LOGICAL_WIDTH; x += 16) {
    const waveY = waterTop + Math.sin(x * 0.025 + time * 3.5) * 4 + Math.cos(x * 0.05 - time * 2) * 2;
    if (x === 0) context.moveTo(x, waveY);
    else context.lineTo(x, waveY);
  }
  context.stroke();

  // Flowing water streaks
  context.strokeStyle = "rgba(125, 211, 252, 0.2)";
  context.lineWidth = 2;
  for (let i = 0; i < 10; i++) {
    const y = waterTop + 22 + (i % 4) * 24;
    const x = ((i * 170 + time * 140) % (CONFIG.LOGICAL_WIDTH + 120)) - 120;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + 75, y);
    context.stroke();
  }
}

function drawPipes(context) {
  const pipes = [
    { x1: 0, y1: 115, x2: 520, y2: 115, r: 24 },
    { x1: 760, y1: 115, x2: 1280, y2: 115, r: 24 },
    { x1: 60, y1: 310, x2: 470, y2: 310, r: 16 },
    { x1: 810, y1: 310, x2: 1220, y2: 310, r: 16 },
  ];

  for (const p of pipes) {
    const grad = context.createLinearGradient(0, p.y1 - p.r, 0, p.y1 + p.r);
    grad.addColorStop(0, "#1e293b");
    grad.addColorStop(0.35, "#475569");
    grad.addColorStop(1, "#0f172a");

    context.fillStyle = grad;
    context.fillRect(p.x1, p.y1 - p.r, p.x2 - p.x1, p.r * 2);

    // Flanged joints
    context.fillStyle = "#334155";
    context.strokeStyle = "#0f172a";
    context.lineWidth = 2;
    for (let fx = p.x1 + 90; fx < p.x2 - 40; fx += 160) {
      context.fillRect(fx - 6, p.y1 - p.r - 5, 12, p.r * 2 + 10);
      context.strokeRect(fx - 6, p.y1 - p.r - 5, 12, p.r * 2 + 10);
    }
  }
}

function drawGeneratorAssembly(context) {
  const cx = 640;

  // Vertical drive shaft connecting generator to main turbine
  const shaftGrad = context.createLinearGradient(cx - 18, 0, cx + 18, 0);
  shaftGrad.addColorStop(0, "#1e293b");
  shaftGrad.addColorStop(0.5, "#64748b");
  shaftGrad.addColorStop(1, "#1e293b");
  context.fillStyle = shaftGrad;
  context.fillRect(cx - 18, 175, 36, 255);

  // Main Dynamo Generator Housing
  context.fillStyle = "#1a2332";
  context.strokeStyle = "#334155";
  context.lineWidth = 3;
  context.fillRect(cx - 110, 65, 220, 125);
  context.strokeRect(cx - 110, 65, 220, 125);

  // Copper coil / cooling fin accents
  context.fillStyle = "#b45309";
  for (let fx = cx - 85; fx <= cx + 75; fx += 20) {
    context.fillRect(fx, 82, 10, 90);
  }

  // Generator nameplate / status bar
  context.fillStyle = "#0f172a";
  context.fillRect(cx - 55, 110, 110, 34);
  context.strokeStyle = CONFIG.ACCENT_CYAN;
  context.lineWidth = 1.5;
  context.strokeRect(cx - 55, 110, 110, 34);

  context.fillStyle = CONFIG.ACCENT_CYAN;
  context.font = "bold 11px system-ui, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText("DYNAMO-01", cx, 127);
}

function drawTurbine(context, turbine) {
  context.save();
  context.translate(turbine.x, turbine.y);

  // Outer casing ring
  context.strokeStyle = turbine.isMain ? "#334155" : "#263142";
  context.lineWidth = turbine.isMain ? 12 : 7;
  context.beginPath();
  context.arc(0, 0, turbine.radius, 0, Math.PI * 2);
  context.stroke();

  context.rotate(turbine.angle);

  // Turbine blades
  context.fillStyle = turbine.color;
  context.strokeStyle = "#475569";
  context.lineWidth = 2;

  for (let i = 0; i < turbine.blades; i++) {
    context.save();
    context.rotate((i * Math.PI * 2) / turbine.blades);
    context.beginPath();
    context.moveTo(16, -7);
    context.lineTo(turbine.radius - 10, -18);
    context.lineTo(turbine.radius - 6, 10);
    context.lineTo(16, 8);
    context.closePath();
    context.fill();
    context.stroke();
    context.restore();
  }

  // Center hub
  context.fillStyle = "#0f141d";
  context.strokeStyle = turbine.isMain ? CONFIG.ACCENT_AMBER : CONFIG.ACCENT_CYAN;
  context.lineWidth = 3;
  context.beginPath();
  context.arc(0, 0, turbine.isMain ? 30 : 18, 0, Math.PI * 2);
  context.fill();
  context.stroke();

  context.restore();
}

function drawMetalPlatforms(context) {
  const platforms = [
    { x: 40, y: 220, w: 340, h: 16 },
    { x: 900, y: 220, w: 340, h: 16 },
    { x: 80, y: 540, w: 360, h: 16 },
    { x: 840, y: 540, w: 360, h: 16 },
  ];

  for (const plat of platforms) {
    // Platform deck
    context.fillStyle = "#1e293b";
    context.fillRect(plat.x, plat.y, plat.w, plat.h);

    // Hazard-striped front trim
    context.fillStyle = CONFIG.ACCENT_AMBER;
    context.fillRect(plat.x, plat.y, plat.w, 4);

    // Safety railing
    context.strokeStyle = "#475569";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(plat.x, plat.y - 28);
    context.lineTo(plat.x + plat.w, plat.y - 28);
    for (let rx = plat.x; rx <= plat.x + plat.w; rx += 45) {
      context.moveTo(rx, plat.y);
      context.lineTo(rx, plat.y - 28);
    }
    context.stroke();
  }
}

function drawWarningLights(context, time) {
  for (const light of warningLights) {
    const pulse = 0.45 + 0.55 * Math.abs(Math.sin(time * 3 + light.phase));

    // Soft radial glow
    const glow = context.createRadialGradient(light.x, light.y, 2, light.x, light.y, 34);
    glow.addColorStop(0, light.color);
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");

    context.save();
    context.globalAlpha = pulse * 0.65;
    context.fillStyle = glow;
    context.beginPath();
    context.arc(light.x, light.y, 34, 0, Math.PI * 2);
    context.fill();
    context.restore();

    // Beacon bulb
    context.fillStyle = light.color;
    context.beginPath();
    context.arc(light.x, light.y, 5, 0, Math.PI * 2);
    context.fill();
  }
}

// ============================================================================
// Scalable Game Loop (Update & Render)
// ============================================================================

function update(dt) {
  const speedMultiplier = 1 + (game.selectedLevel - 1) * 0.35;
  for (const turbine of turbines) {
    turbine.angle += turbine.speed * speedMultiplier * dt;
  }

  game.elapsedTime += dt;
}

function render(context) {
  context.save();
  context.scale(game.dpr, game.dpr);

  drawIndustrialBackground(context);
  drawWaterChannels(context, game.elapsedTime);
  drawPipes(context);
  drawGeneratorAssembly(context);

  for (const turbine of turbines) {
    drawTurbine(context, turbine);
  }

  drawMetalPlatforms(context);
  drawWarningLights(context, game.elapsedTime);

  // In-game / Paused / Game Over HUD placeholder
  if (game.state !== GAME_STATES.MENU) {
    context.textAlign = "center";
    context.textBaseline = "middle";
    const cx = CONFIG.LOGICAL_WIDTH / 2;
    const cy = 36;

    context.fillStyle = "rgba(13, 17, 24, 0.78)";
    context.fillRect(cx - 240, 12, 480, 48);
    context.strokeStyle = "#334155";
    context.lineWidth = 1;
    context.strokeRect(cx - 240, 12, 480, 48);

    context.fillStyle = CONFIG.TEXT_COLOR;
    context.font = "bold 18px system-ui, sans-serif";
    if (game.state === GAME_STATES.PLAYING) {
      context.fillText(
        `SECTOR 0${game.selectedLevel} — RUNNING (${game.elapsedTime.toFixed(1)}s) | P/ESC: PAUSE`,
        cx,
        cy
      );
    } else if (game.state === GAME_STATES.PAUSED) {
      context.fillText("PAUSED — P/ESC: RESUME | M: MAIN MENU", cx, cy);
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
