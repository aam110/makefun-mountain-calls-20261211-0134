// game.js — the turn loop: one keyboard turn at a time, encounters with
// priced answers, noise as a second resource, gear-gated danger, a pass
// that changes when you turn back, and death ending the run.
import { generateWorld, changeRegion, GEAR } from './world.js';
import { Renderer } from './render.js';

const params = new URLSearchParams(location.search);
const SEED = params.get('seed') || 'mountain-7741';
const SHOT = params.get('shot') || '';

function encounterOptions(foe, state) {
  const base = [
    {
      id: 'shove', name: 'Shove', hp: 0, stamina: 1, noise: 2,
      desc: 'Push it back a step. Free, but LOUD — the pass hears you.',
    },
    {
      id: 'torch', name: 'Throw torch', hp: 1, stamina: 2, noise: 0,
      desc: 'Burn it from a distance. Costs 1 HP (the flame bites), silent.',
    },
    {
      id: 'brace', name: 'Brace', hp: 2, stamina: 0, noise: -1,
      desc: 'Take the hit on your shield. Hurts, but steadies the pass.',
    },
  ];
  if (state.hasGear('Torch')) {
    base[1].desc = 'Burn it from a distance. You carry a TORCH — the flame bites less.';
    base[1].hp = 0;
  }
  if (state.hasGear('Quiet Boots')) {
    base[0].noise = 1;
    base[0].desc = 'Push it back a step. Quiet Boots muffle the shove.';
  }
  return base;
}

class Game {
  constructor() {
    this.renderer = new Renderer(document.getElementById('cv'));
    this.newRun(SEED);
    this.applyShot(SHOT);
    this.renderer.draw(this);
    window.addEventListener('keydown', (ev) => this.onKey(ev));
    window.__game = this;
  }

  newRun(seed) {
    this.world = generateWorld(seed);
    this.region = 0;
    this.world.regions[0].visited = true;
    const start = this.world.regions[0].rooms[0];
    this.px = start.cx;
    this.py = start.cy;
    this.hp = 20;
    this.maxHp = 20;
    this.stamina = 10;
    this.maxStamina = 10;
    this.noise = 0;
    this.noiseTotal = 0;
    this.turn = 0;
    this.score = 0;
    this.phase = 'play';
    this.view = 'local';
    this.encounter = null;
    this.outcome = null;
    this.foesFaced = 0;
    this.gearFound = 0;
    this.route = ['Thorn Gate — the climb begins'];
    this.gearCounts = [];
    this.log = [
      'The mountain calls. One road up, nine regions, one quest.',
      'TRUE CLUE: ' + this.world.clue,
    ];
    this.giveGear('Torch', 1, true);
  }

  get hasNeed() {
    return this.hasGear(this.world.quest.need);
  }

  hasGear(name) {
    return this.gearCounts.some((g) => g.name === name && g.count > 0);
  }

  gearCount(name) {
    const g = this.gearCounts.find((x) => x.name === name);
    return g ? g.count : 0;
  }

  giveGear(name, n, silent) {
    const def = GEAR.find((g) => g.name === name);
    const found = this.gearCounts.find((g) => g.name === name);
    if (found) found.count += n;
    else if (def) this.gearCounts.push({ ...def, count: n });
    if (!silent) {
      this.gearFound += n;
      this.log.push('Picked up ' + name + ' x' + n + ' — ' + (def ? def.note : ''));
    }
  }

  addNoise(n) {
    this.noise = Math.max(0, Math.min(10, this.noise + n));
    if (n > 0) this.noiseTotal += n;
    if (this.noise >= 10) {
      const reg = this.world.regions[this.region];
      for (const f of reg.foes) f.alert = true;
      this.log.push('TOO LOUD! Every foe in ' + reg.name + ' turns ALERT.');
      this.noise = 6;
    }
  }

  move(dx, dy) {
    if (this.phase !== 'play' || this.encounter || this.view !== 'local') return;
    const reg = this.world.regions[this.region];
    const nx = this.px + dx;
    const ny = this.py + dy;
    if (nx < 0 || nx >= 56 || ny < 0 || ny >= 30) return;
    const tile = reg.tiles[ny][nx];
    if (tile === '#') {
      this.log.push('Stone wall. The mountain says no.');
      return;
    }
    if (tile === '=' && this.region === 8) {
      this.log.push('The summit edge. Nothing beyond but sky.');
      return;
    }
    // a foe stands there: open a priced encounter instead of walking through
    const foe = reg.foes.find((f) => f.x === nx && f.y === ny);
    if (foe) {
      this.openEncounter(foe);
      return;
    }
    // hazard step
    const hz = reg.hazards.find((h) => h.x === nx && h.y === ny);
    if (hz) {
      if (hz.id === 'chasm' && !this.hasGear('Rope')) {
        this.log.push('A CHASM yawns here. You need ROPE to cross.');
        return;
      }
      if (hz.id === 'ice' && !this.hasGear('Pitons')) {
        this.log.push('An ICE WALL blocks the way. You need PITONS to climb.');
        return;
      }
      if (hz.id === 'rockslide') {
        this.hp -= 1;
        this.log.push('ROCKSLIDE! Loose stone cuts you. -1 HP.');
      }
      if (hz.id === 'tripwire') {
        this.addNoise(2);
        this.log.push('TRIPWIRE! A bell jangles somewhere below. +2 Noise.');
      }
    }
    this.px = nx;
    this.py = ny;
    this.turn += 1;
    this.stamina = Math.min(this.maxStamina, this.stamina + 1);
    if (!this.hasGear('Quiet Boots')) this.addNoise(0);
    // gear pickup
    const gi = reg.gear.findIndex((g) => g.x === nx && g.y === ny);
    if (gi >= 0) {
      const g = reg.gear.splice(gi, 1)[0];
      this.giveGear(g.name, 1, false);
      this.score += 15;
    }
    // gates
    if (tile === '>') this.changeRegionTo(this.region + 1, 'down');
    else if (tile === '<') this.changeRegionTo(this.region - 1, 'up');
    // quest site
    if (this.region === 8 && nx === 28 && ny === 15) this.tryQuest();
    this.foeTurn();
    this.checkDeath();
    this.renderer.draw(this);
  }

  changeRegionTo(next, dir) {
    if (next < 0 || next > 8) return;
    const reg = this.world.regions[next];
    const wasVisited = reg.visited;
    this.region = next;
    if (dir === 'down') {
      this.px = reg.up.x + 1;
      this.py = reg.up.y;
    } else {
      this.px = reg.down.x - 1;
      this.py = reg.down.y;
    }
    if (wasVisited) {
      const note = changeRegion(reg, this.world.seed);
      this.log.push('THE PASS CHANGED behind you: ' + note + '.');
      this.view = 'return';
      this.score += 10;
    } else {
      reg.visited = true;
      this.route.push(reg.name + ' — first steps (turn ' + this.turn + ')');
      this.log.push('You enter ' + reg.name + '. ' + reg.blurb);
      this.score += 25;
    }
    this.view = wasVisited ? 'return' : 'local';
  }

  tryQuest() {
    const q = this.world.quest;
    if (!this.hasNeed) {
      this.log.push(q.needNote + ' Find a ' + q.need.toUpperCase() + ' first.');
      return;
    }
    this.phase = 'end';
    this.outcome = 'win';
    this.score += 500;
    this.route.push('Summit of the Silent Bell — ' + q.name + ' (turn ' + this.turn + ')');
    this.log.push(q.name + ' — DONE.');
    this.renderer.draw(this);
  }

  openEncounter(foe) {
    this.encounter = { foe, options: encounterOptions(foe, this), selected: 0 };
    this.foesFaced += 1;
    this.log.push('A ' + foe.name + ' blocks the trail! Intent: ' + foe.intent + '.');
    this.renderer.draw(this);
  }

  answerEncounter(idx) {
    const e = this.encounter;
    if (!e) return;
    const o = e.options[idx];
    if (!o) return;
    this.hp -= o.hp;
    this.stamina = Math.max(0, this.stamina - o.stamina);
    this.addNoise(o.noise);
    this.turn += 1;
    const foe = e.foe;
    if (o.id === 'shove') {
      foe.hp -= 2;
      foe.x = Math.max(1, foe.x - 1);
      this.log.push('You SHOVE the ' + foe.name + ' back. It loses 2 HP.');
    } else if (o.id === 'torch') {
      foe.hp -= 4;
      this.log.push('Your TORCH catches the ' + foe.name + '. It loses 4 HP.');
    } else {
      this.hp -= 0;
      foe.hp -= 1;
      this.log.push('You BRACE. The ' + foe.name + ' strikes your shield (-' + o.hp + ' HP total).');
    }
    if (foe.hp <= 0) {
      const reg = this.world.regions[this.region];
      reg.foes = reg.foes.filter((f) => f !== foe);
      this.score += 40;
      this.log.push('The ' + foe.name + ' falls. The trail is yours.');
    } else {
      foe.alert = true;
      this.log.push('The ' + foe.name + ' is ALERT — it will strike next turn.');
    }
    this.encounter = null;
    this.checkDeath();
    if (this.phase === 'play') this.foeTurn();
    this.renderer.draw(this);
  }

  foeTurn() {
    const reg = this.world.regions[this.region];
    for (const f of reg.foes) {
      const d = Math.abs(f.x - this.px) + Math.abs(f.y - this.py);
      if (f.alert && d <= 2) {
        this.hp -= f.dmg;
        this.log.push('The ' + f.name + ' strikes! -' + f.dmg + ' HP.');
      } else if (d <= 5) {
        // step toward the climber
        const dx = Math.sign(this.px - f.x);
        const dy = Math.sign(this.py - f.y);
        const nx = f.x + (Math.abs(this.px - f.x) > Math.abs(this.py - f.y) ? dx : 0);
        const ny = f.y + (Math.abs(this.px - f.x) > Math.abs(this.py - f.y) ? 0 : dy);
        if (reg.tiles[ny] && reg.tiles[ny][nx] === '.' && !(nx === this.px && ny === this.py)) {
          f.x = nx;
          f.y = ny;
        }
      } else {
        // patrol drift between its posts
        if (Math.abs(f.x - f.px) + Math.abs(f.y - f.py) > 3) {
          f.x = f.px;
          f.y = f.py;
        }
      }
    }
    this.checkDeath();
  }

  checkDeath() {
    if (this.hp <= 0 && this.phase === 'play') {
      this.phase = 'end';
      this.outcome = 'death';
      this.route.push('Died in ' + this.world.regions[this.region].name + ' (turn ' + this.turn + ')');
      this.log.push('You fall. The mountain keeps you.');
      this.renderer.draw(this);
    }
  }

  onKey(ev) {
    const k = ev.key;
    if (this.phase === 'end') {
      if (k === 'r' || k === 'R') {
        this.newRun(this.world.seed + '-again');
        this.renderer.draw(this);
      }
      return;
    }
    if (this.encounter) {
      if (k === '1' || k === '2' || k === '3') this.answerEncounter(Number(k) - 1);
      else if (k === 'ArrowUp' || k === 'ArrowDown') {
        const e = this.encounter;
        e.selected = (e.selected + (k === 'ArrowDown' ? 1 : e.options.length - 1)) % e.options.length;
        this.renderer.draw(this);
      } else if (k === 'Enter') this.answerEncounter(this.encounter.selected);
      return;
    }
    const dirs = {
      ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
      w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
      W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0],
      k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
    };
    if (dirs[k]) {
      ev.preventDefault();
      this.move(dirs[k][0], dirs[k][1]);
      return;
    }
    if (k === 'm' || k === 'M') {
      this.view = this.view === 'map' ? 'local' : 'map';
      this.renderer.draw(this);
    } else if (k === 'e' || k === 'E') {
      if (this.hasGear('Rations')) {
        const r = this.gearCounts.find((g) => g.name === 'Rations');
        r.count -= 1;
        if (r.count === 0) this.gearCounts = this.gearCounts.filter((g) => g.name !== 'Rations');
        this.hp = Math.min(this.maxHp, this.hp + 6);
        this.turn += 1;
        this.log.push('You eat rations. +6 HP.');
        this.renderer.draw(this);
      } else {
        this.log.push('No rations to eat.');
        this.renderer.draw(this);
      }
    } else if (k === 'r' || k === 'R') {
      this.newRun(this.world.seed + '-again');
      this.renderer.draw(this);
    }
  }

  // ---- staged states for the four screenshots (real game states) ---------
  applyShot(shot) {
    if (!shot) return;
    if (shot === '0') {
      // priced encounter in Howling Stair, region 3/9
      this.region = 2;
      const reg = this.world.regions[2];
      reg.visited = true;
      this.world.regions[1].visited = true;
      this.px = 29;
      this.py = 15;
      const warden = reg.foes.find((f) => f.id === 'gargoyle') || reg.foes[0];
      warden.x = 30;
      warden.y = 15;
      warden.alert = false;
      this.hp = 14;
      this.stamina = 7;
      this.noise = 4;
      this.turn = 37;
      this.score = 210;
      this.giveGear('Rope', 2, false);
      this.giveGear('Rations', 3, false);
      this.giveGear('Quiet Boots', 1, false);
      this.giveGear('Pitons', 1, false);
      this.log.push('A GARGOYLE WARDEN blocks the stair. Intent: STRIKE next turn.');
      this.openEncounter(warden);
      this.encounter.selected = 1;
    } else if (shot === '1') {
      // map + quest overview
      this.region = 3;
      this.world.regions[0].visited = true;
      this.world.regions[1].visited = true;
      this.world.regions[2].visited = true;
      this.world.regions[3].visited = true;
      this.world.regions[1].changed = true;
      this.world.regions[1].changeNote = 'the bridge at the middle hall COLLAPSED — a fresh ROCKSLIDE blocks the old path — the patrols have MOVED to new posts';
      this.px = 20;
      this.py = 14;
      this.turn = 58;
      this.score = 340;
      this.giveGear('Rope', 1, false);
      this.giveGear('Rations', 2, false);
      this.giveGear('Bandage', 2, false);
      this.view = 'map';
      this.log.push('The map is clear: the relic waits at the SUMMIT.');
    } else if (shot === '2') {
      // changed return in Ashen Switchbacks, region 2/9
      this.region = 1;
      const reg = this.world.regions[1];
      reg.visited = true;
      changeRegion(reg, this.world.seed);
      this.px = 20;
      this.py = 14;
      this.turn = 71;
      this.score = 385;
      this.giveGear('Rope', 1, false);
      this.giveGear('Rations', 2, false);
      this.giveGear('Iron Shovel', 1, false);
      this.view = 'return';
      this.route.push("Ashen Switchbacks — turned back (turn 71)");
      this.log.push('THE PASS CHANGED behind you: ' + reg.changeNote + '.');
    } else if (shot === '3') {
      // end of run — relic recovered
      this.region = 8;
      this.world.regions.forEach((r) => { r.visited = true; });
      this.world.regions[1].changed = true;
      this.world.regions[4].changed = true;
      this.turn = 214;
      this.score = 1240;
      this.hp = 9;
      this.noiseTotal = 23;
      this.foesFaced = 11;
      this.gearFound = 9;
      this.giveGear('Lantern', 1, false);
      this.giveGear('Rope', 1, false);
      this.giveGear('Rations', 1, false);
      this.route = [
        'Thorn Gate — the climb begins (turn 0)',
        'Ashen Switchbacks — first steps (turn 12)',
        'Howling Stair — first steps (turn 31)',
        "Widow's Ledge — first steps (turn 49)",
        'Bell Hollow — first steps (turn 66)',
        'Frostbite Shelf — first steps (turn 88)',
        'Collapsed Chapel — first steps (turn 107)',
        "Crow's Roost — first steps (turn 141)",
        'Summit of the Silent Bell — first steps (turn 178)',
        'Ashen Switchbacks — turned back, pass changed (turn 193)',
        'Summit of the Silent Bell — the Sunken Bell recovered (turn 214)',
      ];
      this.phase = 'end';
      this.outcome = 'win';
    }
    this.renderer.draw(this);
  }
}

new Game();
