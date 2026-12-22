# Vyra Arcade

Play at [vyshnav161.github.io/vyra-arcade](https://vyshnav161.github.io/vyra-arcade/). This repository is the arcade only; the portfolio is maintained separately.

| Game | What to play | Controls |
| --- | --- | --- |
| [Outrun Atlas](games/outrun-atlas/) | Native WebGL 3D, endless seeded road generation, highway traffic, timed rally and free drive, three cars and five regions. | WASD/arrows, Space or Shift for boost, P/Esc to pause; multitouch controls on phones. |
| [Apex After Dark](race/) | Race five rivals or set lap times across three neon circuits. | WASD / arrows, Space to boost, Esc or P to pause; on-screen controls on touch. |
| [Neon Breaker](games/neon-breaker/) | Bounce a ball through waves of neon bricks. | Keyboard or touch. |
| [Signal Shift](games/signal-shift/) | Slide, merge and build a 2048 tile. | Arrows, swipe or on-screen controls. |

Records are local to the browser. The original racer uses the same save key and origin, so previous medals, settings and best times still work from the new racer URL.

## Run locally

Serve the repository root with `python3 -m http.server 8000` and open http://localhost:8000/. The arcade is static: no installs, build step, backend or accounts.

Run `node --test tests/*.test.cjs` (Node 18+) for deterministic racer, rally and puzzle tests. `index.html` and `arcade.css` are the library; `race/` contains the original racer entry point, with its engine, renderer and styles at the root. New games have their own folders under `games/`.

GitHub Pages serves the root of the `main` branch. Keep relative links intact when adding games so the arcade works under the `/apex-after-dark/` project path.

Atlas route seeds can be reused by selecting the same mode and typing the seed, or by using `games/outrun-atlas/?seed=CODE`. The geometry is computed on demand from the seed and distance rather than read from a fixed track. Records are kept per mode in local storage.

Atlas uses native WebGL for its follow camera, cars, textured road and terrain. The landscape generator caches a moving window of cross-sections, with seeded props, cut slopes and guardrails. Two local WebP atlases provide the distant horizons and foliage. The Canvas compatibility view shares the terrain and collision model.

Hills affect acceleration. Snow, rain and rally gravel reduce traction and increase stopping distance. The six-speed automatic transmission drives the tachometer and engine sound. Try the seeds `CEDAR` for a mountain forest, `GOA` for coastal rain, `VYRA` for snow, `CANYON` for sunset and `EVEREST` for red rock.

### Redline Rivals

Race seven rivals on three point-to-point courses. Choose one of five riders and three bikes. Finish in the top three to unlock the next course. The browser saves your rider, bike, results and sound preference on this device.

| Action | Keyboard | Touch | Standard gamepad |
| --- | --- | --- | --- |
| Accelerate and brake | W / S or ↑ / ↓ | GAS / BRAKE | RT / LT |
| Steer | A / D or ← / → | ◀ / ▶ | Left stick |
| Strike left or right | Q / E (hold Shift to kick) | L HIT / R HIT | LB / RB |
| Punch, kick or backhand the nearest rival | Z / X / C | Side hit, KICK, BACK | X / Y / B |
| Pause | Esc | Pause | Menu |

Ride just behind another bike to pick up speed. Watch the rival portrait for incoming attacks. A kick takes longer to land but has extra reach. A backhand can catch someone you just passed. Hits connect when the arm or boot extends, so you can steer away or interrupt a wind-up. A knocked-down rider slides and remounts automatically.

Riders use an articulated Canvas renderer and original portraits. The game runs without external scripts or game data. Test with `node --test tests/redline-rivals.test.cjs`.
