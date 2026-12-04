// Scanning: hold Space near a world to read it. A finished scan pays data,
// logs the find, and can change the map — the derelict reveals the cache,
// the third scan wakes an alien signal on the farthest world.
import { farthestUnscanned } from './world.js';
import { shipSpeed } from './ship.js';

export const SCAN_RANGE = 120;
export const SCAN_SECONDS = 2.4;
export const SCAN_FUEL_PER_SEC = 1.5;

// The nearest scannable body within range of the ship, or null.
export function scanTargetAt(world, ship) {
  const bodies = [...world.planets, world.derelict];
  if (!world.cache.hidden) bodies.push(world.cache);
  let best = null;
  let bestD = SCAN_RANGE;
  for (const b of bodies) {
    if (b.scanned || b.consumed) continue;
    const d = Math.hypot(b.x - ship.x, b.y - ship.y) - b.radius;
    if (d < bestD) { best = b; bestD = d; }
  }
  return best;
}

// Advance the scan while Space is held near a target. Returns an event:
// { type: 'scanned', body } when a scan completes, else null.
export function updateScan(state, dt) {
  const { world, ship } = state;
  if (!state.input.scan || ship.fuel <= 0) {
    state.scanProgress = 0;
    state.scanTarget = null;
    return null;
  }
  const target = scanTargetAt(world, ship);
  if (!target) {
    state.scanProgress = 0;
    state.scanTarget = null;
    return null;
  }
  if (state.scanTarget !== target) {
    state.scanTarget = target;
    state.scanProgress = 0;
  }
  ship.fuel = Math.max(0, ship.fuel - SCAN_FUEL_PER_SEC * dt);
  state.scanProgress += dt / SCAN_SECONDS;
  if (state.scanProgress >= 1) {
    state.scanProgress = 0;
    state.scanTarget = null;
    return finishScan(state, target);
  }
  return null;
}

function finishScan(state, body) {
  const { world } = state;
  body.scanned = true;
  state.scans += 1;
  let gained = body.value;
  let text = `Scanned ${body.name} — ${body.value} data: ${body.flavor}.`;
  let kind = 'good';
  if (body.kind === 'derelict') {
    world.cache.hidden = false;
    text = `Scanned the derelict Marrow — its vault log points to a hidden world, The Pale Cache.`;
  } else if (body.signal) {
    gained += 500;
    text = `Scanned ${body.name} — the alien signal answers: +500 bonus data. ${body.flavor}.`;
  }
  state.dataHeld += gained;
  state.log.push({ time: state.time, text, kind });
  if (state.scans === 3 && !world.signalAwake) {
    world.signalAwake = true;
    const far = farthestUnscanned(world);
    if (far) {
      far.signal = true;
      state.log.push({
        time: state.time,
        text: `Alien signal detected near ${far.name} — something out there is calling. Worth a look.`,
        kind: 'good',
      });
    }
  }
  return { type: 'scanned', body, gained };
}

// Is the skiff in docking range of Harbor and slow enough to dock?
export function isDocked(state) {
  const { world, ship } = state;
  const d = Math.hypot(ship.x - world.harbor.x, ship.y - world.harbor.y);
  return d <= world.harbor.radius + 34 && shipSpeed(ship) <= 55;
}

// Dock once: bank held data, refuel, patch the hull. Call only on the
// docking transition, never every frame, or Harbor would out-heal the storm.
export function dockOnce(state) {
  const { ship } = state;
  if (state.dataHeld > 0) {
    state.credits += state.dataHeld;
    state.log.push({
      time: state.time,
      text: `Docked at Harbor — banked ${state.dataHeld} data as credits.`,
      kind: 'good',
    });
    state.dataHeld = 0;
  }
  ship.fuel = 100;
  ship.hull = Math.min(100, ship.hull + 20);
}

// Ice comets refuel the skiff in the field, once per pass each.
export function updateComets(state, dt) {
  const { world, ship } = state;
  for (const comet of world.comets) {
    comet.x += comet.vx * dt;
    comet.y += comet.vy * dt;
    if (comet.x < 20 || comet.x > 940) comet.vx *= -1;
    if (comet.y < 20 || comet.y > 620) comet.vy *= -1;
    const d = Math.hypot(ship.x - comet.x, ship.y - comet.y);
    if (d < 64 && ship.fuel < 100) {
      ship.fuel = Math.min(100, ship.fuel + 26 * dt);
      if (!comet.tapped) {
        comet.tapped = true;
        state.log.push({
          time: state.time,
          text: `Tapped ${comet.name} — ice vent refuelling the tanks.`,
          kind: 'good',
        });
      }
    } else if (d > 90) {
      comet.tapped = false;
    }
  }
}
