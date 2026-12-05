// Flight: thrust and drift, gravity wells, solar-wind currents,
// and the fuel / day costs that make every route a decision.
import { LAYOUT, nearestWorld } from './world-data.js';
import { recordDiscovery } from './discovery-log.js';

export function applyThrustAndDrift(state, keys, dt) {
  const ship = state.ship;
  let ax = 0;
  let ay = 0;
  if (keys.has('a') || keys.has('arrowleft')) ax -= 1;
  if (keys.has('d') || keys.has('arrowright')) ax += 1;
  if (keys.has('w') || keys.has('arrowup')) ay -= 1;
  if (keys.has('s') || keys.has('arrowdown')) ay += 1;

  // Click-set course: autopilot burns toward the marker until close.
  if (ax === 0 && ay === 0 && state.course) {
    const dx = state.course.x - ship.x;
    const dy = state.course.y - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 26) { state.course = null; }
    else if (Math.hypot(ship.vx, ship.vy) < 95) { ax = dx / dist; ay = dy / dist; }
  }

  ship.thrusting = (ax !== 0 || ay !== 0) && state.fuel > 0;
  if (ship.thrusting) {
    const len = Math.hypot(ax, ay) || 1;
    ship.vx += (ax / len) * 150 * dt;
    ship.vy += (ay / len) * 150 * dt;
    ship.angle = Math.atan2(ay, ax);
    const burn = state.refitsOwned.has(10) ? 0.7 : 1;
    state.fuel = Math.max(0, state.fuel - 3.4 * burn * dt);
  } else if (Math.hypot(ship.vx, ship.vy) > 4) {
    ship.angle = Math.atan2(ship.vy, ship.vx);
  }

  applyGravityWells(state, dt);
  rideSolarWindCurrent(state, dt);

  // Gentle drag keeps drift readable; speed is capped for control.
  ship.vx *= Math.pow(0.55, dt);
  ship.vy *= Math.pow(0.55, dt);
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > 190) { ship.vx *= 190 / speed; ship.vy *= 190 / speed; }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  const c = LAYOUT.chart;
  ship.x = Math.min(c.x + c.w - 24, Math.max(c.x + 24, ship.x));
  ship.y = Math.min(c.y + c.h - 24, Math.max(c.y + 24, ship.y));

  state.trail.push({ x: ship.x, y: ship.y });
  if (state.trail.length > 42) state.trail.shift();

  // Time passes while you travel: a day every 14 seconds of flight.
  state.dayClock += dt;
  if (state.dayClock >= 14) {
    state.dayClock -= 14;
    state.daysLeft -= 1;
    recordDiscovery(state, `Day ${49 - state.daysLeft} of 48. ${state.daysLeft} days remain.`, 'time');
  }

  const near = nearestWorld(state.world, ship.x, ship.y);
  state.nearWorld = near.dist < near.world.r + 46 ? near.world : null;
  if (state.nearWorld && !state.nearWorld.visited) {
    state.nearWorld.visited = true;
    recordDiscovery(state, `Reached ${state.nearWorld.name}, a ${state.nearWorld.kind}.`, 'arrival');
  }
}

export function applyGravityWells(state, dt) {
  const ship = state.ship;
  for (const world of state.world.worlds) {
    const dx = world.x - ship.x;
    const dy = world.y - ship.y;
    const dist = Math.hypot(dx, dy);
    const well = world.r + 78;
    if (dist > 12 && dist < well) {
      const pull = world.gravity * 2600 / Math.max(900, dist * dist) * 60;
      ship.vx += (dx / dist) * pull * dt;
      ship.vy += (dy / dist) * pull * dt;
      // A fast pass through the well is a slingshot: free speed, logged once.
      const speed = Math.hypot(ship.vx, ship.vy);
      if (speed > 118 && state.slingshotCooldown <= 0) {
        const boost = state.refitsOwned.has(3) ? 1.5 : 1.22;
        ship.vx *= boost; ship.vy *= boost;
        state.slingshotCooldown = 6;
        recordDiscovery(state, `Gravity slingshot at ${world.name}! Speed boosted free.`, 'slingshot');
        state.message = `SLINGSHOT AT ${world.name.toUpperCase()} — FREE SPEED`;
      }
    }
  }
  if (state.slingshotCooldown > 0) state.slingshotCooldown -= dt;
}

export function rideSolarWindCurrent(state, dt) {
  const ship = state.ship;
  for (const cur of state.world.currents) {
    // Sample the curved lane; if the ship is on it, the wind pushes free.
    for (let t = 0; t <= 1.001; t += 0.08) {
      const mt = 1 - t;
      const px = mt * mt * cur.x1 + 2 * mt * t * cur.cx + t * t * cur.x2;
      const py = mt * mt * cur.y1 + 2 * mt * t * cur.cy + t * t * cur.y2;
      if (Math.hypot(px - ship.x, py - ship.y) < 30) {
        const tx = 2 * mt * (cur.cx - cur.x1) + 2 * t * (cur.x2 - cur.cx);
        const ty = 2 * mt * (cur.cy - cur.y1) + 2 * t * (cur.y2 - cur.cy);
        const len = Math.hypot(tx, ty) || 1;
        const push = cur.strength * (state.refitsOwned.has(2) ? 2 : 1);
        ship.vx += (tx / len) * push * dt;
        ship.vy += (ty / len) * push * dt;
        if (state.currentCooldown <= 0) {
          state.currentCooldown = 7;
          recordDiscovery(state, 'Riding a solar-wind current: free push, no fuel burned.', 'current');
        }
        break;
      }
    }
  }
  if (state.currentCooldown > 0) state.currentCooldown -= dt;
}
