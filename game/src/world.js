// world.js — the seeded mountain pass: nine connected regions, one quest,
// a true clue, gear that gates danger, and a pass that changes behind you.
import { makeRng, makeHelpers } from './rng.js';

export const REGION_NAMES = [
  'Thorn Gate',
  'Ashen Switchbacks',
  'Howling Stair',
  "Widow's Ledge",
  'Bell Hollow',
  'Frostbite Shelf',
  'Collapsed Chapel',
  "Crow's Roost",
  'Summit of the Silent Bell',
];

export const REGION_BLURBS = [
  'Brambles choke the low trail.',
  'Grey ash drifts over old steps.',
  'Wind screams through the stair.',
  'A narrow ledge, a long drop.',
  'A drowned bell tolls underwater.',
  'Ice glazes every handhold.',
  'A roof fell here long ago.',
  'Crows watch from black pines.',
  'The bell waits in the snow.',
];

export const QUESTS = [
  {
    id: 'relic',
    name: 'Recover the Sunken Bell',
    verb: 'RECOVER THE RELIC',
    target: 'Sunken Bell',
    detail: 'Carry the Sunken Bell down from the Summit. The bell sleeps in the snow at the top of the pass.',
    need: 'Lantern',
    needNote: 'The bell chamber is pitch dark — a LANTERN is required to lift the relic.',
  },
  {
    id: 'curse',
    name: 'Break the Frost Curse',
    verb: 'BREAK THE CURSE',
    target: 'Frost Curse',
    detail: 'Ring the chapel bell three times to break the frost curse that holds the pass.',
    need: 'Bell Charm',
    needNote: 'Only a BELL CHARM lets you ring the chapel bell without freezing.',
  },
  {
    id: 'beast',
    name: 'Drive Out the Stone Beast',
    verb: 'DRIVE OUT THE BEAST',
    target: 'Stone Beast',
    detail: 'The Stone Beast nests at the Summit. Drive it out — it fears fire and loud noise.',
    need: 'Torch',
    needNote: 'The beast will not move for steel. A TORCH (or a loud shout) drives it off.',
  },
];

export const GEAR = [
  { id: 'torch', name: 'Torch', glyph: 'i', color: '#ffb347', note: 'Light + scares the beast' },
  { id: 'rope', name: 'Rope', glyph: 'S', color: '#7ec8e3', note: 'Crosses the chasm' },
  { id: 'pitons', name: 'Pitons', glyph: 'T', color: '#c0c0c0', note: 'Climbs the ice wall' },
  { id: 'crampons', name: 'Crampons', glyph: 'W', color: '#9fd8ff', note: 'Grip on the ice shelf' },
  { id: 'rations', name: 'Rations', glyph: '%', color: '#d8a35d', note: '+6 HP when eaten' },
  { id: 'bandage', name: 'Bandage', glyph: '+', color: '#ff7f7f', note: '+4 HP, quiet' },
  { id: 'boots', name: 'Quiet Boots', glyph: 'b', color: '#b8a7e6', note: 'Moves make -1 Noise' },
  { id: 'charm', name: 'Bell Charm', glyph: 'o', color: '#ffd700', note: 'Rings the chapel bell' },
  { id: 'shovel', name: 'Iron Shovel', glyph: 'Y', color: '#a8b8c8', note: 'Clears rockslides' },
  { id: 'lantern', name: 'Lantern', glyph: 'O', color: '#ffe9a8', note: 'Light for the dark chamber' },
  { id: 'whistle', name: 'Bone Whistle', glyph: '?', color: '#e6e6fa', note: 'Calls crows, +3 Noise' },
];

export const FOES = [
  { id: 'gargoyle', name: 'Gargoyle Warden', glyph: 'G', color: '#e06c75', hp: 6, dmg: 2, intent: 'STRIKE next turn' },
  { id: 'crow', name: 'Stone Crow', glyph: 'c', color: '#a0a0b8', hp: 3, dmg: 1, intent: 'PECK next turn' },
  { id: 'wraith', name: 'Frost Wraith', glyph: 'W', color: '#7fd4ff', hp: 5, dmg: 2, intent: 'CHILL next turn' },
  { id: 'mite', name: 'Cave Mite', glyph: 'm', color: '#c8b06a', hp: 2, dmg: 1, intent: 'BITE next turn' },
  { id: 'beast', name: 'Stone Beast', glyph: 'B', color: '#d8a35d', hp: 10, dmg: 3, intent: 'CRUSH next turn' },
  { id: 'sentry', name: 'Bell Sentry', glyph: 'S', color: '#ffd700', hp: 4, dmg: 2, intent: 'RING next turn' },
];

export const HAZARDS = [
  { id: 'rockslide', name: 'Rockslide', glyph: '!', color: '#ff9f43', note: 'Loose stone — loud steps trigger it' },
  { id: 'tripwire', name: 'Tripwire', glyph: '~', color: '#ff6b81', note: 'A wire across the dark' },
  { id: 'fog', name: 'White Fog', glyph: '%', color: '#c8d8e8', note: 'You cannot see the far wall' },
  { id: 'chasm', name: 'Chasm', glyph: '=', color: '#5a6a8a', note: 'Needs ROPE to cross' },
  { id: 'ice', name: 'Ice Wall', glyph: '|', color: '#a8e8ff', note: 'Needs PITONS to climb' },
];

export const W = 56;
export const H = 30;

function blankTiles() {
  const t = [];
  for (let y = 0; y < H; y++) {
    const row = [];
    for (let x = 0; x < W; x++) row.push('#');
    t.push(row);
  }
  return t;
}

function carveRoom(t, x0, y0, x1, y1) {
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (x > 0 && x < W - 1 && y > 0 && y < H - 1) t[y][x] = '.';
    }
  }
}

function carveH(t, x0, x1, y) {
  for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) {
    if (x > 0 && x < W - 1 && y > 0 && y < H - 1) t[y][x] = '.';
  }
}

function carveV(t, y0, y1, x) {
  for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) {
    if (x > 0 && x < W - 1 && y > 0 && y < H - 1) t[y][x] = '.';
  }
}

export function generateWorld(seedText) {
  const rng = makeRng(seedText);
  const h = makeHelpers(rng);
  const quest = h.pick(QUESTS);
  const clueRegion = h.int(1, 7);
  const clueLines = [
    'A shepherd carved it on the gate: "The bell sleeps where the wind dies — the SUMMIT."',
    'The old map is TRUE: the relic waits at the top, past the chapel and the roost.',
    'A crow dropped a note: "Climb. Do not stop at the chapel. The SUMMIT holds it."',
  ];
  const clue = h.pick(clueLines);
  const regions = [];
  for (let r = 0; r < 9; r++) {
    const tiles = blankTiles();
    const rooms = [];
    const nRooms = h.int(3, 5);
    for (let i = 0; i < nRooms; i++) {
      const rw = h.int(7, 13);
      const rh = h.int(4, 7);
      const rx = h.int(2, W - rw - 3);
      const ry = h.int(2, H - rh - 3);
      carveRoom(tiles, rx, ry, rx + rw - 1, ry + rh - 1);
      rooms.push({ cx: rx + Math.floor(rw / 2), cy: ry + Math.floor(rh / 2), x0: rx, y0: ry, x1: rx + rw - 1, y1: ry + rh - 1 });
    }
    for (let i = 1; i < rooms.length; i++) {
      carveH(tiles, rooms[i - 1].cx, rooms[i].cx, rooms[i - 1].cy);
      carveV(tiles, rooms[i - 1].cy, rooms[i].cy, rooms[i].cx);
    }
    // props: torches, pines, stones, shrines, mushrooms
    const props = [];
    const propGlyphs = [
      { g: 'T', c: '#ffb347', n: 'Torch' },
      { g: '*', c: '#7fae7a', n: 'Pine' },
      { g: ',', c: '#8a9a5b', n: 'Moss' },
      { g: '^', c: '#9a8a7a', n: 'Stone' },
      { g: '&', c: '#b8a7e6', n: 'Shrine' },
      { g: '"', c: '#d8c88a', n: 'Dry grass' },
    ];
    for (let i = 0; i < 36; i++) {
      const x = h.int(2, W - 3);
      const y = h.int(2, H - 3);
      if (tiles[y][x] !== '.') continue;
      props.push({ x, y, ...h.pick(propGlyphs) });
    }
    // foes
    const foes = [];
    const nFoes = r === 8 ? 2 : h.int(2, 4);
    for (let i = 0; i < nFoes; i++) {
      const x = h.int(3, W - 4);
      const y = h.int(3, H - 4);
      if (tiles[y][x] !== '.') continue;
      const base = h.pick(FOES.filter((f) => f.id !== 'beast'));
      foes.push({ ...base, x, y, maxHp: base.hp, alert: false, px: x, py: y });
    }
    if (r === 8 && quest.id === 'beast') {
      foes.push({ ...FOES[4], x: 28, y: 14, maxHp: 10, alert: false, px: 28, py: 14 });
    }
    if (r === 2) {
      foes.push({ ...FOES[0], x: 30, y: 15, maxHp: 6, alert: false, px: 30, py: 15 });
    }
    // hazards
    const hazards = [];
    const nHaz = h.int(2, 3);
    for (let i = 0; i < nHaz; i++) {
      const x = h.int(3, W - 4);
      const y = h.int(3, H - 4);
      if (tiles[y][x] !== '.') continue;
      hazards.push({ ...h.pick(HAZARDS), x, y });
    }
    // gear pickups
    const gear = [];
    const nGear = h.int(1, 2);
    for (let i = 0; i < nGear; i++) {
      const x = h.int(3, W - 4);
      const y = h.int(3, H - 4);
      if (tiles[y][x] !== '.') continue;
      gear.push({ ...h.pick(GEAR), x, y });
    }
    // gates: down-stair '>' near right edge, up-stair '<' near left edge
    const down = { x: W - 3, y: rooms[rooms.length - 1].cy };
    const up = { x: 2, y: rooms[0].cy };
    tiles[down.y][down.x] = r < 8 ? '>' : '=';
    tiles[up.y][up.x] = r > 0 ? '<' : '=';
    if (r === 8) {
      tiles[15][28] = 'B'; // the relic / bell / beast site
    }
    regions.push({
      index: r,
      name: REGION_NAMES[r],
      blurb: REGION_BLURBS[r],
      tiles,
      before: tiles.map((row) => row.slice()),
      rooms,
      props,
      foes,
      hazards,
      gear,
      down,
      up,
      visited: false,
      changed: false,
      changeNote: '',
    });
  }
  // guarantee the quest's needed gear exists somewhere in the pass
  const needGear = GEAR.find((g) => g.name === quest.need);
  const home = regions[h.int(2, 6)];
  home.gear.push({ ...needGear, x: home.rooms[0].cx, y: home.rooms[0].cy });
  return { seed: seedText, quest, clue, clueRegion, regions, relicRegion: 8 };
}

// The pass changes when you turn back through it: a bridge falls, a new
// hazard appears, patrols shift. Called on re-entry to a visited region.
export function changeRegion(region, rngText) {
  if (region.changed) return region.changeNote;
  const rng = makeRng(rngText + ':' + region.index);
  const h = makeHelpers(rng);
  const changes = [];
  // collapse a corridor: wall off a horizontal stretch in the middle room
  const mid = region.rooms[Math.floor(region.rooms.length / 2)];
  const cy = mid.cy;
  for (let x = mid.x0 + 1; x < mid.x1; x++) {
    if (region.tiles[cy][x] === '.') region.tiles[cy][x] = '#';
  }
  changes.push('the bridge at the middle hall COLLAPSED');
  // a fresh rockslide hazard appears
  let placed = false;
  for (let tries = 0; tries < 40 && !placed; tries++) {
    const x = h.int(3, W - 4);
    const y = h.int(3, H - 4);
    if (region.tiles[y][x] === '.') {
      region.hazards.push({ ...HAZARDS[0], x, y });
      placed = true;
    }
  }
  if (placed) changes.push('a fresh ROCKSLIDE blocks the old path');
  // patrols shift: foes wander to new posts
  for (const f of region.foes) {
    f.px = h.int(3, W - 4);
    f.py = h.int(3, H - 4);
    f.x = f.px;
    f.y = f.py;
  }
  changes.push('the patrols have MOVED to new posts');
  region.changed = true;
  region.changeNote = changes.join(' — ');
  return region.changeNote;
}
