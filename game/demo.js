// Demo — scripted scenes for screenshots and for the "Watch a demo" button.
// Each demo builds a scene with the game's own tools, lets physics run, and
// triggers the money moment (a collapse, a crossing, a launch) on a timer.
// Screenshots use ?demo=cover|bridge|level|vehicle — no mouse needed.

import { Body, Joint } from './physics.js';
import { spawnToolBody } from './tools.js';
import { LEVELS, levelById, GROUND_Y } from './levels.js';

export const DEMOS = {
  // COVER: tower + wrecking ball mid-swing + bridge planks mid-collapse
  cover(game) {
    game.loadLevel('sandbox', true);
    const w = game.world;
    // tall plank tower on the right
    for (let i = 0; i < 5; i++) {
      const y = GROUND_Y - 25 - i * 52;
      spawnToolBody(w, { id: 'crate', kind: 'rect', w: 60, h: 50, material: 'crate' }, 980, y);
    }
    spawnToolBody(w, { id: 'bouncy', kind: 'circle', r: 24, material: 'bouncy' }, 980, GROUND_Y - 25 - 5 * 52);
    // a plank bridge mid-span on the left
    for (let i = 0; i < 4; i++) {
      spawnToolBody(w, { id: 'plank', kind: 'rect', w: 120, h: 18, material: 'wood' }, 300 + i * 105, 480 - i * 12, -0.12 * i);
    }
    spawnToolBody(w, { id: 'wheel', kind: 'circle', r: 28, material: 'wheel' }, 330, 430);
    spawnToolBody(w, { id: 'ballSteel', kind: 'circle', r: 26, material: 'ballSteel' }, 480, 380);
    // wrecking ball swinging in from the left (placed at rope's rest length)
    const ball = spawnToolBody(w, { id: 'wrecking', kind: 'wrecking' }, 150, 70);
    if (ball) { ball.x = 300; ball.y = 280; ball.vx = 300; ball.vy = 0; }
    // a balloon lifting a crate
    const bal = spawnToolBody(w, { id: 'balloon', kind: 'circle', r: 30, material: 'balloon' }, 700, 300);
    const cr = spawnToolBody(w, { id: 'crate', kind: 'rect', w: 56, h: 56, material: 'crate' }, 700, 380);
    if (bal && cr) w.addJoint(new Joint(bal, cr, 0, 28, 0, -28, 'rope', { rest: 60, breakForce: 700 }));
    game.state.addLog('Demo: workshop in full swing');
  },
  // BRIDGE: level 1 with a plank bridge built and the cart rolling across
  bridge(game) {
    game.loadLevel('bridge', true);
    const w = game.world;
    // three planks, each resting on TWO supports (cliff/pillar/cliff) so
    // nothing cantilevers: the deck is flat and the cart rolls straight over
    const planks = [];
    for (const x of [525, 640, 755]) {
      const p = spawnToolBody(w, { id: 'plank', kind: 'rect', w: 120, h: 18, material: 'wood' }, x, GROUND_Y - 14, 0);
      planks.push(p);
    }
    // pin each plank's right end to the next plank's left end
    for (let i = 0; i < planks.length - 1; i++) {
      w.addJoint(new Joint(planks[i], planks[i + 1], 55, 0, -55, 0, 'pin'));
    }
    // put the cart on the bridge, rolling right
    const cart = w.bodies.find(b => b.data && b.data.isCart);
    const wheels = w.bodies.filter(b => b.label === 'cart wheel');
    if (cart) { cart.x = 560; cart.y = 600; cart.vx = 150; cart.vy = 0; cart.angle = 0; cart.angVel = 0; }
    wheels.forEach((wh, i) => { wh.x = 530 + i * 60; wh.y = 614; wh.vx = 150; wh.vy = 0; });
    game.state.addLog('Demo: bridge built — cart rolling across');
  },
  // LEVEL: level 2 tower with the wrecking ball about to smash it
  level(game) {
    game.loadLevel('topple', true);
    const w = game.world;
    const ball = spawnToolBody(w, { id: 'wrecking', kind: 'wrecking' }, 620, 70);
    if (ball) { ball.x = 640; ball.y = 300; ball.vx = 560; ball.vy = 40; }
    spawnToolBody(w, { id: 'ballSteel', kind: 'circle', r: 26, material: 'ballSteel' }, 700, 200);
    game.state.addLog('Demo: wrecking ball incoming — topple the tower!');
  },
  // VEHICLE: a plank-and-wheel contraption rolling downhill with dust
  vehicle(game) {
    game.loadLevel('sandbox', true);
    const w = game.world;
    // chassis + 2 wheels, pinned together = a rolling cart
    const chassis = spawnToolBody(w, { id: 'beam', kind: 'rect', w: 150, h: 16, material: 'steel' }, 420, 480, -0.08);
    const w1 = spawnToolBody(w, { id: 'wheel', kind: 'circle', r: 28, material: 'wheel' }, 370, 520);
    const w2 = spawnToolBody(w, { id: 'wheel', kind: 'circle', r: 28, material: 'wheel' }, 470, 520);
    const mast = spawnToolBody(w, { id: 'plank', kind: 'rect', w: 120, h: 18, material: 'wood' }, 420, 420, 1.1);
    if (chassis && w1 && w2) {
      w.addJoint(new Joint(chassis, w1, -50, 8, 0, 0, 'pin'));
      w.addJoint(new Joint(chassis, w2, 50, 8, 0, 0, 'pin'));
      chassis.vx = 320; w1.vx = 320; w2.vx = 320;
      w1.angVel = 6; w2.angVel = 6;
    }
    if (mast && chassis) w.addJoint(new Joint(mast, chassis, 0, 55, 0, -8, 'pin'));
    // ramp of planks it just rolled down
    for (let i = 0; i < 3; i++) {
      spawnToolBody(w, { id: 'plank', kind: 'rect', w: 120, h: 18, material: 'wood' }, 220 + i * 70, 540 - i * 30, -0.35);
    }
    // crates it is about to smash through
    spawnToolBody(w, { id: 'crate', kind: 'rect', w: 56, h: 56, material: 'crate' }, 700, GROUND_Y - 28);
    spawnToolBody(w, { id: 'crate', kind: 'rect', w: 56, h: 56, material: 'crate' }, 760, GROUND_Y - 28);
    spawnToolBody(w, { id: 'crate', kind: 'rect', w: 56, h: 56, material: 'crate' }, 730, GROUND_Y - 84);
    game.state.addLog('Demo: cart rolling — brace for impact!');
  },
};

export function runDemo(game, name) {
  const fn = DEMOS[name];
  if (!fn) return false;
  fn(game);
  return true;
}
