// The survey skiff Kestrel: thrust, drift and fuel. Steering is Newtonian —
// thrust accelerates, nothing stops you but drag and your own retro burn.
import { WORLD_WIDTH, WORLD_HEIGHT } from './world.js';

export const THRUST_ACCEL = 260;
export const ROTATE_SPEED = 3.4;
export const DRAG = 0.12;
export const MAX_SPEED = 320;
export const THRUST_FUEL_PER_SEC = 5;
export const BRAKE_FUEL_PER_SEC = 2;

export function createShip(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    angle: -Math.PI / 2,
    fuel: 100,
    hull: 100,
    thrusting: false,
    braking: false,
  };
}

export function updateShip(ship, input, dt) {
  ship.thrusting = false;
  ship.braking = false;
  if (input.left) ship.angle -= ROTATE_SPEED * dt;
  if (input.right) ship.angle += ROTATE_SPEED * dt;
  if (input.up && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * THRUST_ACCEL * dt;
    ship.vy += Math.sin(ship.angle) * THRUST_ACCEL * dt;
    ship.fuel = Math.max(0, ship.fuel - THRUST_FUEL_PER_SEC * dt);
    ship.thrusting = true;
  }
  if (input.down && ship.fuel > 0) {
    // Retro burn: kill velocity, at a fuel cost.
    ship.vx *= Math.max(0, 1 - 2.2 * dt);
    ship.vy *= Math.max(0, 1 - 2.2 * dt);
    ship.fuel = Math.max(0, ship.fuel - BRAKE_FUEL_PER_SEC * dt);
    ship.braking = true;
  }
  // Gentle drag keeps drift readable without killing it.
  ship.vx *= Math.max(0, 1 - DRAG * dt);
  ship.vy *= Math.max(0, 1 - DRAG * dt);
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > MAX_SPEED) {
    ship.vx = (ship.vx / speed) * MAX_SPEED;
    ship.vy = (ship.vy / speed) * MAX_SPEED;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The chart has edges: bounce softly off them.
  if (ship.x < 14) { ship.x = 14; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD_WIDTH - 14) { ship.x = WORLD_WIDTH - 14; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 14) { ship.y = 14; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD_HEIGHT - 14) { ship.y = WORLD_HEIGHT - 14; ship.vy = -Math.abs(ship.vy) * 0.5; }
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}
