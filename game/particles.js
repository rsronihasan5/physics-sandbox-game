// Particles — dust puffs on hard landings, impact bursts, splinters when a
// joint snaps, and drifting motes that keep the workshop air alive.

export class Particles {
  constructor() {
    this.list = [];
    this.motes = [];
    for (let i = 0; i < 40; i++) {
      this.motes.push({
        x: Math.random() * 1280, y: Math.random() * 560,
        r: 1 + Math.random() * 2, s: 4 + Math.random() * 10,
        o: 0.05 + Math.random() * 0.12,
      });
    }
  }
  burst(x, y, power, color) {
    const n = Math.min(4 + Math.floor(power / 90), 26);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 40 + Math.random() * Math.min(power, 500);
      this.list.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
        life: 0.5 + Math.random() * 0.5, age: 0,
        size: 2 + Math.random() * 4, color: color || '#c9b18a',
        kind: 'chip',
      });
    }
  }
  dust(x, y, power) {
    const n = Math.min(3 + Math.floor(power / 120), 14);
    for (let i = 0; i < n; i++) {
      this.list.push({
        x: x + (Math.random() - 0.5) * 30, y: y - Math.random() * 4,
        vx: (Math.random() - 0.5) * 60, vy: -20 - Math.random() * 50,
        life: 0.7 + Math.random() * 0.5, age: 0,
        size: 5 + Math.random() * 9, color: '#d8c9a8', kind: 'dust',
      });
    }
  }
  snap(x, y) {
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * Math.PI * 2;
      this.list.push({
        x, y, vx: Math.cos(a) * 160, vy: Math.sin(a) * 160,
        life: 0.4, age: 0, size: 2 + Math.random() * 3,
        color: '#8a5a2a', kind: 'chip',
      });
    }
  }
  update(dt) {
    for (const p of this.list) {
      p.age += dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vy += (p.kind === 'dust' ? -30 : 500) * dt;
      p.vx *= 0.98;
    }
    this.list = this.list.filter(p => p.age < p.life);
    for (const m of this.motes) {
      m.x += m.s * dt;
      if (m.x > 1290) { m.x = -10; m.y = Math.random() * 560; }
    }
  }
  draw(ctx) {
    for (const m of this.motes) {
      ctx.globalAlpha = m.o;
      ctx.fillStyle = '#fff8e0';
      ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const p of this.list) {
      const t = 1 - p.age / p.life;
      if (p.kind === 'dust') {
        ctx.globalAlpha = t * 0.45;
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1 + p.age), 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.globalAlpha = t;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size * 0.6);
      }
    }
    ctx.globalAlpha = 1;
  }
}
