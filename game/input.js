// Input — mouse and keyboard. Left click places the selected tool or grabs
// a body; dragging a grabbed body pulls it with a spring (strong, fair, and
// it cannot teleport through walls). Right-drag rotates the grabbed body.
// Keys 1–0 pick tools, R rotates the ghost, G flips gravity, W toggles wind,
// Space pauses, Ctrl+Z undoes, Del deletes the hovered body.

export class Input {
  constructor(canvas, game) {
    this.canvas = canvas;
    this.game = game;
    this.mouse = { x: 640, y: 300, down: false, rightDown: false, in: false };
    this.grabbed = null;
    this.grabOffset = { x: 0, y: 0 };
    this.rotating = false;
    this.lastRotateX = 0;
    this.bind();
  }
  toWorld(e) {
    const r = this.canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * (1280 / r.width),
      y: (e.clientY - r.top) * (720 / r.height),
    };
  }
  bind() {
    const c = this.canvas;
    c.addEventListener('contextmenu', e => e.preventDefault());
    c.addEventListener('mousemove', e => {
      const p = this.toWorld(e);
      this.mouse.x = p.x; this.mouse.y = p.y; this.mouse.in = true;
      if (this.rotating && this.grabbed) {
        const dx = p.x - this.grabbed.x;
        this.grabbed.angle += (p.x - this.lastRotateX) * 0.01;
        this.lastRotateX = p.x;
      }
    });
    c.addEventListener('mouseleave', () => { this.mouse.in = false; });
    c.addEventListener('mousedown', e => {
      this.game.sound.ensure();
      const p = this.toWorld(e);
      this.mouse.x = p.x; this.mouse.y = p.y;
      if (e.button === 2) {
        const b = this.game.world.bodyAt(p.x, p.y);
        if (b) { this.rotating = true; this.grabbed = b; this.lastRotateX = p.x; }
        this.mouse.rightDown = true;
        return;
      }
      if (e.button !== 0) return;
      this.mouse.down = true;
      this.game.clickAt(p.x, p.y);
    });
    window.addEventListener('mouseup', e => {
      if (e.button === 2) { this.rotating = false; this.mouse.rightDown = false; }
      if (e.button === 0) { this.mouse.down = false; this.game.releaseGrab(); }
      if (this.grabbed && !this.rotating) this.grabbed = null;
      if (!this.rotating) this.grabbed = null;
    });
    window.addEventListener('keydown', e => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      const k = e.key.toLowerCase();
      if (k === ' ') { e.preventDefault(); this.game.togglePause(); }
      else if (k === 'g' && !e.ctrlKey && !e.metaKey) { this.game.toggleGravity(); }
      else if (k === 'w') { this.game.toggleWind(); }
      else if (k === 'r') { this.game.rotateGhost(); }
      else if (k === 'z' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); this.game.undo(); }
      else if (k === 'delete' || k === 'backspace') { this.game.deleteHovered(); }
      else if (k === 'escape') { this.game.cancelLink(); }
      else if (k >= '1' && k <= '9') { this.game.selectToolByKey(k); }
      else if (k === '0') { this.game.selectToolByKey('0'); }
    });
  }
  // spring-pull the grabbed body toward the mouse each frame
  updateGrab(dt) {
    const g = this.game;
    if (!this.mouse.down || !g.grabBody) return;
    const b = g.grabBody;
    if (b.invMass === 0) return;
    const tx = this.mouse.x - this.grabOffset.x;
    const ty = this.mouse.y - this.grabOffset.y;
    const dx = tx - b.x, dy = ty - b.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 2) return;
    const force = Math.min(dist * 14, 900);
    b.vx += (dx / dist) * force * dt * 8;
    b.vy += (dy / dist) * force * dt * 8;
    b.angVel *= 0.9;
  }
}
