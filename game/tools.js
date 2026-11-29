// Tools — the build toolbar. Each tool knows its icon, its cost against the
// level budget, and how to spawn its part into the world. Drag moves bodies,
// right-drag (or R) rotates, Delete removes, Freeze pins a body in place.

import { Body, Joint } from './physics.js';
import { materialProps } from './materials.js';

export const TOOLS = [
  { id: 'plank', name: 'Wood Plank', icon: '▬', kind: 'rect', w: 120, h: 18, material: 'wood', key: '1', desc: 'Light beam — bridges, towers, levers' },
  { id: 'beam', name: 'Steel Beam', icon: '▬', kind: 'rect', w: 150, h: 16, material: 'steel', key: '2', desc: 'Heavy, stiff — holds big loads' },
  { id: 'ballWood', name: 'Wood Ball', icon: '●', kind: 'circle', r: 26, material: 'ballWood', key: '3', desc: 'Rolls, knocks, stacks' },
  { id: 'ballSteel', name: 'Steel Ball', icon: '●', kind: 'circle', r: 26, material: 'ballSteel', key: '4', desc: 'Heavy hitter — smashes towers' },
  { id: 'bouncy', name: 'Bouncy Ball', icon: '●', kind: 'circle', r: 24, material: 'bouncy', key: '5', desc: 'Super bouncy — chaos guaranteed' },
  { id: 'wheel', name: 'Wheel', icon: '◉', kind: 'circle', r: 28, material: 'wheel', key: '6', desc: 'High grip — build carts and cars' },
  { id: 'crate', name: 'Crate', icon: '▣', kind: 'rect', w: 56, h: 56, material: 'crate', key: '7', desc: 'Stackable block' },
  { id: 'balloon', name: 'Balloon', icon: '🎈', kind: 'circle', r: 30, material: 'balloon', key: '8', desc: 'Floats up — lift loads with rope' },
  { id: 'rope', name: 'Rope', icon: '〰', kind: 'rope', key: '9', desc: 'Click two bodies to tie them' },
  { id: 'wrecking', name: 'Wrecking Ball', icon: '⛓', kind: 'wrecking', key: '0', desc: 'Ball on a chain from above — swing it!' },
  { id: 'pin', name: 'Pin Joint', icon: '✚', kind: 'pin', key: 'P', desc: 'Click two bodies to bolt them together' },
  { id: 'grab', name: 'Grab / Move', icon: '✋', kind: 'grab', key: 'G', desc: 'Drag any body; right-drag rotates' },
  { id: 'delete', name: 'Delete', icon: '✕', kind: 'delete', key: 'X', desc: 'Click a body to remove it' },
  { id: 'freeze', name: 'Freeze', icon: '❄', kind: 'freeze', key: 'F', desc: 'Click a body to pin it in mid-air' },
];

export function toolById(id) {
  return TOOLS.find(t => t.id === id) || TOOLS[0];
}

export function spawnToolBody(world, tool, x, y, angle = 0) {
  const m = materialProps(tool.material || 'wood');
  if (tool.kind === 'circle') {
    const b = new Body({
      kind: 'circle', x, y, r: tool.r, angle,
      material: tool.material, density: m.density,
      restitution: m.restitution, friction: m.friction,
      gravityScale: tool.id === 'balloon' ? -0.55 : 1,
      label: tool.name,
    });
    world.addBody(b);
    return b;
  }
  if (tool.kind === 'rect') {
    const b = new Body({
      kind: 'rect', x, y, w: tool.w, h: tool.h, angle,
      material: tool.material, density: m.density,
      restitution: m.restitution, friction: m.friction,
      label: tool.name,
    });
    world.addBody(b);
    return b;
  }
  if (tool.kind === 'wrecking') {
    // anchor point high up + heavy ball on a rope joint
    const anchor = new Body({ kind: 'circle', x, y: 70, r: 6, isStatic: true, label: 'wrecking anchor' });
    world.addBody(anchor);
    const ball = new Body({
      kind: 'circle', x: x + 40, y: 300, r: 42, material: 'ballSteel',
      density: 2.2, restitution: 0.2, friction: 0.35, label: 'Wrecking ball',
    });
    world.addBody(ball);
    const rope = new Joint(anchor, ball, 0, 0, 0, 0, 'rope', { rest: 260, breakForce: 900 });
    world.addJoint(rope);
    ball.vx = 260; // give it a swing
    return ball;
  }
  return null;
}

// Rope/pin linking: click body A then body B.
export class LinkTool {
  constructor() { this.first = null; this.type = 'rope'; }
  start(type) { this.type = type; this.first = null; }
  click(world, body, x, y) {
    if (!body) { this.first = null; return null; }
    if (!this.first) {
      this.first = { body, x, y };
      return { picked: body };
    }
    const a = this.first.body, b = body;
    if (a === b) { this.first = null; return null; }
    const pa = a.worldPoint(0, 0), pb = b.worldPoint(0, 0);
    const rest = Math.hypot(pb.x - pa.x, pb.y - pa.y);
    const joint = new Joint(a, b, 0, 0, 0, 0, this.type,
      this.type === 'rope' ? { rest, breakForce: 700 } : { rest: 0 });
    world.addJoint(joint);
    this.first = null;
    return { joint };
  }
}
