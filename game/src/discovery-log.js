// Discovery log and scanning: every scan answers with a concrete find
// that changes the next route decision.
import { LAYOUT, nearestWorld } from './world-data.js';
import { drawPanel } from './star-chart.js';

const KIND_COLORS = {
  recipient: '#ffd166', 'fuel cache': '#8ef0a0', 'storm warning': '#ff8f8f',
  shortcut: '#ffb26b', 'data vault': '#7dd7f0', 'safe harbour': '#a8f0c0',
  arrival: '#ffffff', slingshot: '#c9a7ff', current: '#ffb26b',
  delivery: '#ffd166', site: '#8ef0a0', refit: '#7dd7f0', time: '#9db8dd',
};

export function recordDiscovery(state, text, kind = 'arrival') {
  state.log.unshift({ text, kind, day: 49 - state.daysLeft });
  if (state.log.length > 9) state.log.pop();
}

export function scanNearestWorld(state) {
  const range = state.refitsOwned.has(4) ? 300 : 190;
  const { world, dist } = nearestWorld(state.world, state.ship.x, state.ship.y);
  if (dist > range) {
    state.scanAnswer = { title: 'SCAN: NO WORLD IN RANGE', lines: ['Fly closer to a world,', 'then press SPACE again.'], color: '#9db8dd' };
    return null;
  }
  world.scanned = true;
  state.selectedId = world.id;
  const find = state.world.discoveries.find((d) => d.worldId === world.id && !d.found);
  if (!find) {
    state.scanAnswer = {
      title: `SCAN: ${world.name.toUpperCase()}`,
      lines: [`${world.kind}, ring ${world.ring}.`, 'Nothing new here. Land (L)', 'for its 3 surface sites.'],
      color: '#ffffff',
    };
    return world;
  }
  find.found = true;
  state.discoveriesFound += 1;
  applyDiscoveryEffect(state, find, world);
  recordDiscovery(state, find.text, find.kind);
  state.scanAnswer = {
    title: `SCAN: ${world.name.toUpperCase()}`,
    lines: wrapText(find.text, 26),
    color: KIND_COLORS[find.kind] || '#ffffff',
  };
  state.message = `DISCOVERY: ${find.kind.toUpperCase()} AT ${world.name.toUpperCase()}`;
  return world;
}

function applyDiscoveryEffect(state, find, world) {
  if (find.kind === 'fuel cache') state.fuel = Math.min(state.maxFuel, state.fuel + 18);
  if (find.kind === 'data vault') state.data += 9;
  if (find.kind === 'safe harbour') state.hull = Math.min(100, state.hull + 10);
  if (find.kind === 'storm warning') state.hull = Math.max(1, state.hull - 6);
  if (find.kind === 'recipient') {
    const contract = state.world.contracts.find((c) => c.worldId === world.id);
    if (contract) contract.known = true;
  }
  if (find.kind === 'shortcut') {
    state.ship.vx += 55;
    state.data += 3;
  }
}

export function wrapText(text, maxChars) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if ((line + ' ' + word).trim().length > maxChars && line) { lines.push(line); line = word; }
    else line = (line + ' ' + word).trim();
  }
  if (line) lines.push(line);
  return lines.slice(0, 4);
}

export function drawDiscoveryLog(ctx, state) {
  const p = LAYOUT.panel;
  drawPanel(ctx, p.x, p.y, p.w, p.h, '#0a1730');
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 21px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('DISCOVERY LOG', p.x + 18, p.y + 34);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(`${state.discoveriesFound} / 36 finds`, p.x + 196, p.y + 34);

  let y = p.y + 66;
  for (const entry of state.log.slice(0, 6)) {
    ctx.fillStyle = KIND_COLORS[entry.kind] || '#ffffff';
    ctx.beginPath(); ctx.arc(p.x + 24, y - 5, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f2f6ff';
    ctx.font = 'bold 15.5px "Trebuchet MS", Verdana, sans-serif';
    const lines = wrapText(entry.text, 31).slice(0, 2);
    lines.forEach((line, i) => ctx.fillText(line, p.x + 40, y + i * 19));
    y += lines.length * 19 + 13;
    if (y > p.y + 330) break;
  }

  // Scan answer box: the latest scan, big enough to read at a glance.
  const boxY = p.y + 356;
  ctx.fillStyle = '#12264a';
  ctx.strokeStyle = state.scanAnswer.color;
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.roundRect(p.x + 14, boxY, p.w - 28, 118, 12); ctx.fill(); ctx.stroke();
  ctx.fillStyle = state.scanAnswer.color;
  ctx.font = 'bold 19px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(state.scanAnswer.title, p.x + 28, boxY + 30);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16.5px "Trebuchet MS", Verdana, sans-serif';
  state.scanAnswer.lines.forEach((line, i) => ctx.fillText(line, p.x + 28, boxY + 58 + i * 21));

  // Next-letter compass line at the foot of the panel.
  const next = state.world.contracts.find((c) => !c.delivered && c.known);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 16.5px "Trebuchet MS", Verdana, sans-serif';
  if (next) {
    const w = state.world.worlds[next.worldId];
    const dist = Math.round(Math.hypot(w.x - state.ship.x, w.y - state.ship.y) / 10);
    ctx.fillText(`NEXT LETTER: ${w.name.toUpperCase()} · ${dist} units`, p.x + 18, p.y + p.h - 52);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(`for ${next.to}`, p.x + 18, p.y + p.h - 28);
  } else {
    ctx.fillText('NEXT LETTER: scan to reveal', p.x + 18, p.y + p.h - 40);
  }
}
