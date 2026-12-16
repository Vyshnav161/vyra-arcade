# Apex After Dark

A top-down arcade racer by Vyra Arcade. Three original night circuits, three car specs, five AI rivals in Grand Prix, and one-lap Time Trials with bronze, silver and gold targets. Earn a medal in either mode to unlock the next circuit. Settings, personal bests and unlocks are stored locally per browser; there is no account or online leaderboard.

## Play locally

Open `index.html` in a desktop browser, or serve the folder over HTTP (recommended for reliable local records):

```sh
python3 -m http.server 8000
```

Then visit http://localhost:8000/. No npm install, build command, server logic, APIs, CDNs or third-party assets are needed.

| Action | Keyboard | Touch |
| --- | --- | --- |
| Accelerate | W or Up | GAS |
| Brake | S or Down | BRAKE |
| Steer across track | A/D or Left/Right | Left/Right |
| Boost | Space while accelerating | ⚡ while holding GAS |
| Pause | Esc or P | Pause button |

The car follows the route; you choose the line. Brake before tight corners, collect glowing cells, and boost on straights. Use Settings to change assist, rival difficulty, sound, or car spec.

## Deploy to GitHub Pages

1. Extract the archive. Create a GitHub repository named `apex-after-dark` and upload the **contents** of the extracted folder to its root, including `index.html`. You can also add them via Git.
2. In the repository, open **Settings → Pages → Build and deployment**. Set **Source** to **Deploy from a branch**, then select **main** and **/(root)** and save.
3. Once the Pages deployment completes, choose **Visit site** in the Pages settings. The default URL is `https://YOUR-USERNAME.github.io/apex-after-dark/`.

Keep the relative asset paths unchanged if you host it in a subfolder. GitHub Free supports Pages for public repositories; check [GitHub’s publishing documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) for plan and repository eligibility.

## Source and tests

- `index.html`, `style.css`: menu, garage, race HUD and responsive controls.
- `engine.js`: sampled tracks, fixed-step physics, rivals, medal targets, and record handling.
- `game.js`: rendering, synthesized audio, keyboard/touch input, and local storage.
- `tests/engine.test.cjs`: deterministic course and gameplay checks; run `node --test tests/engine.test.cjs` (Node 18+).

Canvas artwork and racing audio are generated in code. The circuit names, cars, track layouts, and game assets are fictional.

