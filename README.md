# Atelier Chess — Championship, Multiplayer, Teacher Academy & Puzzle Rush Suite

A full-FIDE & Chess960 chess suite featuring a custom bit-packed rules engine, 64-bit Zobrist hashing, a 6-tier iterative-deepening AI in a Web Worker, **Online Multiplayer Rooms & Quick-Match**, **Local Pass-and-Play**, an interactive 14-lesson **Teacher Academy**, a **Live Teacher Coach**, **Tactical Puzzle Rush**, and a **Post-Game Move Accuracy & Evaluation Graph**.

## Quick Start

```bash
npm start
```

Open **http://127.0.0.1:3456** in your browser (open a second tab to test Online Rooms, Quick Match, Chat, Emoji Reactions, or a third tab for Live Spectator Mode!).

Run all 18 automated Perft, Chess960, AI, Academy, Puzzle Rush, and Multiplayer test suites:

```bash
npm test
```

Build production static assets into `dist/`:

```bash
npm run build
```

## Deploying to Netlify

Atelier Chess uses static ES modules (`dist/`) plus a single Netlify Serverless Function (`netlify/functions/mp.mjs` backed by strong-consistency `@netlify/blobs`) for live online rooms and matchmaking:

- **Build command**: `npm run build` (runs all 18 test suites first, then outputs client assets to `dist/`)
- **Publish directory**: `dist`
- **Functions directory**: `netlify/functions`

## Modes & Highlights

- **♟ Solo Mode (Standard FIDE & Chess960)**:
  - Battle 6 calibrated AI opponents (`Pip 450 Elo` up to `Kronos 2250 Elo`).
  - Toggle **Teacher** in the top bar for live hanging-piece threat alerts, move grading (`★ Strong Move` to `?? Blunder`), and 1-click retries.
  - Interactive **Evaluation Timeline Graph** and **Move Accuracy %**.
- **👥 Multiplayer Mode (Online Live + Local Pass & Play)**:
  - **Online Live**: Create a 6-character **Private Invite Room** (`?room=CODE`), jump into the **Quick-Match Queue**, send **In-Game Chat & Floating Emoji Reactions**, offer/accept **Draws**, vote for **Instant Color-Swapping Rematches**, and support unlimited **Live Spectators** once both seats fill.
  - **Local Pass & Play**: Two players on one device with custom handles, dual chess clocks, takebacks, and optional **Auto-Flip Board** after each turn.
- **🎓 Learn Mode (Interactive Teacher Academy)**:
  - 14 hands-on guided lessons across 4 chapters (*How Pieces Move*, *Special Rules*, *Check & Checkmate*, *Tactics & Openings*).
- **⚡ Puzzle Rush Mode**:
  - 24 progressive tactical combinations (`550` to `2050 Elo`) in **3-Minute Blitz Rush** or **Zen Survival**.
