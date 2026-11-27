# BugBust

A mobile-first puzzle-bust web game. Bugs drop into a garden and tunnel through it Worms-style. As they eat, their **rear swells and glows** brighter. When it's fully lit, tap the bug to **BUST** it: the blast clears everything around it and can set off other glowing bugs in a chain. Clear the goal % before you run out of bugs to reveal the scene hidden behind the garden.

## How to play
- **Tap empty space** to drop the next bug at that spot (it also drops by itself when its ring fills).
- Bugs tunnel and eat. Their glowing rear shows how close they are to busting.
- **Fully glowing = ready.** Tap to bust. Bigger rear, bigger blast.
- Blasts trigger other ready bugs nearby for **chains** (same-species chains score double).
- **Same species merge.** **Bigger bugs eat smaller bugs** of other species.
- **Drag** a bug to fling it (an aim arc shows where it lands). Tap a non-glowing bug to make it hop.
- Ready bugs **fly away** when their countdown ring runs out.
- Unused bugs at the end are bonus points and earn stars.

## Tactics
- **Hold a glowing bug** to preview its blast: the radius, every bug and spore pod it will set off (with links showing the chain order), bugs that will get knocked away, and the exact % of the garden it will clear. Release to bust, or slide off to fling instead.
- **Hold and slide on empty space** to aim the next drop. A guide shows where it will land.
- **NEXT** (top left) shows the next three bugs.
- Dashed links between glowing bugs show which ones would set each other off.
- **Combo:** bust again within ~3 seconds to raise the multiplier (up to ×4).
- **Spore pods** explode when a blast reaches them, and can chain into more pods and bugs.
- **Nectar** lures nearby bugs and makes the one that reaches it swell instantly. A blast wastes it.

## Effects
Freeze frames and a zoom punch on big busts, color flashes, light bursts with rays, flying dirt clods, shockwave rings, flight trails, beacons on glowing bugs, drifting light motes, a vignette, a red edge pulse when you're low on bugs, progress milestones with confetti, and slow motion on the final bust.

## Bugs
| Bug | Unlocks | Notes |
|---|---|---|
| Glowgrub | Level 1 | Steady digger. Chews wood once big. |
| Ember Ant | Level 1 | Fast and small. Glows quickly, smaller pop. |
| Rhino Beetle | Level 2 | Slow, armored (hard to eat). Chews wood at any size, rock when big. |
| Firefly | Level 3 | Flies, never falls, crosses gaps. |
| Glow Spider | Level 4 | Hunter. Chases and pounces on other bugs up to its own size. |

## Ground tiers
- **Soft** (soil, leaves, berries, flowers, mushrooms): anyone can eat.
- **Wood** (twigs, acorns, pinecones, bark, roots): big bugs, or beetles at any size.
- **Rock** (pebbles, boulders): huge bugs or big beetles, or a bust.

## Themes
Levels cycle through Spring Meadow, Autumn Floor, Mossy Swamp, Twilight Garden, Frost Hollow and Desert Bloom. Each has its own soil and leaf colors and its own hidden scene to uncover (moonlit fields, sunset forest, swamp pond, aurora, snowy pines, desert night).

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
| `js/terrain.js` | Procedural garden art, 3 destructible tiers (soft/wood/rock), collision grid, per-theme reveal scenes |
| `js/bug.js` | Species, sprites, glowing rear, tunnelling/flying/hunting AI |
| `js/items.js` | Spore pods and nectar |
| `js/fx.js` | Light bursts, glow shards, leaf confetti, rings, moths, floating text |
| `js/game.js` | Levels, game loop, input (tap/drag), merging/eating, chains, win/lose, saving |

## Tuning knobs
- `levelConfig()` in `js/game.js`: species per level, bug supply, goal %, wood/rock amounts, ripe and drop timers.
- `SPECIES` in `js/bug.js`: each bug's speed, size cap, when it glows, blast size, bite size.
- `chewLevel()` in `js/bug.js`: how big a bug must be to chew wood or rock.
- `canEat()` in `js/game.js`: size ratios for one species eating another.
- Blast size: `R = (b.r * 3.6 + 18) * b.sp.blast` in `bust()` in `js/game.js`.
- `THEMES` in `js/terrain.js`: add new biome palettes (levels cycle through them).

Progress (highest level, best score, seen tips, mute) is saved in `localStorage`.
