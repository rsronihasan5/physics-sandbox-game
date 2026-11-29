// Levels — the three challenges plus free-play sandbox. Each level defines
// its terrain (static bodies), its goal, its part budget, and how it is won.
// The world is 1280 x 720; the ground line is y = 660.

import { Body, Joint } from './physics.js';
import { materialProps } from './materials.js';

export const WORLD_W = 1280;
export const WORLD_H = 720;
export const GROUND_Y = 660;

export function groundBody(x, y, w, h) {
  const b = new Body({ kind: 'rect', x, y, w, h, isStatic: true, material: 'wood', friction: 0.8, restitution: 0.1 });
  b.label = 'ground';
  return b;
}

function makeBody(kind, x, y, opts) {
  const m = materialProps(opts.material || 'wood');
  return new Body({
    kind, x, y,
    r: opts.r, w: opts.w, h: opts.h, angle: opts.angle || 0,
    material: opts.material || 'wood',
    density: opts.density ?? m.density,
    restitution: opts.restitution ?? m.restitution,
    friction: opts.friction ?? m.friction,
    gravityScale: opts.gravityScale ?? 1,
    label: opts.label || '',
    data: opts.data || {},
  });
}

// Shared workshop floor with a workbench strip on the left.
function baseTerrain() {
  return [
    groundBody(WORLD_W / 2, GROUND_Y + 30, WORLD_W, 60),
    groundBody(-20, WORLD_H / 2, 40, WORLD_H),   // left wall
    groundBody(WORLD_W + 20, WORLD_H / 2, 40, WORLD_H), // right wall
  ];
}

export const LEVELS = [
  {
    id: 'sandbox',
    name: 'Free Play — Open Workshop',
    tagline: 'Build anything. Break everything. No budget, no timer.',
    goalText: 'Sandbox: build, swing, collapse. Press G to flip gravity, W for wind.',
    budget: null, // unlimited
    allowedTools: ['plank', 'beam', 'ballWood', 'ballSteel', 'bouncy', 'wheel', 'crate', 'balloon', 'rope', 'wrecking', 'pin'],
    terrain() { return baseTerrain(); },
    setup(world) {
      // a starter tower to knock over, so the room is never empty
      const tower = [];
      for (let i = 0; i < 4; i++) {
        tower.push(makeBody('rect', 900, GROUND_Y - 25 - i * 52, { w: 110, h: 50, material: 'crate', label: 'starter crate' }));
      }
      tower.push(makeBody('circle', 900, GROUND_Y - 25 - 4 * 52, { r: 24, material: 'bouncy', label: 'starter ball' }));
      for (const b of tower) world.addBody(b);
      return { tower };
    },
    checkWin() { return null; },
  },
  {
    id: 'bridge',
    name: 'Level 1 — Bridge the Gap',
    tagline: 'Span the chasm so the cart rolls across — rest planks on the rock pillar. 8 planks, no more.',
    goalText: 'Bridge the gap: pin planks to the steel anchor posts and get the cart to the green flag. Rest each plank on two supports so it cannot tip.',
    budget: { plank: 8 },
    allowedTools: ['plank', 'pin', 'rope'],
    terrain() {
      const t = baseTerrain();
      // chasm: floor split into two cliffs, 480..800 is open air, with a
      // rock pillar in the middle for the bridge to rest on
      t[0] = groundBody(240, GROUND_Y + 30, 480, 60);
      t.push(groundBody(1040, GROUND_Y + 30, 480, 60));
      t.push(groundBody(640, GROUND_Y + 40, 140, 80));
      // steel anchor brackets on the cliff faces, below the roadway —
      // pin your bridge to these; the cart rolls straight over them.
      const postL = groundBody(478, GROUND_Y + 40, 16, 60);
      postL.label = 'anchor post'; postL.material = 'steel';
      const postR = groundBody(802, GROUND_Y + 40, 16, 60);
      postR.label = 'anchor post'; postR.material = 'steel';
      t.push(postL, postR);
      return t;
    },
    setup(world) {
      const cart = makeBody('rect', 180, GROUND_Y - 30, { w: 90, h: 44, material: 'steel', label: 'cart' });
      cart.data.isCart = true;
      const w1 = makeBody('circle', 150, GROUND_Y - 16, { r: 16, material: 'wheel', label: 'cart wheel' });
      const w2 = makeBody('circle', 210, GROUND_Y - 16, { r: 16, material: 'wheel', label: 'cart wheel' });
      world.addBody(cart); world.addBody(w1); world.addBody(w2);
      world.addJoint(new Joint(cart, w1, -30, 14, 0, 0, 'pin'));
      world.addJoint(new Joint(cart, w2, 30, 14, 0, 0, 'pin'));
      const flag = makeBody('rect', 1150, GROUND_Y - 60, { w: 10, h: 120, material: 'wood', isSensor: false, label: 'flag pole' });
      flag.isStatic = true; flag.invMass = 0; flag.invInertia = 0;
      world.addBody(flag);
      const zone = new Body({ kind: 'rect', x: 1150, y: GROUND_Y - 60, w: 140, h: 130, isStatic: true, isSensor: true, label: 'goal zone' });
      world.addBody(zone);
      return { cart, zone };
    },
    checkWin(state, world) {
      const cart = world.bodies.find(b => b.data && b.data.isCart);
      if (!cart) return null;
      if (cart.x > 1080 && Math.abs(cart.y - (GROUND_Y - 30)) < 90) {
        return { won: true, stars: state.partsUsed <= 5 ? 3 : state.partsUsed <= 7 ? 2 : 1,
          text: 'The cart crossed! Bridge held.' };
      }
      return null;
    },
  },
  {
    id: 'topple',
    name: 'Level 2 — Topple the Tower',
    tagline: 'Knock the golden crate off its perch. 3 balls, one wrecking ball.',
    goalText: 'Topple the tower: knock the GOLD crate off the platform.',
    budget: { ballSteel: 2, bouncy: 1, wrecking: 1 },
    allowedTools: ['ballSteel', 'bouncy', 'wrecking', 'plank'],
    terrain() {
      const t = baseTerrain();
      // high platform on the right
      t.push(groundBody(1050, 480, 260, 24));
      t.push(groundBody(940, 570, 24, 200));
      return t;
    },
    setup(world) {
      const stack = [];
      const rows = [
        { y: 480 - 25, n: 3, w: 90 },
        { y: 480 - 77, n: 1, w: 90 },
        { y: 480 - 129, n: 1, w: 90 },
      ];
      for (const row of rows) {
        for (let i = 0; i < row.n; i++) {
          const x = 1050 + (i - (row.n - 1) / 2) * 94;
          stack.push(makeBody('rect', x, row.y, { w: row.w, h: 50, material: 'crate', label: 'tower crate' }));
        }
      }
      const gold = makeBody('rect', 1050, 480 - 181, { w: 84, h: 50, material: 'target', label: 'gold crate' });
      gold.data.isGold = true;
      stack.push(gold);
      for (const b of stack) world.addBody(b);
      // wrecking-ball crane anchor on the left
      const anchor = makeBody('rect', 300, 90, { w: 60, h: 18, material: 'steel', label: 'crane beam' });
      anchor.isStatic = true; anchor.invMass = 0; anchor.invInertia = 0;
      world.addBody(anchor);
      return { gold };
    },
    checkWin(state, world) {
      const gold = world.bodies.find(b => b.data && b.data.isGold);
      if (!gold) return null;
      // toppled = knocked off its perch (it started at y≈299, x≈1050)
      if (gold.y > 400 || gold.x < 960 || gold.x > 1140) {
        const used = state.partsUsed;
        return { won: true, stars: used <= 1 ? 3 : used <= 2 ? 2 : 1,
          text: 'The gold crate is down! Tower toppled.' };
      }
      return null;
    },
  },
  {
    id: 'launch',
    name: 'Level 3 — Launch the Cargo',
    tagline: 'Build a catapult, fling the payload into the glowing zone.',
    goalText: 'Launch the cargo: land the payload ball inside the glowing zone. Catapult, balloon, or flip gravity (G) and ride the wind (W).',
    budget: { plank: 4, ballSteel: 1, rope: 2, balloon: 1 },
    allowedTools: ['plank', 'ballSteel', 'rope', 'balloon', 'pin'],
    terrain() {
      const t = baseTerrain();
      // tall wall the payload must fly over
      t.push(groundBody(760, 600, 30, 140));
      return t;
    },
    setup(world) {
      // fulcrum block for the catapult arm
      const fulcrum = makeBody('rect', 420, GROUND_Y - 40, { w: 70, h: 80, material: 'steel', label: 'fulcrum' });
      world.addBody(fulcrum);
      // payload ball resting on the left (light wood, so it flies far)
      const payload = makeBody('circle', 200, GROUND_Y - 26, { r: 26, material: 'ballWood', density: 0.4, label: 'payload' });
      payload.data.isPayload = true;
      world.addBody(payload);
      // glowing target zone past the wall
      const zone = new Body({ kind: 'rect', x: 1100, y: GROUND_Y - 40, w: 300, h: 90, isStatic: true, isSensor: true, label: 'goal zone' });
      world.addBody(zone);
      return { payload, zone };
    },
    checkWin(state, world) {
      const p = world.bodies.find(b => b.data && b.data.isPayload);
      if (!p) return null;
      // delivered = it flew over the wall and into the zone (any speed — it landed there)
      if (p.x > 950 && p.x < 1250 && p.y > GROUND_Y - 100) {
        return { won: true, stars: state.partsUsed <= 3 ? 3 : state.partsUsed <= 5 ? 2 : 1,
          text: 'Payload delivered! Right in the zone.' };
      }
      return null;
    },
  },
];

export function levelById(id) {
  return LEVELS.find(l => l.id === id) || LEVELS[0];
}
