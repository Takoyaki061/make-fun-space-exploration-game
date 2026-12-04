// Starlight Cartographer: boot, game loop, input, storm, win/lose, and the
// ?shot= staging used for screenshots (title / mid-play / discovery).
import { createWorld, WORLD_WIDTH, WORLD_HEIGHT } from './world.js';
import { createShip, updateShip, shipSpeed } from './ship.js';
import { updateScan, isDocked, dockOnce, updateComets, scanTargetAt } from './scan.js';
import { drawWorld } from './render.js';
import { updateHud, showBanner, showTitle, showGameOver } from './hud.js';
import { ensureAudio, playScanTick, playDiscovery, playDock, playAlarm } from './audio.js';

const WIN_CREDITS = 1000;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function newGame(seed) {
  const world = createWorld(seed);
  return {
    mode: 'title',
    time: 0,
    seed,
    world,
    ship: createShip(world.harbor.x + 70, world.harbor.y),
    credits: 0,
    dataHeld: 0,
    scans: 0,
    scanProgress: 0,
    scanTarget: null,
    navTarget: null,
    log: [{ time: 0, text: 'Awaiting launch orders at Harbor station.', kind: '' }],
    particles: [],
    input: { up: false, down: false, left: false, right: false, scan: false },
    overReason: null,
    dockedLastFrame: false,
    alarmLast: 0,
  };
}

let state = newGame(randomSeed());

function randomSeed() {
  return (Math.random() * 0xffffffff) >>> 0;
}

function log(state_, text, kind = '') {
  state_.log.push({ time: state_.time, text, kind });
}

// ---- input ---------------------------------------------------------------
const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'scan',
};

window.addEventListener('keydown', (e) => {
  const key = KEYMAP[e.code];
  if (key) {
    state.input[key] = true;
    e.preventDefault();
  }
  if (e.code === 'Enter' && state.mode === 'title') launch();
  if (e.code === 'Enter' && state.mode === 'over') restart();
});
window.addEventListener('keyup', (e) => {
  const key = KEYMAP[e.code];
  if (key) state.input[key] = false;
});
canvas.addEventListener('click', (e) => {
  ensureAudio();
  if (state.mode !== 'playing') return;
  const rect = canvas.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * WORLD_WIDTH;
  const y = ((e.clientY - rect.top) / rect.height) * WORLD_HEIGHT;
  state.navTarget = nearestBody(state.world, x, y);
});
document.getElementById('launch').addEventListener('click', () => {
  ensureAudio();
  launch();
});
document.getElementById('again').addEventListener('click', () => {
  ensureAudio();
  restart();
});

function nearestBody(world, x, y) {
  const bodies = [...world.planets, world.derelict];
  if (!world.cache.hidden) bodies.push(world.cache);
  let best = null;
  let bestD = 60;
  for (const b of bodies) {
    if (b.scanned || b.consumed) continue;
    const d = Math.hypot(b.x - x, b.y - y);
    if (d < bestD + b.radius) { best = b; bestD = d; }
  }
  return best;
}

function launch() {
  if (state.mode !== 'title') return;
  state.mode = 'playing';
  showTitle(false);
  log(state, 'Kestrel away. Chart the reaches, bank the data, outrun the storm.', 'good');
}

function restart() {
  state = newGame(randomSeed());
  showGameOver(false);
  showTitle(true);
  updateHud(state);
}

function endGame(reason, title, kicker, text) {
  state.mode = 'over';
  state.overReason = reason;
  showGameOver(true, title, kicker, text, state.credits);
}

// ---- simulation ----------------------------------------------------------
function update(dt) {
  const { world, ship } = state;
  state.time += dt;
  world.stormX += world.stormSpeed * dt;
  updateShip(ship, state.input, dt);
  updateComets(state, dt);
  spawnExhaust(dt);
  updateParticles(dt);
  // Storm damage and storm-eaten worlds.
  if (ship.x < world.stormX) {
    ship.hull = Math.max(0, ship.hull - 5 * dt);
    if (state.time - state.alarmLast > 1.5) {
      state.alarmLast = state.time;
      playAlarm();
      log(state, 'Storm contact — hull taking damage. Fly east!', 'warn');
    }
  }
  for (const p of [...world.planets, world.derelict]) {
    if (!p.consumed && p.x < world.stormX) {
      p.consumed = true;
      log(state, `The storm swallowed ${p.name} — its data is gone.`, 'warn');
    }
  }
  if (!world.cache.hidden && !world.cache.consumed && world.cache.x < world.stormX) {
    world.cache.consumed = true;
    log(state, 'The storm swallowed The Pale Cache.', 'warn');
  }
  // Scanning.
  const before = state.scans;
  const event = updateScan(state, dt);
  if (event) {
    playDiscovery();
    burst(event.body.x, event.body.y, event.body.color || '#58d6c9');
    showBanner(`<b>DISCOVERY</b> — ${event.body.name}: +${event.gained} data`);
  } else if (state.scanTarget && Math.floor(state.time * 8) !== Math.floor((state.time - dt) * 8)) {
    playScanTick();
  }
  if (state.scans !== before) updateHud(state);
  // Docking at Harbor (bank + refuel + repair, once per docking).
  const docked = isDocked(state);
  if (docked && !state.dockedLastFrame) {
    dockOnce(state);
    playDock();
    showBanner('<b>DOCKED AT HARBOR</b> — data banked, tanks full');
  }
  state.dockedLastFrame = docked;
  // Endings.
  if (ship.hull <= 0) {
    endGame('storm', 'CONSUMED', 'SURVEY ENDED — THE STORM',
      `The storm caught Kestrel with ${state.dataHeld} unbanked data aboard. The chart keeps what you banked.`);
  } else if (ship.fuel <= 0 && shipSpeed(ship) < 8) {
    endGame('stranded', 'STRANDED', 'SURVEY ENDED — OUT OF FUEL',
      `Kestrel drifts dark with ${state.dataHeld} unbanked data aboard. Fuel is a route decision, not a detail.`);
  } else if (state.credits >= WIN_CREDITS) {
    endGame('win', 'SURVEY COMPLETE', 'DEEP CHART 7 — COMPLETE',
      `One thousand credits banked. Every world you charted is on the map now, and the map is yours.`);
  }
}

function spawnExhaust(dt) {
  const { ship } = state;
  if (!ship.thrusting) return;
  const backX = ship.x - Math.cos(ship.angle) * 12;
  const backY = ship.y - Math.sin(ship.angle) * 12;
  state.particles.push({
    x: backX, y: backY,
    vx: -Math.cos(ship.angle) * 60 + (Math.random() - 0.5) * 30,
    vy: -Math.sin(ship.angle) * 60 + (Math.random() - 0.5) * 30,
    life: 0.5, size: 2 + Math.random() * 2,
  });
}

function burst(x, y, color) {
  for (let i = 0; i < 26; i += 1) {
    const a = (i / 26) * Math.PI * 2;
    state.particles.push({
      x, y,
      vx: Math.cos(a) * (40 + Math.random() * 80),
      vy: Math.sin(a) * (40 + Math.random() * 80),
      life: 0.9, size: 2 + Math.random() * 3,
    });
  }
}

function updateParticles(dt) {
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
}

// ---- loop ------------------------------------------------------------------
// With ?shot= the scene is frozen: screenshots stay exactly as staged, no
// storm creep or hull drain between load and capture.
const frozen = new URLSearchParams(location.search).get('shot') !== null;
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (state.mode === 'playing' && !frozen) update(dt);
  drawWorld(ctx, state, now / 1000);
  updateHud(state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---- screenshot staging ----------------------------------------------------
// ?shot=start|play|discovery&seed=N pins a deterministic scene for captures.
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seedParam = Number(params.get('seed'));
if (Number.isFinite(seedParam) && seedParam > 0) {
  state = newGame(seedParam >>> 0);
}
if (shot === 'play' || shot === 'discovery') stageShot(shot);

function stageShot(kind) {
  const { world, ship } = state;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  state.mode = 'playing';
  showTitle(false);
  state.time = 96;
  world.stormX = 200;
  ship.fuel = 62;
  ship.hull = 88;
  state.credits = 120;
  state.dataHeld = 85;
  state.scans = 2;
  const p0 = world.planets[0];
  const p1 = world.planets[1];
  p0.scanned = true;
  p1.scanned = true;
  state.log = [
    { time: 4, text: 'Kestrel away. Chart the reaches, bank the data, outrun the storm.', kind: 'good' },
    { time: 31, text: `Scanned ${p0.name} — ${p0.value} data: ${p0.flavor}.`, kind: 'good' },
    { time: 58, text: `Scanned ${p1.name} — ${p1.value} data: ${p1.flavor}.`, kind: 'good' },
    { time: 74, text: 'Tapped Ice vent Alpha — ice vent refuelling the tanks.', kind: 'good' },
    { time: 90, text: 'Docked at Harbor — banked 120 data as credits.', kind: 'good' },
  ];
  const target = world.planets[5];
  // The skiff sits mid-chart in the open, clearly visible, nose on the target.
  ship.x = 520;
  ship.y = 300;
  ship.vx = 18;
  ship.vy = -8;
  ship.angle = Math.atan2(target.y - ship.y, target.x - ship.x);
  state.navTarget = target;
  if (kind === 'discovery') {
    const far = world.planets[8];
    far.scanned = true;
    far.signal = true;
    // Hold the storm back for this shot so the discovery reads as a triumph,
    // not a ship about to die; park the skiff east of the world it just read.
    world.stormX = 140;
    ship.x = clamp(far.x + 90, 70, 880);
    ship.y = clamp(far.y + 26, 70, 570);
    ship.angle = Math.atan2(far.y - ship.y, far.x - ship.x);
    state.dataHeld = 340;
    state.scans = 3;
    state.log.push({ time: 96, text: `Scanned ${far.name} — the alien signal answers: +500 bonus data. ${far.flavor}.`, kind: 'good' });
    state.log.push({ time: 96, text: `Alien signal detected near ${world.planets[6].name} — something out there is calling. Worth a look.`, kind: 'good' });
    showBanner(`<b>DISCOVERY</b> — ${far.name}: the alien signal answers`);
    burst(far.x, far.y, far.color);
  }
}

// Test hook: headless playtests read window.__game.
window.__game = {
  get state() { return state; },
  launch,
  scanTargetAt: () => scanTargetAt(state.world, state.ship),
};
