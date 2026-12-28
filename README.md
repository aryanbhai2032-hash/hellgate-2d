# HELLGATE 2D

[![CI](https://github.com/aryanbhai2032-hash/hellgate-2d/actions/workflows/ci.yml/badge.svg)](https://github.com/aryanbhai2032-hash/hellgate-2d/actions/workflows/ci.yml)
[![Release](https://github.com/aryanbhai2032-hash/hellgate-2d/actions/workflows/release.yml/badge.svg)](https://github.com/aryanbhai2032-hash/hellgate-2d/releases)
[![CodeQL](https://github.com/aryanbhai2032-hash/hellgate-2d/actions/workflows/codeql.yml/badge.svg)](https://github.com/aryanbhai2032-hash/hellgate-2d/actions/workflows/codeql.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-amber.svg)](LICENSE)

A crisp, zero-dependency retro **Doom-style 2.5D raycaster shooter** playable on **Windows (`.exe`)**, **Android (`.apk`)**, and **Web** — with procedural pixel-art textures, Web Audio SFX, multi-touch mobile controls, and a fully automated GitHub repository pipeline.

## Downloads

Download directly from the [**`downloads/` folder**](downloads/) in this repository **or** from [**GitHub Releases (`v1.0.0`)**](https://github.com/aryanbhai2032-hash/hellgate-2d/releases/latest):

| Platform | Direct Repo File | Release Asset | Notes |
| --- | --- | --- | --- |
| **Windows (x64)** | [`downloads/HELLGATE-2D-v1.0.0-windows-x64.exe`](downloads/HELLGATE-2D-v1.0.0-windows-x64.exe) | [`.exe` (~80.2 MB)](https://github.com/aryanbhai2032-hash/hellgate-2d/releases/download/v1.0.0/HELLGATE-2D-v1.0.0-windows-x64.exe) | Portable standalone executable — double-click and play (`F11` toggles fullscreen) |
| **Android (7.0+)** | [`downloads/HELLGATE-2D-v1.0.0-android.apk`](downloads/HELLGATE-2D-v1.0.0-android.apk) | [`.apk` (~44.9 KB)](https://github.com/aryanbhai2032-hash/hellgate-2d/releases/download/v1.0.0/HELLGATE-2D-v1.0.0-android.apk) | Signed landscape APK with multi-touch aiming, D-pad, strafe, MAP, USE, and FIRE controls |
| **Offline Web** | [`downloads/HELLGATE-2D-v1.0.0-standalone.html`](downloads/HELLGATE-2D-v1.0.0-standalone.html) | [`.html` (~90.2 KB)](https://github.com/aryanbhai2032-hash/hellgate-2d/releases/download/v1.0.0/HELLGATE-2D-v1.0.0-standalone.html) | Single-file HTML game — works offline in any browser |
| **Web Archive** | [`downloads/HELLGATE-2D-v1.0.0-web.zip`](downloads/HELLGATE-2D-v1.0.0-web.zip) | [`.zip`](https://github.com/aryanbhai2032-hash/hellgate-2d/releases/download/v1.0.0/HELLGATE-2D-v1.0.0-web.zip) / [`.tar.gz`](https://github.com/aryanbhai2032-hash/hellgate-2d/releases/download/v1.0.0/HELLGATE-2D-v1.0.0-web.tar.gz) | Static site bundle for hosting anywhere |
| **Checksums** | [`downloads/SHA256SUMS.txt`](downloads/SHA256SUMS.txt) | [`SHA256SUMS.txt`](https://github.com/aryanbhai2032-hash/hellgate-2d/releases/download/v1.0.0/SHA256SUMS.txt) | SHA-256 verification hashes |

> **Web live preview (auto-deploys via GitHub Pages once the repo is public or on GitHub Pro):** `https://aryanbhai2032-hash.github.io/hellgate-2d/`

## Features

- **Classic DDA Raycaster Engine** (`src/raycaster.js`) — textured 32×32 procedural walls, distance fog, side shading, and sliding blast doors.
- **3 Handcrafted Levels** (`src/levels.js`) — `E1M1: UAC Hangar`, `E1M2: Reactor Core`, and `E1M3: Hellgate Citadel` with locked yellow keycard doors and exit portals.
- **3 Weapons** — Pistol (`1`), Pump Combat Shotgun (`2`), and Plasma Repeater (`3`) with recoil, muzzle flashes, and dynamic lighting.
- **Enemies & Chain-Reaction Barrels** — Guards, fire-hurling Imps, floating Cacodemons, and explosive barrels.
- **Procedural Web Audio Synthesizer** (`src/audio.js`) — punchy retro sound effects with zero external audio files.
- **Cross-Platform Ready** — fullscreen landscape Android WebView shell (`android/`), portable Windows Electron wrapper (`desktop/`), and single-file offline web bundler (`scripts/build.mjs`).
- **Classic Status Bar HUD** — ammo, health, armor, weapon slots, keycard indicator, live animated marine portrait, and toggleable tactical 2D radar (`Tab` / `M` / `MAP` button).
- **Automated Verification** (`tests/game.test.js`) — Node.js unit tests checking sealed map perimeters, entity placement, BFS exit/keycard reachability, raycasting accuracy, movement, combat, armor absorption, barrel blasts, and texture buffers.

## Controls

### Desktop (Windows / Web)
| Action | Key / Input |
| --- | --- |
| Move / Strafe | `W` `A` `S` `D` or `↑` `↓` |
| Turn / Aim | `Mouse` (click to lock or drag) / `←` `→` / `Q` |
| Fire | `Left Click` / `Space` / `F` |
| Open Door / Exit | `E` |
| Switch Weapon | `1` / `2` / `3` or Mouse Wheel |
| Toggle Large Map | `Tab` or `M` |
| Fullscreen (EXE) | `F11` |
| Pause / Resume | `P` or `Esc` |
| Restart Level | `R` |

### Android (Touch)
- **Left thumb D-pad**: `▲` `▼` move, `◄` `►` turn, `QL` `QR` strafe
- **Slide right side of screen**: smooth multi-touch FPS aiming
- **Right action cluster**: `FIRE`, `USE` (doors/exit), `MAP` (toggle radar)
- **Bottom HUD weapon slots**: tap `1 PST`, `2 SHG`, or `3 PLS`

## Local Build

Requires Node.js `>= 20` (zero runtime dependencies).

```bash
npm run dev          # Start local server at http://127.0.0.1:4173
npm run lint         # Run syntax, static safety, JSON, and HTML asset checks
npm test             # Run Node built-in unit tests
npm run build        # Build dist/ + dist/standalone.html
npm run build:icons  # Regenerate Android mipmap PNGs + Windows multi-res icon.ico
npm run build:apk    # Build & sign Android APK (requires Java 11+ & Android SDK)
npm run verify       # Run lint + test + build
```

For Windows `.exe` locally on Windows:
```bash
npm run verify
cp dist/standalone.html desktop/app/index.html
cd desktop && npm install && npm run dist:win
```

## GitHub Automation

| Automation | File | Trigger |
| --- | --- | --- |
| CI Matrix (`Node 20 & 22`) + APK check | [`.github/workflows/ci.yml`](.github/workflows/ci.yml) | Push, PR, manual |
| Multi-Platform Release (`.exe`, `.apk`, Web) | [`.github/workflows/release.yml`](.github/workflows/release.yml) | Tag `v*`, manual |
| GitHub Pages Auto-Deploy | [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml) | Push to `main` (public/Pro), manual |
| CodeQL Security Scanning | [`.github/workflows/codeql.yml`](.github/workflows/codeql.yml) | Push, PR, weekly |
| PR Auto-Labeler | [`.github/workflows/auto-label.yml`](.github/workflows/auto-label.yml) | Pull requests |
| Dependabot Updates | [`.github/dependabot.yml`](.github/dependabot.yml) | Weekly schedule |

### Optional Persistent Android Signing
To sign future Android releases with the same key (enabling in-place APK upgrades on phones), add these repository secrets under **Settings → Secrets and variables → Actions**:
- `ANDROID_KEYSTORE_BASE64` — base64-encoded `.jks` keystore file
- `ANDROID_KEYSTORE_PASSWORD` — keystore password
- `ANDROID_KEY_ALIAS` — signing key alias

## License

[MIT](LICENSE)
