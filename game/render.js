// Render — draws the whole workshop on canvas: sky gradient, sun, drifting
// clouds, hills, textured wood/steel/rope materials, joints, ghost previews,
// impact shake, and the goal zone glow. All art is code — no image files.

import { materialProps } from './materials.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.shake = 0;
    this.clouds = [
      { x: 120, y: 90, s: 1.2, v: 6 }, { x: 520, y: 60, s: 0.9, v: 9 },
      { x: 900, y: 120, s: 1.4, v: 5 }, { x: 1150, y: 70, s: 0.8, v: 8 },
    ];
    this.time = 0;
  }
  addShake(amount) { this.shake = Math.min(14, this.shake + amount); }

  draw(world, particles, state, level, ui) {
    const ctx = this.ctx;
    const W = 1280, H = 720;
    this.time += 1 / 60;
    ctx.save();
    if (this.shake > 0.3) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
      this.shake *= 0.88;
    }
    this.drawSky(ctx, W, H, state.gravityFlipped);
    this.drawClouds(ctx);
    this.drawHills(ctx, W, H);
    this.drawGoalZones(ctx, world);
    this.drawGround(ctx, world, W, H);
    this.drawJoints(ctx, world);
    for (const b of world.bodies) this.drawBody(ctx, b);
    particles.draw(ctx);
    this.drawGhost(ctx, ui);
    ctx.restore();
    this.drawVignette(ctx, W, H);
  }

  drawSky(ctx, W, H, flipped) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    if (!flipped) {
      g.addColorStop(0, '#7ec3ee'); g.addColorStop(0.55, '#bfe3f7'); g.addColorStop(1, '#fdeec9');
    } else {
      g.addColorStop(0, '#2b3a67'); g.addColorStop(0.6, '#5a6ea6'); g.addColorStop(1, '#e8b64c');
    }
    ctx.fillStyle = g;
    ctx.fillRect(-20, -20, W + 40, H + 40);
    // sun
    ctx.fillStyle = flipped ? '#ffdf8a' : '#fff3b0';
    ctx.beginPath(); ctx.arc(1120, 90, 44, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,243,176,0.35)';
    ctx.beginPath(); ctx.arc(1120, 90, 62, 0, Math.PI * 2); ctx.fill();
  }

  drawClouds(ctx) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const c of this.clouds) {
      c.x += c.v * 0.016;
      if (c.x > 1360) c.x = -140;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, 52 * c.s, 20 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(c.x + 34 * c.s, c.y + 6, 36 * c.s, 16 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(c.x - 36 * c.s, c.y + 7, 32 * c.s, 14 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawHills(ctx, W, H) {
    ctx.fillStyle = '#8fbf7f';
    ctx.beginPath();
    ctx.moveTo(0, 660);
    ctx.quadraticCurveTo(200, 560, 420, 650);
    ctx.quadraticCurveTo(640, 730, 860, 640);
    ctx.quadraticCurveTo(1080, 560, 1280, 655);
    ctx.lineTo(1280, 720); ctx.lineTo(0, 720); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7aab6c';
    ctx.beginPath();
    ctx.moveTo(0, 660);
    ctx.quadraticCurveTo(320, 600, 640, 652);
    ctx.quadraticCurveTo(980, 700, 1280, 640);
    ctx.lineTo(1280, 720); ctx.lineTo(0, 720); ctx.closePath(); ctx.fill();
  }

  drawGround(ctx, world, W, H) {
    for (const b of world.bodies) {
      if (!b.isStatic || b.label === 'ground') {
        if (b.isStatic && b.label === 'ground') {
          ctx.save();
          ctx.translate(b.x, b.y);
          ctx.fillStyle = '#6b4a26';
          ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
          ctx.fillStyle = '#7d9c5a';
          ctx.fillRect(-b.w / 2, -b.h / 2, b.w, 12);
          ctx.fillStyle = 'rgba(0,0,0,0.15)';
          for (let x = -b.w / 2 + 20; x < b.w / 2; x += 46) {
            ctx.fillRect(x, -b.h / 2 + 18, 3, b.h - 22);
          }
          ctx.restore();
        }
      }
    }
  }

  drawGoalZones(ctx, world) {
    for (const b of world.bodies) {
      if (!b.isSensor || b.label !== 'goal zone') continue;
      const pulse = 0.25 + 0.12 * Math.sin(this.time * 3);
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.fillStyle = '#37d67a';
      ctx.fillRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h);
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = '#1d9e52';
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 8]);
      ctx.strokeRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h);
      ctx.setLineDash([]);
      ctx.fillStyle = '#0d6b33';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('★ GOAL ★', b.x, b.y - b.h / 2 - 10);
      ctx.restore();
    }
  }

  drawJoints(ctx, world) {
    for (const j of world.joints) {
      if (j.broken) continue;
      const pa = j.a.worldPoint(j.ax, j.ay), pb = j.b.worldPoint(j.bx, j.by);
      if (j.type === 'rope') {
        ctx.strokeStyle = j.strain > 40 ? '#c0392b' : '#a67c52';
        ctx.lineWidth = j.strain > 40 ? 4 : 3;
        ctx.beginPath();
        // slight sag for slack ropes
        const midX = (pa.x + pb.x) / 2, midY = (pa.y + pb.y) / 2 + 8;
        ctx.moveTo(pa.x, pa.y); ctx.quadraticCurveTo(midX, midY, pb.x, pb.y); ctx.stroke();
      } else {
        ctx.fillStyle = '#2f3a46';
        ctx.beginPath(); ctx.arc(pa.x, pa.y, 6, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(pb.x, pb.y, 6, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#2f3a46'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
      }
    }
  }

  drawBody(ctx, b) {
    const m = materialProps(b.material);
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);
    if (b.kind === 'circle') {
      this.drawBall(ctx, b, m);
    } else {
      this.drawBox(ctx, b, m);
    }
    ctx.restore();
    // frozen marker
    if (b.frozen) {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.fillStyle = 'rgba(120,200,255,0.9)';
      ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('❄', 0, -Math.max(b.r || 0, (b.h || 0) / 2) - 8);
      ctx.restore();
    }
  }

  drawBall(ctx, b, m) {
    const r = b.r;
    const g = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.1, 0, 0, r);
    g.addColorStop(0, m.light); g.addColorStop(0.6, m.fill); g.addColorStop(1, m.edge);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = m.edge; ctx.lineWidth = 2.5; ctx.stroke();
    if (b.material === 'wheel') {
      ctx.fillStyle = '#d7dee6';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#232c38'; ctx.lineWidth = 3;
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9);
        ctx.stroke();
      }
    } else if (b.material === 'balloon') {
      // knot + string
      ctx.fillStyle = m.edge;
      ctx.beginPath(); ctx.moveTo(-6, r - 2); ctx.lineTo(6, r - 2); ctx.lineTo(0, r + 9); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#8a6a33'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(0, r + 9); ctx.quadraticCurveTo(8, r + 30, 0, r + 48); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath(); ctx.ellipse(-r * 0.35, -r * 0.45, r * 0.28, r * 0.18, -0.6, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.7, Math.PI * 0.9, Math.PI * 1.6); ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath(); ctx.arc(r * 0.3, r * 0.3, 3, 0, Math.PI * 2); ctx.fill();
    }
    if (b.label === 'Wrecking ball') {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('💥', 0, 5);
    }
  }

  drawBox(ctx, b, m) {
    const w = b.w, h = b.h;
    const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    g.addColorStop(0, m.light); g.addColorStop(0.5, m.fill); g.addColorStop(1, m.edge);
    ctx.fillStyle = g;
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.strokeStyle = m.edge; ctx.lineWidth = 2.5;
    ctx.strokeRect(-w / 2, -h / 2, w, h);
    if (b.material === 'wood' || b.material === 'ballWood') {
      ctx.strokeStyle = m.grain; ctx.lineWidth = 1.5;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(-w / 2 + 6, i * h / 4);
        ctx.bezierCurveTo(-w / 4, i * h / 4 + 3, w / 4, i * h / 4 - 3, w / 2 - 6, i * h / 4);
        ctx.stroke();
      }
      // end bolts
      ctx.fillStyle = m.edge;
      ctx.beginPath(); ctx.arc(-w / 2 + 8, 0, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(w / 2 - 8, 0, 3, 0, Math.PI * 2); ctx.fill();
    } else if (b.material === 'steel') {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(-w / 2 + 4, -h / 2 + 3, w - 8, 3);
      ctx.fillStyle = m.edge;
      for (let x = -w / 2 + 12; x < w / 2 - 6; x += 26) {
        ctx.beginPath(); ctx.arc(x, 0, 2.5, 0, Math.PI * 2); ctx.fill();
      }
    } else if (b.material === 'crate' || b.material === 'target') {
      ctx.strokeStyle = m.edge; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-w / 2, -h / 2); ctx.lineTo(w / 2, h / 2);
      ctx.moveTo(w / 2, -h / 2); ctx.lineTo(-w / 2, h / 2);
      ctx.stroke();
      if (b.material === 'target') {
        ctx.fillStyle = '#7a4d00';
        ctx.font = 'bold 22px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('★ GOLD ★', 0, 8);
      }
    }
    if (b.data && b.data.isCart) {
      ctx.fillStyle = '#1d3a5f';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('CART', 0, 5);
    }
  }

  drawGhost(ctx, ui) {
    if (!ui || !ui.ghost || !ui.mouseIn) return;
    const { x, y, angle, tool, ok } = ui.ghost;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle || 0);
    ctx.globalAlpha = ok ? 0.55 : 0.3;
    ctx.fillStyle = ok ? '#37d67a' : '#e84a4a';
    if (tool.kind === 'circle') {
      ctx.beginPath(); ctx.arc(0, 0, tool.r || 26, 0, Math.PI * 2); ctx.fill();
    } else if (tool.kind === 'rect') {
      ctx.fillRect(-(tool.w || 120) / 2, -(tool.h || 18) / 2, tool.w || 120, tool.h || 18);
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = ok ? '#1d9e52' : '#c22f2f';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    if (tool.kind === 'circle') { ctx.beginPath(); ctx.arc(0, 0, tool.r || 26, 0, Math.PI * 2); ctx.stroke(); }
    else { ctx.strokeRect(-(tool.w || 120) / 2, -(tool.h || 18) / 2, tool.w || 120, tool.h || 18); }
    ctx.setLineDash([]);
    ctx.restore();
    // snap grid dots
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    for (let gx = Math.floor((x - 60) / 20) * 20; gx < x + 60; gx += 20) {
      for (let gy = Math.floor((y - 60) / 20) * 20; gy < y + 60; gy += 20) {
        ctx.fillRect(gx - 1, gy - 1, 2, 2);
      }
    }
  }

  drawVignette(ctx, W, H) {
    const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.55, W / 2, H / 2, H * 0.95);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(20,30,50,0.18)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
}
