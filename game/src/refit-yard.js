// Refit yard and contracts: spend data on 12 refits, and read the
// nine star-letter contracts plus atlas progress.
import { LAYOUT } from './world-data.js';
import { drawPanel } from './star-chart.js';
import { recordDiscovery } from './discovery-log.js';

export function openRefitYard(state, world) {
  state.mode = 'refit';
  state.landedWorld = world;
  state.message = `REFIT YARD AT ${world.name.toUpperCase()} — CLICK A CARD TO BUY WITH DATA`;
}

export function applyRefit(state, refit) {
  if (refit.owned || state.data < refit.cost) return false;
  state.data -= refit.cost;
  refit.owned = true;
  state.refitsOwned.add(refit.id);
  if (refit.id === 0) state.fuel = Math.min(state.maxFuel, state.fuel + 30);
  if (refit.id === 1) { state.maxFuel += 40; state.fuel += 40; }
  if (refit.id === 6) state.hull = Math.min(100, state.hull + 35);
  if (refit.id === 7) state.world.contracts.forEach((c) => { c.known = true; });
  if (refit.id === 9) state.daysLeft += 6;
  if (refit.id === 11) { state.hull = Math.min(100, state.hull + 20); state.fuel = Math.min(state.maxFuel, state.fuel + 10); }
  recordDiscovery(state, `Refit fitted: ${refit.name} (${refit.effect}).`, 'refit');
  state.message = `FITTED: ${refit.name.toUpperCase()} — ${refit.effect.toUpperCase()}`;
  return true;
}

export function refitCardAt(state, mx, my) {
  const c = LAYOUT.chart;
  for (let i = 0; i < state.world.refits.length; i += 1) {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const x = c.x + 22 + col * 222;
    const y = c.y + 104 + row * 132;
    if (mx >= x && mx <= x + 208 && my >= y && my <= y + 118) return state.world.refits[i];
  }
  return null;
}

export function drawRefitYard(ctx, state) {
  const c = LAYOUT.chart;
  drawPanel(ctx, c.x, c.y, c.w, c.h, '#0c1a34');
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 30px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(`REFIT YARD — ${state.landedWorld.name.toUpperCase()} PORT`, c.x + 24, c.y + 46);
  ctx.fillStyle = '#7dd7f0';
  ctx.font = 'bold 24px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(`DATA ${state.data} to spend`, c.x + 620, c.y + 46);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px "Trebuchet MS", Verdana, sans-serif';
  const delivered = state.world.contracts.filter((k) => k.delivered).length;
  ctx.fillText(`Contracts: ${delivered} / 9 letters delivered · Atlas: ${state.world.worlds.filter((w) => w.scanned).length} / 28 worlds scanned`, c.x + 24, c.y + 80);

  state.world.refits.forEach((refit, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const x = c.x + 22 + col * 222;
    const y = c.y + 104 + row * 132;
    const afford = state.data >= refit.cost;
    ctx.fillStyle = refit.owned ? '#173d2a' : afford ? '#162c52' : '#101c33';
    ctx.strokeStyle = refit.owned ? '#8ef0a0' : afford ? '#4a7fc9' : '#2c4a7a';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.roundRect(x, y, 208, 118, 12); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 19px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(refit.name, x + 14, y + 34);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 16.5px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(refit.effect, x + 14, y + 64);
    ctx.font = 'bold 21px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = refit.owned ? '#8ef0a0' : afford ? '#7dd7f0' : '#8fa8c8';
    ctx.fillText(refit.owned ? 'FITTED ✓' : `${refit.cost} DATA`, x + 14, y + 100);
  });

  // Contract strip along the foot: nine letters, gold when delivered.
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 17px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('STAR-LETTER CONTRACTS', c.x + 24, c.y + 512);
  state.world.contracts.forEach((contract, i) => {
    const x = c.x + 24 + i * 99;
    const y = c.y + 522;
    ctx.fillStyle = contract.delivered ? '#ffd166' : contract.known ? '#f4f7ff' : '#5f7aa8';
    ctx.fillRect(x, y, 54, 32);
    ctx.strokeStyle = '#20365e'; ctx.lineWidth = 2;
    ctx.strokeRect(x, y, 54, 32);
    ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(x + 27, y + 20); ctx.lineTo(x + 54, y);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px "Trebuchet MS", Verdana, sans-serif';
    const name = contract.known || contract.delivered
      ? state.world.worlds[contract.worldId].name.toUpperCase() : '???';
    ctx.fillText(name, x, y + 50);
  });
}
