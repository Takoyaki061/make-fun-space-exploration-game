// Canvas drawing: starfield, nebulae, planets, Harbor, the storm front,
// the skiff with its thrust flame, scan rings and exhaust particles.
import { WORLD_WIDTH, WORLD_HEIGHT } from './world.js';
import { SCAN_RANGE } from './scan.js';

export function drawWorld(ctx, state, time) {
  const { world, ship } = state;
  ctx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  drawBackground(ctx, world, time);
  drawStorm(ctx, world);
  drawHarbor(ctx, world, time);
  drawComets(ctx, world, time);
  drawDerelict(ctx, world, time);
  drawPlanets(ctx, world, time, state);
  drawNavLine(ctx, state);
  drawShip(ctx, ship, time);
  drawParticles(ctx, state);
  drawScanRing(ctx, state);
}

function drawBackground(ctx, world, time) {
  ctx.fillStyle = '#04060c';
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  for (const n of world.nebulae) {
    const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    g.addColorStop(0, n.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
  }
  for (const s of world.stars) {
    const a = 0.45 + 0.35 * Math.sin(time * 1.4 + s.twinkle);
    ctx.fillStyle = `rgba(214, 228, 240, ${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

// The storm: a glowing wall sweeping in from the west, eating the chart.
function drawStorm(ctx, world) {
  const x = world.stormX;
  if (x < -40) return;
  const g = ctx.createLinearGradient(x - 120, 0, x, 0);
  g.addColorStop(0, 'rgba(214, 84, 44, 0)');
  g.addColorStop(0.75, 'rgba(214, 84, 44, 0.28)');
  g.addColorStop(1, 'rgba(255, 140, 70, 0.55)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, Math.min(x, WORLD_WIDTH), WORLD_HEIGHT);
  ctx.fillStyle = '#ff8c46';
  ctx.fillRect(Math.max(0, x - 2), 0, 3, WORLD_HEIGHT);
}

function drawHarbor(ctx, world, time) {
  const h = world.harbor;
  ctx.save();
  ctx.translate(h.x, h.y);
  ctx.strokeStyle = 'rgba(244, 201, 93, 0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, h.radius + 8 + Math.sin(time * 2) * 2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#f4c95d';
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f4c95d';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i += 1) {
    const a = (i * Math.PI * 2) / 3 + time * 0.25;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 9, Math.sin(a) * 9);
    ctx.lineTo(Math.cos(a) * (h.radius - 4), Math.sin(a) * (h.radius - 4));
    ctx.stroke();
  }
  ctx.fillStyle = '#f4c95d';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HARBOR', 0, h.radius + 22);
  ctx.restore();
}

function drawComets(ctx, world, time) {
  for (const c of world.comets) {
    const g = ctx.createLinearGradient(c.x, c.y, c.x - c.vx * 8, c.y - c.vy * 8);
    g.addColorStop(0, 'rgba(150, 220, 235, 0.7)');
    g.addColorStop(1, 'rgba(150, 220, 235, 0)');
    ctx.strokeStyle = g;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(c.x, c.y);
    ctx.lineTo(c.x - c.vx * 8, c.y - c.vy * 8);
    ctx.stroke();
    ctx.fillStyle = '#a8e4ef';
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.radius * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7fb7d9';
    ctx.font = '10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ICE', c.x, c.y + c.radius + 12);
  }
}

function drawDerelict(ctx, world, time) {
  const d = world.derelict;
  if (d.scanned || d.consumed) return;
  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.rotate(Math.sin(time * 0.3) * 0.15 - 0.5);
  ctx.strokeStyle = '#9aa7b5';
  ctx.lineWidth = 2;
  ctx.strokeRect(-16, -5, 32, 10);
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(26, -4);
  ctx.lineTo(26, 4);
  ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = '#e08a5a';
  ctx.beginPath();
  ctx.arc(-10, 0, 2.2 + Math.sin(time * 4) * 0.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#9aa7b5';
  ctx.font = '10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('DERELICT', d.x, d.y + 30);
}

function drawPlanets(ctx, world, time, state) {
  for (const p of world.planets) {
    if (p.consumed) continue;
    drawPlanetBody(ctx, p, time);
  }
  if (!world.cache.hidden && !world.cache.consumed) {
    drawPlanetBody(ctx, world.cache, time);
  }
}

function drawPlanetBody(ctx, p, time) {
  ctx.save();
  ctx.translate(p.x, p.y);
  // Atmosphere glow.
  const glow = ctx.createRadialGradient(0, 0, p.radius * 0.6, 0, 0, p.radius * 1.7);
  glow.addColorStop(0, p.color + '55');
  glow.addColorStop(1, p.color + '00');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, p.radius * 1.7, 0, Math.PI * 2);
  ctx.fill();
  // Surface: shaded disc with two darker bands.
  const shade = ctx.createRadialGradient(-p.radius * 0.35, -p.radius * 0.4, p.radius * 0.1, 0, 0, p.radius);
  shade.addColorStop(0, '#ffffff33');
  shade.addColorStop(0.5, p.color);
  shade.addColorStop(1, '#00000088');
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(0, -p.radius * 0.25, p.radius * 0.8, p.radius * 0.16, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, p.radius * 0.35, p.radius * 0.7, p.radius * 0.14, -0.2, 0, Math.PI * 2);
  ctx.fill();
  // A ring on the farthest world, for silhouette variety.
  if (p.ring >= 3) {
    ctx.strokeStyle = p.color + 'aa';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.radius * 1.7, p.radius * 0.45, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (p.scanned) {
    ctx.strokeStyle = 'rgba(88, 214, 201, 0.9)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius + 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#58d6c9';
    ctx.font = '10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✓ CHARTED', 0, p.radius + 20);
  } else if (p.signal) {
    ctx.strokeStyle = `rgba(244, 201, 93, ${0.5 + 0.5 * Math.sin(time * 5)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius + 8 + Math.sin(time * 5) * 3, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#e8eef4';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(p.name.toUpperCase(), 0, -p.radius - 10);
  ctx.restore();
}

function drawNavLine(ctx, state) {
  const target = state.navTarget;
  if (!target || target.scanned || target.consumed) return;
  ctx.save();
  ctx.setLineDash([6, 6]);
  ctx.strokeStyle = 'rgba(127, 183, 217, 0.65)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(state.ship.x, state.ship.y);
  ctx.lineTo(target.x, target.y);
  ctx.stroke();
  ctx.restore();
  const d = Math.hypot(target.x - state.ship.x, target.y - state.ship.y);
  ctx.fillStyle = '#7fb7d9';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`NAV ${target.name} — ${Math.round(d)}u`, 12, 24);
}

function drawShip(ctx, ship, time) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flick = 14 + Math.sin(time * 40) * 5;
    const g = ctx.createLinearGradient(-10, 0, -10 - flick, 0);
    g.addColorStop(0, 'rgba(255, 200, 90, 0.95)');
    g.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-10, -4);
    ctx.lineTo(-10 - flick, 0);
    ctx.lineTo(-10, 4);
    ctx.closePath();
    ctx.fill();
  }
  // Kestrel silhouette: dart hull, swept wings, amber canopy.
  ctx.fillStyle = '#e8eef4';
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-8, -9);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-8, 9);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f4c95d';
  ctx.beginPath();
  ctx.arc(6, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.fillStyle = `rgba(255, 190, 90, ${Math.max(0, p.life).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawScanRing(ctx, state) {
  const target = state.scanTarget;
  if (!target) return;
  const progress = state.scanProgress;
  ctx.save();
  ctx.translate(target.x, target.y);
  ctx.strokeStyle = 'rgba(88, 214, 201, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, target.radius + 12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#58d6c9';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, target.radius + 12, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#bff3ec';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`SCANNING ${Math.round(progress * 100)}%`, 0, target.radius + 30);
  ctx.restore();
  const d = Math.hypot(state.ship.x - target.x, state.ship.y - target.y);
  if (d > SCAN_RANGE + target.radius) {
    ctx.fillStyle = '#8ba0b3';
    ctx.font = '11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Too far to scan — fly closer', 12, 44);
  }
}
