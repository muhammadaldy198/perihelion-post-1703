// Landed scene: drive the rover across a world's surface and collect
// its three sites for samples and data.
import { LAYOUT } from './world-data.js';
import { drawPanel } from './star-chart.js';
import { recordDiscovery } from './discovery-log.js';

export function landOnWorld(state, world) {
  state.mode = 'rover';
  state.landedWorld = world;
  state.rover.x = 0.12;
  state.rover.vx = 0;
  world.visited = true;
  recordDiscovery(state, `Landed on ${world.name}. Rover deployed.`, 'arrival');
  state.message = `LANDED ON ${world.name.toUpperCase()} — DRIVE TO A SITE, SPACE TO COLLECT`;
}

export function driveRover(state, keys, dt) {
  const speed = state.refitsOwned.has(5) ? 0.34 : 0.18;
  if (keys.has('a') || keys.has('arrowleft')) state.rover.x -= speed * dt;
  if (keys.has('d') || keys.has('arrowright')) state.rover.x += speed * dt;
  state.rover.x = Math.min(0.94, Math.max(0.05, state.rover.x));
}

export function collectNearestSite(state) {
  const sites = state.world.sites.filter((s) => s.worldId === state.landedWorld.id);
  const site = sites.find((s) => !s.collected && Math.abs(s.along - state.rover.x) < 0.07);
  if (!site) {
    state.message = 'NO SITE IN REACH — DRIVE TO A MARKED SITE';
    return null;
  }
  site.collected = true;
  const gained = site.samples + (state.refitsOwned.has(8) ? 2 : 0);
  state.samples += site.samples;
  state.data += gained;
  recordDiscovery(state, `${site.kind} on ${state.landedWorld.name}: +${site.samples} samples, +${gained} data.`, 'site');
  state.message = `COLLECTED: +${site.samples} SAMPLES · +${gained} DATA`;
  return site;
}

export function drawRoverSurface(ctx, state) {
  const c = LAYOUT.chart;
  const world = state.landedWorld;
  drawPanel(ctx, c.x, c.y, c.w, c.h, '#101a33');
  ctx.save();
  ctx.beginPath(); ctx.roundRect(c.x, c.y, c.w, c.h, 14); ctx.clip();

  // Sky in the world's own colours, with a huge sister planet overhead.
  const sky = ctx.createLinearGradient(0, c.y, 0, c.y + c.h * 0.72);
  sky.addColorStop(0, '#0a1430');
  sky.addColorStop(0.65, world.colors[1]);
  sky.addColorStop(1, world.colors[0]);
  ctx.fillStyle = sky;
  ctx.fillRect(c.x, c.y, c.w, c.h);
  for (const star of state.world.stars.slice(0, 90)) {
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(c.x + (star.x % c.w), c.y + (star.y % 220), star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const px = c.x + c.w * 0.76;
  const py = c.y + 128;
  const planet = ctx.createRadialGradient(px - 34, py - 36, 12, px, py, 92);
  planet.addColorStop(0, world.colors[0]);
  planet.addColorStop(1, world.colors[1]);
  ctx.fillStyle = planet;
  ctx.beginPath(); ctx.arc(px, py, 92, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,224,160,0.9)';
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.ellipse(px, py + 22, 148, 34, -0.18, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(`${world.name.toUpperCase()} SURFACE`, c.x + 26, c.y + 48);
  ctx.font = 'bold 18px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(`${world.kind} · ring ${world.ring} · 3 sites to collect`, c.x + 26, c.y + 78);

  // Mountain ridge, then the regolith plain the rover drives on.
  const horizon = c.y + c.h * 0.66;
  ctx.fillStyle = 'rgba(10,18,40,0.75)';
  ctx.beginPath();
  ctx.moveTo(c.x, horizon);
  const peaks = [0.62, 0.4, 0.58, 0.3, 0.52, 0.42, 0.6, 0.36, 0.55, 0.64];
  peaks.forEach((p, i) => ctx.lineTo(c.x + (i + 0.5) * (c.w / peaks.length), c.y + c.h * p));
  ctx.lineTo(c.x + c.w, horizon);
  ctx.closePath(); ctx.fill();
  const ground = ctx.createLinearGradient(0, horizon, 0, c.y + c.h);
  ground.addColorStop(0, '#8a6a4a');
  ground.addColorStop(1, '#4c3826');
  ctx.fillStyle = ground;
  ctx.fillRect(c.x, horizon, c.w, c.y + c.h - horizon);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  for (let i = 0; i < 14; i += 1) {
    ctx.beginPath();
    ctx.ellipse(c.x + 60 + i * 64, horizon + 42 + (i % 4) * 34, 30, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // The three surface sites, marked and labelled.
  const sites = state.world.sites.filter((s) => s.worldId === world.id);
  for (const site of sites) {
    const sx = c.x + site.along * c.w;
    const sy = horizon + 96;
    ctx.strokeStyle = site.collected ? '#5f7a68' : '#8ef0a0';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx, sy - 74); ctx.stroke();
    ctx.fillStyle = site.collected ? '#5f7a68' : '#8ef0a0';
    ctx.beginPath();
    ctx.moveTo(sx, sy - 74); ctx.lineTo(sx + 34, sy - 62); ctx.lineTo(sx, sy - 50);
    ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(sx, sy, 13, 0, Math.PI * 2); ctx.fill();
    ctx.font = 'bold 16px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(4,10,24,0.75)';
    const label = site.collected ? 'COLLECTED' : site.kind.toUpperCase();
    ctx.fillRect(sx - ctx.measureText(label).width / 2 - 6, sy - 112, ctx.measureText(label).width + 12, 24);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, sx, sy - 95);
    ctx.textAlign = 'left';
  }

  drawRover(ctx, c.x + state.rover.x * c.w, horizon + 96, state.time);

  // Big resource figure for the surface run.
  ctx.fillStyle = 'rgba(4,10,24,0.82)';
  ctx.beginPath(); ctx.roundRect(c.x + 22, c.y + c.h - 86, 404, 64, 12); ctx.fill();
  ctx.fillStyle = '#8ef0a0';
  ctx.font = 'bold 30px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(`SAMPLES ${state.samples}`, c.x + 42, c.y + c.h - 44);
  ctx.fillStyle = '#7dd7f0';
  ctx.fillText(`DATA ${state.data}`, c.x + 282, c.y + c.h - 44);
  ctx.restore();
}

function drawRover(ctx, x, y, time) {
  ctx.save();
  ctx.translate(x, y);
  // Mast camera, sample arm, body and six wheels.
  ctx.strokeStyle = '#dbeafe'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-6, -34); ctx.lineTo(-6, -74); ctx.stroke();
  ctx.fillStyle = '#f4f7ff';
  ctx.fillRect(-24, -92, 38, 20);
  ctx.fillStyle = '#39d5e8';
  ctx.beginPath(); ctx.arc(-14, -82, 6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(4, -82, 6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffb26b'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(38, -22); ctx.lineTo(66, -6); ctx.lineTo(80, 8); ctx.stroke();
  ctx.fillStyle = '#ff8c42';
  ctx.beginPath(); ctx.roundRect(-52, -42, 104, 34, 9); ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(-40, -34, 52, 12);
  ctx.fillStyle = '#20365e';
  ctx.font = 'bold 13px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('POST-1', -34, -24);
  for (const wx of [-42, 0, 42]) {
    ctx.fillStyle = '#1b2742';
    ctx.beginPath(); ctx.arc(wx, 2, 17, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#dbeafe'; ctx.lineWidth = 4; ctx.stroke();
    ctx.beginPath();
    const a = time * 2 + wx;
    ctx.moveTo(wx, 2); ctx.lineTo(wx + Math.cos(a) * 14, 2 + Math.sin(a) * 14);
    ctx.stroke();
  }
  ctx.restore();
}
