# Jewelbug Bust

A mobile-first puzzle-bust web game. Jewel-thoraxed bugs drop into a garden, tunnel through leaves, soil and objects (Worms-style destructible terrain), grow, gobble same-colored bugs, and start to glow. Tap a glowing bug to **BUST** it. The blast clears everything around it and can set off other glowing bugs in a chain. Clear the goal % of the garden before you run out of bugs to reveal the crystal cavern underneath.

## How to play
- **Tap empty space** to drop the next bug at that spot (it also drops by itself when its ring fills).
- Bugs tunnel and grow as they eat. **Same colors merge** into one bigger bug.
- **Glowing = ripe.** Tap it to bust. Bigger bugs make bigger blasts.
- Blasts trigger other ripe bugs nearby for **chains** (same-color chains score double).
- **Drag** a bug to fling it (an aim arc shows where it'll land). Tap a non-glowing bug to make it hop.
- **Pebbles** can't be eaten, only blasted.
- Ripe bugs **fly away** when their countdown ring runs out.
- Unused bugs at the end are bonus points and earn stars.

## Deploy to GitHub Pages
1. Push the contents of this folder to the root of a repo (keep the folder structure).
2. Repo **Settings → Pages →** Source: *Deploy from a branch*, branch `main`, folder `/ (root)`.
3. Open `https://<you>.github.io/<repo>/`. On iPhone, Share → *Add to Home Screen* for full-screen play.

No build step, no dependencies. Plain HTML/CSS/JS, and all sounds are synthesized with Web Audio.

## Files
| File | What it does |
|---|---|
| `index.html` | Page, HUD and menus |
| `css/style.css` | UI styling |
| `js/util.js` | RNG, color helpers, localStorage wrapper |
| `js/audio.js` | Synthesized sound effects |
| `js/terrain.js` | Procedural garden art, destructible soft/hard layers, collision grid, crystal cavern reveal |
| `js/bug.js` | Jewel bug sprites, tunnelling AI, growth, hopping |
| `js/fx.js` | Gem shards, leaf confetti, rings, moths, floating text |
| `js/game.js` | Levels, game loop, input (tap/drag), chains, win/lose, saving |

## Tuning knobs
- `levelConfig()` in `js/game.js`: bug supply, goal %, colors, pebbles, ripe timer, drop timer per level.
- `EAT_GAIN`, `MAX_MASS` in `js/bug.js`: how fast bugs grow and how big they can get.
- Blast size: `R = b.r * 3.6 + 14` in `bust()` in `js/game.js`.
- `THEMES` in `js/terrain.js`: add new biome palettes (levels cycle through them).

Progress (highest level, best score, seen tips, mute) is saved in `localStorage`.
