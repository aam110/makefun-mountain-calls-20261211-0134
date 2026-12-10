// render.js — draws the whole ASCII frame on one canvas: the pass, the
// torch light, the side panel, the priced encounter, and the annotations.
// Pure Canvas 2D, monospace glyphs, no images, no network.
import { W, H } from './world.js';

export const CW = 1280;
export const CH = 657;
const CELL = 13;
const CELLH = 16;
const MAPW = 892;
const TOPH = 40;
const PANELX = MAPW;
const PANELW = CW - MAPW;

const FLOOR_GLYPHS = ['.', ',', "'", '`'];
const WALL_GLYPHS = ['#', '#', '#', '%'];

function hash2(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + salt * 974634211) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.floor(((n >> 16) & 255) * f));
  const g = Math.min(255, Math.floor(((n >> 8) & 255) * f));
  const b = Math.min(255, Math.floor((n & 255) * f));
  return 'rgb(' + r + ',' + g + ',' + b + ')';
}

export class Renderer {
  constructor(canvas) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
  }

  text(str, x, y, color, font, align) {
    const c = this.ctx;
    c.fillStyle = color;
    c.font = font || '13px monospace';
    c.textAlign = align || 'left';
    c.textBaseline = 'top';
    c.fillText(str, x, y);
  }

  bar(x, y, w, h, frac, fill, bg, label) {
    const c = this.ctx;
    c.fillStyle = bg;
    c.fillRect(x, y, w, h);
    c.fillStyle = fill;
    c.fillRect(x, y, Math.max(0, Math.min(w, Math.round(w * frac))), h);
    c.strokeStyle = '#3a4152';
    c.lineWidth = 1;
    c.strokeRect(x + 0.5, y + 0.5, w, h);
    if (label) this.text(label, x + 4, y + 2, '#e8e8e8', '11px monospace');
  }

  draw(state) {
    const c = this.ctx;
    c.fillStyle = '#0b0e14';
    c.fillRect(0, 0, CW, CH);
    if (state.phase === 'end') {
      this.drawEnd(state);
      return;
    }
    this.drawTopBar(state);
    if (state.view === 'map') this.drawOverview(state);
    else if (state.view === 'return') this.drawReturn(state);
    else this.drawLocal(state);
    this.drawPanel(state);
    if (state.encounter) this.drawEncounter(state);
    this.drawFooter(state);
  }

  drawTopBar(state) {
    const c = this.ctx;
    c.fillStyle = '#141926';
    c.fillRect(0, 0, CW, TOPH);
    c.fillStyle = '#2a3350';
    c.fillRect(0, TOPH - 2, CW, 2);
    this.text('WHEN THE MOUNTAIN CALLS', 12, 11, '#ffd700', 'bold 17px monospace');
    this.text('— an ASCII roguelike', 268, 13, '#8a93a8', '13px monospace');
    const reg = state.world.regions[state.region];
    this.text('SEED ' + state.world.seed, 520, 12, '#7ec8e3', '13px monospace');
    this.text('REGION ' + (state.region + 1) + '/9  ' + reg.name.toUpperCase(), 740, 12, '#ffb347', 'bold 13px monospace');
    this.text('TURN ' + state.turn, 1120, 12, '#e8e8e8', '13px monospace');
    this.text('SCORE ' + state.score, 1200, 12, '#e8e8e8', '13px monospace');
  }

  // ---- local region view -------------------------------------------------
  drawLocal(state) {
    const c = this.ctx;
    const reg = state.world.regions[state.region];
    const cols = Math.floor(MAPW / CELL);
    const rows = Math.floor((CH - TOPH - 22) / CELLH);
    let ox = Math.max(0, Math.min(W - cols, state.px - Math.floor(cols / 2)));
    let oy = Math.max(0, Math.min(H - rows, state.py - Math.floor(rows / 2)));
    const torches = reg.props.filter((p) => p.g === 'T');
    const lightAt = (x, y) => {
      let l = 0.28;
      for (const t of torches) {
        const d = Math.hypot(x - t.x, y - t.y);
        if (d < 9) l = Math.max(l, 1 - d / 10);
      }
      const dp = Math.hypot(x - state.px, y - state.py);
      if (dp < 8) l = Math.max(l, 1 - dp / 9);
      return l;
    };
    for (let ry = 0; ry < rows; ry++) {
      for (let rx = 0; rx < cols; rx++) {
        const wx = ox + rx;
        const wy = oy + ry;
        if (wx >= W || wy >= H) continue;
        const tile = reg.tiles[wy][wx];
        const px = rx * CELL;
        const py = TOPH + ry * CELLH;
        const l = lightAt(wx, wy);
        const h = hash2(wx, wy, state.region + 1);
        if (tile === '#') {
          c.fillStyle = shade('#2c3348', 0.5 + l * 0.9);
          c.fillRect(px, py, CELL, CELLH);
          this.text(WALL_GLYPHS[Math.floor(h * WALL_GLYPHS.length)], px + 2, py + 1, shade('#5a6a8a', 0.5 + l), '13px monospace');
        } else {
          c.fillStyle = shade('#171a24', 0.55 + l * 0.85);
          c.fillRect(px, py, CELL, CELLH);
          const g = FLOOR_GLYPHS[Math.floor(h * FLOOR_GLYPHS.length)];
          this.text(g, px + 3, py + 1, shade('#4a5064', 0.6 + l * 0.8), '13px monospace');
        }
      }
    }
    // hazards
    for (const hz of reg.hazards) {
      const sx = (hz.x - ox) * CELL;
      const sy = TOPH + (hz.y - oy) * CELLH;
      if (sx < 0 || sx >= MAPW || sy < TOPH || sy >= CH - 22) continue;
      c.fillStyle = 'rgba(255,159,67,0.25)';
      c.fillRect(sx, sy, CELL, CELLH);
      this.text(hz.glyph, sx + 3, sy + 1, hz.color, 'bold 13px monospace');
    }
    // gear pickups
    for (const g of reg.gear) {
      const sx = (g.x - ox) * CELL;
      const sy = TOPH + (g.y - oy) * CELLH;
      if (sx < 0 || sx >= MAPW || sy < TOPH || sy >= CH - 22) continue;
      this.text(g.glyph, sx + 3, sy + 1, g.color, 'bold 13px monospace');
    }
    // gates
    const gate = (gx, gy, ch, col, label) => {
      const sx = (gx - ox) * CELL;
      const sy = TOPH + (gy - oy) * CELLH;
      if (sx < 0 || sx >= MAPW) return;
      this.text(ch, sx + 3, sy + 1, col, 'bold 14px monospace');
      this.text(label, Math.max(4, sx - 8), sy - 15, col, '10px monospace');
    };
    gate(reg.down.x, reg.down.y, '>', '#7ec8e3', state.region < 8 ? 'DOWN v' : 'SUMMIT');
    gate(reg.up.x, reg.up.y, '<', '#7ec8e3', state.region > 0 ? 'BACK ^' : 'START');
    // quest target
    if (state.region === 8) {
      const sx = (28 - ox) * CELL;
      const sy = TOPH + (15 - oy) * CELLH;
      c.fillStyle = 'rgba(255,215,0,0.30)';
      c.fillRect(sx - 13, sy - 8, CELL * 3, CELLH * 2);
      this.text('B', sx + 3, sy + 1, '#ffd700', 'bold 15px monospace');
      this.text(state.world.quest.target.toUpperCase() + ' HERE', sx - 30, sy - 18, '#ffd700', 'bold 11px monospace');
    }
    // foes with intent flags
    for (const f of reg.foes) {
      const sx = (f.x - ox) * CELL;
      const sy = TOPH + (f.y - oy) * CELLH;
      if (sx < 0 || sx >= MAPW || sy < TOPH || sy >= CH - 22) continue;
      c.fillStyle = f.alert ? 'rgba(224,108,117,0.35)' : 'rgba(224,108,117,0.18)';
      c.fillRect(sx, sy, CELL, CELLH);
      this.text(f.glyph, sx + 3, sy + 1, f.color, 'bold 14px monospace');
      this.text(f.name, sx - 20, sy - 15, f.alert ? '#ff6b81' : '#e06c75', 'bold 10px monospace');
      if (f.alert) this.text('! ALERT !', sx - 18, sy + 15, '#ff6b81', 'bold 10px monospace');
    }
    // player
    const psx = (state.px - ox) * CELL;
    const psy = TOPH + (state.py - oy) * CELLH;
    c.fillStyle = 'rgba(255,215,0,0.35)';
    c.beginPath();
    c.arc(psx + 6, psy + 8, 15, 0, Math.PI * 2);
    c.fill();
    this.text('@', psx + 3, psy + 1, '#ffffff', 'bold 14px monospace');
    this.text('YOU @', psx - 8, psy - 15, '#ffffff', 'bold 10px monospace');
    // annotations
    this.drawAnnotations(state, ox, oy);
    // region caption
    this.text(reg.name + ' — ' + reg.blurb, 12, CH - 38, '#c8b06a', 'italic 12px monospace');
  }

  drawAnnotations(state, ox, oy) {
    const reg = state.world.regions[state.region];
    const notes = [];
    const nearFoe = reg.foes.find((f) => Math.abs(f.x - state.px) + Math.abs(f.y - state.py) <= 6);
    if (nearFoe) notes.push({ x: nearFoe.x, y: nearFoe.y, t: nearFoe.name + ' patrols here — intent: ' + nearFoe.intent });
    const nearGear = reg.gear[0];
    if (nearGear) notes.push({ x: nearGear.x, y: nearGear.y, t: nearGear.name + ' lying here — ' + nearGear.note });
    const nearHaz = reg.hazards[0];
    if (nearHaz) notes.push({ x: nearHaz.x, y: nearHaz.y, t: nearHaz.name + ' — ' + nearHaz.note });
    if (state.region < 8) notes.push({ x: reg.down.x, y: reg.down.y, t: 'Gate down to ' + state.world.regions[state.region + 1].name });
    if (reg.changed) notes.push({ x: state.px, y: state.py, t: 'THE PASS CHANGED behind you!' });
    let ay = TOPH + 52;
    for (const n of notes.slice(0, 4)) {
      const sx = (n.x - ox) * CELL;
      const sy = TOPH + (n.y - oy) * CELLH;
      if (sx < 0 || sx >= MAPW - 40) continue;
      this.text(n.t, 14, ay, '#ffe9a8', '11px monospace');
      this.text('->', sx - 22, sy + 2, '#ffe9a8', '11px monospace');
      ay += 17;
    }
  }

  // ---- full-pass overview (map + quest) ----------------------------------
  drawOverview(state) {
    const c = this.ctx;
    this.text('THE PASS — NINE REGIONS, ONE ROAD', 24, TOPH + 14, '#ffd700', 'bold 15px monospace');
    this.text('Your route is marked. The relic waits at the Summit.', 24, TOPH + 36, '#8a93a8', '12px monospace');
    const bx = 60;
    const by = TOPH + 64;
    const bw = 180;
    const bh = 96;
    const gap = 26;
    for (let i = 0; i < 9; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const x = bx + col * (bw + gap);
      const y = by + row * (bh + gap);
      const reg = state.world.regions[i];
      const here = i === state.region;
      const visited = reg.visited;
      const changed = reg.changed;
      c.fillStyle = here ? '#2a2438' : '#141926';
      c.fillRect(x, y, bw, bh);
      c.strokeStyle = here ? '#ffd700' : changed ? '#ff6b81' : '#3a4152';
      c.lineWidth = here ? 2 : 1;
      c.strokeRect(x + 0.5, y + 0.5, bw, bh);
      this.text((i + 1) + '. ' + reg.name, x + 10, y + 10, here ? '#ffd700' : '#e8e8e8', 'bold 13px monospace');
      this.text(reg.blurb, x + 10, y + 32, '#8a93a8', '11px monospace');
      const tags = [];
      if (i === 8) tags.push(state.world.quest.target.toUpperCase() + ' HERE');
      if (visited) tags.push('VISITED');
      if (changed) tags.push('CHANGED!');
      if (here) tags.push('YOU @ HERE');
      this.text(tags.join('  |  '), x + 10, y + 54, changed ? '#ff6b81' : '#7ec8e3', 'bold 11px monospace');
      const nF = reg.foes.length;
      const nG = reg.gear.length;
      this.text('foes ' + nF + '   gear ' + nG + '   hazards ' + reg.hazards.length, x + 10, y + 74, '#6a7288', '11px monospace');
      // connector arrows
      if (i < 8) {
        const nx = col === 2 ? bx : x + bw;
        const ny = col === 2 ? y + bh : y + bh / 2;
        c.fillStyle = '#7ec8e3';
        if (col < 2) this.text('>>', x + bw + 4, y + bh / 2 - 6, '#7ec8e3', 'bold 13px monospace');
        else this.text('vv', x + bw / 2 - 6, y + bh + 4, '#7ec8e3', 'bold 13px monospace');
      }
    }
    // route line annotation
    this.text('ROUTE: Thorn Gate > Ashen Switchbacks > Howling Stair > Widow\'s Ledge > Bell Hollow >', 24, by + 3 * (bh + gap) + 8, '#7ec8e3', '12px monospace');
    this.text('Frostbite Shelf > Collapsed Chapel > Crow\'s Roost > SUMMIT OF THE SILENT BELL', 24, by + 3 * (bh + gap) + 28, '#7ec8e3', '12px monospace');
    this.text('TRUE CLUE: ' + state.world.clue, 24, by + 3 * (bh + gap) + 52, '#ffe9a8', 'bold 12px monospace');
  }

  // ---- changed return: same region before / after -------------------------
  drawReturn(state) {
    const c = this.ctx;
    const reg = state.world.regions[state.region];
    this.text('THE PASS CHANGED BEHIND YOU', 24, TOPH + 14, '#ff6b81', 'bold 15px monospace');
    this.text('You turned back through ' + reg.name + ' — it is not the place you left.', 24, TOPH + 36, '#e8e8e8', '12px monospace');
    const half = Math.floor(MAPW / 2);
    const drawMini = (tiles, x0, label, labelColor) => {
      this.text(label, x0 + 12, TOPH + 58, labelColor, 'bold 12px monospace');
      const cols = 56;
      const rows = 30;
      const cw = 7;
      const chh = 8;
      const ox0 = x0 + 12;
      const oy0 = TOPH + 78;
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const t = tiles[y][x];
          const px = ox0 + x * cw;
          const py = oy0 + y * chh;
          if (t === '#') {
            c.fillStyle = '#2c3348';
            c.fillRect(px, py, cw, chh);
          } else {
            c.fillStyle = '#171a24';
            c.fillRect(px, py, cw, chh);
            c.fillStyle = '#4a5064';
            c.font = '7px monospace';
            c.fillText('.', px + 2, py);
            c.font = '13px monospace';
          }
        }
      }
      return { ox0, oy0, cw, chh };
    };
    const left = drawMini(reg.before, 0, 'BEFORE — the bridge stands, the patrol walks its old round', '#7ec8e3');
    const right = drawMini(reg.tiles, half, 'AFTER — bridge COLLAPSED, rockslide blocks the hall', '#ff6b81');
    // mark the collapsed bridge on the after view
    const mid = reg.rooms[Math.floor(reg.rooms.length / 2)];
    c.fillStyle = '#ff6b81';
    c.fillRect(right.ox0 + mid.x0 * right.cw, right.oy0 + mid.cy * right.chh, (mid.x1 - mid.x0) * right.cw, 6);
    this.text('X  BRIDGE DOWN  X', right.ox0 + mid.x0 * right.cw - 10, right.oy0 + mid.cy * right.chh - 18, '#ff6b81', 'bold 11px monospace');
    // new rockslide marker
    const rs = reg.hazards[reg.hazards.length - 1];
    if (rs) {
      this.text('!', right.ox0 + rs.x * right.cw + 1, right.oy0 + rs.y * right.chh - 2, '#ff9f43', 'bold 11px monospace');
      this.text('NEW ROCKSLIDE', right.ox0 + rs.x * right.cw - 30, right.oy0 + rs.y * right.chh + 12, '#ff9f43', 'bold 10px monospace');
    }
    // player marker on after view
    this.text('@', right.ox0 + state.px * right.cw + 1, right.oy0 + state.py * right.chh - 1, '#ffffff', 'bold 11px monospace');
    this.text('YOU @ — turned back, found the pass changed', right.ox0 + 8, right.oy0 + 31 * right.chh + 8, '#ffffff', 'bold 11px monospace');
    const cy0 = TOPH + 78 + 31 * 8 + 36;
    this.text('WHAT CHANGED on the way back:', 24, cy0, '#ffd700', 'bold 13px monospace');
    this.text('1. The bridge at the middle hall COLLAPSED — the old hall is walled off.', 24, cy0 + 22, '#ff6b81', 'bold 12px monospace');
    this.text('2. A fresh ROCKSLIDE (!) blocks the old path — bring an Iron Shovel to clear it.', 24, cy0 + 42, '#ff9f43', '12px monospace');
    this.text('3. The patrols have MOVED to new posts — the old round is gone.', 24, cy0 + 62, '#e8e8e8', '12px monospace');
    this.text('Press M to return to the trail. The way down is never the way you came up.', 24, cy0 + 88, '#8a93a8', '12px monospace');
  }

  // ---- side panel ----------------------------------------------------------
  drawPanel(state) {
    const c = this.ctx;
    const x = PANELX;
    c.fillStyle = '#10141f';
    c.fillRect(x, TOPH, PANELW, CH - TOPH);
    c.fillStyle = '#2a3350';
    c.fillRect(x, TOPH, 2, CH - TOPH);
    let y = TOPH + 10;
    const section = (title) => {
      this.text(title, x + 14, y, '#ffd700', 'bold 12px monospace');
      y += 18;
    };
    const line = (s, color, font) => {
      this.text(s, x + 14, y, color || '#d8d8d8', font || '12px monospace');
      y += 16;
    };
    const reg = state.world.regions[state.region];
    section('ADVENTURER');
    line('@  You — the climber', '#ffffff', 'bold 12px monospace');
    this.bar(x + 14, y, 180, 13, state.hp / state.maxHp, '#e06c75', '#2a1a20', 'HP ' + state.hp + '/' + state.maxHp);
    y += 19;
    this.bar(x + 14, y, 180, 13, state.stamina / state.maxStamina, '#7ec8e3', '#16222e', 'STAMINA ' + state.stamina + '/' + state.maxStamina);
    y += 19;
    this.bar(x + 14, y, 180, 13, state.noise / 10, '#ff9f43', '#2a2016', 'NOISE ' + state.noise + '/10');
    y += 19;
    line(state.noise >= 7 ? 'LOUD! Foes are hunting you.' : state.noise >= 4 ? 'Noisy — the pass is listening.' : 'Quiet — the pass sleeps.', state.noise >= 7 ? '#ff6b81' : '#8a93a8');
    y += 6;
    section('QUEST — ' + state.world.quest.verb);
    line(state.world.quest.name, '#ffe9a8', 'bold 12px monospace');
    this.wrap(state.world.quest.detail, x + 14, y, PANELW - 28, '#d8d8d8');
    y += 32;
    line('Needs: ' + state.world.quest.need + (state.hasNeed ? '  [CARRIED]' : '  [NOT YET]'), state.hasNeed ? '#7fd4a8' : '#ff9f43', 'bold 12px monospace');
    y += 4;
    section('TRUE CLUE');
    this.wrap('"' + state.world.clue + '"', x + 14, y, PANELW - 28, '#ffe9a8');
    y += 32;
    section('GEAR  (' + state.gearCounts.length + ' kinds carried)');
    for (const g of state.gearCounts.slice(0, 5)) {
      line(g.glyph + ' ' + g.name + '  x' + g.count, g.color, 'bold 12px monospace');
    }
    if (state.gearCounts.length === 0) line('(none yet — search the pass)', '#8a93a8');
    y += 4;
    section('THE PASS — 9 REGIONS');
    this.drawMinimap(state, x + 14, y);
    y += 100;
    section('LEGEND');
    line('@ you    G Gargoyle   c Stone Crow', '#d8d8d8', '11px monospace');
    line('W Wraith  B Beast  # wall  . trail', '#d8d8d8', '11px monospace');
    line('> down   < back   ! hazard  i torch', '#d8d8d8', '11px monospace');
    line('B relic site   o charm   S rope', '#d8d8d8', '11px monospace');
    y += 4;
    section('LOG');
    for (const m of state.log.slice(-2)) {
      this.wrap(m, x + 14, y, PANELW - 28, '#8a93a8');
      y += 16;
    }
  }

  wrap(str, x, y, maxW, color) {
    const words = str.split(' ');
    let line = '';
    let yy = y;
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (this.ctx.measureText(test).width > maxW && line) {
        this.text(line, x, yy, color, '12px monospace');
        line = w;
        yy += 15;
      } else {
        line = test;
      }
    }
    if (line) this.text(line, x, yy, color, '12px monospace');
    return yy - y;
  }

  drawMinimap(state, x, y) {
    const c = this.ctx;
    const bw = 114;
    const bh = 26;
    const short = (n) => (n.length > 14 ? n.slice(0, 13) + '…' : n);
    for (let i = 0; i < 9; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const mx = x + col * (bw + 6);
      const my = y + row * (bh + 4);
      const reg = state.world.regions[i];
      c.fillStyle = i === state.region ? '#2a2438' : '#171c2a';
      c.fillRect(mx, my, bw, bh);
      c.strokeStyle = reg.changed ? '#ff6b81' : i === state.region ? '#ffd700' : '#3a4152';
      c.lineWidth = 1;
      c.strokeRect(mx + 0.5, my + 0.5, bw, bh);
      this.text((i + 1) + ' ' + short(reg.name), mx + 5, my + 3, i === state.region ? '#ffd700' : '#c8c8c8', 'bold 9px monospace');
      this.text(reg.visited ? (reg.changed ? 'CHANGED' : 'visited') : 'unseen', mx + 5, my + 14, reg.changed ? '#ff6b81' : '#6a7288', '9px monospace');
      if (i === state.region) this.text('@', mx + bw - 12, my + 3, '#ffffff', 'bold 10px monospace');
      if (i === 8) this.text('B', mx + bw - 12, my + 14, '#ffd700', 'bold 10px monospace');
    }
  }

  // ---- priced encounter ----------------------------------------------------
  drawEncounter(state) {
    const c = this.ctx;
    const e = state.encounter;
    const w = 620;
    const h = 250;
    const x = Math.floor((MAPW - w) / 2);
    const y = Math.floor((CH - h) / 2) - 10;
    c.fillStyle = 'rgba(5,6,10,0.72)';
    c.fillRect(0, TOPH, MAPW, CH - TOPH - 22);
    c.fillStyle = '#1a1420';
    c.fillRect(x, y, w, h);
    c.strokeStyle = '#e06c75';
    c.lineWidth = 2;
    c.strokeRect(x + 1, y + 1, w - 2, h - 2);
    this.text('ENCOUNTER — ' + e.foe.name.toUpperCase(), x + 18, y + 12, '#ff6b81', 'bold 16px monospace');
    this.text(e.foe.glyph + '  HP ' + e.foe.hp + '/' + e.foe.maxHp + '   INTENT: ' + e.foe.intent, x + 18, y + 38, '#ffe9a8', 'bold 13px monospace');
    this.text('It will strike on its turn. Choose your answer — every answer has a price.', x + 18, y + 60, '#d8d8d8', '12px monospace');
    const opts = e.options;
    for (let i = 0; i < opts.length; i++) {
      const o = opts[i];
      const oy = y + 88 + i * 44;
      c.fillStyle = i === e.selected ? '#2a2438' : '#14101c';
      c.fillRect(x + 18, oy, w - 36, 36);
      c.strokeStyle = i === e.selected ? '#ffd700' : '#3a4152';
      c.strokeRect(x + 18.5, oy + 0.5, w - 37, 36);
      const price = o.hp + ' HP, ' + (o.stamina >= 0 ? '+' : '') + o.stamina + ' STAMINA, ' + (o.noise >= 0 ? '+' : '') + o.noise + ' NOISE';
      this.text((i + 1) + '. ' + o.name + ' — ' + price, x + 30, oy + 6, i === e.selected ? '#ffffff' : '#d8d8d8', 'bold 13px monospace');
      this.text('   ' + o.desc, x + 30, oy + 22, '#8a93a8', '11px monospace');
    }
    this.text('Keys 1-3 choose. Noise wakes the pass: at 10, every foe in the region turns ALERT.', x + 18, y + h - 22, '#ff9f43', '11px monospace');
  }

  // ---- end of run ----------------------------------------------------------
  drawEnd(state) {
    const c = this.ctx;
    const won = state.outcome === 'win';
    c.fillStyle = won ? '#0e1a12' : '#1a0e0e';
    c.fillRect(0, 0, CW, CH);
    this.text(won ? 'THE RELIC IS RECOVERED' : 'THE MOUNTAIN KEEPS YOU', 60, 60, won ? '#7fd4a8' : '#ff6b81', 'bold 34px monospace');
    this.text(
      won
        ? 'You carried the Sunken Bell down through all nine regions. The pass goes quiet at last.'
        : 'Your climb ends here, in the snow. Death ends the run — the mountain does not forgive.',
      60, 112, '#e8e8e8', '15px monospace'
    );
    let y = 170;
    this.text('RUN STATS', 60, y, '#ffd700', 'bold 15px monospace');
    y += 30;
    const stats = [
      'Seed: ' + state.world.seed,
      'Quest: ' + state.world.quest.name,
      'Outcome: ' + (won ? 'RELIC RECOVERED' : 'DIED in ' + state.world.regions[state.region].name),
      'Turns: ' + state.turn + '    Score: ' + state.score,
      'Regions visited: ' + state.world.regions.filter((r) => r.visited).length + ' / 9',
      'Foes faced: ' + state.foesFaced + '    Gear found: ' + state.gearFound,
      'Noise made: ' + state.noiseTotal + '    Times the pass changed: ' + state.world.regions.filter((r) => r.changed).length,
      'HP left: ' + Math.max(0, state.hp) + ' / ' + state.maxHp,
    ];
    for (const s of stats) {
      this.text(s, 60, y, '#d8d8d8', '14px monospace');
      y += 24;
    }
    y += 12;
    this.text('THE PASS REMEMBERS', 60, y, '#ffd700', 'bold 15px monospace');
    y += 28;
    this.text('Regions changed on the way back: ' + state.world.regions.filter((r) => r.changed).length, 60, y, '#c8c8c8', '13px monospace');
    y += 22;
    this.text('Noise woke the pass ' + (state.noiseTotal >= 10 ? 'more than once' : 'once') + ' — silence is armour.', 60, y, '#c8c8c8', '13px monospace');
    let ry = 170;
    this.text('ROUTE REPLAY — the road you walked', 680, ry, '#ffd700', 'bold 15px monospace');
    ry += 28;
    const route = state.route.slice(0, 12);
    for (let i = 0; i < route.length; i++) {
      const step = route[i];
      this.text((i + 1) + '. ' + step, 680, ry, '#c8c8c8', '12px monospace');
      ry += 20;
    }
    if (state.route.length > 12) this.text('... and ' + (state.route.length - 12) + ' more steps', 680, ry, '#8a93a8', '13px monospace');
    y = CH - 96;
    this.text('Press R to climb again with a new seed.  M for the map.  Arrows / WASD to move.', 60, y, '#8a93a8', '13px monospace');
    this.text('Pure ASCII — no itch.io art used. An original roguelike, drawn in code.', 60, y + 24, '#ffe9a8', 'bold 13px monospace');
    this.text('Credits: design + code by the mountain-climber; ASCII glyphs are the game\'s own art.', 60, y + 46, '#8a93a8', '12px monospace');
  }

  drawFooter(state) {
    const c = this.ctx;
    c.fillStyle = '#10141f';
    c.fillRect(0, CH - 22, CW, 22);
    this.text('Arrows/WASD move (1 turn each)   M map   1-3 answer encounters   E eat rations   R new run', 12, CH - 17, '#6a7288', '11px monospace');
    this.text('Pure ASCII — no itch.io art used', CW - 250, CH - 17, '#6a7288', '11px monospace');
  }
}
