// ============================================================================
// Dynamo Stroboscope - Industrial Main Menu & Animated Turbine Background
// ============================================================================

const CONFIG = {
  LOGICAL_WIDTH: 1280,
  LOGICAL_HEIGHT: 720,
  MAX_DELTA_TIME: 0.05,
  MAX_DEVICE_PIXEL_RATIO: 2,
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
  VICTORY: "VICTORY",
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
  tokensCollected: 0,
  tokensLost: 0,
  machineryPower: 0, // 0..100% activated by collecting tokens
  dpr: window.devicePixelRatio || 1,
};
const backgroundCanvas = document.createElement("canvas");
backgroundCanvas.width = CONFIG.LOGICAL_WIDTH;
backgroundCanvas.height = CONFIG.LOGICAL_HEIGHT;
const backgroundContext = backgroundCanvas.getContext("2d");

// Background turbines & rotating machinery
const turbines = [
  { x: 640, y: 430, radius: 135, blades: 12, angle: 0, speed: 1.4, color: "#1e293b", isMain: true },
  { x: 260, y: 480, radius: 68, blades: 8, angle: 0.4, speed: -2.1, color: "#1a2230", isMain: false },
  { x: 1020, y: 480, radius: 68, blades: 8, angle: 1.1, speed: -2.1, color: "#1a2230", isMain: false },
];

// Interconnected gear trains (synchronized by tooth ratios & alternating directions)
const gearTrains = [
  {
    baseSpeed: 1.1,
    gears: [
      { x: 155, y: 310, radius: 46, teeth: 14, angle: 0, dir: 1, color: "#283548" },
      { x: 235, y: 310, radius: 30, teeth: 9, angle: 0.25, dir: -1, color: "#334155" },
      { x: 295, y: 355, radius: 40, teeth: 12, angle: 0.1, dir: 1, color: "#1e293b" },
    ],
  },
  {
    baseSpeed: -1.35,
    gears: [
      { x: 1125, y: 310, radius: 48, teeth: 16, angle: 0, dir: 1, color: "#283548" },
      { x: 1042, y: 310, radius: 32, teeth: 10, angle: 0.3, dir: -1, color: "#334155" },
      { x: 982, y: 358, radius: 38, teeth: 12, angle: 0.15, dir: 1, color: "#1e293b" },
    ],
  },
];

// Spinning flywheels with different sizes, speeds, directions & timing marks
const flywheels = [
  { x: 455, y: 425, radius: 56, spokes: 6, angle: 0, speed: 2.2, rimColor: "#334155", markColor: "#38bdf8" },
  { x: 825, y: 425, radius: 56, spokes: 6, angle: Math.PI / 6, speed: -2.2, rimColor: "#334155", markColor: "#f59e0b" },
  { x: 640, y: 265, radius: 42, spokes: 4, angle: 0, speed: 3.1, rimColor: "#475569", markColor: "#f59e0b" },
];

const warningLights = [
  { x: 170, y: 205, color: "#f59e0b", phase: 0 },
  { x: 1110, y: 205, color: "#ef4444", phase: Math.PI },
  { x: 515, y: 155, color: "#f59e0b", phase: 0.8 },
  { x: 765, y: 155, color: "#f59e0b", phase: 2.4 },
];

// Shared platform & ladder geometry for rendering and collision
const platforms = [
  { x: 40, y: 220, w: 340, h: 16, ledgeGuard: true },   // Protected upper-left ledge
  { x: 900, y: 220, w: 340, h: 16, ledgeGuard: false }, // Exposed upper-right ledge
  { x: 80, y: 540, w: 360, h: 16, ledgeGuard: true },   // Protected lower-left ledge
  { x: 840, y: 540, w: 360, h: 16, ledgeGuard: false }, // Exposed lower-right ledge
  { x: 440, y: 570, w: 400, h: 16, ledgeGuard: false }, // Exposed central catwalk above water
];

const ladders = [
  { x: 220, yTop: 220, yBottom: 540, width: 32 },
  { x: 1030, yTop: 220, yBottom: 540, width: 32 },
];

// Blocked passages unlocked by synchronizing gear trains
const blockedPassages = [
  { x: 365, y: 150, w: 16, h: 70, trainIndex: 0, unlocked: false, label: "GATE-A" },
  { x: 840, y: 470, w: 16, h: 70, trainIndex: 1, unlocked: false, label: "GATE-B" },
];

// Moving industrial shuttle platforms
const movingPlatforms = [
  { x: 500, y: 350, w: 120, h: 14, baseX: 500, baseY: 350, rangeX: 140, rangeY: 0, speed: 1.3, phase: 0, dx: 0, dy: 0 },
  { x: 380, y: 245, w: 110, h: 14, baseX: 380, baseY: 245, rangeX: 0, rangeY: 75, speed: 1.6, phase: 1.2, dx: 0, dy: 0 },
  { x: 790, y: 245, w: 110, h: 14, baseX: 790, baseY: 245, rangeX: 0, rangeY: 75, speed: 1.6, phase: 3.1, dx: 0, dy: 0 },
];

// Moving high-voltage hazards (active in Sector 02+)
const movingHazards = [];

// Electrical sparks & falling machinery parts
const sparks = [];
const fallingParts = [];
let fallingPartTimer = 4.0;

// Multi-step puzzle state
const puzzle = {
  step: 1,
  completed: false,
  objectives: [
    "STEP 1/3: Sync Gear Train A (F/Click) to unlock GATE-A",
    "STEP 2/3: Collect 2 Energy Tokens to power Dynamo (50%)",
    "STEP 3/3: Unlock GATE-B & reach 100% Dynamo Power",
  ],
};
const torqueSpike = {
  timer: 7.0,        // Countdown to next spike
  activeTimer: 0,    // Duration of active backspin
  duration: 3.0,
};

// Periodic wind gust system
const wind = {
  timer: 3.5,
  activeTimer: 0,
  direction: 1, // 1 = right, -1 = left
  intensityLevel: "CALM", // CALM | LOW | MED | HIGH
  targetForce: 0,
  currentForce: 0,
};

// Lightweight tokens on exposed & protected ledges
const tokens = [
  { x: 140, y: 204, vx: 0, vy: 0, r: 9, collected: false, lost: false, onGround: true },
  { x: 1050, y: 204, vx: 0, vy: 0, r: 9, collected: false, lost: false, onGround: true },
  { x: 640, y: 554, vx: 0, vy: 0, r: 9, collected: false, lost: false, onGround: true },
  { x: 960, y: 524, vx: 0, vy: 0, r: 9, collected: false, lost: false, onGround: true },
];

const machineryStartAngles = {
  turbines: turbines.map((turbine) => turbine.angle),
  gears: gearTrains.map((train) => train.gears.map((gear) => gear.angle)),
  flywheels: flywheels.map((wheel) => wheel.angle),
};

const keys = {};
const justPressed = {};

// Multiple independently controlled stroboscope assemblies (Nodes A, B, C)
const strobeNodes = [
  { id: "NODE-A", key: "1", target: "Gear Train A", shutterAngle: 0, shutterSpeed: 2.3, freezeTimer: 0, cooldown: 0, maxCooldown: 0.8 },
  { id: "NODE-B", key: "2", target: "Gear Train B", shutterAngle: 1.1, shutterSpeed: 2.8, freezeTimer: 0, cooldown: 0, maxCooldown: 0.8 },
  { id: "NODE-C", key: "3", target: "Flywheels", shutterAngle: 2.2, shutterSpeed: 3.3, freezeTimer: 0, cooldown: 0, maxCooldown: 0.8 },
];
const strobe = {
  shutterAngle: 0,
  shutterSpeed: 2.5, // rad/s, adjustable with Q / E
  flashAlpha: 0,
  flashColor: "186, 230, 253",
  freezeTimer: 0,
  freezeDuration: 2.5,
  cooldown: 0,
  maxCooldown: 0.8,
  surgeTimer: 0,
  feedbackText: "",
  feedbackColor: "#38bdf8",
  feedbackTimer: 0,
};

const player = {
  x: 160,
  y: 496,
  width: 28,
  height: 44,
  vx: 0,
  vy: 0,
  speed: 280,
  climbSpeed: 190,
  jumpForce: -560,
  gravity: 1350,
  facing: 1,
  onGround: false,
  isClimbing: false,
  ridingPlatform: null,
  knockbackTimer: 0,
  health: 100,
  maxHealth: 100,
  state: "IDLE",
  animTime: 0,
};

const screenShake = {
  intensity: 0,
};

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
  if (newState !== GAME_STATES.PLAYING) {
    clearInputState();
  }
  game.state = newState;

  if (newState === GAME_STATES.MENU) {
    menuOverlay.classList.remove("hidden");
    strobe.freezeTimer = 0;
    strobeNodes.forEach((node) => {
      node.freezeTimer = 0;
    });
  } else {
    menuOverlay.classList.add("hidden");
  }
  updateAmbience();
}

function clearInputState() {
  for (const code in keys) {
    keys[code] = false;
  }
  for (const code in justPressed) {
    justPressed[code] = false;
  }
}

function updateSoundUI() {
  muteIcon.textContent = game.muted || game.volume === 0 ? "🔇" : "🔊";
  muteText.textContent = game.muted ? "AUDIO: OFF" : "AUDIO: ON";
  btnMute.setAttribute("aria-pressed", String(game.muted));
  volumeValue.textContent = `${Math.round(game.volume * 100)}%`;
  updateAmbience();
}

// ============================================================================
// Web Audio API Industrial Sound Synthesizer
// ============================================================================

let audioCtx = null;
let ambienceGain = null;

function ensureAudio() {
  if (!audioCtx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    audioCtx = new AudioCtx();

    // Continuous low-frequency turbine ambience
    const osc = audioCtx.createOscillator();
    const filter = audioCtx.createBiquadFilter();
    ambienceGain = audioCtx.createGain();
    osc.type = "sawtooth";
    osc.frequency.value = 58;
    filter.type = "lowpass";
    filter.frequency.value = 140;
    ambienceGain.gain.value = 0;

    osc.connect(filter);
    filter.connect(ambienceGain);
    ambienceGain.connect(audioCtx.destination);
    osc.start();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume();
  }
  return audioCtx;
}

function updateAmbience() {
  if (!ambienceGain || !audioCtx) return;
  const target = !game.muted && game.state === GAME_STATES.PLAYING ? game.volume * 0.08 : 0;
  ambienceGain.gain.setTargetAtTime(target, audioCtx.currentTime, 0.1);
}

function playStrobeSound(isGood) {
  if (game.muted || game.volume === 0) return;
  const ctx = ensureAudio();
  if (!ctx) return;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = isGood ? "sine" : "sawtooth";
  osc.frequency.setValueAtTime(isGood ? 880 : 180, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(isGood ? 440 : 90, ctx.currentTime + 0.14);
  gain.gain.setValueAtTime(game.volume * 0.18, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.16);
}

function playImpactSound() {
  if (game.muted || game.volume === 0) return;
  const ctx = ensureAudio();
  if (!ctx) return;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "square";
  osc.frequency.setValueAtTime(140, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(45, ctx.currentTime + 0.22);
  gain.gain.setValueAtTime(game.volume * 0.22, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.24);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.25);
}

function playTokenSound() {
  if (game.muted || game.volume === 0) return;
  const ctx = ensureAudio();
  if (!ctx) return;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(523.25, ctx.currentTime);
  osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.07);
  gain.gain.setValueAtTime(game.volume * 0.18, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.22);
}

// ============================================================================
// Menu Event Listeners
// ============================================================================

function loadLevel(level) {
  movingHazards.length = 0;

  if (level >= 2) {
    // Sector 02+: Split platforms (no central safety bridge) & moving hazards
    platforms.length = 0;
    platforms.push(
      { x: 40, y: 220, w: 230, h: 16, ledgeGuard: true },
      { x: 1010, y: 220, w: 230, h: 16, ledgeGuard: false },
      { x: 80, y: 540, w: 250, h: 16, ledgeGuard: false },
      { x: 950, y: 540, w: 250, h: 16, ledgeGuard: false }
    );

    movingHazards.push(
      { x: 460, y: 290, baseX: 460, baseY: 290, rangeX: 160, rangeY: 0, speed: 2.2, phase: 0, r: 16 },
      { x: 780, y: 460, baseX: 780, baseY: 460, rangeX: 150, rangeY: 0, speed: 2.6, phase: 1.5, r: 16 },
      { x: 640, y: 380, baseX: 640, baseY: 380, rangeX: 0, rangeY: 110, speed: 2.0, phase: 0.7, r: 18 }
    );
  } else {
    // Sector 01: Guided layout
    platforms.length = 0;
    platforms.push(
      { x: 40, y: 220, w: 340, h: 16, ledgeGuard: true },
      { x: 900, y: 220, w: 340, h: 16, ledgeGuard: false },
      { x: 80, y: 540, w: 360, h: 16, ledgeGuard: true },
      { x: 840, y: 540, w: 360, h: 16, ledgeGuard: false },
      { x: 440, y: 570, w: 400, h: 16, ledgeGuard: false }
    );
  }
}

function startOperation() {
  ensureAudio();
  clearInputState();
  loadLevel(game.selectedLevel);
  game.elapsedTime = 0;
  game.tokensCollected = 0;
  game.tokensLost = 0;
  game.machineryPower = 0;
  player.x = 160;
  player.y = 496;
  player.vx = 0;
  player.vy = 0;
  player.isClimbing = false;
  player.onGround = true;
  player.ridingPlatform = null;
  player.knockbackTimer = 0;
  player.health = player.maxHealth;
  player.facing = 1;
  player.state = "IDLE";
  player.animTime = 0;
  screenShake.intensity = 0;

  turbines.forEach((turbine, index) => {
    turbine.angle = machineryStartAngles.turbines[index];
  });
  gearTrains.forEach((train, trainIndex) => {
    train.gears.forEach((gear, gearIndex) => {
      gear.angle = machineryStartAngles.gears[trainIndex][gearIndex];
    });
  });
  flywheels.forEach((wheel, index) => {
    wheel.angle = machineryStartAngles.flywheels[index];
  });
  strobe.shutterAngle = 0;
  strobe.shutterSpeed = 2.5;
  strobe.flashAlpha = 0;
  strobe.freezeTimer = 0;
  strobe.cooldown = 0;
  strobe.maxCooldown = 0.8;
  strobe.surgeTimer = 0;
  strobe.feedbackText = "";
  strobe.feedbackTimer = 0;
  strobeNodes.forEach((node, index) => {
    node.shutterAngle = [0, 1.1, 2.2][index];
    node.freezeTimer = 0;
    node.cooldown = 0;
    node.maxCooldown = 0.8;
  });
  torqueSpike.timer = 7;
  torqueSpike.activeTimer = 0;
  wind.timer = 3.5;
  wind.activeTimer = 0;
  wind.direction = 1;
  wind.intensityLevel = "CALM";
  wind.targetForce = 0;
  wind.currentForce = 0;
  fallingParts.length = 0;
  fallingPartTimer = 4;
  sparks.length = 0;
  movingPlatforms.forEach((platform, index) => {
    platform.phase = [0, 1.2, 3.1][index];
    platform.x = platform.baseX;
    platform.y = platform.baseY;
    platform.dx = 0;
    platform.dy = 0;
    platform.offlineTimer = 0;
  });

  puzzle.step = 1;
  puzzle.completed = false;
  for (const p of blockedPassages) p.unlocked = false;
  const startPositions = game.selectedLevel === 1 ? [
    { x: 140, y: 204 },
    { x: 1050, y: 204 },
    { x: 640, y: 554 },
    { x: 960, y: 524 },
  ] : [
    { x: 140, y: 204 },
    { x: 1050, y: 204 },
    { x: 250, y: 524 },
    { x: 1080, y: 524 },
  ];
  tokens.forEach((t, i) => {
    t.x = startPositions[i].x;
    t.y = startPositions[i].y;
    t.vx = 0;
    t.vy = 0;
    t.collected = false;
    t.lost = false;
    t.onGround = true;
  });
  setGameState(GAME_STATES.PLAYING);
}

btnStart.addEventListener("click", () => {
  startOperation();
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
  const dpr = Math.min(window.devicePixelRatio || 1, CONFIG.MAX_DEVICE_PIXEL_RATIO);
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

  canvas.width = Math.round(CONFIG.LOGICAL_WIDTH * dpr);
  canvas.height = Math.round(CONFIG.LOGICAL_HEIGHT * dpr);
}

function isGearSafeForBoarding(gear) {
  // Safe boarding position when gear spokes/platform align near horizontal (every 90 deg)
  const step = Math.PI / 2;
  const mod = ((gear.angle % step) + step) % step;
  const dist = Math.min(mod, step - mod);
  return dist < 0.28; // ~16 degrees tolerance
}

function checkPassageUnlock() {
  for (const p of blockedPassages) {
    if (p.unlocked) continue;
    const primaryGear = gearTrains[p.trainIndex].gears[0];
    if (isGearSafeForBoarding(primaryGear)) {
      p.unlocked = true;
      strobe.feedbackText = `${p.label} UNLOCKED!`;
      strobe.feedbackColor = "#4ade80";
      strobe.feedbackTimer = 1.8;
    }
  }
}

function drawMechanicalPathways(context) {
  // Connect flywheels to the central DYNAMO-01 generator coils
  const coilHub = { x: 640, y: 185 };
  context.save();
  for (const fw of flywheels) {
    context.strokeStyle = "#334155";
    context.lineWidth = 6;
    context.beginPath();
    context.moveTo(fw.x, fw.y);
    context.lineTo(coilHub.x, coilHub.y);
    context.stroke();

    // Animated energy pulse along pathway when machinery is powered or frozen in sync
    const pulseColor = strobe.freezeTimer > 0 ? "#22d3ee" : "#f59e0b";
    context.strokeStyle = pulseColor;
    context.lineWidth = 2;
    context.setLineDash([10, 14]);
    context.lineDashOffset = -game.elapsedTime * 60;
    context.beginPath();
    context.moveTo(fw.x, fw.y);
    context.lineTo(coilHub.x, coilHub.y);
    context.stroke();
    context.setLineDash([]);
  }
  context.restore();
}

function drawBlockedPassages(context) {
  for (const p of blockedPassages) {
    if (p.unlocked) continue;
    context.save();
    context.fillStyle = "#1e293b";
    context.strokeStyle = "#ef4444";
    context.lineWidth = 2;
    context.fillRect(p.x, p.y, p.w, p.h);
    context.strokeRect(p.x, p.y, p.w, p.h);

    // Hazard bars
    context.fillStyle = "#ef4444";
    for (let y = p.y + 8; y < p.y + p.h - 8; y += 16) {
      context.fillRect(p.x + 2, y, p.w - 4, 5);
    }

    context.fillStyle = "#fca5a5";
    context.font = "bold 10px system-ui, sans-serif";
    context.textAlign = "center";
    context.fillText(p.label, p.x + p.w / 2, p.y - 8);
    context.restore();
  }
}

function getShutterSyncQuality() {
  const step = Math.PI / 2;
  const mod = ((strobe.shutterAngle % step) + step) % step;
  const dist = Math.min(mod, step - mod);
  if (dist < 0.14) return "PERFECT";
  if (dist < 0.30) return "GOOD";
  return "DESYNC";
}

function triggerNodeFlash(nodeIndex) {
  const node = strobeNodes[nodeIndex];
  if (!node || game.state !== GAME_STATES.PLAYING || node.cooldown > 0) {
    return;
  }

  const step = Math.PI / 2;
  const mod = ((node.shutterAngle % step) + step) % step;
  const dist = Math.min(mod, step - mod);
  const quality = dist < 0.16 ? "PERFECT" : dist < 0.34 ? "GOOD" : "DESYNC";

  strobe.feedbackTimer = 1.4;
  if (quality === "PERFECT" || quality === "GOOD") {
    node.freezeTimer = quality === "PERFECT" ? 2.8 : 2.0;
    node.maxCooldown = quality === "PERFECT" ? 0.5 : 0.8;
    node.cooldown = node.maxCooldown;
    strobe.flashAlpha = 0.75;
    strobe.flashColor = "186, 230, 253";
    strobe.feedbackText = `${node.id} ${quality}!`;
    strobe.feedbackColor = "#22d3ee";
    playStrobeSound(true);
    checkPassageUnlock();
  } else {
    node.freezeTimer = 0;
    node.maxCooldown = 1.6;
    node.cooldown = 1.6;
    strobe.flashAlpha = 0.55;
    strobe.flashColor = "239, 68, 68";
    strobe.surgeTimer = 2.0;
    screenShake.intensity = 7;
    playStrobeSound(false);
    strobe.feedbackText = `${node.id} DESYNC! SURGE`;
    strobe.feedbackColor = "#ef4444";
  }
}

function triggerStrobeFlash() {
  if (game.state !== GAME_STATES.PLAYING || strobe.cooldown > 0) {
    return;
  }

  const quality = getShutterSyncQuality();
  strobe.feedbackTimer = 1.4;

  if (quality === "PERFECT") {
    strobe.flashAlpha = 0.95;
    strobe.flashColor = "186, 230, 253";
    strobe.freezeTimer = 2.8;
    strobe.maxCooldown = 0.5;
    strobe.cooldown = 0.5;
    strobe.surgeTimer = 0;
    strobe.feedbackText = "SYNC: PERFECT!";
    strobe.feedbackColor = "#22d3ee";
    checkPassageUnlock();
  } else if (quality === "GOOD") {
    strobe.flashAlpha = 0.75;
    strobe.flashColor = "186, 230, 253";
    strobe.freezeTimer = 2.0;
    strobe.maxCooldown = 0.8;
    strobe.cooldown = 0.8;
    strobe.feedbackText = "SYNC: GOOD";
    strobe.feedbackColor = "#38bdf8";
    checkPassageUnlock();
  } else {
    // Incorrect timing: overload surge + longer cooldown penalty, no freeze
    strobe.flashAlpha = 0.65;
    strobe.flashColor = "239, 68, 68";
    strobe.freezeTimer = 0;
    strobe.maxCooldown = 1.8;
    strobe.cooldown = 1.8;
    strobe.surgeTimer = 2.5;
    strobe.feedbackText = "DESYNC! OVERLOAD SURGE";
    strobe.feedbackColor = "#ef4444";
  }
}

canvas.addEventListener("pointerdown", (event) => {
  if (event.button === 0 && game.state === GAME_STATES.PLAYING) {
    triggerStrobeFlash();
  }
});

window.addEventListener("keydown", (event) => {
  if (game.state === GAME_STATES.PLAYING && ["Space", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.code)) {
    event.preventDefault();
  }
  keys[event.code] = true;
  if (!event.repeat) {
    justPressed[event.code] = true;
  }

  if (!event.repeat && event.code === "KeyF" && game.state === GAME_STATES.PLAYING) {
    triggerStrobeFlash();
  } else if (!event.repeat && event.code === "Digit1" && game.state === GAME_STATES.PLAYING) {
    triggerNodeFlash(0);
  } else if (!event.repeat && event.code === "Digit2" && game.state === GAME_STATES.PLAYING) {
    triggerNodeFlash(1);
  } else if (!event.repeat && event.code === "Digit3" && game.state === GAME_STATES.PLAYING) {
    triggerNodeFlash(2);
  } else if (event.code === "KeyQ" && game.state === GAME_STATES.PLAYING) {
    strobe.shutterSpeed = Math.max(0.5, strobe.shutterSpeed - 0.5);
  } else if (event.code === "KeyE" && game.state === GAME_STATES.PLAYING) {
    strobe.shutterSpeed = Math.min(6.0, strobe.shutterSpeed + 0.5);
  } else if (!event.repeat && (event.code === "Space" || event.code === "Enter" || event.code === "KeyR") &&
    (game.state === GAME_STATES.GAME_OVER || game.state === GAME_STATES.VICTORY)) {
    startOperation();
  } else if (!event.repeat && (event.code === "KeyP" || event.code === "Escape")) {
    if (game.state === GAME_STATES.PLAYING) {
      setGameState(GAME_STATES.PAUSED);
    } else if (game.state === GAME_STATES.PAUSED) {
      setGameState(GAME_STATES.PLAYING);
    }
  } else if (!event.repeat && event.code === "KeyM" &&
    (game.state === GAME_STATES.PAUSED || game.state === GAME_STATES.GAME_OVER || game.state === GAME_STATES.VICTORY)) {
    setGameState(GAME_STATES.MENU);
  }
});

window.addEventListener("keyup", (event) => {
  keys[event.code] = false;
});

window.addEventListener("resize", resizeCanvas);
window.addEventListener("blur", clearInputState);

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

function drawLadders(context) {
  for (const lad of ladders) {
    context.strokeStyle = "#64748b";
    context.lineWidth = 3;

    // Side rails
    context.beginPath();
    context.moveTo(lad.x, lad.yTop);
    context.lineTo(lad.x, lad.yBottom);
    context.moveTo(lad.x + lad.width, lad.yTop);
    context.lineTo(lad.x + lad.width, lad.yBottom);
    context.stroke();

    // Rungs
    context.lineWidth = 2;
    for (let ry = lad.yTop + 16; ry < lad.yBottom; ry += 20) {
      context.beginPath();
      context.moveTo(lad.x, ry);
      context.lineTo(lad.x + lad.width, ry);
      context.stroke();
    }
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
// Player Physics, Collision & Responsive Animation
// ============================================================================

function circleIntersectsRect(cx, cy, r, rx, ry, rw, rh) {
  const closestX = Math.max(rx, Math.min(cx, rx + rw));
  const closestY = Math.max(ry, Math.min(cy, ry + rh));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy < r * r;
}

function applyKnockback(fromX, fromY, forceX = 360, forceY = -320, message = "⚠ MACHINERY IMPACT!") {
  const px = player.x + player.width / 2;
  const py = player.y + player.height / 2;
  const dirX = px >= fromX ? 1 : -1;
  player.vx = dirX * forceX;
  player.vy = forceY;
  player.onGround = false;
  player.isClimbing = false;
  player.ridingPlatform = null;
  player.knockbackTimer = 0.35;
  player.health = Math.max(0, player.health - 20);
  screenShake.intensity = 10;
  playImpactSound();

  if (player.health <= 0) {
    setGameState(GAME_STATES.GAME_OVER);
  }

  strobe.feedbackText = message;
  strobe.feedbackColor = "#ef4444";
  strobe.feedbackTimer = 1.1;
}

function getOverlappingLadder() {
  const pxCenter = player.x + player.width / 2;
  const pBottom = player.y + player.height;
  return ladders.find(
    (l) =>
      pxCenter >= l.x - 6 &&
      pxCenter <= l.x + l.width + 6 &&
      pBottom >= l.yTop &&
      player.y <= l.yBottom
  );
}

function updatePlayer(dt) {
  const moveLeft = keys["ArrowLeft"] || keys["KeyA"];
  const moveRight = keys["ArrowRight"] || keys["KeyD"];
  const moveUp = keys["ArrowUp"] || keys["KeyW"];
  const moveDown = keys["ArrowDown"] || keys["KeyS"];
  const jumpPressed = justPressed["Space"] || justPressed["ArrowUp"] || justPressed["KeyW"];

  if (player.ridingPlatform) {
    const platform = player.ridingPlatform;
    const previousLeft = platform.x - platform.dx;
    if (
      platform.offlineTimer > 0 ||
      player.x + player.width <= previousLeft + 4 ||
      player.x >= previousLeft + platform.w - 4
    ) {
      player.ridingPlatform = null;
      player.onGround = false;
    } else {
      player.x += platform.dx;
      player.y += platform.dy;
    }
  }

  if (player.knockbackTimer > 0) {
    player.knockbackTimer = Math.max(0, player.knockbackTimer - dt);
  }

  // Smooth horizontal movement & momentum (paused during knock-back)
  if (player.knockbackTimer <= 0) {
    let targetVx = 0;
    if (moveLeft) {
      targetVx -= player.speed;
      player.facing = -1;
    }
    if (moveRight) {
      targetVx += player.speed;
      player.facing = 1;
    }
    const accel = player.onGround ? 18 : 10;
    player.vx += (targetVx - player.vx) * Math.min(1, accel * dt);
  } else {
    // Air/ground momentum damping during knock-back
    player.vx *= Math.pow(0.4, dt);
  }

  const ladder = getOverlappingLadder();

  // Start climbing if pressing up/down on a ladder
  if (ladder && (moveUp || moveDown)) {
    player.isClimbing = true;
    player.onGround = false;
    player.vx = 0;
    player.x = ladder.x + ladder.width / 2 - player.width / 2;
  } else if (!ladder) {
    player.isClimbing = false;
  }

  if (player.isClimbing) {
    player.vy = 0;
    if (moveUp) player.vy = -player.climbSpeed;
    if (moveDown) player.vy = player.climbSpeed;
    player.y += player.vy * dt;

    // Exit ladder at top or bottom
    if (player.y + player.height <= ladder.yTop) {
      player.y = ladder.yTop - player.height;
      player.isClimbing = false;
      player.onGround = true;
    } else if (player.y + player.height >= ladder.yBottom) {
      player.y = ladder.yBottom - player.height;
      player.isClimbing = false;
      player.onGround = true;
    }
  } else {
    // Jump
    if (jumpPressed && player.onGround) {
      player.vy = player.jumpForce;
      player.onGround = false;
      player.ridingPlatform = null;
    }

    // Gravity & falling
    player.vy += player.gravity * dt;
    player.x += player.vx * dt;

    const prevBottom = player.y + player.height;
    player.y += player.vy * dt;
    const newBottom = player.y + player.height;

    player.onGround = false;

    // Platform top collision (landing when falling)
    if (player.vy >= 0) {
      for (const plat of platforms) {
        const withinX =
          player.x + player.width > plat.x + 4 && player.x < plat.x + plat.w - 4;
        if (withinX && prevBottom <= plat.y + 6 && newBottom >= plat.y) {
          player.y = plat.y - player.height;
          player.vy = 0;
          player.onGround = true;
          player.ridingPlatform = null;
          break;
        }
      }

      // Moving platforms collision (with carry, skipped during temporary failure)
      if (!player.onGround) {
        for (const mp of movingPlatforms) {
          if (mp.offlineTimer > 0) continue;
          const withinX =
            player.x + player.width > mp.x + 4 && player.x < mp.x + mp.w - 4;
          if (withinX && prevBottom <= mp.y + 8 && newBottom >= mp.y) {
            player.y = mp.y - player.height;
            player.vy = 0;
            player.onGround = true;
            player.ridingPlatform = mp;
            break;
          }
        }
      }

      // Safe boarding on frozen, aligned gears & flywheels
      if (!player.onGround && strobe.freezeTimer > 0) {
        for (const train of gearTrains) {
          for (const gear of train.gears) {
            if (!isGearSafeForBoarding(gear)) continue;
            const topY = gear.y - gear.radius + 6;
            const withinX =
              player.x + player.width > gear.x - gear.radius * 0.7 &&
              player.x < gear.x + gear.radius * 0.7;
            if (withinX && prevBottom <= topY + 8 && newBottom >= topY) {
              player.y = topY - player.height;
              player.vy = 0;
              player.onGround = true;
              player.ridingPlatform = null;
              break;
            }
          }
          if (player.onGround) break;
        }

        if (!player.onGround) {
          for (const fw of flywheels) {
            const topY = fw.y - fw.radius + 4;
            const withinX =
              player.x + player.width > fw.x - fw.radius * 0.75 &&
              player.x < fw.x + fw.radius * 0.75;
            if (withinX && prevBottom <= topY + 8 && newBottom >= topY) {
              player.y = topY - player.height;
              player.vy = 0;
              player.onGround = true;
              player.ridingPlatform = null;
              break;
            }
          }
        }
      }
    }

    // Tailrace water hazard: splash knock-back
    if (player.y + player.height > 585) {
      player.y = 585 - player.height;
      if (player.knockbackTimer <= 0) {
        applyKnockback(CONFIG.LOGICAL_WIDTH / 2, 620, 260, -480, "⚠ WATER HAZARD!");
      }
    }
  }

  // Unfrozen rotating machinery hazard collision (gears, flywheels, turbines)
  if (player.knockbackTimer <= 0 && !player.isClimbing) {
    let hit = false;
    for (const [trainIndex, train] of gearTrains.entries()) {
      if (strobe.freezeTimer > 0 || strobeNodes[trainIndex].freezeTimer > 0) continue;
      for (const gear of train.gears) {
        if (circleIntersectsRect(gear.x, gear.y, gear.radius - 4, player.x, player.y, player.width, player.height)) {
          applyKnockback(gear.x, gear.y, 380, -320, "⚠ SPINNING GEAR IMPACT!");
          hit = true;
          break;
        }
      }
      if (hit) break;
    }

    if (!hit && strobe.freezeTimer <= 0 && strobeNodes[2].freezeTimer <= 0) {
      for (const fw of flywheels) {
        if (circleIntersectsRect(fw.x, fw.y, fw.radius - 4, player.x, player.y, player.width, player.height)) {
          applyKnockback(fw.x, fw.y, 380, -320, "⚠ FLYWHEEL IMPACT!");
          hit = true;
          break;
        }
      }
    }
  }

  // Moving high-voltage hazards (always active, even during strobe freeze)
  if (player.knockbackTimer <= 0 && !player.isClimbing) {
    for (const h of movingHazards) {
      if (circleIntersectsRect(h.x, h.y, h.r, player.x, player.y, player.width, player.height)) {
        applyKnockback(h.x, h.y, 420, -360, "⚡ HIGH-VOLTAGE HAZARD!");
        break;
      }
    }
  }

  // Horizontal screen bounds
  player.x = Math.max(16, Math.min(CONFIG.LOGICAL_WIDTH - player.width - 16, player.x));

  // Blocked passage collision
  for (const p of blockedPassages) {
    if (p.unlocked) continue;
    const overlapY = player.y + player.height > p.y && player.y < p.y + p.h;
    if (overlapY && player.x + player.width > p.x && player.x < p.x + p.w) {
      if (player.vx > 0) player.x = p.x - player.width;
      else if (player.vx < 0) player.x = p.x + p.w;
      player.vx = 0;
    }
  }

  // Animation state
  if (player.isClimbing) {
    player.state = "CLIMB";
    if (Math.abs(player.vy) > 5) player.animTime += dt * 8;
  } else if (!player.onGround) {
    player.state = player.vy < 0 ? "JUMP" : "FALL";
    player.animTime += dt * 4;
  } else if (Math.abs(player.vx) > 20) {
    player.state = "RUN";
    player.animTime += dt * 12;
  } else {
    player.state = "IDLE";
    player.animTime += dt * 2.5;
  }
}

function drawPlayer(context) {
  const cx = player.x + player.width / 2;
  const cy = player.y + player.height / 2;
  const bob = player.state === "IDLE" ? Math.sin(player.animTime) * 1.5 : 0;
  const swing =
    player.state === "RUN" || player.state === "CLIMB"
      ? Math.sin(player.animTime) * 7
      : 0;

  context.save();
  context.translate(cx, cy + bob);
  context.scale(player.facing, 1);

  // Legs
  context.strokeStyle = "#334155";
  context.lineWidth = 5;
  context.lineCap = "round";
  const legSpread = player.state === "JUMP" ? 5 : player.state === "FALL" ? 7 : swing;
  context.beginPath();
  context.moveTo(-4, 6);
  context.lineTo(-4 - legSpread * 0.6, 20);
  context.moveTo(4, 6);
  context.lineTo(4 + legSpread * 0.6, 20);
  context.stroke();

  // Torso (high-vis industrial vest)
  context.fillStyle = "#f59e0b";
  context.fillRect(-9, -10, 18, 18);
  context.fillStyle = "#1e293b";
  context.fillRect(-9, 2, 18, 6);

  // Arm
  context.strokeStyle = "#94a3b8";
  context.lineWidth = 4;
  const armOffset = player.state === "CLIMB" ? -swing : player.state === "JUMP" ? -8 : swing * 0.7;
  context.beginPath();
  context.moveTo(0, -6);
  context.lineTo(6 + armOffset * 0.5, 6 + (player.state === "JUMP" ? -8 : 0));
  context.stroke();

  // Head & Hard Hat
  context.fillStyle = "#e2e8f0";
  context.beginPath();
  context.arc(0, -16, 7, 0, Math.PI * 2);
  context.fill();

  // Hard hat dome
  context.fillStyle = "#38bdf8";
  context.beginPath();
  context.arc(0, -18, 8, Math.PI, 0);
  context.fill();
  context.fillRect(-9, -18, 20, 3);

  // Glowing visor/headlamp
  context.fillStyle = "#fef08a";
  context.fillRect(5, -20, 4, 3);

  context.restore();
}

function drawGear(context, gear) {
  context.save();
  context.translate(gear.x, gear.y);
  context.rotate(gear.angle);

  const toothDepth = 7;
  const innerR = gear.radius - toothDepth;

  // Gear teeth
  const isSafeFrozen = strobe.freezeTimer > 0 && isGearSafeForBoarding(gear);
  context.fillStyle = isSafeFrozen ? "#0e7490" : gear.color;
  context.strokeStyle = isSafeFrozen ? "#22d3ee" : "#475569";
  context.lineWidth = isSafeFrozen ? 2.5 : 1.5;
  context.beginPath();
  for (let i = 0; i < gear.teeth; i++) {
    const a1 = (i * Math.PI * 2) / gear.teeth;
    const a2 = ((i + 0.35) * Math.PI * 2) / gear.teeth;
    const a3 = ((i + 0.5) * Math.PI * 2) / gear.teeth;
    const a4 = ((i + 0.85) * Math.PI * 2) / gear.teeth;

    if (i === 0) context.moveTo(Math.cos(a1) * innerR, Math.sin(a1) * innerR);
    else context.lineTo(Math.cos(a1) * innerR, Math.sin(a1) * innerR);

    context.lineTo(Math.cos(a2) * gear.radius, Math.sin(a2) * gear.radius);
    context.lineTo(Math.cos(a3) * gear.radius, Math.sin(a3) * gear.radius);
    context.lineTo(Math.cos(a4) * innerR, Math.sin(a4) * innerR);
  }
  context.closePath();
  context.fill();
  context.stroke();

  // Inner cutout ring & axle
  context.fillStyle = "#0f172a";
  context.beginPath();
  context.arc(0, 0, innerR * 0.45, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = CONFIG.ACCENT_AMBER;
  context.beginPath();
  context.arc(0, 0, 5, 0, Math.PI * 2);
  context.fill();

  context.restore();
}

function drawFlywheel(context, fw) {
  context.save();
  context.translate(fw.x, fw.y);
  context.rotate(fw.angle);

  // Heavy outer rim
  context.strokeStyle = fw.rimColor;
  context.lineWidth = 10;
  context.beginPath();
  context.arc(0, 0, fw.radius, 0, Math.PI * 2);
  context.stroke();

  // Spokes
  context.strokeStyle = "#475569";
  context.lineWidth = 4;
  for (let i = 0; i < fw.spokes; i++) {
    const a = (i * Math.PI * 2) / fw.spokes;
    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(Math.cos(a) * (fw.radius - 4), Math.sin(a) * (fw.radius - 4));
    context.stroke();
  }

  // Timing / strobe reference marker on rim
  context.fillStyle = fw.markColor;
  context.fillRect(fw.radius - 8, -4, 10, 8);

  // Center hub
  context.fillStyle = "#1e293b";
  context.strokeStyle = fw.markColor;
  context.lineWidth = 2.5;
  context.beginPath();
  context.arc(0, 0, 12, 0, Math.PI * 2);
  context.fill();
  context.stroke();

  context.restore();
}

function drawShutterDisc(context) {
  const sx = 86;
  const sy = 74;
  const r = 34;

  context.save();
  context.translate(sx, sy);

  // Outer housing
  context.fillStyle = "rgba(15, 23, 42, 0.9)";
  context.strokeStyle = strobe.freezeTimer > 0 ? CONFIG.ACCENT_CYAN : "#334155";
  context.lineWidth = 2.5;
  context.beginPath();
  context.arc(0, 0, r + 6, 0, Math.PI * 2);
  context.fill();
  context.stroke();

  // Rotating slotted shutter disc
  context.rotate(strobe.shutterAngle);
  context.fillStyle = "#1e293b";
  context.beginPath();
  context.arc(0, 0, r, 0, Math.PI * 2);
  context.fill();

  // 4 shutter apertures
  context.fillStyle = strobe.freezeTimer > 0 ? "#22d3ee" : "#f59e0b";
  for (let i = 0; i < 4; i++) {
    context.save();
    context.rotate((i * Math.PI) / 2);
    context.beginPath();
    context.moveTo(8, -4);
    context.lineTo(r - 4, -7);
    context.lineTo(r - 4, 7);
    context.lineTo(8, 4);
    context.closePath();
    context.fill();
    context.restore();
  }

  // Alignment target notch at top of housing
  const syncNow = getShutterSyncQuality();
  context.fillStyle = syncNow === "PERFECT" ? "#22d3ee" : syncNow === "GOOD" ? "#38bdf8" : "#64748b";
  context.beginPath();
  context.moveTo(0, -r - 12);
  context.lineTo(-6, -r - 3);
  context.lineTo(6, -r - 3);
  context.closePath();
  context.fill();

  context.restore();

  // Shutter status & cooldown bar
  context.fillStyle = CONFIG.TEXT_COLOR;
  context.font = "bold 11px system-ui, sans-serif";
  context.textAlign = "left";
  context.textBaseline = "middle";
  context.fillText(`SHUTTER: ${strobe.shutterSpeed.toFixed(1)} rad/s (Q/E)`, sx + 48, sy - 14);
  context.fillStyle =
    strobe.surgeTimer > 0
      ? "#ef4444"
      : strobe.freezeTimer > 0
        ? CONFIG.ACCENT_CYAN
        : CONFIG.ACCENT_AMBER;
  context.fillText(
    strobe.freezeTimer > 0
      ? `GEARS FROZEN: ${strobe.freezeTimer.toFixed(1)}s`
      : strobe.surgeTimer > 0
        ? `SURGE! (${strobe.surgeTimer.toFixed(1)}s)`
        : "F / CLICK: STROBE FLASH",
    sx + 48,
    sy + 4
  );

  // Cooldown bar
  const barW = 150;
  const barH = 5;
  context.fillStyle = "#1e293b";
  context.fillRect(sx + 48, sy + 18, barW, barH);
  if (strobe.cooldown > 0) {
    const ratio = strobe.cooldown / strobe.maxCooldown;
    context.fillStyle = strobe.surgeTimer > 0 ? "#ef4444" : "#f59e0b";
    context.fillRect(sx + 48, sy + 18, barW * ratio, barH);
  } else {
    context.fillStyle = "#22d3ee";
    context.fillRect(sx + 48, sy + 18, barW, barH);
  }

  // Floating sync feedback
  if (strobe.feedbackTimer > 0) {
    context.save();
    context.globalAlpha = Math.min(1, strobe.feedbackTimer * 1.5);
    context.fillStyle = strobe.feedbackColor;
    context.font = "bold 15px system-ui, sans-serif";
    context.fillText(strobe.feedbackText, sx + 48, sy + 36);
    context.restore();
  }
}

function drawStrobeFlash(context) {
  if (strobe.flashAlpha <= 0.01) return;
  context.save();
  context.fillStyle = `rgba(${strobe.flashColor}, ${strobe.flashAlpha * 0.55})`;
  context.fillRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);
  context.restore();
}

function drawMovingPlatforms(context) {
  const isDestabilized = torqueSpike.activeTimer > 0;
  for (const mp of movingPlatforms) {
    context.save();
    if (mp.offlineTimer > 0) {
      // Temporary platform failure: dashed red outline
      context.strokeStyle = "rgba(239, 68, 68, 0.55)";
      context.setLineDash([6, 6]);
      context.lineWidth = 2;
      context.strokeRect(mp.x, mp.y, mp.w, mp.h);
      context.restore();
      continue;
    }

    if (isDestabilized) {
      // Visual jitter during backspin torque spike
      context.translate(0, Math.sin(game.elapsedTime * 45 + mp.phase) * 2.5);
    }

    context.fillStyle = isDestabilized ? "#3b1d26" : "#1e293b";
    context.fillRect(mp.x, mp.y, mp.w, mp.h);

    context.fillStyle = isDestabilized ? "#ef4444" : CONFIG.ACCENT_CYAN;
    context.fillRect(mp.x, mp.y, mp.w, 4);

    // Thruster/rail indicator nodes
    context.fillStyle = isDestabilized ? "#ef4444" : "#38bdf8";
    context.fillRect(mp.x + 6, mp.y + mp.h - 4, 12, 3);
    context.fillRect(mp.x + mp.w - 18, mp.y + mp.h - 4, 12, 3);

    context.restore();
  }
}

function updateSparks(dt) {
  // Emit electrical sparks from generator coils or torque spikes
  if (Math.random() < (torqueSpike.activeTimer > 0 ? 0.45 : 0.12)) {
    const sx = 550 + Math.random() * 180;
    const sy = 150 + Math.random() * 40;
    sparks.push({
      x: sx,
      y: sy,
      vx: (Math.random() - 0.5) * 180,
      vy: (Math.random() - 0.2) * 140,
      life: 0.4 + Math.random() * 0.35,
    });
  }

  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i];
    s.vy += 400 * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.life -= dt;
    if (s.life <= 0) sparks.splice(i, 1);
  }
}

function drawSparks(context) {
  context.save();
  for (const s of sparks) {
    context.fillStyle = s.life > 0.25 ? "#fef08a" : "#38bdf8";
    context.fillRect(s.x, s.y, 3, 3);
  }
  context.restore();
}

function updateFallingParts(dt) {
  fallingPartTimer -= dt;
  if (fallingPartTimer <= 0) {
    fallingParts.push({
      x: 120 + Math.random() * (CONFIG.LOGICAL_WIDTH - 240),
      y: -16,
      vy: 140 + Math.random() * 120,
      r: 10,
      rot: 0,
    });
    fallingPartTimer = Math.max(1.8, 4.5 - game.selectedLevel * 0.8);
  }

  for (let i = fallingParts.length - 1; i >= 0; i--) {
    const fp = fallingParts[i];
    fp.vy += 420 * dt;
    fp.y += fp.vy * dt;
    fp.rot += 5 * dt;

    if (
      game.state === GAME_STATES.PLAYING &&
      player.knockbackTimer <= 0 &&
      circleIntersectsRect(fp.x, fp.y, fp.r, player.x, player.y, player.width, player.height)
    ) {
      applyKnockback(fp.x, fp.y, 320, -280, "⚠ FALLING DEBRIS!");
      fallingParts.splice(i, 1);
      continue;
    }

    if (fp.y > CONFIG.LOGICAL_HEIGHT + 20) {
      fallingParts.splice(i, 1);
    }
  }
}

function drawFallingParts(context) {
  for (const fp of fallingParts) {
    context.save();
    context.translate(fp.x, fp.y);
    context.rotate(fp.rot);
    context.fillStyle = "#475569";
    context.strokeStyle = "#f59e0b";
    context.lineWidth = 2;
    context.fillRect(-fp.r, -fp.r * 0.6, fp.r * 2, fp.r * 1.2);
    context.strokeRect(-fp.r, -fp.r * 0.6, fp.r * 2, fp.r * 1.2);
    context.restore();
  }
}

function updateMovingHazards(dt) {
  for (const h of movingHazards) {
    h.phase += h.speed * dt;
    h.x = h.baseX + Math.sin(h.phase) * h.rangeX;
    h.y = h.baseY + Math.sin(h.phase) * h.rangeY;
  }
}

function drawMovingHazards(context) {
  for (const h of movingHazards) {
    context.save();
    context.translate(h.x, h.y);
    context.rotate(game.elapsedTime * 6);

    // High-voltage saw/arc drone
    context.fillStyle = "#7f1d1d";
    context.strokeStyle = "#ef4444";
    context.lineWidth = 2.5;
    context.beginPath();
    context.arc(0, 0, h.r, 0, Math.PI * 2);
    context.fill();
    context.stroke();

    // Electric arc spikes
    context.strokeStyle = "#fca5a5";
    context.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI * 2) / 6;
      context.beginPath();
      context.moveTo(Math.cos(a) * (h.r - 4), Math.sin(a) * (h.r - 4));
      context.lineTo(Math.cos(a) * (h.r + 6), Math.sin(a) * (h.r + 6));
      context.stroke();
    }

    context.restore();
  }
}

function updateMovingPlatforms(dt, time) {
  const destabilizeSpeed = torqueSpike.activeTimer > 0 ? 1.85 : 1.0;
  for (const mp of movingPlatforms) {
    if (mp.offlineTimer > 0) {
      mp.offlineTimer = Math.max(0, mp.offlineTimer - dt);
    } else if (torqueSpike.activeTimer > 0 && Math.random() < 0.008) {
      mp.offlineTimer = 1.8;
    }

    const prevX = mp.x;
    const prevY = mp.y;
    mp.phase += mp.speed * destabilizeSpeed * dt;
    mp.x = mp.baseX + Math.sin(mp.phase) * mp.rangeX;
    mp.y = mp.baseY + Math.sin(mp.phase) * mp.rangeY;
    mp.dx = mp.x - prevX;
    mp.dy = mp.y - prevY;
  }
}

function updateWind(dt) {
  if (wind.activeTimer > 0) {
    wind.activeTimer = Math.max(0, wind.activeTimer - dt);
    if (wind.activeTimer === 0) {
      wind.intensityLevel = "CALM";
      wind.targetForce = 0;
    }
  } else {
    wind.timer -= dt;
    if (wind.timer <= 0) {
      // Unpredictable gust pattern: random direction, intensity, and duration
      wind.direction = Math.random() < 0.5 ? -1 : 1;
      const roll = Math.random();
      if (roll < 0.35) {
        wind.intensityLevel = "LOW";
        wind.targetForce = 70 * wind.direction;
      } else if (roll < 0.75) {
        wind.intensityLevel = "MED";
        wind.targetForce = 125 * wind.direction;
      } else {
        wind.intensityLevel = "HIGH";
        wind.targetForce = 195 * wind.direction;
      }
      wind.activeTimer = 2.5 + Math.random() * 2.5;
      wind.timer = 4.5 + Math.random() * 4.5;
    }
  }

  // Smoothly ramp wind force with subtle turbulence
  const turbulence = wind.activeTimer > 0 ? Math.sin(game.elapsedTime * 9) * 18 : 0;
  wind.currentForce += (wind.targetForce + turbulence - wind.currentForce) * Math.min(1, 4 * dt);
}

function updateTokens(dt) {
  for (const t of tokens) {
    if (t.collected || t.lost) continue;

    // Wind pushes lightweight tokens horizontally
    t.vx += wind.currentForce * 1.15 * dt;
    t.vx *= Math.pow(0.25, dt);
    t.x += t.vx * dt;

    // Falling physics
    if (!t.onGround) {
      t.vy += 900 * dt;
    }
    const prevBottom = t.y + t.r;
    t.y += t.vy * dt;
    const newBottom = t.y + t.r;

    t.onGround = false;
    for (const plat of platforms) {
      const withinX = t.x > plat.x + 2 && t.x < plat.x + plat.w - 2;
      if (withinX && t.vy >= 0 && prevBottom <= plat.y + 8 && newBottom >= plat.y) {
        t.y = plat.y - t.r;
        t.vy = 0;
        t.onGround = true;

        // Ledge protection: bounce tokens back on guarded ledges
        if (plat.ledgeGuard) {
          if (t.x < plat.x + t.r + 4) {
            t.x = plat.x + t.r + 4;
            t.vx = Math.abs(t.vx) * 0.5;
          } else if (t.x > plat.x + plat.w - t.r - 4) {
            t.x = plat.x + plat.w - t.r - 4;
            t.vx = -Math.abs(t.vx) * 0.5;
          }
        }
        break;
      }
    }

    // Penalty when token falls into tailrace water
    if (t.y > 585) {
      t.lost = true;
      game.tokensLost += 1;
      strobe.surgeTimer = 2.0;
      strobe.feedbackText = "TOKEN LOST! SURGE PENALTY";
      strobe.feedbackColor = "#ef4444";
      strobe.feedbackTimer = 1.6;
      continue;
    }

    // Player collection activates machinery
    const dx = player.x + player.width / 2 - t.x;
    const dy = player.y + player.height / 2 - t.y;
    if (Math.hypot(dx, dy) < t.r + 20) {
      t.collected = true;
      game.tokensCollected += 1;
      game.machineryPower = Math.min(100, game.machineryPower + 25);
      playTokenSound();
      strobe.feedbackText = `MACHINERY POWER: ${game.machineryPower}%`;
      strobe.feedbackColor = "#22d3ee";
      strobe.feedbackTimer = 1.4;
    }
  }
}

function drawTokens(context) {
  for (const t of tokens) {
    if (t.collected || t.lost) continue;
    context.save();
    context.translate(t.x, t.y + (t.onGround ? Math.sin(game.elapsedTime * 4 + t.x * 0.05) * 2 : 0));

    // Glowing lightweight energy token
    context.fillStyle = "#38bdf8";
    context.strokeStyle = "#fef08a";
    context.lineWidth = 2;
    context.beginPath();
    context.arc(0, 0, t.r, 0, Math.PI * 2);
    context.fill();
    context.stroke();

    context.restore();
  }
}

function drawWindEffects(context, time) {
  if (Math.abs(wind.currentForce) < 12) return;

  const dir = wind.currentForce >= 0 ? 1 : -1;
  const speed = Math.abs(wind.currentForce) * 3.5;
  const alpha = Math.min(0.45, Math.abs(wind.currentForce) / 260);

  context.save();
  context.strokeStyle =
    wind.intensityLevel === "HIGH"
      ? `rgba(245, 158, 11, ${alpha})`
      : `rgba(186, 230, 253, ${alpha})`;
  context.lineWidth = wind.intensityLevel === "HIGH" ? 2.5 : 1.5;

  for (let i = 0; i < 14; i++) {
    const y = 95 + ((i * 43) % 460);
    const rawX = (i * 190 + time * speed * dir) % (CONFIG.LOGICAL_WIDTH + 160);
    const x = rawX < -80 ? rawX + CONFIG.LOGICAL_WIDTH + 160 : rawX;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + 55 * dir, y);
    context.stroke();
  }
  context.restore();
}

function drawWindHUD(context) {
  const wx = CONFIG.LOGICAL_WIDTH - 210;
  const wy = 46;

  context.save();
  context.fillStyle = "rgba(15, 23, 42, 0.85)";
  context.strokeStyle = wind.intensityLevel === "HIGH" ? "#f59e0b" : "#334155";
  context.lineWidth = 1.5;
  context.fillRect(wx, wy, 185, 48);
  context.strokeRect(wx, wy, 185, 48);

  const arrow = wind.intensityLevel === "CALM" ? "•" : wind.direction > 0 ? "→" : "←";
  context.fillStyle = CONFIG.TEXT_COLOR;
  context.font = "bold 12px system-ui, sans-serif";
  context.textAlign = "left";
  context.textBaseline = "middle";
  context.fillText(`WIND ${arrow}  ${wind.intensityLevel}`, wx + 12, wy + 16);

  // Intensity bar
  const norm = Math.min(1, Math.abs(wind.currentForce) / 200);
  context.fillStyle = "#1e293b";
  context.fillRect(wx + 12, wy + 30, 160, 6);
  context.fillStyle =
    wind.intensityLevel === "HIGH"
      ? "#f59e0b"
      : wind.intensityLevel === "MED"
        ? "#38bdf8"
        : "#64748b";
  context.fillRect(wx + 12, wy + 30, 160 * norm, 6);
  context.restore();
}

function updatePuzzle() {
  if (puzzle.completed) return;

  if (puzzle.step === 1 && blockedPassages[0].unlocked) {
    puzzle.step = 2;
    strobe.feedbackText = "STEP 1 COMPLETE!";
    strobe.feedbackColor = "#4ade80";
    strobe.feedbackTimer = 1.6;
  } else if (puzzle.step === 2 && game.machineryPower >= 50) {
    puzzle.step = 3;
    strobe.feedbackText = "STEP 2 COMPLETE! DYNAMO AT 50%";
    strobe.feedbackColor = "#4ade80";
    strobe.feedbackTimer = 1.6;
  } else if (puzzle.step === 3 && blockedPassages[1].unlocked && game.machineryPower >= 100) {
    puzzle.completed = true;
    strobe.feedbackText = "SECTOR STABILIZED! ALL SYSTEMS ONLINE";
    strobe.feedbackColor = "#4ade80";
    strobe.feedbackTimer = 3.0;
    setGameState(GAME_STATES.VICTORY);
  }
}

function drawPuzzleHUD(context) {
  const px = CONFIG.LOGICAL_WIDTH / 2;
  const py = 58;

  context.save();
  context.fillStyle = "rgba(15, 23, 42, 0.85)";
  context.strokeStyle = puzzle.completed ? "#4ade80" : "#334155";
  context.lineWidth = 1.5;
  context.fillRect(px - 230, py, 460, 26);
  context.strokeRect(px - 230, py, 460, 26);

  context.fillStyle = puzzle.completed ? "#4ade80" : CONFIG.ACCENT_CYAN;
  context.font = "bold 12px system-ui, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  const text = puzzle.completed
    ? "✔ SECTOR STABILIZED — ALL PUZZLES COMPLETE!"
    : puzzle.objectives[puzzle.step - 1];
  context.fillText(text, px, py + 13);

  if (!puzzle.completed) {
    const hints = [
      "Hint: Climb ladder (W/S), tune shutter (Q/E), press F/Click when top notch glows cyan",
      "Hint: Ride moving platforms & grab glowing tokens before wind gusts push them off",
      "Hint: Freeze Gear Train B in alignment to open GATE-B & collect remaining tokens",
    ];
    context.fillStyle = "#94a3b8";
    context.font = "11px system-ui, sans-serif";
    context.fillText(hints[puzzle.step - 1], px, py + 38);
  }
  context.restore();
}

function updateTorqueSpike(dt) {
  if (torqueSpike.activeTimer > 0) {
    torqueSpike.activeTimer = Math.max(0, torqueSpike.activeTimer - dt);
  } else {
    torqueSpike.timer -= dt;
    if (torqueSpike.timer <= 0) {
      torqueSpike.activeTimer = torqueSpike.duration;
      torqueSpike.timer = 9.0 + Math.random() * 4.0;
    }
  }
}

function updateMachinery(dt, speedMultiplier) {
  // Backspin torque spike reverses gear & flywheel movement
  const dirMult = torqueSpike.activeTimer > 0 ? -1.4 : 1.0;

  // Turbines & flywheels controlled by global strobe OR NODE-C
  if (strobe.freezeTimer <= 0 && strobeNodes[2].freezeTimer <= 0) {
    for (const turbine of turbines) {
      turbine.angle += turbine.speed * speedMultiplier * dirMult * dt;
    }
    for (const fw of flywheels) {
      fw.angle += fw.speed * speedMultiplier * dirMult * dt;
    }
  }

  // Synchronized gear trains controlled by global strobe OR NODE-A / NODE-B
  gearTrains.forEach((train, idx) => {
    if (strobe.freezeTimer > 0 || strobeNodes[idx].freezeTimer > 0) return;
    const firstTeeth = train.gears[0].teeth;
    for (const gear of train.gears) {
      const ratio = firstTeeth / gear.teeth;
      gear.angle += train.baseSpeed * gear.dir * ratio * speedMultiplier * dirMult * dt;
    }
  });
}

function drawStrobeNodesHUD(context) {
  const startX = 24;
  const y = 122;

  context.save();
  strobeNodes.forEach((node, i) => {
    const x = startX + i * 110;
    const isFrozen = node.freezeTimer > 0;
    context.fillStyle = "rgba(15, 23, 42, 0.85)";
    context.strokeStyle = isFrozen ? "#22d3ee" : "#334155";
    context.lineWidth = 1.5;
    context.fillRect(x, y, 102, 34);
    context.strokeRect(x, y, 102, 34);

    context.fillStyle = isFrozen ? "#22d3ee" : CONFIG.TEXT_COLOR;
    context.font = "bold 10px system-ui, sans-serif";
    context.textAlign = "left";
    context.textBaseline = "middle";
    context.fillText(`[${node.key}] ${node.id}`, x + 8, y + 11);

    context.fillStyle = isFrozen ? "#4ade80" : "#94a3b8";
    context.font = "10px system-ui, sans-serif";
    context.fillText(
      isFrozen ? `FROZEN ${node.freezeTimer.toFixed(1)}s` : node.target,
      x + 8,
      y + 24
    );
  });
  context.restore();
}

// ============================================================================
// Scalable Game Loop (Update & Render)
// ============================================================================

function drawProfessionalHUD(context) {
  // Top-right Health, Tokens & Dynamo Power panel
  const hx = CONFIG.LOGICAL_WIDTH - 210;
  const hy = 102;

  context.save();
  context.fillStyle = "rgba(15, 23, 42, 0.85)";
  context.strokeStyle = player.health <= 30 ? "#ef4444" : "#334155";
  context.lineWidth = 1.5;
  context.fillRect(hx, hy, 185, 58);
  context.strokeRect(hx, hy, 185, 58);

  // Health bar
  const hpRatio = player.health / player.maxHealth;
  context.fillStyle = CONFIG.TEXT_COLOR;
  context.font = "bold 11px system-ui, sans-serif";
  context.textAlign = "left";
  context.textBaseline = "middle";
  context.fillText(`HP: ${player.health}/${player.maxHealth}`, hx + 10, hy + 13);

  context.fillStyle = "#1e293b";
  context.fillRect(hx + 10, hy + 22, 165, 7);
  context.fillStyle = hpRatio > 0.5 ? "#4ade80" : hpRatio > 0.25 ? "#f59e0b" : "#ef4444";
  context.fillRect(hx + 10, hy + 22, 165 * hpRatio, 7);

  // Tokens & Dynamo Power
  context.fillStyle = CONFIG.ACCENT_CYAN;
  context.fillText(
    `TOKENS: ${game.tokensCollected}/${tokens.length}  |  PWR: ${game.machineryPower}%`,
    hx + 10,
    hy + 44
  );
  context.restore();
}

function update(dt) {
  if (game.state === GAME_STATES.MENU) {
    game.elapsedTime += dt;
    updateMachinery(dt, 1 + (game.selectedLevel - 1) * 0.35);
    return;
  }
  if (game.state !== GAME_STATES.PLAYING) {
    return;
  }

  const surgeMultiplier = strobe.surgeTimer > 0 ? 1.75 : 1;
  const speedMultiplier = (1 + (game.selectedLevel - 1) * 0.35) * surgeMultiplier;

  // Update shutter disc & strobe timers
  strobe.shutterAngle += strobe.shutterSpeed * dt;
  if (strobe.flashAlpha > 0) {
    strobe.flashAlpha = Math.max(0, strobe.flashAlpha - dt * 2.6);
  }
  if (strobe.freezeTimer > 0) {
    strobe.freezeTimer = Math.max(0, strobe.freezeTimer - dt);
  }
  if (strobe.cooldown > 0) {
    strobe.cooldown = Math.max(0, strobe.cooldown - dt);
  }
  if (strobe.surgeTimer > 0) {
    strobe.surgeTimer = Math.max(0, strobe.surgeTimer - dt);
  }
  if (strobe.feedbackTimer > 0) {
    strobe.feedbackTimer = Math.max(0, strobe.feedbackTimer - dt);
  }

  if (screenShake.intensity > 0) {
    screenShake.intensity = Math.max(0, screenShake.intensity - dt * 28);
  }

  for (const node of strobeNodes) {
    node.shutterAngle += node.shutterSpeed * dt;
    if (node.freezeTimer > 0) node.freezeTimer = Math.max(0, node.freezeTimer - dt);
    if (node.cooldown > 0) node.cooldown = Math.max(0, node.cooldown - dt);
  }

  updateTorqueSpike(dt);
  updateWind(dt);
  updateMovingPlatforms(dt, game.elapsedTime);
  updateMovingHazards(dt);
  updateSparks(dt);
  updateFallingParts(dt);
  updateMachinery(dt, speedMultiplier);

  game.elapsedTime += dt;
  updatePlayer(dt);
  if (game.state !== GAME_STATES.PLAYING) {
    return;
  }
  updateTokens(dt);
  updatePuzzle();
  for (const code in justPressed) {
    justPressed[code] = false;
  }
}

function render(context) {
  context.save();
  context.scale(game.dpr, game.dpr);

  if (screenShake.intensity > 0.2) {
    const sx = (Math.random() - 0.5) * screenShake.intensity;
    const sy = (Math.random() - 0.5) * screenShake.intensity;
    context.translate(sx, sy);
  }

  context.drawImage(backgroundCanvas, 0, 0);
  drawWaterChannels(context, game.elapsedTime);
  drawPipes(context);
  drawMechanicalPathways(context);
  drawGeneratorAssembly(context);

  for (const train of gearTrains) {
    for (const gear of train.gears) {
      drawGear(context, gear);
    }
  }

  for (const fw of flywheels) {
    drawFlywheel(context, fw);
  }

  for (const turbine of turbines) {
    drawTurbine(context, turbine);
  }

  drawLadders(context);
  drawMetalPlatforms(context);
  drawBlockedPassages(context);
  drawMovingPlatforms(context);
  drawMovingHazards(context);
  drawFallingParts(context);
  drawSparks(context);
  drawTokens(context);
  drawWindEffects(context, game.elapsedTime);
  drawWarningLights(context, game.elapsedTime);

  if (game.state !== GAME_STATES.MENU) {
    drawPlayer(context);
    drawShutterDisc(context);
    drawStrobeNodesHUD(context);
    drawWindHUD(context);
    drawProfessionalHUD(context);
    drawPuzzleHUD(context);
    drawStrobeFlash(context);

    if (torqueSpike.activeTimer > 0) {
      context.fillStyle = "rgba(239, 68, 68, 0.9)";
      context.font = "bold 16px system-ui, sans-serif";
      context.textAlign = "center";
      context.fillText(
        `⚠ BACKSPIN TORQUE SPIKE (${torqueSpike.activeTimer.toFixed(1)}s) — GEARS REVERSED`,
        CONFIG.LOGICAL_WIDTH / 2,
        78
      );
    }
  }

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
    } else if (game.state === GAME_STATES.GAME_OVER) {
      context.fillText("OPERATION FAILED — ENTER / R: RETRY | M: MAIN MENU", cx, cy);
    } else if (game.state === GAME_STATES.VICTORY) {
      context.fillText("SECTOR STABILIZED — ENTER / R: REPLAY | M: MAIN MENU", cx, cy);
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
  drawIndustrialBackground(backgroundContext);
  updateSoundUI();
  requestAnimationFrame(gameLoop);
}

init();
