// Star-chart rendering: rings, routes, solar-wind currents, gravity
// wells, labelled worlds and the courier ship with its thrust trail.
import { LAYOUT } from './world-data.js';

export function drawPanel(ctx, x, y, w, h, fill = '#0b1830') {
  ctx.fillStyle = fill;
  ctx.strokeStyle = '#2c4a7a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.stroke();
}

export function drawShip(ctx, ship, time, scale = 1) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  ctx.scale(scale, scale);
  if (ship.thrusting) {
    const flame = 26 + Math.sin(time * 40) * 7;
    const grad = ctx.createLinearGradient(-14, 0, -14 - flame, 0);
    grad.addColorStop(0, '#fff3b0');
    grad.addColorStop(0.45, '#ff9f43');
    grad.addColorStop(1, 'rgba(255,90,40,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-13, -6); ctx.lineTo(-14 - flame, 0); ctx.lineTo(-13, 6);
    ctx.closePath(); ctx.fill();
  }
  // Swept orange wings, white dart hull, cyan cockpit: a courier silhouette.
  ctx.fillStyle = '#ff8c42';
  ctx.beginPath();
  ctx.moveTo(-4, -4); ctx.lineTo(-18, -20); ctx.lineTo(-10, -3);
  ctx.lineTo(-10, 3); ctx.lineTo(-18, 20); ctx.lineTo(-4, 4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f4f7ff';
  ctx.beginPath();
  ctx.moveTo(26, 0); ctx.lineTo(4, -8); ctx.lineTo(-14, -6);
  ctx.lineTo(-14, 6); ctx.lineTo(4, 8);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#20365e'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#39d5e8';
  ctx.beginPath(); ctx.ellipse(9, 0, 8, 4.6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(-13, -3, 6, 6);
  ctx.restore();
}

function drawPlanet(ctx, world, state) {
  const { x, y, r } = world;
  if (world.gravity > 1.18) {
    ctx.strokeStyle = 'rgba(178,132,255,0.75)';
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 6]);
    ctx.beginPath(); ctx.arc(x, y, r + 24, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(178,132,255,0.35)';
    ctx.beginPath(); ctx.arc(x, y, r + 40, 0, Math.PI * 2); ctx.stroke();
  }
  const grad = ctx.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.15, x, y, r);
  grad.addColorStop(0, world.colors[0]);
  grad.addColorStop(1, world.colors[1]);
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  ctx.fillRect(x - r, y - r * 0.38, r * 2, r * 0.3);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(x - r, y + r * 0.22, r * 2, r * 0.34);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath(); ctx.arc(x + r * 0.35, y - r * 0.2, r * 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (world.kind === 'ringed world' || world.kind === 'gas giant') {
    ctx.strokeStyle = 'rgba(255,224,160,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(x, y + r * 0.18, r * 1.65, r * 0.42, -0.22, 0, Math.PI * 2); ctx.stroke();
  }
  const contract = state.world.contracts.find((c) => c.worldId === world.id && !c.delivered);
  if (contract && contract.known) {
    // Gold sealed-letter marker above the recipient world.
    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = '#7a5210'; ctx.lineWidth = 1.6;
    ctx.fillRect(x - 11, y - r - 24, 22, 15);
    ctx.strokeRect(x - 11, y - r - 24, 22, 15);
    ctx.beginPath();
    ctx.moveTo(x - 11, y - r - 24); ctx.lineTo(x, y - r - 15); ctx.lineTo(x + 11, y - r - 24);
    ctx.stroke();
  }
  if (state.selectedId === world.id) {
    ctx.strokeStyle = '#ffe66d'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, r + 9, 0, Math.PI * 2); ctx.stroke();
  }
  const flip = x > 760;
  ctx.font = 'bold 15px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = flip ? 'right' : 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(4,10,24,0.72)';
  const label = world.name.toUpperCase();
  const tw = ctx.measureText(label).width;
  const lx = flip ? x - r - 6 : x + r + 6;
  ctx.fillRect(flip ? lx - tw - 5 : lx - 3, y - 10, tw + 8, 20);
  ctx.fillStyle = world.scanned ? '#a8f0c0' : '#ffffff';
  ctx.fillText(label, lx, y + 1);
  ctx.textAlign = 'left';
}

export function drawStarChart(ctx, state) {
  const c = LAYOUT.chart;
  drawPanel(ctx, c.x, c.y, c.w, c.h, '#071022');
  ctx.save();
  ctx.beginPath(); ctx.roundRect(c.x, c.y, c.w, c.h, 14); ctx.clip();
  const cam = state.camera;
  ctx.translate(c.x + c.w / 2, c.y + c.h / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);

  for (const star of state.world.stars) {
    ctx.globalAlpha = 0.45 + 0.4 * Math.abs(Math.sin(state.time * 1.6 + star.tw));
    ctx.fillStyle = '#dbeafe';
    ctx.beginPath(); ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Orbit rings around the home sun.
  ctx.strokeStyle = 'rgba(90,140,210,0.30)';
  ctx.lineWidth = 1.6;
  for (const [rx, ry] of [[148, 92], [252, 158], [348, 216], [432, 264]]) {
    ctx.beginPath(); ctx.ellipse(state.world.cx, state.world.cy, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
  }
  const sun = ctx.createRadialGradient(state.world.cx, state.world.cy, 2, state.world.cx, state.world.cy, 44);
  sun.addColorStop(0, '#fff7cc'); sun.addColorStop(0.4, '#ffd166'); sun.addColorStop(1, 'rgba(255,150,50,0)');
  ctx.fillStyle = sun;
  ctx.beginPath(); ctx.arc(state.world.cx, state.world.cy, 44, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 14px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HOME SUN', state.world.cx, state.world.cy + 58);
  ctx.textAlign = 'left';

  // Charted routes between neighbouring worlds on each ring.
  ctx.strokeStyle = 'rgba(80,200,230,0.42)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 7]);
  const byRing = [[], [], [], []];
  state.world.worlds.forEach((w) => byRing[w.ring - 1].push(w));
  byRing.forEach((ring) => {
    ctx.beginPath();
    ring.forEach((w, i) => { if (i === 0) ctx.moveTo(w.x, w.y); else ctx.lineTo(w.x, w.y); });
    ctx.closePath(); ctx.stroke();
  });
  ctx.setLineDash([]);

  // Solar-wind currents: orange lanes that push the ship for free.
  for (const cur of state.world.currents) {
    ctx.strokeStyle = 'rgba(255,159,67,0.85)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cur.x1, cur.y1);
    ctx.quadraticCurveTo(cur.cx, cur.cy, cur.x2, cur.y2);
    ctx.stroke();
    const ang = Math.atan2(cur.y2 - cur.cy, cur.x2 - cur.cx);
    ctx.fillStyle = '#ff9f43';
    ctx.save(); ctx.translate(cur.x2, cur.y2); ctx.rotate(ang);
    ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-8, -9); ctx.lineTo(-8, 9); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#ffb26b';
  ctx.font = 'bold 15px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('SOLAR WIND →', state.world.cx - 96, state.world.cy - 188);

  for (const world of state.world.worlds) drawPlanet(ctx, world, state);

  if (state.course) {
    ctx.strokeStyle = '#ffe66d'; ctx.lineWidth = 3;
    const { x, y } = state.course;
    ctx.beginPath();
    ctx.moveTo(x - 12, y - 12); ctx.lineTo(x + 12, y + 12);
    ctx.moveTo(x + 12, y - 12); ctx.lineTo(x - 12, y + 12);
    ctx.stroke();
  }

  // Fading thrust trail behind the ship.
  state.trail.forEach((p, i) => {
    ctx.globalAlpha = (i / Math.max(1, state.trail.length)) * 0.55;
    ctx.fillStyle = '#7dd7f0';
    ctx.beginPath(); ctx.arc(p.x, p.y, 3.4, 0, Math.PI * 2); ctx.fill();
  });
  ctx.globalAlpha = 1;
  drawShip(ctx, state.ship, state.time, 1.15);
  ctx.restore();
}
