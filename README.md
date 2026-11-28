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

## Progression
- **6 worlds × 5 levels** (Spring Meadow, Autumn Floor, Mossy Swamp, Twilight Garden, Frost Hollow, Desert Bloom), then endless remixed worlds.
- **Level select** with stars per level. Pick any unlocked level and replay for more stars.
- **3 stars per level:** clear the goal %, finish with enough bugs left, and complete the level's **★ goal** (shown under the score). Goals include chains, combos, popping every spore pod, feeding all the nectar, merges, bugs eating bugs, busting a giant bug, and not letting any glowing bug fly away.
- **Hive levels** end every world: a honeycomb rock with HP that only blasts can crack. Every hit gives you a bonus bug.
- **New bugs by world:** Bombardier (World 2), Queen Ant (World 3), Dust Moth (World 4).
- **Star unlocks:**
  - ★6 Spark power: make any bug glow instantly.
  - ★15 Daily Garden: a new seeded garden every day, with your daily best.
  - ★24 Seed Bomb power: drop a bomb anywhere.
  - ★30 Bug Skins: switch any bug between Classic, Retro, Shiny and Toon looks (Levels → Bug Skins).
  - ★36 Nectar Lure power: plant nectar to steer bugs.
  - ★50 Rainbow Trails.
  - ★70 Golden Bursts.
- **Powers** charge up as you bust (button bottom-left). Pick which one to bring on the Levels screen.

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
| Bombardier | Level 6 | Its bust sprays a long line out of its rear. Aim it by flinging it. Chews wood. |
| Queen Ant | Level 11 | Slow and huge. Bursts into three new ants. |
| Dust Moth | Level 16 | Flies. Its dust makes nearby bugs glow instantly, setting up chains. |
| Caterpillar | Level 21 | Eats fast. If its glow runs out it turns into a Dust Moth instead of flying away. |
| Rock Snail | Level 26 | Very slow, can't be eaten or knocked around, huge blast. |
| Scorpion | Level 31 | Apex hunter. Its sting takes down bugs a bit bigger than itself; its tail glows as it charges. |

## Ground tiers
- **Soft** (soil, leaves, berries, flowers, mushrooms): anyone can eat.
- **Wood** (twigs, acorns, pinecones, bark, roots): big bugs, or beetles at any size.
- **Rock** (pebbles, boulders): huge bugs or big beetles, or a bust.

## Art
Bugs use painted, animated sprites (idle, blink, eat, jump, bust) with glowing rears attached by a per-bug rig; tune it with `rig-tool.html`. The original code-drawn look is still available as the **Toon** skin. See `sprites/README.md`.

## Settings & audio
Sound, Music and Effects (Full/Lite) toggles on the main menu and pause screen. Lite tones down shake, flashes, zoom and freeze frames. Background music is generated live and changes key per world; hi-hats join in during combos.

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
| `js/audio.js` | Synthesized sound effects and generative music |
| `js/terrain.js` | Procedural garden art, 3 destructible tiers (soft/wood/rock), collision grid, per-theme reveal scenes |
| `js/bug.js` | Species, sprites, glowing rear, tunnelling/flying/hunting AI |
| `js/items.js` | Spore pods, nectar, hive |
| `js/meta.js` | Save data, worlds, level config, star goals, unlocks, powers, level select |
| `js/fx.js` | Light bursts, glow shards, leaf confetti, rings, moths, floating text |
| `js/game.js` | Levels, game loop, input (tap/drag), merging/eating, chains, win/lose, saving |

## Tuning knobs
- `levelConfig()` in `js/meta.js`: species per level, bug supply, goal %, wood/rock amounts, ripe and drop timers.
- `SPECIES` in `js/bug.js`: each bug's speed, size cap, when it glows, blast size, bite size.
- `chewLevel()` in `js/bug.js`: how big a bug must be to chew wood or rock.
- `canEat()` in `js/game.js`: size ratios for one species eating another.
- Blast size: `R = (b.r * 3.6 + 18) * b.sp.blast` in `bust()` in `js/game.js`.
- `THEMES` in `js/terrain.js`: add new biome palettes (levels cycle through them).

Progress (levels, stars, unlocks, equipped power, settings, daily best) is saved in `localStorage`.

## Versus & Co-op (friends)

Main menu → **Versus & Co-op**.

- **Versus:** race to clear 70% of your garden within 4 minutes. Busts and chains build rocks that drop into your rival's garden after a 2.8-second warning (the rock bar at the top). Bust while rocks are incoming to **counter** them first, like Puyo Puyo. A boulder takes 5 points of attack to cancel.
- **Co-op:** you and a friend fight the **Weed King**. Your busts damage him, and he throws rocks into both gardens. Beat him in 4 minutes. *Solo vs Weed King* works without a friend.
- **Characters:** each one has a charged ability (the round button, bottom left):
  - Glowgrub **Feast**: your 3 biggest bugs glow instantly.
  - Rhino Beetle **Boulder**: drops a huge boulder on your rival. In Co-op it hits the Weed King hard.
  - Firefly **Blackout**: your rival's garden goes dark for 6 seconds. In Co-op it stuns the Weed King for 10 seconds.
  - Glow Spider **Web**: your rival's bugs get stuck for 5 seconds. In Co-op a web net catches the next 8 rocks for both players.
  - Ember Ant **Dig Crew**: clears all your incoming rocks and drops 3 ants.
  - Bombardier **Barrage**: 3 bombs hit the thickest parts of your garden.
- **Practice vs CPU:** Easy, Normal and Hard.

### How online play works
- **Connection:** peer-to-peer WebRTC data channels via PeerJS (`js/net.js`). The host gets a 4-letter room code; the friend types it in to join.
- **What's sent:** each phone runs its own garden. The rival panel is a live copy of your friend's real garden, rebuilt from the same seed at their screen size and kept in step by the bites, blasts and rocks their phone reports 10 times a second. It also gets their bugs' positions, sizes, glow, hybrid colors and expressions. That's about 2 KB/s. Lag never affects the game itself (`js/ghost.js`).
- **Leaving:** if someone leaves or drops, the other player wins. Pausing an online match doesn't stop the clock.

### Testing without a second phone
Open `index.html?net=local` in two browser tabs. Host in one, join with the code in the other (BroadcastChannel; no internet needed).

### App Store / Play Store builds
- WebRTC works inside the WKWebView (iOS 14.3+) and Android WebView that Capacitor uses, so the same code runs in the store apps.
- Bundle `js/vendor/peerjs.min.js` (see that folder) so the app doesn't load it from a CDN.
- PeerJS's free cloud server handles the handshake. It's fine for testing, but for launch run your own PeerServer (free tiers on Render or Fly) and set `NET_CONFIG.peer` in `js/net.js`.
- Players on cellular data sometimes need a TURN relay. PeerJS's defaults include one. For launch, add your own TURN server (e.g. Cloudflare Calls or Metered) in `NET_CONFIG.iceServers`.
- Later: Game Center (iOS) and Play Games (Android) can add friend invites and matchmaking on top of the same messages.

### Invites by text
- **Host side:** Host a Room → **Send Invite** opens the share sheet (Messages, WhatsApp and so on) with a link like `…/?join=ABCD&m=versus&from=Jacob`.
- **Friend side:** tapping the link opens BugBust with an invite card: pick a bug → **Join Jacob's Room**.
- **No share sheet** (e.g. desktop): **Text** and **Copy link** buttons appear instead.
- **For the store apps:** the same link opens the app when it's installed. Setup is in `store-assets/deep-links/README.md`.

## Pairs, expressions and hybrids
- **Pairs:** from level 4 on, the swinging dangler sometimes carries 2 bugs (3 from level 11) that drop together, Puyo-style. Matching colors fuse into one big bug. The NEXT tray shows stacked pairs. Versus uses more pairs: 40% doubles, 8% triples.
- **Expressions:** faces react to what's happening:
  - ♥ eating, merging or sipping nectar
  - **!!** scared of a nearby hunter, while the hunter shows an anger mark
  - ✦ sparkles when a bug ripens
  - dizzy stars when knocked around by a blast or a rock
  - a sweat drop when starving
  - an anger mark when stuck in a web
- **Hybrids:** a bug that eats a different color blends that color into its rear and glow (red + blue = purple, and so on) and wears a two-tone ring. A hybrid busts 15% bigger for ×1.5 points (+1 rock in Versus). Mixing 3 colors makes a Super Hybrid: 30% bigger, ×2 points, +2 rocks.
- **Rock cut-in (Versus):** when 3+ of your rocks (or a boulder) land in your rival's garden, the game pauses briefly on a close-up of their garden as the rocks crash in. Tap to skip. Online, your side only slows to half speed, since your rival keeps playing.

### Rival panel
- **Live view:** the top-right panel shows the rival's actual garden with the real art: their bugs, tunnels, busts, rocks, webs and Blackout.
- **Portrait:** their character's portrait reacts to the match: sparkles when they chain or use an ability, dizzy when your rocks land, scared when you Blackout them, an anger mark when webbed, happy when ahead, sweating when behind.
- **Ticker:** a line under the view calls out what they just did (Chain ×3!, Boulder!, Hybrid bust!).
- **Size:** tap the panel to make it smaller or bigger.
- **The CPU:** plays a real copy of your garden with real bugs: it aims its drops, busts glowing bugs, chains on Hard, and uses its character's ability.
