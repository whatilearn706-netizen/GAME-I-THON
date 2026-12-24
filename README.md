# A Day in Your Future
### A BST Christmas campus adventure · Game-I-Thon 2026

**Play today. Live it tomorrow.**

[Play the game](https://whatilearn706-netizen.github.io/GAME-I-THON/) · [Source code](https://github.com/whatilearn706-netizen/GAME-I-THON/tree/main)

A browser-based, third-person campus adventure inspired by student life at Bosscoder School of Technology. The player experiences one day on campus, earns five passport stamps, and showcases their first robot at the Christmas Innovation Festival.

### Live Preview --> https://game-i-thon-two.vercel.app/

## Screenshots

### The campaign landing screen
![Title screen](https://github.com/whatilearn706-netizen/GAME-I-THON/releases/download/v1.0.0/bst-home.jpg)

### 3D campus adventure
![Campus gameplay](https://github.com/whatilearn706-netizen/GAME-I-THON/releases/download/v1.0.0/bst-campus.jpg)

### Mobile classroom gameplay
![Mobile classroom](https://github.com/whatilearn706-netizen/GAME-I-THON/releases/download/v1.0.0/bst-classroom-mobile.jpg)

## Problem statement

**09 · Stamp Trail** — five playable levels; completing each earns a stamp. Five stamps unlock a final reward.

| Mission | Gameplay |
| --- | --- |
| First Arrival | Activate the student ID and locate the academic block |
| Engineering Lab | Calibrate the robot's sensor, controller and motors |
| Sports Challenge | Aim, charge and score three football goals |
| Campus Café | Recruit hardware and software teammates |
| Innovation Hub | Drive the prototype through checkpoints |
| Finale | Showcase the robot and unlock a personal Future Builder Portfolio |

## Controls

- **WASD / Arrow keys:** Move; aim when playing football.
- **Q / R or drag:** Rotate the camera.
- **E / Space:** Interact; hold and release to shoot in the sports challenge.
- **Mobile:** Use the joystick, rotate and action buttons.
- **Photo:** Capture a branded campus image.

## Technical approach

- Native WebGL procedural 3D rendering with a 2D compatibility fallback.
- Campus-inspired architecture and signage generated entirely within the code.
- Collision-aware navigation, mission state machines and local browser progress.
- Native Canvas-generated photo preview and downloadable player portfolio.
- No packages, frameworks, game engines or external runtime assets.

## Run locally

Download the source or clone the repository. Open `index.html` in a modern browser. No installation or build command is necessary.

## File structure

```
index.html  — structure, accessible UI and dialogs
style.css   — campaign styling, responsive layouts and animation
script.js   — 3D renderer, gameplay, controls, navigation, persistence and rewards
README.md   — project overview and documentation (not a runtime dependency)
```

The playable game itself uses exactly three files. This README documents the project; screenshot images are hosted as Release assets, so they are not additional source files. For the strict three-file competition entry, use the original game-only commit.

## Campaign note

This is a student-made promotional concept, not an official admissions product. Campus architecture is a stylized reconstruction based on reference photographs. College branding should be used publicly only with appropriate approval.
