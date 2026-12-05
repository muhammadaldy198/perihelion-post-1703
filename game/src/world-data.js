// Seeded world generation: 28 worlds, 84 sites, 36 discoveries,
// solar-wind currents, 9 star-letter contracts and 12 refits.
// The same seed always builds the same chart, so routes can be learned.

export const LAYOUT = {
  width: 1280, height: 720,
  chart: { x: 16, y: 80, w: 916, h: 576 },
  panel: { x: 948, y: 80, w: 316, h: 576 },
};

const NAMES = [
  'Vesper', 'Caldera', 'Miren', 'Ostara', 'Tallow',
  'Brine', 'Hollowmere', 'Sable', 'Ithaca', 'Corvina', 'Lantern', 'Marrow',
  'Alder', 'Quill', 'Sirocco', 'Tessell', 'Umbra', 'Vireo', 'Wick', 'Yonder',
  'Zephyr', 'Amberfall', 'Cinder', 'Driftwood', 'Emberlyn', 'Fathom', 'Gloam', 'Halcyon',
];
const KINDS = ['ocean world', 'desert world', 'ice world', 'jungle world', 'lava world', 'gas giant', 'ringed world', 'garden world'];
const COLORS = [
  ['#3fa7d6', '#1d5f8a'], ['#e0a458', '#9a5b26'], ['#bfe6f2', '#6fa8c4'], ['#57b06a', '#2c6e3e'],
  ['#e06a4a', '#8f3220'], ['#d9b36c', '#a67c3a'], ['#9a7fd4', '#5d4396'], ['#7fd4a8', '#3a8a5f'],
];
const SITE_KINDS = ['sample cache', 'old beacon', 'ice vent', 'ruin arch', 'signal mast', 'crystal bed', 'wreck', 'hot spring'];
const FIND_KINDS = ['recipient', 'fuel cache', 'storm warning', 'shortcut', 'data vault', 'safe harbour'];
const PEOPLE = ['M. Okafor', 'the Lantern Keeper', 'Sister Vey', 'Captain Rusk', 'Dr. Ilan', 'the Cartographer', 'Widow Senn', 'Brother Ash', 'Navigator Pell'];

export function seededRandom(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildSeededWorld(seed = 1703) {
  const rand = seededRandom(seed);
  const cx = LAYOUT.chart.x + LAYOUT.chart.w / 2;
  const cy = LAYOUT.chart.y + LAYOUT.chart.h / 2;
  const rings = [
    { count: 5, rx: 148, ry: 92, offset: 0.4 },
    { count: 7, rx: 252, ry: 158, offset: 1.35 },
    { count: 8, rx: 348, ry: 216, offset: 0.5 },
    { count: 8, rx: 432, ry: 264, offset: 0.95 },
  ];
  const worlds = [];
  let n = 0;
  rings.forEach((ring, ringIndex) => {
    for (let i = 0; i < ring.count; i += 1) {
      const angle = ring.offset + (i / ring.count) * Math.PI * 2 + (rand() - 0.5) * 0.16;
      const x = cx + Math.cos(angle) * ring.rx;
      const y = cy + Math.sin(angle) * ring.ry;
      const kind = KINDS[Math.floor(rand() * KINDS.length)];
      worlds.push({
        id: n, name: NAMES[n], kind, ring: ringIndex + 1, x, y,
        r: 11 + rand() * 7 + ringIndex,
        colors: COLORS[Math.floor(rand() * COLORS.length)],
        gravity: 0.55 + rand() * 0.9,
        port: n % 3 === 0,
        scanned: false, visited: false,
      });
      n += 1;
    }
  });

  // 84 surface sites: exactly three on every world.
  const sites = [];
  worlds.forEach((world) => {
    for (let i = 0; i < 3; i += 1) {
      sites.push({
        id: sites.length, worldId: world.id,
        kind: SITE_KINDS[Math.floor(rand() * SITE_KINDS.length)],
        along: 0.18 + i * 0.3 + rand() * 0.12,
        samples: 2 + Math.floor(rand() * 5),
        collected: false,
      });
    }
  });

  // 36 discoveries: one per world, plus a second find on eight outer worlds.
  const discoveries = [];
  worlds.forEach((world, i) => {
    discoveries.push(makeDiscovery(discoveries.length, world, FIND_KINDS[i % FIND_KINDS.length], rand));
  });
  for (let i = 0; i < 8; i += 1) {
    const world = worlds[20 + i];
    discoveries.push(makeDiscovery(discoveries.length, world, FIND_KINDS[(i + 2) % FIND_KINDS.length], rand));
  }

  // Six solar-wind currents: free pushes along curved lanes between sectors.
  const currents = [];
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 + 0.35;
    const b = a + 1.15;
    currents.push({
      id: i,
      x1: cx + Math.cos(a) * 205, y1: cy + Math.sin(a) * 128,
      x2: cx + Math.cos(b) * 405, y2: cy + Math.sin(b) * 248,
      cx: cx + Math.cos(a + 0.55) * 330, cy: cy + Math.sin(a + 0.55) * 205,
      strength: 26 + rand() * 14,
    });
  }

  // Nine sealed star-letters, recipients spread from the inner ring outward.
  const recipientIds = [1, 4, 6, 9, 13, 16, 20, 24, 27];
  const contracts = recipientIds.map((worldId, i) => ({
    id: i, worldId, to: PEOPLE[i], from: PEOPLE[(i + 4) % PEOPLE.length],
    rewardData: 6 + i * 2, delivered: false, known: i < 3,
  }));

  const refits = [
    ['Ion Scoop', 8, '+30 fuel now'], ['Wide Tanks', 14, '+40 max fuel'],
    ['Solar Sail', 12, 'currents push 2x'], ['Grav Plating', 10, 'slingshots +50%'],
    ['Deep Scanner', 12, 'scan range +60%'], ['Rover Treads', 8, 'rover drives 2x'],
    ['Hull Patch', 9, '+35 hull now'], ['Chart Astrolabe', 15, 'all recipients known'],
    ['Sample Vault', 10, 'sites give +2 data'], ['Day Saver', 16, '+6 days now'],
    ['Quiet Thrusters', 13, 'thrust uses 30% less'], ['Letter Safe', 11, '+20 hull, +10 fuel'],
  ].map(([name, cost, effect], i) => ({ id: i, name, cost, effect, owned: false }));

  const stars = Array.from({ length: 260 }, () => ({
    x: LAYOUT.chart.x + rand() * LAYOUT.chart.w,
    y: LAYOUT.chart.y + rand() * LAYOUT.chart.h,
    r: 0.6 + rand() * 1.7, tw: rand() * Math.PI * 2,
  }));

  return { seed, worlds, sites, discoveries, currents, contracts, refits, stars, cx, cy };
}

function makeDiscovery(id, world, kind, rand) {
  const text = {
    recipient: `A sealed letter is addressed here, to ${world.name}.`,
    'fuel cache': `Fuel cache buried on ${world.name}: +18 fuel.`,
    'storm warning': `Ion storm over ${world.name}: hull risk, reroute.`,
    shortcut: `A shortcut current leaves ${world.name} outward.`,
    'data vault': `Data vault on ${world.name}: +9 data.`,
    'safe harbour': `${world.name} is a safe harbour: +10 hull.`,
  }[kind];
  return { id, worldId: world.id, kind, text, found: false, bonus: 8 + Math.floor(rand() * 10) };
}

export function nearestWorld(world, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const w of world.worlds) {
    const d = Math.hypot(w.x - x, w.y - y);
    if (d < bestDist) { bestDist = d; best = w; }
  }
  return { world: best, dist: bestDist };
}
