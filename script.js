const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');
const waveEl = document.getElementById('wave');
const livesEl = document.getElementById('lives');
const resetBtn = document.getElementById('resetBtn');
const toast = document.getElementById('toast');

const state = {
  player: { x: canvas.width / 2, y: canvas.height / 2, r: 18, speed: 3.2 },
  bullets: [],
  zombies: [],
  supplies: [],
  keys: {},
  mouse: { x: canvas.width / 2, y: canvas.height / 2 },
  score: 0,
  lives: 3,
  wave: 1,
  cooldown: 0,
  spawnTimer: 0,
  supplyTimer: 1500,
  running: true,
};

const colors = {
  player: '#0ff0fc',
  bullet: '#f8ff95',
  zombie: '#f14668',
  zombieDark: '#7b1e33',
  supply: '#7ef29d',
};

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2000);
}

function resetGame() {
  state.player.x = canvas.width / 2;
  state.player.y = canvas.height / 2;
  state.bullets = [];
  state.zombies = [];
  state.supplies = [];
  state.score = 0;
  state.lives = 3;
  state.wave = 1;
  state.spawnTimer = 0;
  state.supplyTimer = 1200;
  state.running = true;
  updateHud();
}

function updateHud() {
  scoreEl.textContent = String(state.score).padStart(4, '0');
  waveEl.textContent = state.wave;
  livesEl.innerHTML = '';
  Array.from({ length: state.lives }).forEach(() => {
    const dot = document.createElement('span');
    livesEl.appendChild(dot);
  });
}

function spawnZombie() {
  const edge = Math.floor(Math.random() * 4);
  const margin = 20;
  let x;
  let y;
  if (edge === 0) {
    x = Math.random() * canvas.width;
    y = -margin;
  } else if (edge === 1) {
    x = canvas.width + margin;
    y = Math.random() * canvas.height;
  } else if (edge === 2) {
    x = Math.random() * canvas.width;
    y = canvas.height + margin;
  } else {
    x = -margin;
    y = Math.random() * canvas.height;
  }
  const speed = 0.6 + 0.08 * state.wave;
  state.zombies.push({ x, y, r: 20, speed, hp: 2 + Math.floor(state.wave / 3) });
}

function spawnSupply() {
  const size = 14;
  state.supplies.push({
    x: size + Math.random() * (canvas.width - size * 2),
    y: size + Math.random() * (canvas.height - size * 2),
    r: size,
    ttl: 600,
  });
  showToast('Supply drop! +1 HP');
}

function handleMovement() {
  const { keys, player } = state;
  let dx = 0;
  let dy = 0;
  if (keys['w'] || keys['ArrowUp']) dy -= 1;
  if (keys['s'] || keys['ArrowDown']) dy += 1;
  if (keys['a'] || keys['ArrowLeft']) dx -= 1;
  if (keys['d'] || keys['ArrowRight']) dx += 1;
  if (dx !== 0 || dy !== 0) {
    const length = Math.hypot(dx, dy);
    player.x += (dx / length) * player.speed;
    player.y += (dy / length) * player.speed;
    player.x = Math.max(player.r, Math.min(canvas.width - player.r, player.x));
    player.y = Math.max(player.r, Math.min(canvas.height - player.r, player.y));
  }
}

function shoot() {
  if (state.cooldown > 0 || !state.running) return;
  const angle = Math.atan2(state.mouse.y - state.player.y, state.mouse.x - state.player.x);
  state.bullets.push({
    x: state.player.x,
    y: state.player.y,
    vx: Math.cos(angle) * 7,
    vy: Math.sin(angle) * 7,
    r: 5,
  });
  state.cooldown = 8;
}

function updateBullets() {
  state.bullets.forEach((bullet) => {
    bullet.x += bullet.vx;
    bullet.y += bullet.vy;
  });
  state.bullets = state.bullets.filter(
    (bullet) =>
      bullet.x > -bullet.r &&
      bullet.x < canvas.width + bullet.r &&
      bullet.y > -bullet.r &&
      bullet.y < canvas.height + bullet.r
  );
}

function updateZombies() {
  state.zombies.forEach((zombie) => {
    const angle = Math.atan2(state.player.y - zombie.y, state.player.x - zombie.x);
    zombie.x += Math.cos(angle) * zombie.speed;
    zombie.y += Math.sin(angle) * zombie.speed;
  });
}

function updateSupplies() {
  state.supplies.forEach((drop) => drop.ttl--);
  state.supplies = state.supplies.filter((drop) => drop.ttl > 0);
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function handleCollisions() {
  // bullet vs zombie
  state.bullets.forEach((bullet) => {
    state.zombies.forEach((zombie) => {
      if (distance(bullet, zombie) < bullet.r + zombie.r) {
        zombie.hp -= 1;
        bullet.dead = true;
        if (zombie.hp <= 0) {
          zombie.dead = true;
          state.score += 5;
          if (state.score % 50 === 0) {
            state.wave += 1;
          }
        }
      }
    });
  });
  state.bullets = state.bullets.filter((bullet) => !bullet.dead);
  state.zombies = state.zombies.filter((zombie) => !zombie.dead);

  // zombie vs player
  state.zombies.forEach((zombie) => {
    if (distance(zombie, state.player) < zombie.r + state.player.r - 5) {
      zombie.dead = true;
      state.lives -= 1;
      showToast('You were scratched!');
      if (state.lives <= 0) {
        state.running = false;
        showToast('Game over! Press restart.');
      }
    }
  });
  state.zombies = state.zombies.filter((zombie) => !zombie.dead);

  // supplies
  state.supplies.forEach((drop) => {
    if (distance(drop, state.player) < drop.r + state.player.r) {
      drop.dead = true;
      state.lives = Math.min(5, state.lives + 1);
      showToast('Healed +1 HP');
    }
  });
  state.supplies = state.supplies.filter((drop) => !drop.dead);
}

function drawPlayer() {
  const { player, mouse } = state;
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.fillStyle = colors.player;
  ctx.beginPath();
  ctx.arc(0, 0, player.r, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = colors.player;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  const angle = Math.atan2(mouse.y - player.y, mouse.x - player.x);
  ctx.lineTo(Math.cos(angle) * (player.r + 10), Math.sin(angle) * (player.r + 10));
  ctx.stroke();
  ctx.restore();
}

function drawEntities() {
  state.bullets.forEach((bullet) => {
    ctx.fillStyle = colors.bullet;
    ctx.beginPath();
    ctx.arc(bullet.x, bullet.y, bullet.r, 0, Math.PI * 2);
    ctx.fill();
  });

  state.zombies.forEach((zombie) => {
    const gradient = ctx.createRadialGradient(
      zombie.x,
      zombie.y,
      5,
      zombie.x,
      zombie.y,
      zombie.r
    );
    gradient.addColorStop(0, colors.zombie);
    gradient.addColorStop(1, colors.zombieDark);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(zombie.x, zombie.y, zombie.r, 0, Math.PI * 2);
    ctx.fill();
  });

  state.supplies.forEach((drop) => {
    ctx.strokeStyle = colors.supply;
    ctx.lineWidth = 3;
    ctx.strokeRect(drop.x - drop.r / 2, drop.y - drop.r / 2, drop.r, drop.r);
  });
}

function drawBackground() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = 'rgba(5, 6, 10, 0.35)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

function loop() {
  if (state.cooldown > 0) state.cooldown -= 1;
  if (state.spawnTimer <= 0 && state.running) {
    spawnZombie();
    state.spawnTimer = Math.max(40, 120 - state.wave * 5);
  } else {
    state.spawnTimer -= 1;
  }

  if (state.supplyTimer <= 0 && state.running) {
    spawnSupply();
    state.supplyTimer = 1400;
  } else {
    state.supplyTimer -= 1;
  }

  handleMovement();
  if (state.running) {
    updateBullets();
    updateZombies();
    updateSupplies();
    handleCollisions();
  }

  drawBackground();
  drawEntities();
  drawPlayer();
  updateHud();
  requestAnimationFrame(loop);
}

canvas.addEventListener('mousemove', (event) => {
  const rect = canvas.getBoundingClientRect();
  state.mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
  state.mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
});

canvas.addEventListener('mousedown', shoot);
resetBtn.addEventListener('click', resetGame);

window.addEventListener('keydown', (event) => {
  state.keys[event.key] = true;
  if (event.key === ' ') shoot();
});
window.addEventListener('keyup', (event) => {
  state.keys[event.key] = false;
});

resetGame();
loop();

