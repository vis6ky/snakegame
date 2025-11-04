// ================== LAYOUT & RESIZE ==================
const canvas = document.getElementById("c");
const ctx = canvas.getContext("2d");
let dpr = window.devicePixelRatio || 1;
let scale = 1;
let GRID, GW, GH;

// ================== AUDIO ==================
const sounds = {
  bg: document.getElementById("bgMusic"),
  eat: document.getElementById("eatSound"),
  over: document.getElementById("overSound"),
  muted: false,
};

const muteBtn = document.getElementById("muteBtn");
muteBtn.onclick = () => {
  sounds.muted = !sounds.muted;
  muteBtn.textContent = sounds.muted ? "🔇" : "🔊";
  if (sounds.muted) {
    sounds.bg.pause();
  } else if (state.gameActive && !state.paused) {
    sounds.bg.play().catch(() => {});
  }
};


function resize() {
  const container = document.getElementById("gameContainer");
  const rect = container.getBoundingClientRect();
  canvas.width = rect.width * dpr;
  canvas.height = rect.height * dpr;
  scale = Math.min(canvas.width / 800, canvas.height / 600);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.scale(scale, scale);
  updateGameScale();
}
function updateGameScale() {
  const viewW = canvas.width / dpr / scale;
  const viewH = canvas.height / dpr / scale;
  GRID = 12; // fixed pixel size
  GW = Math.floor(viewW / GRID);
  GH = Math.floor(viewH / GRID);
}
window.addEventListener("resize", resize);
resize();

// Hamburger menu
const hamburger = document.getElementById("hamburger");
const sidebar = document.getElementById("sidebar");
hamburger.onclick = () => sidebar.classList.toggle("open");

// ================== UI ELEMENTS ==================
const els = {
  player: document.getElementById("playerName"),
  score: document.getElementById("score"),
  level: document.getElementById("level"),
  highScore: document.getElementById("highScore"),
  highHolder: document.getElementById("highHolder"),
  liveTime: document.getElementById("liveTime"),
  startBtn: document.getElementById("startBtn"),
  pauseBtn: document.getElementById("pauseBtn"),
  quitBtn: document.getElementById("quitBtn"),
  msgArea: document.getElementById("msgArea"),
};

// ================== DIALOGS ==================
let resolveInput, resolveConfirm, resolveGameOver;
function askInput(p) {
  const d = document.getElementById("inputDlg");
  document.getElementById("inputPrompt").innerText = p;
  d.showModal();
  return new Promise((r) => {
    resolveInput = () => {
      d.close();
      r(document.getElementById("inputBox").value.trim());
    };
  });
}
function askConfirm(t) {
  const d = document.getElementById("confirmDlg");
  document.getElementById("confirmText").innerText = t;
  d.showModal();
  return new Promise((r) => {
    resolveConfirm = (v) => {
      d.close();
      r(v);
    };
  });
}
function showGameOver(title, stats, won) {
  const d = document.getElementById("gameOverDlg");
  document.getElementById("goTitle").innerText = title;
  document.getElementById("goTitle").style.color = won ? "lime" : "red";
  const s = document.getElementById("goStats");
  s.innerHTML = "";
  stats.forEach(([l, v]) => {
    const div = document.createElement("div");
    div.style.display = "flex";
    div.style.justifyContent = "space-between";
    div.innerHTML = `<span>${l}</span><span>${v}</span>`;
    s.appendChild(div);
  });
  d.showModal();
  return new Promise((r) => {
    resolveGameOver = (v) => {
      d.close();
      r(v);
    };
  });
}
function showMsg(txt, ms = 2000) {
  els.msgArea.innerHTML = `<small style="color:#ff0;">${txt}</small>`;
  setTimeout(() => {
    els.msgArea.innerHTML = "";
  }, ms);
}

// ================== GAME STATE ==================
const CONFIG = {
  BASE_FPS: 5,
  INC_FPS: 2,
  PTS_PER_LVL: 10,
  GAME_SEC: 60,
  SCORE_KEY: "snakeSidebarHigh",
};

let state = {
  player: "",
  high: { score: 0, holder: "Nobody" },
  gameActive: false,
  paused: false,
  pauseTime: 0,
  startTime: 0,
  fps: 5,
  level: 1,
  score: 0,
  snake: null,
  food: null,
  particles: null,
  flash: 0,
};

// Load high score
const saved = localStorage.getItem(CONFIG.SCORE_KEY);
if (saved) state.high = JSON.parse(saved);
updateHighScoreUI();

// ================== SNAKE ==================
class Snake {
  constructor() {
    this.reset();
  }
  reset() {
    this.body = [[(GW / 2) | 0, (GH / 2) | 0]];
    this.dir = [1, 0];
    this.grow = false;
  }
  move() {
    const [hx, hy] = this.body[0];
    const [dx, dy] = this.dir;
    const nx = hx + dx,
      ny = hy + dy;
    if (nx < 0 || nx >= GW || ny < 0 || ny >= GH) return null;
    this.body.unshift([nx, ny]);
    if (!this.grow) this.body.pop();
    else this.grow = false;
    return [nx, ny];
  }
  growSnake() {
    this.grow = true;
  }
  collide() {
    return this.body
      .slice(1)
      .some((s) => s[0] === this.body[0][0] && s[1] === this.body[0][1]);
  }
}

// ================== PARTICLES ==================
class Particles {
  constructor(x, y) {
    this.p = [];
    for (let i = 0; i < 25; i++) {
      this.p.push({
        x: x * GRID + GRID / 2,
        y: y * GRID + GRID / 2,
        vx: (Math.random() - 0.5) * 8,
        vy: (Math.random() - 0.5) * 8,
        life: 1,
        decay: Math.random() * 0.05 + 0.02,
      });
    }
  }
  update(dt) {
    this.p.forEach((part) => {
      part.x += part.vx * dt;
      part.y += part.vy * dt;
      part.life -= part.decay * dt;
      part.vx *= 0.97;
      part.vy *= 0.97;
    });
    this.p = this.p.filter((part) => part.life > 0);
  }
  draw() {
    this.p.forEach((part) => {
      ctx.save();
      ctx.globalAlpha = part.life;
      const g = Math.floor(part.life * 255);
      ctx.fillStyle = `rgb(${g}, ${255 - g * 0.3}, 0)`;
      ctx.beginPath();
      ctx.arc(part.x, part.y, 3 + part.life * 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }
}

function spawnFood() {
  return [Math.floor(Math.random() * GW), Math.floor(Math.random() * GH)];
}

// ================== RENDER ==================
function render() {
  const viewW = canvas.width / dpr / scale;
  const viewH = canvas.height / dpr / scale;
  const cell = viewW / GW;

  // Background gradient
  for (let y = 0; y < viewH; y++) {
    ctx.fillStyle = `rgb(${Math.round((y / viewH) * 50)},${Math.round(
      (y / viewH) * 50
    )},${Math.round((y / viewH) * 50)})`;
    ctx.fillRect(0, y, viewW, 1);
  }

  // Grid
  ctx.strokeStyle = "rgba(80,80,80,0.3)";
  ctx.lineWidth = 0.5;
  for (let x = 0; x <= GW; x++) {
    ctx.beginPath();
    ctx.moveTo(x * cell, 0);
    ctx.lineTo(x * cell, viewH);
    ctx.stroke();
  }
  for (let y = 0; y <= GH; y++) {
    ctx.beginPath();
    ctx.moveTo(0, y * cell);
    ctx.lineTo(viewW, y * cell);
    ctx.stroke();
  }

  // Border
  ctx.strokeStyle = "#00f";
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, viewW, viewH);

  // Food
  const [fx, fy] = state.food;
  ctx.fillStyle = "#f55";
  ctx.beginPath();
  ctx.arc(
    fx * cell + cell / 2,
    fy * cell + cell / 2,
    cell * 0.38,
    0,
    Math.PI * 2
  );
  ctx.fill();

  // Snake
  state.snake.body.forEach((seg, i) => {
    const [sx, sy] = seg;
    ctx.fillStyle = i === 0 ? "#0f0" : "#0a0";
    const pad = cell * 0.12;
    ctx.fillRect(
      sx * cell + pad,
      sy * cell + pad,
      cell - pad * 2,
      cell - pad * 2
    );
  });

  // Particles
  if (state.particles) {
    state.particles.draw();
    if (state.particles.p.length === 0) state.particles = null;
  }

  // Flash
  if (state.flash > 0) {
    ctx.fillStyle = `rgba(255, 50, 50, ${state.flash})`;
    ctx.fillRect(0, 0, viewW, viewH);
    state.flash *= 0.92;
    if (state.flash < 0.01) state.flash = 0;
  }
}

// ================== GAME LOOP ==================
let lastFrame = 0;
function gameLoop(timestamp) {
  if (!state.gameActive) return;
  if (state.paused) {
    requestAnimationFrame(gameLoop);
    return;
  }
  if (timestamp - lastFrame > 1000 / state.fps) {
    lastFrame = timestamp;
    const elapsed = (performance.now() - state.startTime) / 1000;
    els.liveTime.textContent = `${Math.floor(elapsed)}s`;

    if (elapsed > CONFIG.GAME_SEC) {
      endGame(state.score > state.high.score);
      return;
    }

    const newLvl = Math.floor(state.score / CONFIG.PTS_PER_LVL) + 1;
    if (newLvl > state.level) {
      state.level = newLvl;
      state.fps = CONFIG.BASE_FPS + (state.level - 1) * CONFIG.INC_FPS;
    }

    const head = state.snake.move();
    if (head === null || state.snake.collide()) {
      state.particles = new Particles(
        head ? head[0] : state.snake.body[0][0],
        state.snake.body[0][1]
      );
      state.flash = 0.6;
      setTimeout(() => endGame(false), 800);
      return;
    }
    if (head[0] === state.food[0] && head[1] === state.food[1]) {
      state.snake.growSnake();
      state.food = spawnFood();
      state.score++;
      if (!sounds.muted) sounds.eat.play();
    }

    if (state.particles) state.particles.update(1 / 60);
    render();
  }
  requestAnimationFrame(gameLoop);
}

// ================== END GAME ==================
async function endGame(won) {
  state.gameActive = false;

  const title = won ? "You Won!" : "Game Over";
  const stats = [
    ["Score:", state.score],
    ["Level:", state.level],
  ];

  if (won && state.score > state.high.score) {
    state.high.score = state.score;
    state.high.holder = state.player;
    localStorage.setItem(CONFIG.SCORE_KEY, JSON.stringify(state.high));
  }

  updateUI();
  sounds.bg.pause();
  if (!sounds.muted) sounds.over.play();

  const replay = await showGameOver(title, stats, won);
  if (replay) startNewGame();
  else showMsg("Thanks for playing!");
}

// ================== START GAME ==================
async function startNewGame() {
  state.score = 0;
  state.level = 1;
  state.fps = CONFIG.BASE_FPS;
  state.snake = new Snake();
  state.food = spawnFood();
  state.startTime = performance.now();
  state.gameActive = true;
  updateUI();
  if (!sounds.muted) {
    sounds.bg.currentTime = 0;
    sounds.bg.play().catch(() => {});
  }
  requestAnimationFrame(gameLoop);
}

// ================== Pause/Resume GAME ==================
function togglePause() {
  if (!state.gameActive) return;

  if (!state.paused) {
  state.paused = true;
  state.pauseTime = performance.now();
  els.pauseBtn.textContent = "Resume";
  showMsg("Game paused", 1000);
  sounds.bg.pause();
} else {
  state.paused = false;
  const pausedDuration = performance.now() - state.pauseTime;
  state.startTime += pausedDuration;
  els.pauseBtn.textContent = "Pause";
  showMsg("Resumed!", 1000);
  if (!sounds.muted) sounds.bg.play().catch(() => {});
}
}


// ================== INPUT ==================
document.addEventListener("keydown", (e) => {
  if (e.key.toLowerCase() === "p") {
    togglePause();
    return;
  }
  if (!state.gameActive) return;
  const d = state.snake.dir;
  if (e.key === "ArrowUp" && d[1] !== 1) state.snake.dir = [0, -1];
  if (e.key === "ArrowDown" && d[1] !== -1) state.snake.dir = [0, 1];
  if (e.key === "ArrowLeft" && d[0] !== 1) state.snake.dir = [-1, 0];
  if (e.key === "ArrowRight" && d[0] !== -1) state.snake.dir = [1, 0];
  e.preventDefault();
});

// ================== UI UPDATE ==================
function updateUI() {
  els.player.textContent = state.player || "--";
  els.score.textContent = state.score;
  els.level.textContent = state.level;
  els.highScore.textContent = state.high.score;
  els.highHolder.textContent = state.high.holder;
}
function updateHighScoreUI() {
  els.highScore.textContent = state.high.score;
  els.highHolder.textContent = state.high.holder;
}

// ================== BUTTONS ==================
els.startBtn.onclick = startNewGame;
els.pauseBtn.onclick = togglePause;
els.quitBtn.onclick = async () => {
  if (await askConfirm("Quit game?")) {
    state.gameActive = false;
    showMsg("Game quit.");
  }
};

// ================== INIT ==================
(async () => {
  state.player = await askInput("Enter Your Name:");
  updateUI();
  showMsg(`Welcome, ${state.player}!`, 3000);
})();

// ================== MOBILE CONTROLS ==================
const mobileBtns = document.querySelectorAll("#mobileControls .ctrl");
mobileBtns.forEach((btn) => {
  btn.addEventListener("touchstart", (e) => {
    e.preventDefault();
    if (!state.gameActive) return;
    const d = state.snake.dir;
    if (btn.classList.contains("up") && d[1] !== 1) state.snake.dir = [0, -1];
    if (btn.classList.contains("down") && d[1] !== -1) state.snake.dir = [0, 1];
    if (btn.classList.contains("left") && d[0] !== 1) state.snake.dir = [-1, 0];
    if (btn.classList.contains("right") && d[0] !== -1) state.snake.dir = [1, 0];
  });
});

const mobilePauseBtn = document.getElementById("mobilePauseBtn");
mobilePauseBtn.addEventListener("touchstart", (e) => {
  e.preventDefault();
  togglePause();
});



