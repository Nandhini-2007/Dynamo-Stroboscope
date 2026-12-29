// ============================================================================
// Dynamo Stroboscope - Phase 1: Project Setup
// ============================================================================

/**
 * Global configuration variables.
 */
const CONFIG = {
  LOGICAL_WIDTH: 1280,
  LOGICAL_HEIGHT: 720,
  MAX_DELTA_TIME: 0.05, // Clamp dt (seconds) to avoid large jumps on tab switch
  BACKGROUND_COLOR: "#111520",
  ACCENT_COLOR: "#38bdf8",
  TEXT_COLOR: "#e6edf3",
  MUTED_TEXT_COLOR: "#8b949e",
  DEBUG: false,
};

/**
 * Game state definitions.
 */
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
  lastTimestamp: 0,
  elapsedTime: 0,
  scale: 1,
  dpr: window.devicePixelRatio || 1,
};

/**
 * Transitions the game to a new state.
 * @param {string} newState
 */
function setGameState(newState) {
  if (!Object.values(GAME_STATES).includes(newState)) {
    console.warn(`Invalid game state: ${newState}`);
    return;
  }
  game.state = newState;
}

/**
 * Resizes the canvas to fit the viewport while preserving the logical
 * aspect ratio and accounting for devicePixelRatio.
 */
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

  game.scale = displayWidth / CONFIG.LOGICAL_WIDTH;
}

// ============================================================================
// Input Handling (Basic State Controls)
// ============================================================================

window.addEventListener("keydown", (event) => {
  if (event.code === "Space") {
    if (game.state === GAME_STATES.MENU || game.state === GAME_STATES.GAME_OVER) {
      setGameState(GAME_STATES.PLAYING);
    }
  } else if (event.code === "KeyP" || event.code === "Escape") {
    if (game.state === GAME_STATES.PLAYING) {
      setGameState(GAME_STATES.PAUSED);
    } else if (game.state === GAME_STATES.PAUSED) {
      setGameState(GAME_STATES.PLAYING);
    }
  }
});

window.addEventListener("resize", resizeCanvas);

// ============================================================================
// Scalable Game Loop (Update & Render)
// ============================================================================

/**
 * Updates game logic for the current frame.
 * @param {number} dt - Delta time in seconds.
 */
function update(dt) {
  if (game.state !== GAME_STATES.PLAYING) {
    return;
  }

  game.elapsedTime += dt;
}

/**
 * Renders the current frame to the canvas.
 * @param {CanvasRenderingContext2D} context
 */
function render(context) {
  context.save();
  context.scale(game.dpr, game.dpr);

  // Clear logical viewport
  context.fillStyle = CONFIG.BACKGROUND_COLOR;
  context.fillRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);

  // Center text helper
  context.textAlign = "center";
  context.textBaseline = "middle";

  const centerX = CONFIG.LOGICAL_WIDTH / 2;
  const centerY = CONFIG.LOGICAL_HEIGHT / 2;

  context.fillStyle = CONFIG.TEXT_COLOR;
  context.font = "bold 48px system-ui, sans-serif";
  context.fillText("DYNAMO STROBOSCOPE", centerX, centerY - 40);

  context.fillStyle = CONFIG.ACCENT_COLOR;
  context.font = "600 22px system-ui, sans-serif";
  context.fillText(`State: ${game.state}`, centerX, centerY + 15);

  context.fillStyle = CONFIG.MUTED_TEXT_COLOR;
  context.font = "16px system-ui, sans-serif";
  if (game.state === GAME_STATES.MENU) {
    context.fillText("Press SPACE to start", centerX, centerY + 55);
  } else if (game.state === GAME_STATES.PLAYING) {
    context.fillText(
      `Running (${game.elapsedTime.toFixed(1)}s) — Press P or ESC to pause`,
      centerX,
      centerY + 55
    );
  } else if (game.state === GAME_STATES.PAUSED) {
    context.fillText("Paused — Press P or ESC to resume", centerX, centerY + 55);
  } else if (game.state === GAME_STATES.GAME_OVER) {
    context.fillText("Game Over — Press SPACE to restart", centerX, centerY + 55);
  }

  context.restore();
}

/**
 * Main requestAnimationFrame loop.
 * @param {number} timestamp
 */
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

// ============================================================================
// Bootstrap
// ============================================================================

function init() {
  resizeCanvas();
  requestAnimationFrame(gameLoop);
}

init();
