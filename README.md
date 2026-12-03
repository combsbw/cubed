# CubeForge

Algorithm library, 3D visualizer and timer for **2×2, 3×3, 4×4, 5×5, 6×6, Megaminx, Mirror cube and the Twisty 3×3** (plus Fisher / Windmill / Axis shapes). Installable PWA that works **fully offline** (three.js and fonts are bundled in `vendor/` and `fonts/`, and the service worker precaches everything). All data stays on the device in IndexedDB.

## Features
- **3D puzzles** (three.js): drag to spin, pinch/scroll to zoom, right-drag / two-finger drag to pan, auto-spin.
- **Algorithm sets**: CFOP (F2L, 2-look OLL/PLL, full OLL/PLL), Roux (blocks, CMLL, LSE), 2×2 Ortega + full CLL, EG-1, EG-2, reduction + parity for 4×4/5×5/6×6, complete Megaminx 4-look last layer (EO, all EP, all 16 CO, all CP cases).
- **Twisty 3×3**: 3D model of the twist cube (flat 3×3 top and bottom, middle layer turned 45°). Its three parity cases — flipped yellow edge (from a hidden flipped middle edge), side center sticking out (quarter turn), side center flipped (half turn) — plus a center-safe 4-look LL, a live parity warning on the cube, and a badge on every CFOP/Roux card when it turns a side center or hides an edge flip.
- **Generated algorithms**: 2×2 CLL/EG and Megaminx EP/CO/CP were found by a meet-in-the-middle search (`src/generator/`) and verified by simulation. Every built-in algorithm is machine-checked to leave the rest of the puzzle solved; case diagrams are generated from the algorithm itself.
- **Player**: tap a card to set up the case and animate the solution; large step/play controls, scrub by tapping any move, speed control.
- **Drawers**: an algorithm drawer opens from the header or the timer (bottom sheet on phones), and the tools panel can slide away for a full-size cube.
- **Rename anything**: give any algorithm your own name; the original name is kept and comes back if you clear yours.
- **Learn**: add algorithms or whole sets to study. Spaced-repetition reviews (Again/Hard/Good/Easy, SM-2 scheduling) with a recognition-first quiz and a hold-to-start timer; per-algorithm drill timer; mastery levels (New → Learning → Familiar → Proficient → Mastered) judged by your last 5 timed attempts against a per-algorithm target (recognition time + moves ÷ turns per second, both adjustable); course progress per set, activity chart, streaks.
- **Notation**: WCA/SiGN — `R U' F2`, `Rw 3Rw r`, `2R 2-3R`, `M E S`, `x y z`, Megaminx `R++ D-- DR BL`; grouping `(R U)3`, `(…)'`, commutators `[A, B]`, conjugates `[A: B]`, elements `{Name}`.
- **Custom states**: type moves, scramble, paint individual stickers, save/load named states.
- **Custom algorithms**: create, edit, delete; file them into any set.
- **Elements**: select a run of moves on the tape and name it. The name is highlighted in every algorithm that contains those moves, usable as `{Name}` macros, and renames/deletes propagate to your algorithms.
- **Timer**: hold space / press-and-hold, optional inspection with your own length (the timer starts on its own when it runs out), +2 penalty, optional full-screen mode with the algorithm drawer still available, sessions, ao5/12/50/100 (current + best), mean, σ, trend and distribution charts, full history with penalties.
- **Themes**: dark, light, or match the device.
- **Backup**: export/import everything as JSON (merge or replace).

## Deploy to GitHub Pages
1. Create a new GitHub repository and push the contents of this folder to `main`.
2. In the repository: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. The included workflow (`.github/workflows/pages.yml`) publishes on every push. Your app will be at `https://<user>.github.io/<repo>/`.
4. Open it on your phone → *Add to Home Screen* (Safari) or *Install app* (Chrome).

All paths are relative, so it works from a project sub-path. No build step is needed: `index.html` is self-contained (three.js loads from jsDelivr and is cached by the service worker for offline use).

## Editing
The readable sources are in `src/`. After editing, run `python3 src/build.py` to regenerate `index.html` (offline build). `python3 src/build.py --cdn out.html` makes a single-file copy that loads three.js and fonts from CDNs instead. When you change files, bump `VERSION` in `sw.js` so installed apps pick up the update.

## Licenses
three.js (MIT, `vendor/three/LICENSE`), Archivo font (SIL OFL 1.1).
