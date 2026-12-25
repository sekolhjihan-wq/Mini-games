
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const W = canvas.width;
const H = canvas.height;

const $ = id => document.getElementById(id);

const startScreen = $("startScreen");
const gameOverScreen = $("gameOverScreen");
const giftScreen = $("giftScreen");

const scoreDisplay = $("score");
const bestDisplay = $("best");
const timeDisplay = $("time");

const TARGET_SCORE = 300;

let gameState = "menu";
let score = 0;
let elapsed = 0;
let lastTime = 0;
let spawnTimer = 0;
let obstacles = [];
let particles = [];
let soundOn = true;

let bestScore = Number(localStorage.getItem("dodgeBest")) || 0;

bestDisplay.textContent = String(bestScore).padStart(4, "0");

const keys = {
  up: false,
  down: false,
  left: false,
  right: false
};

const player = {
  x: W / 2,
  y: H / 2,
  size: 28,
  speed: 260
};

// SOUND EFFECT

let audioContext;

function playSound(frequency = 500, duration = 0.08) {
  if (!soundOn) return;

  try {
    audioContext ??= new (
      window.AudioContext || window.webkitAudioContext
    )();

    if (audioContext.state === "suspended") {
      audioContext.resume();
    }

    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = "square";
    oscillator.frequency.value = frequency;

    gain.gain.setValueAtTime(
      0.06,
      audioContext.currentTime
    );

    gain.gain.exponentialRampToValueAtTime(
      0.001,
      audioContext.currentTime + duration
    );

    oscillator.connect(gain);
    gain.connect(audioContext.destination);

    oscillator.start();
    oscillator.stop(audioContext.currentTime + duration);
  } catch (error) {
    console.warn("Audio unavailable");
  }
}

$("soundBtn").addEventListener("click", () => {
  soundOn = !soundOn;

  $("soundBtn").textContent =
    soundOn ? "🔊 SOUND ON" : "🔇 SOUND OFF";

  if (soundOn) playSound(650);
});

// KEYBOARD CONTROLS

const keyMap = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  w: "up",
  s: "down",
  a: "left",
  d: "right"
};

window.addEventListener("keydown", event => {
  const direction = keyMap[event.key];

  if (direction) {
    event.preventDefault();
    keys[direction] = true;
  }
});

window.addEventListener("keyup", event => {
  const direction = keyMap[event.key];

  if (direction) {
    keys[direction] = false;
  }
});

window.addEventListener("blur", clearKeys);

function clearKeys() {
  Object.keys(keys).forEach(key => {
    keys[key] = false;
  });
}

// MOBILE CONTROLS

document.querySelectorAll(".direction").forEach(button => {

  const direction = button.dataset.dir;

  button.addEventListener("pointerdown", event => {
    event.preventDefault();
    keys[direction] = true;
    button.setPointerCapture(event.pointerId);
  });

  const release = event => {
    event.preventDefault();
    keys[direction] = false;
  };

  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("lostpointercapture", () => {
    keys[direction] = false;
  });
});

// PIXEL CAT DRAWING

function drawCat(x, y) {
  ctx.save();

  ctx.translate(x, y);

  // Glow
  ctx.shadowColor = "#42caff";
  ctx.shadowBlur = 18;

  // Ears
  ctx.fillStyle = "#a5eaff";

  ctx.fillRect(-13, -15, 9, 13);
  ctx.fillRect(4, -15, 9, 13);

  // Head
  ctx.fillStyle = "#d9f4ff";
  ctx.fillRect(-14, -10, 28, 25);
  ctx.fillRect(-10, -14, 20, 4);

  // Inner ears
  ctx.fillStyle = "#ff9fcf";
  ctx.fillRect(-11, -12, 5, 7);
  ctx.fillRect(6, -12, 5, 7);

  // Face
  ctx.fillStyle = "#142f50";
  ctx.fillRect(-9, -3, 4, 5);
  ctx.fillRect(5, -3, 4, 5);

  // Nose
  ctx.fillStyle = "#ff9fcf";
  ctx.fillRect(-2, 4, 4, 3);

  // Mouth
  ctx.fillStyle = "#142f50";
  ctx.fillRect(-4, 8, 3, 2);
  ctx.fillRect(1, 8, 3, 2);

  // Body
  ctx.fillStyle = "#9bdfff";
  ctx.fillRect(-9, 15, 18, 10);

  // Paws
  ctx.fillStyle = "#eafaff";
  ctx.fillRect(-12, 22, 8, 5);
  ctx.fillRect(4, 22, 8, 5);

  // Tail
  ctx.fillStyle = "#9bdfff";
  ctx.fillRect(8, 15, 9, 5);
  ctx.fillRect(14, 11, 5, 7);

  ctx.restore();
}

// BACKGROUND

let stars = Array.from({ length: 65 }, () => ({
  x: Math.random() * W,
  y: Math.random() * H,
  size: Math.random() * 2 + 1,
  alpha: Math.random()
}));

function drawBackground() {
  ctx.fillStyle = "#061426";
  ctx.fillRect(0, 0, W, H);

  // Grid
  ctx.strokeStyle = "#16304a";
  ctx.lineWidth = 1;

  for (let x = 0; x < W; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }

  for (let y = 0; y < H; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // Stars
  stars.forEach(star => {
    ctx.fillStyle = `rgba(125,210,255,${star.alpha})`;
    ctx.fillRect(star.x, star.y, star.size, star.size);

    star.alpha += (Math.random() - 0.5) * 0.04;
    star.alpha = Math.max(0.15, Math.min(1, star.alpha));
  });
}

// OBSTACLES

function spawnObstacle() {
  const side = Math.floor(Math.random() * 4);
  const size = 17 + Math.random() * 10;

  let x, y, vx, vy;

  if (side === 0) {
    x = Math.random() * W;
    y = -size;
  } else if (side === 1) {
    x = W + size;
    y = Math.random() * H;
  } else if (side === 2) {
    x = Math.random() * W;
    y = H + size;
  } else {
    x = -size;
    y = Math.random() * H;
  }

  const angle = Math.atan2(
    player.y - y,
    player.x - x
  );

  const speed = 105 + Math.min(elapsed * 3, 130);

  vx = Math.cos(angle) * speed;
  vy = Math.sin(angle) * speed;

  obstacles.push({
    x, y, vx, vy,
    size,
    rotation: Math.random() * Math.PI,
    spin: Math.random() * 4 - 2
  });
}

function drawObstacle(obstacle) {
  ctx.save();

  ctx.translate(obstacle.x, obstacle.y);
  ctx.rotate(obstacle.rotation);

  ctx.shadowColor = "#ff5c83";
  ctx.shadowBlur = 15;

  ctx.fillStyle = "#ff547e";

  ctx.fillRect(
    -obstacle.size / 2,
    -obstacle.size / 2,
    obstacle.size,
    obstacle.size
  );

  ctx.fillStyle = "#ffb2c4";

  ctx.fillRect(
    -obstacle.size / 4,
    -obstacle.size / 4,
    obstacle.size / 2,
    obstacle.size / 2
  );

  ctx.restore();
}

// PARTICLES

function createParticles(x, y, color = "#65d9ff") {
  for (let i = 0; i < 14; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 50 + Math.random() * 150;

    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.6,
      color
    });
  }
}

function updateParticles(dt) {
  particles.forEach(p => {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  });

  particles = particles.filter(p => p.life > 0);
}

function drawParticles() {
  particles.forEach(p => {
    ctx.globalAlpha = Math.max(0, p.life / 0.6);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, 5, 5);
  });

  ctx.globalAlpha = 1;
}

// COLLISION

function checkCollision(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;

  const distance = Math.sqrt(dx * dx + dy * dy);

  return distance < a.size * 0.55 + b.size * 0.4;
}

// GAME RESET

function resetGame() {
  score = 0;
  elapsed = 0;
  spawnTimer = 0;

  obstacles = [];
  particles = [];

  player.x = W / 2;
  player.y = H / 2;

  clearKeys();

  scoreDisplay.textContent = "0000";
  timeDisplay.textContent = "00:00";

  startScreen.classList.add("hidden");
  gameOverScreen.classList.add("hidden");
  giftScreen.classList.add("hidden");

  gameState = "playing";
  lastTime = performance.now();

  playSound(600);
}

// START GAME

$("startBtn").addEventListener("click", resetGame);
$("restartBtn").addEventListener("click", resetGame);
$("giftRestartBtn").addEventListener("click", resetGame);

// GAME OVER

function endGame() {
  if (gameState !== "playing") return;

  gameState = "over";

  clearKeys();

  createParticles(player.x, player.y, "#ff729a");

  playSound(130, 0.3);

  score = Math.floor(elapsed * 10);

  scoreDisplay.textContent =
    String(score).padStart(4, "0");

  $("finalScore").textContent = score;

  if (score > bestScore) {
    bestScore = score;

    localStorage.setItem("dodgeBest", bestScore);

    bestDisplay.textContent =
      String(bestScore).padStart(4, "0");
  }

  gameOverScreen.classList.remove("hidden");
}

// UPDATE GAME

function update(dt) {
  elapsed += dt;

  score = Math.floor(elapsed * 10);

  scoreDisplay.textContent =
    String(score).padStart(4, "0");

  const minutes = Math.floor(elapsed / 60);
  const seconds = Math.floor(elapsed % 60);

  timeDisplay.textContent =
    `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;

  // Move player
  let dx = 0;
  let dy = 0;

  if (keys.left) dx--;
  if (keys.right) dx++;
  if (keys.up) dy--;
  if (keys.down) dy++;

  // Normalize diagonal movement
  if (dx !== 0 && dy !== 0) {
    dx *= 0.7071;
    dy *= 0.7071;
  }

  player.x += dx * player.speed * dt;
  player.y += dy * player.speed * dt;

  // Keep player inside arena
  player.x = Math.max(20, Math.min(W - 20, player.x));
  player.y = Math.max(25, Math.min(H - 25, player.y));

  // Spawn obstacles
  spawnTimer += dt;

  const spawnRate = Math.max(
    0.25,
    0.85 - elapsed * 0.008
  );

  if (spawnTimer >= spawnRate) {
    spawnObstacle();
    spawnTimer = 0;
  }

  // Move obstacles
  obstacles.forEach(obstacle => {
    obstacle.x += obstacle.vx * dt;
    obstacle.y += obstacle.vy * dt;
    obstacle.rotation += obstacle.spin * dt;
  });

  // Collision check
  for (const obstacle of obstacles) {
    if (checkCollision(player, obstacle)) {
      endGame();
      return;
    }
  }

  // Remove obstacles outside screen
  obstacles = obstacles.filter(o =>
    o.x > -80 &&
    o.x < W + 80 &&
    o.y > -80 &&
    o.y < H + 80
  );

  updateParticles(dt);

  // Secret gift
  if (score >= TARGET_SCORE) {
    gameState = "gift";
    clearKeys();

    createParticles(player.x, player.y, "#65eaff");

    playSound(850, 0.2);

    if (score > bestScore) {
      bestScore = score;
      localStorage.setItem("dodgeBest", bestScore);

      bestDisplay.textContent =
        String(bestScore).padStart(4, "0");
    }

    giftScreen.classList.remove("hidden");
  }
}

// DRAW GAME

function draw() {
  drawBackground();

  obstacles.forEach(drawObstacle);

  drawParticles();

  if (gameState !== "over") {
    drawCat(player.x, player.y);
  }
}

// MAIN LOOP

function gameLoop(timestamp) {
  const dt = Math.min(
    (timestamp - lastTime) / 1000 || 0,
    0.04
  );

  lastTime = timestamp;

  if (gameState === "playing") {
    update(dt);
  }

  draw();

  requestAnimationFrame(gameLoop);
}

// INITIALIZE

requestAnimationFrame(timestamp => {
  lastTime = timestamp;
  gameLoop(timestamp);
});
