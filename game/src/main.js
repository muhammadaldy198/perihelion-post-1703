// Perihelion Post: game state, input, HUD, delivery, win/lose and the
// deterministic screenshot states (?shot=chart|flight|rover|refit).
import { LAYOUT, buildSeededWorld, nearestWorld } from './world-data.js';
import { drawStarChart, drawPanel } from './star-chart.js';
import { applyThrustAndDrift } from './flight-physics.js';
import { recordDiscovery, scanNearestWorld, drawDiscoveryLog } from './discovery-log.js';
import { landOnWorld, driveRover, collectNearestSite, drawRoverSurface } from './rover-surface.js';
import { openRefitYard, applyRefit, refitCardAt, drawRefitYard } from './refit-yard.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const keys = new Set();
let audio = null;

function beep(freq) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.08, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.22);
    osc.connect(gain).connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + 0.22);
  } catch { /* sound is optional */ }
}

function newGame() {
  const world = buildSeededWorld(1703);
  const state = {
    world, mode: 'chart', time: 0, paused: false, help: false, over: null, frozen: false,
    ship: { x: world.cx - 120, y: world.cy + 86, vx: 34, vy: -18, angle: -0.45, thrusting: false },
    trail: [], course: null, selectedId: world.contracts[0].worldId, nearWorld: null,
    camera: { x: world.cx, y: world.cy, zoom: 1 }, followCam: false,
    fuel: 90, maxFuel: 100, daysLeft: 48, dayClock: 0, hull: 100, data: 6, samples: 0,
    discoveriesFound: 0, log: [], refitsOwned: new Set(), landedWorld: world.worlds[0],
    rover: { x: 0.12, vx: 0 }, slingshotCooldown: 0, currentCooldown: 0,
    message: 'DELIVER 9 STAR-LETTERS IN 48 DAYS — GOLD ENVELOPES MARK RECIPIENTS',
    scanAnswer: { title: 'SCAN READY', lines: ['Fly near a world and press', 'SPACE to reveal its find.'], color: '#7dd7f0' },
  };
  recordDiscovery(state, 'Nine sealed star-letters aboard. First recipient marked gold.', 'delivery');
  recordDiscovery(state, 'Solar-wind currents (orange) push free. Gravity wells slingshot.', 'current');
  return state;
}

let state = newGame();

export function deliverStarLetter(state) {
  const world = state.nearWorld;
  if (!world) { state.message = 'NO WORLD IN REACH — FLY TO A GOLD ENVELOPE'; return false; }
  const contract = state.world.contracts.find((c) => c.worldId === world.id && !c.delivered);
  if (!contract) { state.message = `NO LETTER FOR ${world.name.toUpperCase()} — SCAN (SPACE) OR LAND (L)`; return false; }
  contract.delivered = true;
  contract.known = true;
  state.data += contract.rewardData;
  recordDiscovery(state, `Letter delivered to ${contract.to} on ${world.name}: +${contract.rewardData} data.`, 'delivery');
  const done = state.world.contracts.filter((c) => c.delivered).length;
  state.message = `LETTER DELIVERED ON ${world.name.toUpperCase()} — ${done} / 9 DONE`;
  beep(880);
  if (done === 9) state.over = 'win';
  return true;
}

function checkEndConditions(state) {
  if (state.over) return;
  if (state.daysLeft <= 0) state.over = 'The 48 days ran out with letters undelivered.';
  else if (state.hull <= 0) state.over = 'The hull gave way among the rings.';
  else if (state.fuel <= 0 && !state.nearWorld && Math.hypot(state.ship.vx, state.ship.vy) < 8) {
    state.over = 'Stranded with empty tanks, far from any port.';
  }
}

function drawHud(ctx, state) {
  drawPanel(ctx, 16, 12, 1248, 56, '#0a1730');
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 27px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('PERIHELION POST', 34, 50);
  const done = state.world.contracts.filter((c) => c.delivered).length;
  const stats = [
    ['FUEL', `${Math.ceil(state.fuel)}`, state.fuel < 22 ? '#ff8f8f' : '#8ef0a0'],
    ['DAYS LEFT', `${state.daysLeft}`, state.daysLeft < 9 ? '#ff8f8f' : '#ffffff'],
    ['LETTERS', `${done} / 9`, '#ffd166'],
    ['HULL', `${Math.ceil(state.hull)}`, state.hull < 30 ? '#ff8f8f' : '#ffffff'],
    ['DATA', `${state.data}`, '#7dd7f0'],
  ];
  stats.forEach(([label, value, color], i) => {
    const x = 372 + i * 176;
    ctx.fillStyle = '#9db8dd';
    ctx.font = 'bold 14px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(label, x, 32);
    ctx.fillStyle = color;
    ctx.font = 'bold 30px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(value, x, 60);
  });
}

function drawBottomBar(ctx, state) {
  drawPanel(ctx, 16, 668, 1248, 40, '#0a1730');
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 16.5px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(state.message, 34, 694);
  ctx.fillStyle = '#cfe1ff';
  ctx.font = 'bold 15px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('WASD thrust · SPACE scan · L land · R refit · E deliver · P pause · H help', 1246, 694);
  ctx.textAlign = 'left';
}

function drawOverlay(ctx, state) {
  if (state.help) {
    drawPanel(ctx, 300, 150, 680, 420, 'rgba(8,20,44,0.96)');
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 30px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText('HOW TO FLY THE POST', 340, 205);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 19px "Trebuchet MS", Verdana, sans-serif';
    const lines = [
      'WASD / arrows — thrust (you drift; braking burns fuel)',
      'Click chart — set course, or select a world',
      'SPACE — scan nearest world for a discovery',
      'E — deliver a letter at its recipient world',
      'L — land and drive the rover; SPACE collects a site',
      'R — refit yard at a port; buy refits with data',
      'Orange currents push free. Purple wells slingshot.',
      'Deliver 9 letters in 48 days. P pause · H help',
    ];
    lines.forEach((line, i) => ctx.fillText(line, 340, 252 + i * 38));
  }
  if (state.paused && !state.help) {
    ctx.fillStyle = 'rgba(4,10,24,0.72)';
    ctx.fillRect(0, 0, 1280, 720);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 54px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED — press P', 640, 372);
    ctx.textAlign = 'left';
  }
  if (state.over) {
    ctx.fillStyle = 'rgba(4,10,24,0.78)';
    ctx.fillRect(0, 0, 1280, 720);
    ctx.textAlign = 'center';
    ctx.fillStyle = state.over === 'win' ? '#ffd166' : '#ff8f8f';
    ctx.font = 'bold 58px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(state.over === 'win' ? 'ALL 9 LETTERS DELIVERED!' : 'THE POST FALLS SILENT', 640, 320);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px "Trebuchet MS", Verdana, sans-serif';
    const done = state.world.contracts.filter((c) => c.delivered).length;
    ctx.fillText(state.over === 'win'
      ? `With ${state.daysLeft} days to spare · ${state.discoveriesFound} / 36 discoveries`
      : `${state.over}  (${done} / 9 delivered)`, 640, 372);
    ctx.fillText('Press ENTER to fly again', 640, 424);
    ctx.textAlign = 'left';
  }
}

function draw(state) {
  ctx.fillStyle = '#040812';
  ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.height);
  drawHud(ctx, state);
  if (state.mode === 'rover') drawRoverSurface(ctx, state);
  else if (state.mode === 'refit') drawRefitYard(ctx, state);
  else drawStarChart(ctx, state);
  drawDiscoveryLog(ctx, state);
  drawBottomBar(ctx, state);
  drawOverlay(ctx, state);
}

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
  keys.add(key === ' ' ? 'space' : key);
  if (state.frozen) return;
  if (key === 'p') state.paused = !state.paused;
  if (key === 'h') state.help = !state.help;
  if (key === 'enter' && state.over) { state = newGame(); return; }
  if (state.paused || state.over) return;
  if (key === ' ' && state.mode === 'chart') { scanNearestWorld(state); beep(620); }
  else if (key === ' ' && state.mode === 'rover') { collectNearestSite(state); beep(520); }
  else if (key === 'e' && state.mode === 'chart') deliverStarLetter(state);
  else if (key === 'l' && state.mode === 'chart' && state.nearWorld) landOnWorld(state, state.nearWorld);
  else if (key === 'l' && state.mode === 'rover') { state.mode = 'chart'; state.message = `LIFTED OFF FROM ${state.landedWorld.name.toUpperCase()}`; }
  else if (key === 'r' && state.mode === 'chart' && state.nearWorld) openRefitYard(state, state.nearWorld);
  else if (key === 'r' && state.mode === 'refit') state.mode = 'chart';
  else if (key === 'f' && state.mode === 'chart') state.followCam = !state.followCam;
});

window.addEventListener('keyup', (event) => {
  keys.delete(event.key.toLowerCase() === ' ' ? 'space' : event.key.toLowerCase());
});

canvas.addEventListener('click', (event) => {
  if (state.frozen || state.paused || state.over) return;
  const rect = canvas.getBoundingClientRect();
  const mx = (event.clientX - rect.left) * (1280 / rect.width);
  const my = (event.clientY - rect.top) * (720 / rect.height);
  beep(440);
  if (state.mode === 'refit') {
    const refit = refitCardAt(state, mx, my);
    if (refit && applyRefit(state, refit)) beep(760);
    return;
  }
  if (state.mode !== 'chart') return;
  const cam = state.camera;
  const wx = cam.x + (mx - (LAYOUT.chart.x + LAYOUT.chart.w / 2)) / cam.zoom;
  const wy = cam.y + (my - (LAYOUT.chart.y + LAYOUT.chart.h / 2)) / cam.zoom;
  const { world, dist } = nearestWorld(state.world, wx, wy);
  if (dist < world.r + 18) {
    state.selectedId = world.id;
    state.course = { x: world.x, y: world.y };
    state.message = `COURSE SET: ${world.name.toUpperCase()} (${world.kind.toUpperCase()})`;
  } else {
    state.course = { x: wx, y: wy };
    state.message = 'COURSE SET — AUTOPILOT BURNING';
  }
});

// Deterministic mid-game states for the four screenshots: real game
// states with a populated log, resources and discoveries.
function applyShotState(name) {
  state.frozen = true;
  state.time = 3.2;
  state.fuel = 64; state.daysLeft = 31; state.hull = 88;
  state.data = 23; state.samples = 14; state.discoveriesFound = 11;
  state.world.contracts.forEach((c, i) => { c.known = i < 7; c.delivered = i < 4; });
  state.world.worlds.forEach((w, i) => { w.scanned = i % 3 === 0; w.visited = i % 4 === 0; });
  state.log = [
    { text: 'Letter delivered to Captain Rusk on Corvina: +12 data.', kind: 'delivery', day: 16 },
    { text: 'Fuel cache buried on Brine: +18 fuel.', kind: 'fuel cache', day: 15 },
    { text: 'Gravity slingshot at Sable! Speed boosted free.', kind: 'slingshot', day: 15 },
    { text: 'A shortcut current leaves Quill outward.', kind: 'shortcut', day: 14 },
    { text: 'Crystal bed on Miren: +5 samples, +7 data.', kind: 'site', day: 13 },
    { text: 'Ion storm over Umbra: hull risk, reroute.', kind: 'storm warning', day: 12 },
  ];
  state.scanAnswer = {
    title: 'SCAN: QUILL',
    lines: ['A shortcut current leaves', 'Quill outward. Ride the', 'orange lane: free push.'],
    color: '#ffb26b',
  };
  const ship = state.ship;
  ship.thrusting = true;
  if (name === 'chart') {
    ship.x = state.world.cx - 208; ship.y = state.world.cy + 148;
    ship.angle = -0.62; ship.vx = 72; ship.vy = -48;
    state.selectedId = state.world.contracts[4].worldId;
    state.course = { x: state.world.worlds[13].x, y: state.world.worlds[13].y };
    state.message = 'COURSE SET: QUILL — RIDE THE CURRENT, SAVE FUEL';
  } else if (name === 'flight') {
    const world = state.world.worlds.filter((w) => w.ring === 3).sort((a, b) => b.gravity - a.gravity)[0];
    ship.x = world.x - 96; ship.y = world.y + 62;
    ship.angle = -0.55; ship.vx = 128; ship.vy = -74;
    state.selectedId = world.id;
    state.camera = { x: (ship.x + world.x) / 2 + 24, y: (ship.y + world.y) / 2 - 10, zoom: 1.9 };
    state.scanAnswer = {
      title: `SCAN: ${world.name.toUpperCase()}`,
      lines: ['Gravity well ahead: swing', 'close for a free slingshot,', 'or burn wide and pay fuel.'],
      color: '#c9a7ff',
    };
    state.message = `SLINGSHOT AT ${world.name.toUpperCase()} — FREE SPEED`;
  } else if (name === 'rover') {
    const world = state.world.worlds.find((w) => w.ring === 3 && w.kind !== 'gas giant');
    state.landedWorld = world;
    state.mode = 'rover';
    state.rover.x = 0.52;
    const sites = state.world.sites.filter((s) => s.worldId === world.id);
    sites[0].collected = true;
    state.message = `LANDED ON ${world.name.toUpperCase()} — DRIVE TO A SITE, SPACE TO COLLECT`;
  } else if (name === 'refit') {
    const world = state.world.worlds.find((w) => w.port && w.ring === 3) || state.world.worlds[12];
    state.landedWorld = world;
    state.mode = 'refit';
    [0, 2, 4].forEach((id) => { state.world.refits[id].owned = true; state.refitsOwned.add(id); });
    state.message = `REFIT YARD AT ${world.name.toUpperCase()} — CLICK A CARD TO BUY WITH DATA`;
  }
  for (let i = 0; i < 30; i += 1) {
    state.trail.push({
      x: ship.x - Math.cos(ship.angle) * i * 4.2,
      y: ship.y - Math.sin(ship.angle) * i * 4.2 + Math.sin(i * 0.5) * 3,
    });
  }
  state.trail.reverse();
}

// A small status hook so automated checks can read the live game state.
window.perihelionPost = () => ({
  mode: state.mode, fuel: Math.ceil(state.fuel), daysLeft: state.daysLeft,
  letters: state.world.contracts.filter((c) => c.delivered).length,
  discoveries: state.discoveriesFound, over: state.over,
});

const shot = new URLSearchParams(window.location.search).get('shot');
if (shot) applyShotState(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.frozen && !state.paused && !state.help && !state.over) {
    state.time += dt;
    if (state.mode === 'chart') {
      applyThrustAndDrift(state, keys, dt);
      state.camera = state.followCam
        ? { x: state.ship.x, y: state.ship.y, zoom: 1.9 }
        : { x: state.world.cx, y: state.world.cy, zoom: 1 };
    } else if (state.mode === 'rover') {
      driveRover(state, keys, dt);
    }
    checkEndConditions(state);
  }
  draw(state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
