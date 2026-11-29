// Main — wires everything together: level loading, the build toolbar, the
// game loop, win checks, undo, gravity/wind controls and the live log.
// The toolbar and HUD are DOM (readable at a glance); the world is canvas.

import { World, Body, Joint } from './physics.js';
import { LEVELS, levelById, GROUND_Y } from './levels.js';
import { TOOLS, toolById, spawnToolBody, LinkTool } from './tools.js';
import { GameState } from './state.js';
import { Renderer } from './render.js';
import { Particles } from './particles.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { runDemo } from './demo.js';

const SNAP = 10;

export class Game {
  constructor() {
    this.canvas = document.getElementById('game');
    this.world = new World();
    this.state = new GameState();
    this.renderer = new Renderer(this.canvas);
    this.particles = new Particles();
    this.sound = new SoundBank();
    this.input = new Input(this.canvas, this);
    this.linkTool = new LinkTool();
    this.level = LEVELS[0];
    this.toolId = 'plank';
    this.ghostAngle = 0;
    this.paused = false;
    this.grabBody = null;
    this.demoMode = null;
    this.collapseCooldown = 0;
    this.lastImpactPower = 0;
    this.buildToolbar();
    this.buildLevelBar();
    this.bindHud();
    this.loadLevel('sandbox');
    const params = new URLSearchParams(location.search);
    const demo = params.get('demo');
    if (demo) {
      this.demoMode = demo;
      runDemo(this, demo);
      this.selectTool('plank');
    }
    this.last = performance.now();
    requestAnimationFrame(t => this.loop(t));
  }

  // ---------- level loading ----------
  loadLevel(id, keepScore = false) {
    const level = levelById(id);
    this.level = level;
    this.world = new World();
    this.world.wind = this.state.wind;
    this.world.gravityDir = this.state.gravityFlipped ? -1 : 1;
    if (!keepScore) this.state.reset(level);
    else { this.state.levelId = level.id; this.state.partsLeft = level.budget ? { ...level.budget } : null; this.state.won = false; this.state.winText = ''; this.state.addLog(`Started: ${level.name}`); }
    for (const b of level.terrain()) this.world.addBody(b);
    level.setup(this.world);
    this.linkTool.first = null;
    this.grabBody = null;
    this.updateHud();
    this.renderToolbar();
  }

  // ---------- toolbar ----------
  buildToolbar() {
    const bar = document.getElementById('toolbar');
    bar.innerHTML = '';
    for (const t of TOOLS) {
      const btn = document.createElement('button');
      btn.className = 'tool';
      btn.dataset.tool = t.id;
      btn.title = `${t.name} — ${t.desc} (key ${t.key})`;
      btn.innerHTML = `<span class="tool-icon">${t.icon}</span><span class="tool-name">${t.name}</span><span class="tool-key">${t.key}</span>`;
      btn.addEventListener('click', () => { this.sound.ensure(); this.selectTool(t.id); });
      bar.appendChild(btn);
    }
  }
  renderToolbar() {
    const allowed = this.level.allowedTools;
    document.querySelectorAll('#toolbar .tool').forEach(btn => {
      const id = btn.dataset.tool;
      const t = toolById(id);
      const usable = !allowed || allowed.includes(id) || ['grab', 'delete', 'freeze'].includes(id);
      btn.classList.toggle('active', id === this.toolId);
      btn.classList.toggle('locked', !usable);
      const left = this.state.partsLeft && this.state.partsLeft[id] != null
        ? `<span class="tool-left">${this.state.partsLeft[id]} left</span>` : '';
      const nameEl = btn.querySelector('.tool-name');
      nameEl.innerHTML = t.name + (left ? ' ' + left : '');
    });
  }
  selectTool(id) {
    const t = toolById(id);
    const allowed = this.level.allowedTools;
    if (allowed && !allowed.includes(id) && !['grab', 'delete', 'freeze'].includes(id)) {
      this.state.addLog(`${t.name} is not allowed in this level.`);
      return;
    }
    this.toolId = id;
    this.linkTool.start(id === 'rope' ? 'rope' : 'pin');
    this.renderToolbar();
    this.sound.click();
  }
  selectToolByKey(k) {
    const t = TOOLS.find(x => x.key.toLowerCase() === k.toLowerCase());
    if (t) this.selectTool(t.id);
  }

  buildLevelBar() {
    const bar = document.getElementById('levels');
    bar.innerHTML = '';
    for (const l of LEVELS) {
      const btn = document.createElement('button');
      btn.className = 'level-btn';
      btn.dataset.level = l.id;
      btn.textContent = l.name;
      btn.addEventListener('click', () => { this.sound.ensure(); this.loadLevel(l.id); });
      bar.appendChild(btn);
    }
  }

  bindHud() {
    document.getElementById('btn-gravity').addEventListener('click', () => this.toggleGravity());
    document.getElementById('btn-wind').addEventListener('click', () => this.toggleWind());
    document.getElementById('btn-pause').addEventListener('click', () => this.togglePause());
    document.getElementById('btn-undo').addEventListener('click', () => this.undo());
    document.getElementById('btn-reset').addEventListener('click', () => this.loadLevel(this.level.id));
    document.getElementById('btn-sound').addEventListener('click', () => {
      this.state.soundOn = !this.state.soundOn;
      this.sound.enabled = this.state.soundOn;
      this.updateHud();
    });
    document.getElementById('btn-demo').addEventListener('click', () => {
      const names = ['cover', 'bridge', 'level', 'vehicle'];
      const next = names[(names.indexOf(this.demoMode || '') + 1) % names.length];
      runDemo(this, next);
      this.demoMode = next;
    });
  }

  // ---------- actions ----------
  toggleGravity() {
    this.state.gravityFlipped = !this.state.gravityFlipped;
    this.world.gravityDir = this.state.gravityFlipped ? -1 : 1;
    this.state.addLog(this.state.gravityFlipped ? 'Gravity FLIPPED — everything falls up!' : 'Gravity back to normal.');
    this.sound.boing();
    this.updateHud();
  }
  toggleWind() {
    this.state.wind = this.state.wind === 0 ? 160 : this.state.wind === 160 ? -160 : 0;
    this.world.wind = this.state.wind;
    this.state.addLog(this.state.wind === 0 ? 'Wind calm.' : `Wind blowing ${this.state.wind > 0 ? 'right' : 'left'}!`);
    this.updateHud();
  }
  togglePause() {
    this.paused = !this.paused;
    this.updateHud();
  }
  rotateGhost() { this.ghostAngle += Math.PI / 12; }
  cancelLink() { this.linkTool.first = null; this.state.addLog('Link cancelled.'); }

  snapshot() {
    return {
      bodies: this.world.bodies.filter(b => !b.isStatic && !b.isSensor).map(b => ({
        id: b.id,
        kind: b.kind, x: b.x, y: b.y, vx: b.vx, vy: b.vy, angle: b.angle, angVel: b.angVel,
        r: b.r, w: b.w, h: b.h, material: b.material, label: b.label,
        density: b.mass / (b.kind === 'circle' ? Math.PI * b.r * b.r : b.w * b.h),
        restitution: b.restitution, friction: b.friction, gravityScale: b.gravityScale,
        data: b.data, frozen: b.frozen,
      })),
      joints: this.world.joints.map(j => ({
        type: j.type, rest: j.rest, stiffness: j.stiffness, breakForce: j.breakForce,
        a: j.a.id, b: j.b.id, ax: j.ax, ay: j.ay, bx: j.bx, by: j.by,
      })),
      partsUsed: this.state.partsUsed,
      partsLeft: this.state.partsLeft ? { ...this.state.partsLeft } : null,
    };
  }
  restore(snap) {
    const byId = new Map();
    this.world.bodies = this.world.bodies.filter(b => b.isStatic || b.isSensor);
    this.world.joints = [];
    for (const s of snap.bodies) {
      const b = new Body({
        kind: s.kind, x: s.x, y: s.y, vx: s.vx, vy: s.vy, angle: s.angle, angVel: s.angVel,
        r: s.r, w: s.w, h: s.h, material: s.material, label: s.label,
        density: s.density, restitution: s.restitution, friction: s.friction,
        gravityScale: s.gravityScale, data: s.data, frozen: s.frozen,
      });
      b.id = s.id; // keep ids stable for joints below
      this.world.addBody(b);
      byId.set(s.id, b);
    }
    // ids in snapshot are the live ids (Body ids are sequential); map by order if needed
    for (const j of snap.joints) {
      const a = byId.get(j.a), b = byId.get(j.b);
      if (a && b) this.world.addJoint(new Joint(a, b, j.ax, j.ay, j.bx, j.by, j.type, { rest: j.rest, stiffness: j.stiffness, breakForce: j.breakForce }));
    }
    this.state.partsUsed = snap.partsUsed;
    this.state.partsLeft = snap.partsLeft ? { ...snap.partsLeft } : null;
    this.grabBody = null;
  }
  undo() {
    const snap = this.state.popUndo();
    if (!snap) { this.state.addLog('Nothing to undo.'); return; }
    this.restore(snap);
    this.state.addLog('Undid last build.');
    this.updateHud();
    this.renderToolbar();
  }
  deleteHovered() {
    const b = this.world.bodyAt(this.input.mouse.x, this.input.mouse.y);
    if (b) this.removeBody(b, true);
  }
  removeBody(b, logIt) {
    if (b.isStatic || b.isSensor) return;
    this.state.pushUndo(this.snapshot());
    this.world.removeBody(b);
    if (logIt) this.state.addLog(`Removed ${b.label || 'part'}.`);
    this.updateHud();
  }

  clickAt(x, y) {
    if (this.paused) return;
    const tool = toolById(this.toolId);
    // link tools may grab static bodies (bolt to the cliff); the rest may not
    const body = this.world.bodyAt(x, y, tool.kind === 'rope' || tool.kind === 'pin');
    if (tool.kind === 'grab') {
      if (body) {
        this.grabBody = body;
        this.input.grabbed = body;
        this.input.grabOffset = { x: x - body.x, y: y - body.y };
      }
      return;
    }
    if (tool.kind === 'delete') {
      if (body) this.removeBody(body, true);
      return;
    }
    if (tool.kind === 'freeze') {
      if (body) {
        this.state.pushUndo(this.snapshot());
        body.frozen = !body.frozen;
        body.invMass = body.frozen || body.isStatic ? 0 : 1 / body.mass;
        body.invInertia = body.frozen || body.isStatic ? 0 : 1 / body.inertia;
        if (body.frozen) { body.vx = 0; body.vy = 0; body.angVel = 0; }
        this.state.addLog(body.frozen ? `${body.label} frozen in place.` : `${body.label} unfrozen.`);
        this.sound.click();
      }
      return;
    }
    if (tool.kind === 'rope' || tool.kind === 'pin') {
      const res = this.linkTool.click(this.world, body, x, y);
      if (res && res.joint) {
        this.state.pushUndo(this.snapshot());
        this.state.partsUsed++;
        this.state.addLog(tool.kind === 'rope' ? 'Rope tied.' : 'Bodies pinned together.');
        this.sound.pop();
        this.updateHud();
      } else if (res && res.picked) {
        this.state.addLog('First body picked — now click a second body.');
      }
      return;
    }
    // spawn tools
    if (!this.state.canAfford(tool.id)) {
      this.state.addLog(`Out of ${tool.name}s — budget spent!`);
      return;
    }
    const gx = Math.round(x / SNAP) * SNAP;
    const gy = Math.round(y / SNAP) * SNAP;
    if (gy > GROUND_Y - 6 && tool.kind !== 'wrecking') {
      this.state.addLog('Too low — place parts above the ground.');
      return;
    }
    this.state.pushUndo(this.snapshot());
    const b = spawnToolBody(this.world, tool, gx, gy, this.ghostAngle);
    if (b) {
      this.state.spend(tool.id);
      this.sound.pop();
      this.updateHud();
      this.renderToolbar();
    }
  }
  releaseGrab() { this.grabBody = null; }

  // ---------- HUD ----------
  updateHud() {
    document.getElementById('level-name').textContent = this.level.name;
    document.getElementById('level-goal').textContent = this.level.goalText;
    document.getElementById('score').textContent = `Score ${this.state.score} · ★ ${this.state.totalStars()}/9`;
    const budget = this.state.partsLeft
      ? 'Budget: ' + Object.entries(this.state.partsLeft).map(([k, v]) => `${toolById(k).name} ×${v}`).join(' · ')
      : 'Budget: unlimited';
    document.getElementById('budget').textContent = budget;
    document.getElementById('btn-gravity').textContent = this.state.gravityFlipped ? 'Gravity: UP ↑' : 'Gravity: DOWN ↓';
    document.getElementById('btn-wind').textContent = this.state.wind === 0 ? 'Wind: calm' : `Wind: ${this.state.wind > 0 ? '→' : '←'}`;
    document.getElementById('btn-pause').textContent = this.paused ? '▶ Resume' : '⏸ Pause';
    document.getElementById('btn-sound').textContent = this.state.soundOn ? '🔊 Sound on' : '🔇 Muted';
    document.querySelectorAll('#levels .level-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.level === this.level.id);
      const st = this.state.stars[btn.dataset.level] || 0;
      btn.textContent = `${levelById(btn.dataset.level).name}${st ? ' ' + '★'.repeat(st) : ''}`;
    });
    const logEl = document.getElementById('log');
    logEl.innerHTML = this.state.log.map(l => `<div>${l}</div>`).join('');
    const win = document.getElementById('win-banner');
    if (this.state.won) {
      win.style.display = 'block';
      win.innerHTML = `<b>★ LEVEL COMPLETE ★</b> ${this.state.winText}<br>${'★'.repeat(this.state.winStars)}${'☆'.repeat(3 - this.state.winStars)} &nbsp; Score ${this.state.score}`;
    } else {
      win.style.display = 'none';
    }
  }

  ghostState() {
    const tool = toolById(this.toolId);
    if (!['rect', 'circle', 'wrecking'].includes(tool.kind)) return null;
    const m = this.input.mouse;
    if (!m.in) return null;
    const gx = Math.round(m.x / SNAP) * SNAP;
    const gy = Math.round(m.y / SNAP) * SNAP;
    return {
      x: gx, y: gy, angle: this.ghostAngle, tool,
      ok: gy <= GROUND_Y - 6 || tool.kind === 'wrecking',
    };
  }

  // ---------- loop ----------
  loop(t) {
    const dt = Math.min(1 / 30, (t - this.last) / 1000 || 1 / 60);
    this.last = t;
    if (!this.paused) {
      this.input.updateGrab(dt);
      this.world.step(dt);
      this.particles.update(dt);
      // impact feedback
      for (const imp of this.world.impacts) {
        if (imp.power > 200) {
          this.particles.burst(imp.x, imp.y, imp.power, '#b08a4f');
          if (imp.power > 420) {
            this.particles.dust(imp.x, imp.y, imp.power);
            this.renderer.addShake(Math.min(8, imp.power / 90));
            this.sound.thud(imp.power);
            if (this.collapseCooldown <= 0) {
              this.state.collapses++;
              this.collapseCooldown = 1.5;
              this.state.addLog('💥 Hard impact!');
            }
          } else if (imp.power > 120) {
            this.sound.thud(imp.power);
          }
        }
      }
      // broken joints snap
      for (const j of this.world.joints) {
        if (j.broken && !j.reported) {
          j.reported = true;
          const pa = j.a.worldPoint(j.ax, j.ay);
          this.particles.snap(pa.x, pa.y);
          this.sound.snap();
          this.state.addLog('💥 A rope snapped!');
        }
      }
      this.collapseCooldown = Math.max(0, this.collapseCooldown - dt);
      // win check
      if (!this.state.won && this.level.id !== 'sandbox') {
        const res = this.level.checkWin(this.state, this.world);
        if (res && res.won) {
          this.state.awardWin(res.stars, res.text);
          this.sound.win();
          this.updateHud();
        }
      }
      this.lastImpactPower = this.world.maxImpact;
    }
    this.renderer.draw(this.world, this.particles, this.state, this.level, {
      ghost: this.ghostState(),
      mouseIn: this.input.mouse.in,
    });
    if (this.demoMode) {
      // keep demo scenes lively: nudge the cart in bridge demo
      if (this.demoMode === 'bridge' && !this.state.won) {
        const cart = this.world.bodies.find(b => b.data && b.data.isCart);
        if (cart && cart.vx < 60 && cart.x < 1100) cart.vx = 160;
      }
    }
    requestAnimationFrame(tt => this.loop(tt));
  }
}
