// The instrument panel: fuel and hull bars, credits, data, clock, storm
// distance, objective line, and the ship's log of everything found.
const $ = (id) => document.getElementById(id);

function formatClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function updateHud(state) {
  const { ship, world } = state;
  $('fuelBar').style.width = `${Math.max(0, ship.fuel).toFixed(1)}%`;
  $('fuelNum').textContent = String(Math.round(ship.fuel));
  $('hullBar').style.width = `${Math.max(0, ship.hull).toFixed(1)}%`;
  $('hullNum').textContent = String(Math.round(ship.hull));
  $('credits').textContent = String(state.credits);
  $('data').textContent = String(state.dataHeld);
  $('clock').textContent = formatClock(state.time);
  const stormGap = Math.max(0, Math.round(ship.x - world.stormX));
  $('storm').textContent = world.stormX < -40 ? 'approaching…' : `${stormGap}u`;
  $('storm').style.color = stormGap < 120 && world.stormX > -40 ? '#f4a35d' : '';
  const remaining = Math.max(0, 1000 - state.credits);
  $('objective').textContent = remaining > 0
    ? `Objective: bank ${remaining} more credits to complete the survey.`
    : 'Survey complete — fly home, cartographer.';
  renderLog(state);
}

export function renderLog(state) {
  const list = $('log');
  const entries = state.log.slice(-8);
  const html = entries.map((e) => {
    const cls = e.kind ? ` class="${e.kind}"` : '';
    return `<li${cls}><span class="t">${formatClock(e.time)}</span>${escapeHtml(e.text)}</li>`;
  }).join('');
  if (list.dataset.rendered !== html) {
    list.innerHTML = html;
    list.dataset.rendered = html;
  }
}

export function showBanner(text, ms = 4200) {
  const el = $('banner');
  el.innerHTML = text;
  el.classList.remove('hidden');
  clearTimeout(showBanner.timer);
  showBanner.timer = setTimeout(() => el.classList.add('hidden'), ms);
}

export function showTitle(show) {
  $('title').classList.toggle('hidden', !show);
}

export function showGameOver(show, title, kicker, text, score) {
  $('gameover').classList.toggle('hidden', !show);
  if (!show) return;
  $('overTitle').textContent = title;
  $('overKicker').textContent = kicker;
  $('overText').textContent = text;
  $('overScore').textContent = String(score);
}

function escapeHtml(text) {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}
