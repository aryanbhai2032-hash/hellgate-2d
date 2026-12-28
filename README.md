# HELLGATE 2D

[![CI](https://github.com/aryanbhai2032-hash/hellgate-2d/actions/workflows/ci.yml/badge.svg)](https://github.com/aryanbhai2032-hash/hellgate-2d/actions/workflows/ci.yml)
[![Deploy GitHub Pages](https://github.com/aryanbhai2032-hash/hellgate-2d/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/aryanbhai2032-hash/hellgate-2d/actions/workflows/deploy-pages.yml)
[![CodeQL](https://github.com/aryanbhai2032-hash/hellgate-2d/actions/workflows/codeql.yml/badge.svg)](https://github.com/aryanbhai2032-hash/hellgate-2d/actions/workflows/codeql.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-amber.svg)](LICENSE)

A crisp, zero-dependency retro **Doom-style 2.5D raycaster shooter** built with vanilla HTML5 Canvas, procedural pixel-art textures, Web Audio SFX, and a fully automated GitHub repository pipeline.

> **Play live (auto-deploys via GitHub Pages once the repository is public or on GitHub Pro):** `https://aryanbhai2032-hash.github.io/hellgate-2d/`

## Features

- **Classic DDA Raycaster Engine** (`src/raycaster.js`) — textured 32×32 procedural walls, distance fog, side shading, and sliding blast doors.
- **3 Handcrafted Levels** (`src/levels.js`) — `E1M1: UAC Hangar`, `E1M2: Reactor Core`, and `E1M3: Hellgate Citadel` with locked yellow keycard doors and exit portals.
- **3 Weapons** — Pistol (`1`), Pump Combat Shotgun (`2`), and Plasma Repeater (`3`) with recoil, muzzle flashes, and dynamic lighting.
- **Enemies & Chain-Reaction Barrels** — Guards, fire-hurling Imps, floating Cacodemons, and explosive barrels.
- **Procedural Web Audio Synthesizer** (`src/audio.js`) — punchy retro sound effects with zero external audio files.
- **Classic Status Bar HUD** — ammo, health, armor, weapon slots, keycard indicator, live animated marine portrait, and toggleable tactical 2D radar (`Tab` / `M`).
- **Automated Verification** (`tests/game.test.js`) — Node.js unit tests checking sealed map perimeters, entity placement, BFS exit/keycard reachability, raycasting accuracy, movement, combat, armor absorption, barrel blasts, and texture buffers.

## Controls

| Action | Key / Input |
| --- | --- |
| Move / Strafe | `W` `A` `S` `D` or `↑` `↓` |
| Turn / Aim | `Mouse` (click to lock or drag) / `←` `→` / `Q` |
| Fire | `Left Click` / `Space` / `F` |
| Open Door / Exit | `E` |
| Switch Weapon | `1` / `2` / `3` or Mouse Wheel |
| Toggle Large Map | `Tab` or `M` |
| Pause / Resume | `P` or `Esc` |
| Restart Level | `R` |

## Local Development

Requires Node.js `>= 20` (no `npm install` needed — zero external dependencies).

```bash
npm run dev      # Start local server at http://127.0.0.1:4173
npm run lint     # Run syntax, static safety, JSON, and HTML asset checks
npm test         # Run Node built-in unit tests
npm run build    # Build production bundle into dist/
npm run verify   # Run lint + test + build
```

## Project Structure

```text
hellgate-2d/
├── index.html              # Game viewport, HUD status bar, and overlays
├── styles.css              # Retro industrial Doom styling + responsive layout
├── src/
│   ├── audio.js            # Procedural Web Audio API SFX engine
│   ├── engine.js           # Pure headless game simulation
│   ├── levels.js           # Tile types, weapons, enemies, and 3 maps
│   ├── main.js             # Input bindings, game loop, and HUD sync
│   ├── raycaster.js        # DDA raycaster + line-of-sight checks
│   ├── renderer.js         # Walls, Z-buffered sprites, weapons, minimap, face
│   └── textures.js         # Procedural 32x32 pixel-art wall/door textures
├── tests/
│   └── game.test.js        # Automated Node.js unit test suite
├── scripts/
│   ├── build.mjs           # Static dist/ bundler with build metadata
│   ├── lint.mjs            # Zero-dependency syntax/security/asset validator
│   └── serve.mjs           # Local static dev server
└── .github/                # Full GitHub Actions CI/CD & repo automation
```

## GitHub Automation

| Automation | File | Trigger |
| --- | --- | --- |
| CI Matrix (`Node 20 & 22`) | [`.github/workflows/ci.yml`](.github/workflows/ci.yml) | Push, PR, manual |
| GitHub Pages Auto-Deploy | [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml) | Push to `main`, manual |
| Automated Releases + SHA-256 | [`.github/workflows/release.yml`](.github/workflows/release.yml) | Tag `v*`, manual |
| CodeQL Security Scanning | [`.github/workflows/codeql.yml`](.github/workflows/codeql.yml) | Push, PR, weekly |
| PR Auto-Labeler | [`.github/workflows/auto-label.yml`](.github/workflows/auto-label.yml) | Pull requests |
| Dependabot Updates | [`.github/dependabot.yml`](.github/dependabot.yml) | Weekly schedule |
| Issue Forms & PR Template | `.github/ISSUE_TEMPLATE/`, `.github/pull_request_template.md` | New issues & PRs |

### Cutting a Release

```bash
git tag v1.0.0
git push origin v1.0.0
```

GitHub Actions automatically runs verification, builds `dist/`, packages `.tar.gz` and `.zip` archives with `SHA256SUMS.txt`, and publishes a GitHub Release with generated notes.

## License

[MIT](LICENSE)
