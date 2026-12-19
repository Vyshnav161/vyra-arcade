# Vyra Arcade

Play at [vyshnav161.github.io/apex-after-dark](https://vyshnav161.github.io/apex-after-dark/). This repository is the arcade only; the portfolio is maintained separately.

| Game | What to play | Controls |
| --- | --- | --- |
| [Apex After Dark](race/) | Race five rivals or set lap times across three neon circuits. | WASD / arrows, Space to boost, Esc or P to pause; on-screen controls on touch. |
| [Neon Breaker](games/neon-breaker/) | Bounce a ball through waves of neon bricks. | Keyboard or touch. |
| [Signal Shift](games/signal-shift/) | Slide, merge and build a 2048 tile. | Arrows, swipe or on-screen controls. |

Records are local to the browser. The original racer uses the same save key and origin, so previous medals, settings and best times still work from the new racer URL.

## Run locally

Serve the repository root with `python3 -m http.server 8000` and open http://localhost:8000/. The arcade is static: no installs, build step, backend or accounts.

Run `node --test tests/*.test.cjs` (Node 18+) for deterministic racer and puzzle tests. `index.html` and `arcade.css` are the library; `race/` contains the original racer entry point, with its engine, renderer and styles at the root. New games have their own folders under `games/`.

GitHub Pages serves the root of the `main` branch. Keep relative links intact when adding games so the arcade works under the `/apex-after-dark/` project path.
