# Bug sprites

**Active now:** your painted sets. `setA/` and `setB/` hold all 16 pieces from each sheet (already cut out, flipped to face right and sized for the game). `sprites.json` picks which file each bug uses:

- From set B: grub, ant, beetle, firefly, spider, queen
- From set A: bombardier (nozzle rear), moth (lavender rear)

To swap a bug to the other set, change its two lines in `sprites.json`, e.g. `"setB/queen-front.png"` → `"setA/queen-front.png"`. Remove a bug's lines to go back to the drawn version.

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
