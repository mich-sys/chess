# Atelier Chess — Championship, Teacher Academy & Puzzle Rush Suite

A zero-dependency, full-FIDE & Chess960 single-player chess suite featuring a custom bit-packed rules engine, 64-bit Zobrist hashing, a 6-tier iterative-deepening AI in a Web Worker, an interactive 14-lesson **Teacher Academy**, a **Live Teacher Coach**, **Tactical Puzzle Rush**, and a **Post-Game Move Accuracy & Evaluation Graph**.

## Quick Start

```bash
npm start
```

Open **http://127.0.0.1:3456** in your browser.

Run the Perft, Chess960, AI, Academy, and Puzzle Rush verification suites:

```bash
npm test
```

## Deploying to Netlify

Atelier Chess is a pure static ES-module web app (no server runtime required in production) and includes a ready-to-use `netlify.toml` and `.netlifyignore`:

1. **Git Deploy**: Push this folder to GitHub/GitLab/Bitbucket and import the repository in Netlify (`Publish directory: .`, `Build command: npm test`).
2. **Netlify Drop**: Drag and drop `/Users/Michael/Desktop/chess` directly onto `app.netlify.com/drop`.

## Modes & Highlights

- **♟ Play Mode (Standard FIDE & Chess960 / Fischer Random)**:
  - Battle 6 calibrated AI personalities (`Pip 450 Elo` up to `Kronos 2250 Elo`).
  - Toggle **Teacher** in the top bar for live hanging-piece threat rings, move grading (`★ Strong Move` to `?? Blunder`), coaching explanations, and 1-click retries.
  - Interactive **Evaluation Timeline Graph** and **Lichess-style Move Accuracy %**.
- **🎓 Learn Mode (Interactive Chess Teacher Academy)**:
  - 14 hands-on guided lessons across 4 chapters (*How Pieces Move*, *Special Rules*, *Check & Checkmate*, *Tactics & Openings*), complete with live board target highlights, visual demonstrations, and gentle wrong-move nudges.
- **⚡ Puzzle Rush Mode**:
  - 24 progressive tactical combinations (`550` to `2050 Elo`) in **3-Minute Blitz Rush** or **Zen Survival** (3 strikes).
