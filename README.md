# Tinkerfall: Gravity Workshop

[![make.fun](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/rsronihasan5/physics-sandbox-game/rank.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/rsronihasan5/physics-sandbox-game/reward.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)

A 2D physics sandbox game built for the [make.fun best physics sandbox game bounty](https://make.fun/c/best-physics-sandbox-game-20261129-0300). Build structures from planks, beams, balls, wheels, crates, balloons and ropes — then watch them stand, wobble, and collapse. Flip gravity, summon wind, swing a wrecking ball, and beat three challenge levels.

## How to play

Serve `game/` with any static server and open `index.html` in desktop Chrome:

```sh
cd game && python3 -m http.server 8080
```

- **Click a tool, click the workshop** to place parts (snap-to-grid, R rotates the ghost)
- **Drag bodies** to move them; **right-drag** rotates
- **Rope / Pin** — click two bodies to tie or bolt them together
- **G** flips gravity, **W** toggles wind, **Space** pauses, **Ctrl+Z** undoes
- **Delete / Freeze** tools remove or pin bodies in mid-air

## The three challenges

1. **Bridge the Gap** — span the chasm with 8 planks so the cart rolls to the green flag.
2. **Topple the Tower** — knock the gold crate off its perch with 3 balls and a wrecking ball.
3. **Launch the Cargo** — build a catapult and fling the payload over the wall into the glowing zone.

Each level awards 1–3 stars based on how few parts you use. Free Play mode has no budget: build anything, break everything.

## What is inside

- A from-scratch 2D physics engine (`game/physics.js`): gravity, wind, impulse collisions for circles and oriented rectangles, pin and rope joints, friction and restitution — no libraries.
- Textured materials drawn in code (`game/render.js`): wood grain, steel, rope, balloons, clouds, hills and dust.
- Impact particles, screen shake, creaks and thuds via WebAudio (`game/particles.js`, `game/audio.js`).
- One-job source files: `physics.js`, `materials.js`, `tools.js`, `levels.js`, `state.js`, `render.js`, `particles.js`, `audio.js`, `input.js`, `demo.js`, `main.js`.

## License

MIT — see [LICENSE](LICENSE).
