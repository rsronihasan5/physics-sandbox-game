// Materials — the stuff Tinkerfall is built from. Each material sets the
// physics feel (density, bounciness, grip) and the look (base colours).

export const MATERIALS = {
  wood: {
    label: 'Wood plank', density: 0.9, restitution: 0.15, friction: 0.55,
    fill: '#b07a3e', edge: '#7d5426', grain: '#8f622f', light: '#d29a58',
  },
  steel: {
    label: 'Steel beam', density: 2.4, restitution: 0.1, friction: 0.35,
    fill: '#8d99a8', edge: '#5b6673', grain: '#6e7a88', light: '#b9c4d0',
  },
  bouncy: {
    label: 'Bouncy ball', density: 0.7, restitution: 0.85, friction: 0.4,
    fill: '#e84a6f', edge: '#a92c4b', grain: '#c73a5e', light: '#ff7d9c',
  },
  ballWood: {
    label: 'Wood ball', density: 1.0, restitution: 0.25, friction: 0.6,
    fill: '#c08a4a', edge: '#7d5426', grain: '#96682f', light: '#ddb077',
  },
  ballSteel: {
    label: 'Steel ball', density: 2.6, restitution: 0.3, friction: 0.3,
    fill: '#9aa7b5', edge: '#5b6673', grain: '#77828f', light: '#ccd6e0',
  },
  crate: {
    label: 'Crate', density: 0.8, restitution: 0.1, friction: 0.7,
    fill: '#c99a52', edge: '#8a6a33', grain: '#a87c3c', light: '#e0b878',
  },
  balloon: {
    label: 'Balloon', density: 0.05, restitution: 0.4, friction: 0.2,
    fill: '#ff5d5d', edge: '#c22f2f', grain: '#e04848', light: '#ff9a9a',
  },
  wheel: {
    label: 'Wheel', density: 1.2, restitution: 0.3, friction: 0.9,
    fill: '#3d4a5c', edge: '#232c38', grain: '#2c3746', light: '#5d6f85',
  },
  target: {
    label: 'Target crate', density: 0.8, restitution: 0.1, friction: 0.7,
    fill: '#e8b64c', edge: '#9a7420', grain: '#c99a2e', light: '#ffd97a',
  },
};

export function materialProps(name) {
  return MATERIALS[name] || MATERIALS.wood;
}
