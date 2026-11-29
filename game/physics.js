// Tinkerfall physics engine — original 2D rigid-body engine written for this game.
// Circles and oriented rectangles, impulse collisions, distance/pin joints (ropes),
// gravity, wind, friction and restitution. No libraries.

export function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }

let nextBodyId = 1;

export class Body {
  constructor(opts) {
    this.id = nextBodyId++;
    this.kind = opts.kind; // 'circle' | 'rect'
    this.x = opts.x; this.y = opts.y;
    this.vx = opts.vx || 0; this.vy = opts.vy || 0;
    this.angle = opts.angle || 0;
    this.angVel = opts.angVel || 0;
    this.r = opts.r || 0;               // circle radius
    this.w = opts.w || 0; this.h = opts.h || 0; // rect half-extents stored full
    this.material = opts.material || 'wood';
    this.frozen = !!opts.frozen;
    this.isStatic = !!opts.isStatic;
    this.isSensor = !!opts.isSensor;
    this.label = opts.label || '';
    this.data = opts.data || {};
    this.color = opts.color || null;
    this.sleepy = 0;
    const density = opts.density ?? 1;
    if (this.kind === 'circle') {
      this.mass = Math.PI * this.r * this.r * density;
      this.inertia = 0.5 * this.mass * this.r * this.r;
    } else {
      this.mass = this.w * this.h * density;
      this.inertia = (this.mass * (this.w * this.w + this.h * this.h)) / 12;
    }
    if (this.isStatic || this.frozen) { this.invMass = 0; this.invInertia = 0; }
    else { this.invMass = 1 / this.mass; this.invInertia = 1 / this.inertia; }
    this.restitution = opts.restitution ?? 0.2;
    this.friction = opts.friction ?? 0.5;
    this.gravityScale = opts.gravityScale ?? 1;
    this.maxSpeed = 1400;
  }
  get speed() { return Math.hypot(this.vx, this.vy); }
  worldPoint(lx, ly) {
    const c = Math.cos(this.angle), s = Math.sin(this.angle);
    return { x: this.x + lx * c - ly * s, y: this.y + lx * s + ly * c };
  }
  applyImpulse(ix, iy, px, py) {
    if (this.invMass === 0) return;
    this.vx += ix * this.invMass; this.vy += iy * this.invMass;
    const rx = px - this.x, ry = py - this.y;
    this.angVel += this.invInertia * (rx * iy - ry * ix);
  }
}

export class Joint {
  // type: 'pin' (fixed distance 0 between anchors) | 'rope' (max distance)
  constructor(a, b, ax, ay, bx, by, type, opts = {}) {
    this.a = a; this.b = b;
    this.ax = ax; this.ay = ay; this.bx = bx; this.by = by;
    this.type = type;
    const pa = a.worldPoint(ax, ay), pb = b.worldPoint(bx, by);
    this.rest = opts.rest ?? Math.hypot(pb.x - pa.x, pb.y - pa.y);
    this.stiffness = opts.stiffness ?? 1;
    this.breakForce = opts.breakForce ?? Infinity;
    this.broken = false;
    this.strain = 0;
  }
}

export class World {
  constructor() {
    this.bodies = [];
    this.joints = [];
    this.jointPairs = new Set(); // bodies joined by a joint never collide
    this.gravity = 900; // px/s^2 downward
    this.gravityDir = 1; // 1 down, -1 flipped
    this.wind = 0; // px/s^2 horizontal
    this.time = 0;
    this.impacts = []; // {x,y,power} filled each step for particles/sound
    this.maxImpact = 0;
  }
  addBody(b) { this.bodies.push(b); return b; }
  removeBody(b) {
    this.bodies = this.bodies.filter(x => x !== b);
    this.joints = this.joints.filter(j => j.a !== b && j.b !== b);
    this.rebuildJointPairs();
  }
  addJoint(j) { this.joints.push(j); this.jointPairs.add(this.pairKey(j.a, j.b)); return j; }
  pairKey(a, b) { return a.id < b.id ? `${a.id},${b.id}` : `${b.id},${a.id}`; }
  rebuildJointPairs() {
    this.jointPairs = new Set(this.joints.map(j => this.pairKey(j.a, j.b)));
  }
  clearDynamic() {
    this.bodies = this.bodies.filter(b => b.isStatic);
    this.joints = [];
    this.jointPairs = new Set();
  }
  rectCorners(b) {
    const c = Math.cos(b.angle), s = Math.sin(b.angle);
    const hw = b.w / 2, hh = b.h / 2;
    return [
      { x: b.x + (-hw * c - -hh * s), y: b.y + (-hw * s + -hh * c) },
      { x: b.x + (hw * c - -hh * s), y: b.y + (hw * s + -hh * c) },
      { x: b.x + (hw * c - hh * s), y: b.y + (hw * s + hh * c) },
      { x: b.x + (-hw * c - hh * s), y: b.y + (-hw * s + hh * c) },
    ];
  }
  step(dt) {
    const sub = 2;
    const h = dt / sub;
    for (let s = 0; s < sub; s++) this.substep(h);
    this.time += dt;
  }
  substep(h) {
    this.impacts.length = 0;
    this.maxImpact = 0;
    for (const b of this.bodies) {
      if (b.invMass === 0) continue;
      b.vy += this.gravity * this.gravityDir * b.gravityScale * h;
      b.vx += this.wind * h;
      // mild air drag so chaos settles
      b.vx *= (1 - 0.02 * h * 60 * 0.016);
      b.vy *= (1 - 0.005 * h * 60 * 0.016);
      b.angVel *= (1 - 0.05 * h * 60 * 0.016);
      const sp = Math.hypot(b.vx, b.vy);
      if (sp > b.maxSpeed) { b.vx *= b.maxSpeed / sp; b.vy *= b.maxSpeed / sp; }
      b.x += b.vx * h; b.y += b.vy * h;
      b.angle += b.angVel * h;
    }
    // collisions
    const bs = this.bodies;
    for (let i = 0; i < bs.length; i++) {
      for (let j = i + 1; j < bs.length; j++) {
        const A = bs[i], B = bs[j];
        if (A.invMass === 0 && B.invMass === 0) continue;
        if (A.isSensor || B.isSensor) continue;
        // bodies bolted or roped together do not collide with each other
        if (this.jointPairs.has(this.pairKey(A, B))) continue;
        this.collide(A, B);
      }
    }
    // joints, several relaxations for stiff ropes (impulse solver: the
    // impulse acts at the anchor point, so a pin also resists rotation)
    for (let k = 0; k < 6; k++) {
      for (const j of this.joints) {
        if (j.broken) continue;
        this.solveJoint(j, h);
      }
    }
    // settle: tiny velocities to zero so towers rest
    for (const b of this.bodies) {
      if (b.invMass === 0) continue;
      if (Math.abs(b.vx) < 1.5) b.vx = 0;
      if (Math.abs(b.vy) < 1.5) b.vy = 0;
      if (Math.abs(b.angVel) < 0.02) b.angVel = 0;
    }
  }
  collide(A, B) {
    if (A.kind === 'circle' && B.kind === 'circle') return this.circleCircle(A, B);
    if (A.kind === 'circle' && B.kind === 'rect') return this.circleRect(A, B);
    if (A.kind === 'rect' && B.kind === 'circle') return this.circleRect(B, A, true);
    return this.rectRect(A, B);
  }
  resolve(A, B, nx, ny, depth, px, py, impactSpeed) {
    const invSum = A.invMass + B.invMass;
    if (invSum === 0) return;
    // positional correction (split by inverse mass)
    const corr = Math.max(depth - 0.5, 0) * 0.8;
    A.x -= nx * corr * (A.invMass / invSum);
    A.y -= ny * corr * (A.invMass / invSum);
    B.x += nx * corr * (B.invMass / invSum);
    B.y += ny * corr * (B.invMass / invSum);
    // relative velocity at contact
    const rax = px - A.x, ray = py - A.y, rbx = px - B.x, rby = py - B.y;
    const avx = A.vx - A.angVel * ray, avy = A.vy + A.angVel * rax;
    const bvx = B.vx - B.angVel * rby, bvy = B.vy + B.angVel * rbx;
    const rvx = bvx - avx, rvy = bvy - avy;
    const vn = rvx * nx + rvy * ny;
    if (vn < 0) {
      const e = Math.min(A.restitution, B.restitution);
      const rnA = rax * ny - ray * nx, rnB = rbx * ny - rby * nx;
      const kn = invSum + A.invInertia * rnA * rnA + B.invInertia * rnB * rnB;
      const jn = -(1 + e) * vn / kn;
      const ix = jn * nx, iy = jn * ny;
      A.applyImpulse(-ix, -iy, px, py);
      B.applyImpulse(ix, iy, px, py);
      // friction
      const tx = -ny, ty = nx;
      const vt = rvx * tx + rvy * ty;
      const mu = Math.sqrt(A.friction * B.friction);
      const jt = clamp(-vt / kn, -mu * Math.abs(jn), mu * Math.abs(jn));
      A.applyImpulse(-jt * tx, -jt * ty, px, py);
      B.applyImpulse(jt * tx, jt * ty, px, py);
      const power = -vn;
      if (power > 60) {
        this.impacts.push({ x: px, y: py, power });
        if (power > this.maxImpact) this.maxImpact = power;
      }
    }
  }
  circleCircle(A, B) {
    const dx = B.x - A.x, dy = B.y - A.y;
    const d = Math.hypot(dx, dy), r = A.r + B.r;
    if (d >= r || d === 0) return;
    const nx = dx / d, ny = dy / d;
    const px = A.x + nx * A.r, py = A.y + ny * A.r;
    this.resolve(A, B, nx, ny, r - d, px, py);
  }
  circleRect(C, R, swapped = false) {
    // closest point on rect to circle centre, in rect local space
    const c = Math.cos(-R.angle), s = Math.sin(-R.angle);
    const dx = C.x - R.x, dy = C.y - R.y;
    const lx = dx * c - dy * s, ly = dx * s + dy * c;
    const hw = R.w / 2, hh = R.h / 2;
    const cx = clamp(lx, -hw, hw), cy = clamp(ly, -hh, hh);
    let nx, ny, depth, px, py;
    if (cx === lx && cy === ly) {
      // centre inside rect: push out along smallest penetration axis,
      // toward the nearest face.
      const pxd = hw - Math.abs(lx), pyd = hh - Math.abs(ly);
      if (pxd < pyd) { nx = lx >= 0 ? 1 : -1; ny = 0; depth = pxd + C.r; }
      else { nx = 0; ny = ly >= 0 ? 1 : -1; depth = pyd + C.r; }
      const wc = Math.cos(R.angle), ws = Math.sin(R.angle);
      const wnx = nx * wc - ny * ws, wny = nx * ws + ny * wc;
      nx = wnx; ny = wny;
      px = C.x; py = C.y;
    } else {
      const wc = Math.cos(R.angle), ws = Math.sin(R.angle);
      const wx = cx * wc - cy * ws + R.x, wy = cx * ws + cy * wc + R.y;
      let ddx = C.x - wx, ddy = C.y - wy;
      const d = Math.hypot(ddx, ddy);
      if (d >= C.r || d === 0) return;
      nx = ddx / d; ny = ddy / d; depth = C.r - d; px = wx; py = wy;
    }
    // NOTE: (nx,ny) here points from the rect toward the circle. resolve()
    // expects the normal from its first body toward its second, so the two
    // call sites below flip it to match.
    if (swapped) this.resolve(R, C, nx, ny, depth, px, py);
    else this.resolve(C, R, -nx, -ny, depth, px, py);
  }
  rectRect(A, B) {
    // SAT on the two local axes of each rect
    const axes = [];
    for (const b of [A, B]) {
      const c = Math.cos(b.angle), s = Math.sin(b.angle);
      axes.push({ x: c, y: s });
      axes.push({ x: -s, y: c });
    }
    const cA = this.rectCorners(A), cB = this.rectCorners(B);
    let minOverlap = Infinity, bestAxis = null;
    for (const ax of axes) {
      let minA = Infinity, maxA = -Infinity, minB = Infinity, maxB = -Infinity;
      for (const p of cA) { const v = p.x * ax.x + p.y * ax.y; minA = Math.min(minA, v); maxA = Math.max(maxA, v); }
      for (const p of cB) { const v = p.x * ax.x + p.y * ax.y; minB = Math.min(minB, v); maxB = Math.max(maxB, v); }
      const overlap = Math.min(maxA, maxB) - Math.max(minA, minB);
      if (overlap <= 0) return; // separated
      if (overlap < minOverlap) { minOverlap = overlap; bestAxis = ax; }
    }
    let nx = bestAxis.x, ny = bestAxis.y;
    if ((B.x - A.x) * nx + (B.y - A.y) * ny < 0) { nx = -nx; ny = -ny; }
    // contact point: average of the corners that actually penetrate the other
    // rect. (The average of ALL corners sits far off-centre and turns the
    // whole impulse into spin instead of stopping the fall.)
    const inside = (p, r) => {
      const c = Math.cos(-r.angle), s = Math.sin(-r.angle);
      const lx = (p.x - r.x) * c - (p.y - r.y) * s;
      const ly = (p.x - r.x) * s + (p.y - r.y) * c;
      return Math.abs(lx) <= r.w / 2 + 0.5 && Math.abs(ly) <= r.h / 2 + 0.5;
    };
    let px = 0, py = 0, n = 0;
    for (const p of cA) if (inside(p, B)) { px += p.x; py += p.y; n++; }
    for (const p of cB) if (inside(p, A)) { px += p.x; py += p.y; n++; }
    if (n === 0) { px = (A.x + B.x) / 2; py = (A.y + B.y) / 2; }
    else { px /= n; py /= n; }
    this.resolve(A, B, nx, ny, minOverlap, px, py);
  }
  solveJoint(j, h) {
    const pa = j.a.worldPoint(j.ax, j.ay), pb = j.b.worldPoint(j.bx, j.by);
    const dx = pb.x - pa.x, dy = pb.y - pa.y;
    const d = Math.hypot(dx, dy) || 0.0001;
    if (j.type === 'rope') {
      if (d <= j.rest) { j.strain = 0; return; }
      const nx = dx / d, ny = dy / d;
      j.strain = d - j.rest;
      if (j.breakForce !== Infinity && j.strain > j.breakForce) { j.broken = true; return; }
      this.solveJointAxis(j, nx, ny, d - j.rest, h);
    } else {
      // pin: hold both anchors together, solved axis by axis
      j.strain = d;
      if (j.breakForce !== Infinity && j.strain > j.breakForce) { j.broken = true; return; }
      this.solveJointAxis(j, 1, 0, dx, h);
      this.solveJointAxis(j, 0, 1, dy, h);
    }
  }
  solveJointAxis(j, nx, ny, err, h) {
    const a = j.a, b = j.b;
    const pa = a.worldPoint(j.ax, j.ay), pb = b.worldPoint(j.bx, j.by);
    const rax = pa.x - a.x, ray = pa.y - a.y, rbx = pb.x - b.x, rby = pb.y - b.y;
    const avx = a.vx - a.angVel * ray, avy = a.vy + a.angVel * rax;
    const bvx = b.vx - b.angVel * rby, bvy = b.vy + b.angVel * rbx;
    const vn = (bvx - avx) * nx + (bvy - avy) * ny;
    const rnA = rax * ny - ray * nx, rnB = rbx * ny - rby * nx;
    const k = a.invMass + b.invMass + a.invInertia * rnA * rnA + b.invInertia * rnB * rnB;
    if (k === 0) return;
    const beta = 0.2;
    // Baumgarte bias, clamped and shared across the solver's iterations:
    // an unbounded bias pumps velocity into the joint every iteration.
    const bias = clamp((beta / h) * err, -1200, 1200) / 6;
    const lambda = -(vn + bias) / k;
    const ix = lambda * nx, iy = lambda * ny;
    a.applyImpulse(-ix, -iy, pa.x, pa.y);
    b.applyImpulse(ix, iy, pb.x, pb.y);
  }
  // point query for mouse grabbing (static bodies included when asked,
  // so the pin/rope tools can bolt parts to the cliff or the ground)
  bodyAt(x, y, includeStatic = false) {
    for (let i = this.bodies.length - 1; i >= 0; i--) {
      const b = this.bodies[i];
      if (b.isSensor) continue;
      if (b.isStatic && !includeStatic) continue;
      if (b.kind === 'circle') {
        if (Math.hypot(x - b.x, y - b.y) <= b.r) return b;
      } else {
        const c = Math.cos(-b.angle), s = Math.sin(-b.angle);
        const lx = (x - b.x) * c - (y - b.y) * s;
        const ly = (x - b.x) * s + (y - b.y) * c;
        if (Math.abs(lx) <= b.w / 2 && Math.abs(ly) <= b.h / 2) return b;
      }
    }
    return null;
  }
}
