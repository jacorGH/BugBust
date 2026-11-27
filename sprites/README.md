# Bug sprites

| Folder | Skin name | Contents |
|---|---|---|
| `setD/` | **Animated** (default) | All 11 bugs with idle, blink, eat, two jump frames, a painted bust frame, and a rear |
| `setB/` | Classic | The original 8 bugs |
| `setA/` | Retro | The original 8 bugs |
| `setC/` | Shiny | The original 8 + Caterpillar, Rock Snail, Scorpion |

Everything is already cut out, flipped to face right and sized for the game.

## How rears attach (`rig.json`)
Each painted front already has its own back half, so the game cuts that away inside the body band and lays the glowing rear over the joint. The rear grows outward from the joint, so the seam stays hidden as the bug swells. Per bug and set, `rig.json` stores:

- `joint`: where the rear attaches, on the front image (0–1): the underside of the body, so the rear sits on the ground line
- `cutY`, `thick`: centre and height of the cut that removes the front's own back half
- `anchor`: the point on the rear image that sits on the joint (its bottom-front corner)
- Rears are oriented with the dark end at the tail and the glowing end against the body
- `scale`, `rot`: rear size and tilt
- `grow`: rear size multiplier from empty to fully charged
- `cut`: cut away the front's own back half (on by default)

These were auto-fitted. To fine-tune by eye, open **`rig-tool.html`** (also linked from Bug Skins): drag to move, pinch to resize, scrub the growth slider, and the game on that device uses your tweaks immediately. When you're happy, hit **Export rig.json** and replace `sprites/rig.json` in the repo, so everyone gets them.

## sprites.json
Skin lists per bug (first = default), display names, which sets are animated (`anims`) or have bust frames (`bust`), one-piece bugs (`whole`, the Scorpion) and their tail-tip glow position (`meta`).

---|---|---|
| `setB/` | Classic | The original 8 bugs |
| `setA/` | Retro | The original 8 bugs (default look for Bombardier and Moth) |
| `setC/` | Shiny | The original 8 bugs + Caterpillar, Rock Snail, Scorpion (one piece: `scorpion-whole.png`) |

`sprites.json` lists, for each bug, which sets it has (the first one is its default), the display names, and the Scorpion's tail-tip position (where its charge glow sits). Players pick skins in **Levels → Bug Skins** once they have ★30; *Toon* is the look drawn in code and is always available.

To add a new skin set later: drop a folder of `<id>-front.png` / `<id>-rear.png` files here, add its key to each bug's list in `sprites.json`, and give it a name under `names`.

---

# Custom bug sprites (format)

The game draws every bug in code. You can replace any bug's look with painted art (yours, an artist's, or AI-generated and touched up).

## Format
- **Side view, facing right**, transparent background, square PNG (512×512 works well).
- Two parts per bug, because the rear swells and glows on its own:
  - `<id>-front.png`: head + thorax (+ legs if you like). The **thorax centre** sits at **35% across, 60% down**; the head extends to the right. Include the face; the game skips its drawn face when a front image is present.
  - `<id>-rear.png`: just the abdomen, centred, filling about 85% of the width. Paint it in its **glowing** state; the game adds the glow and scales it as the bug grows.
- Bug ids: `grub`, `ant`, `beetle`, `firefly`, `spider`, `bombard`, `queen`, `moth`.

## Turn them on
List the files in `sprites/sprites.json`:
```json
["grub-front.png", "grub-rear.png"]
```
Anything not listed keeps the drawn look, so you can swap one bug at a time.

## Prompt template for an image generator
> Cartoon mobile-game sprite, side view facing right, of a chunky glossy [orange grub] with a huge expressive face, big eyes, thick determined eyebrows and an open grinning mouth, thick dark outline, soft studio lighting, saturated colors. Only the head and front body segment, no tail. Transparent background, centered, nothing else in frame.

Then a second prompt for the rear: *"…only the segmented glowing abdomen, glowing bright [amber] from inside like a lantern…"*. Keep the same style words across all bugs so the set matches.

## Shaping rears (Rig Tool → Shape / Corners)
- **Width / Height** stretch the rear; **Skew** slants it; **Taper tail** pinches (or flares) the tail end; **Lift tail** raises or drops it.
- **Corners** mode: drag the 4 yellow handles for a free transform, like Photoshop's Free Transform / Distort.
- **Rear behind body** draws the rear under the front sprite, so the body overlaps the seam.
- **Cut length** sets how much of the body's own back end gets trimmed away.
- **Reference**: load a GROW frame (or any image), fade it behind the bug, and drag or pinch it so you can trace the shape.
- Your tweaks save on this device right away (`gb.rig2`). To make them permanent for everyone, press **Export rig.json** and replace `sprites/rig.json` in the repo.
- Shapes are stored in rig.json as `"shape": {sx, sy, skew, taper, lift, corners:[[dx,dy]×4]}` (corner order TL, TR, BR, BL).
