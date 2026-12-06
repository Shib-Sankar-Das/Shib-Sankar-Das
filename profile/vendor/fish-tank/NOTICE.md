# GitHub-Fish-Tank, vendored

Source: <https://github.com/hadoyyo/GitHub-Fish-Tank> at commit `2e61095` (2026-11-22),
Copyright (c) 2026 hadoyyo, MIT licence (see `LICENSE` in this folder, kept unchanged).

Copied: `lib/renderer.js`, `lib/swim.js`, `lib/fish-shapes.js`, `lib/decorations.js`.
New here: `lib/snake.js`, `lib/shape-boxes.js`, `cli.js`.
Not copied: the Vercel API, the Express server, the GitHub client and the cache (no network here).
`cli.js` is new: `profile/render.py` pipes a JSON job to it and embeds the returned SVG in the
"Language aquarium" card, so the tank runs only inside this repo.

Changes (marked `profile mod` in the code):

| File | Change |
|---|---|
| `lib/swim.js`, `lib/fish-shapes.js` | Unchanged. |
| `lib/renderer.js` | Input is pre-measured fish (language, share, label, icon) from `render.py`. Circuit Lab water gradient and light shafts. Each fish carries a pill with the language logo (Simple Icons, CC0) and its percentage; the pill sits outside the facing flip, so it is never mirrored. A hover callout with share and bytes (works when the SVG is opened on its own). Every fish is already swimming when the image appears (negative SMIL begin) instead of arriving one by one. Fish colours are nudged until they reach about 2.4:1 against the water. At most nine fish. No outer frame or legend panel (the card draws them). Ids prefixed so the tank can be nested. |
| `lib/renderer.js`: turning | Upstream flipped the whole fish flat and out again, like a card. Now each fish is centred on its own box and cut into front, mid-body and tail (one shape in `<defs>`, shown three times with `<use>`). Each half yaws like a solid: its width follows cos(angle) over a 0.6 s eased turn, and the rear follows 0.15 s behind the head, so the body curls round. While a half points at the viewer, a rounded cross-section the height of the body shows (width ∝ sin(angle)), and a half never shrinks to a hairline: it steps across the edge-on instant at 14 % width. |
| `lib/renderer.js`: swimming | A tail beat: the mid-body sways ±3.5° and the tail ±9° about its joint, a quarter-beat later (skewY, so the seams stay closed). Beat rate depends on the fish's size. |
| `lib/renderer.js`: Python | The Python fish is drawn by `lib/snake.js` instead. |
| `lib/shape-boxes.js` (new) | Measured box of every shape in `fish-shapes.js`, and the body's height at the middle of the box (both measured in Chrome). Used for the centring and the cross-section above. |
| `lib/snake.js` (new) | Python is a banded sea snake, seen from the side like the fish. Its body is a chain of short rounded segments, each following the same closed track (`animateMotion` + `mpath`) a fixed distance behind the one before, so every part goes exactly where the head went. The track is laid out in runs joined by U-turns, with an S-wave along it that is gentler inside the U-turns. Tapered body (narrow neck, widest at a third of its length, thin tail), yellow bands and a dark stripe along the back; one outline round the whole body (SVG filter). Head in profile: rounded snout, dark top, a white eye like the Python logo's, a mouth line and a forked tongue that flicks. So that the back stays up on every run, the snake rolls over as it swims each U-turn: the stripe slides across the body, and on the head the dark top, the eyes and the mouth turn like marks on a cylinder, so for a moment at the apex it is seen from above with an eye on each side. |
| `lib/decorations.js` | A sunken ESP32 dev board with a blinking status LED replaces the castle. |
| `cli.js` (new) | stdin JSON in, `{svg, colors}` out. |
