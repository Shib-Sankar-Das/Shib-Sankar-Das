# GitHub-Fish-Tank, vendored

Source: <https://github.com/hadoyyo/GitHub-Fish-Tank> at commit `2e61095` (2026-11-22),
Copyright (c) 2026 hadoyyo, MIT licence (see `LICENSE` in this folder, kept unchanged).

Copied: `lib/renderer.js`, `lib/swim.js`, `lib/fish-shapes.js`, `lib/decorations.js`.
New here: `lib/species.js`, `lib/scenery.js`, `lib/parts.js`, `lib/clip.js`, `lib/snake.js`,
`lib/shape-boxes.js`, `cli.js`.
Not copied: the Vercel API, the Express server, the GitHub client and the cache (no network here).
`profile/render.py` pipes a JSON job to `cli.js` and embeds the returned SVG in the "Language aquarium"
card, so the tank runs only inside this repo.

`lib/linguist.json` lists the 869 languages GitHub can detect, with their type, official colour and group.
`profile/fetch_languages.py` makes it from <https://github.com/github-linguist/linguist> v9.8.2,
Copyright (c) 2017 GitHub, Inc., MIT licence (see `LICENSE-linguist`).

Changes (marked `profile mod` in the code):

| File | Change |
|---|---|
| `lib/fish-shapes.js` | Unchanged. |
| `lib/swim.js` | `buildFishRoute` can be told how near to the glass a fish turns. |
| `lib/species.js` (new) | A fish for every language GitHub can detect. The hand-drawn fish of `fish-shapes.js` are kept; every other language gets one of 30 sea creatures (build tools are hammerheads, style sheets are bettas, command shells live in shells, …) with proportions, fins, pattern and second colour worked out from its name, in its official GitHub colour. So a language always looks the same and no two look alike. A language newer than the table gets a fish from its name alone. |
| `lib/renderer.js` | Input is pre-measured fish (language, share, label, icon) from `render.py`. Circuit Lab water gradient and light shafts. Each fish carries a pill with the language's logo (Simple Icons, CC0), or a tile with its letters if there is none, and its share; below 0.5 % only the name, in a smaller pill. The pill sits outside the facing flip, so it is never mirrored. On hover it opens into a callout with share and amount of code (works when the SVG is opened on its own); fish turn early enough for the glass never to cut it off. Every fish is already swimming when the image appears (negative SMIL begin) instead of arriving one by one, and starts at the point of its loop where it covers the others least. Fish colours are nudged until they reach about 2.4:1 against the water. No outer frame or legend panel (the card draws them). Ids prefixed so the tank can be nested. |
| `lib/renderer.js`: size of a fish | The painted area follows the language's share: its side is 13 + 62·√share, so a fish grows and shrinks with its language, and a round fish and a thin one with the same share look equally big. A fish that would get too long to turn before the glass grows ever more slowly, but never stops growing. |
| `lib/renderer.js`: size of the tank | Every language gets a fish, and their number picks one of six tanks: up to 8, 14, 20, 28 and 40 languages, or more. Each is wider than the one before (800 to 1760 units) and drawn to fit the same place, so fish and scenery shrink and the water gets roomier. Labels shrink less, to stay readable. |
| `lib/renderer.js`: turning | Upstream flipped the whole fish flat and out again, like a card. Now each fish is centred on its own box and cut into front, mid-body and tail. Each half yaws like a solid: its width follows cos(angle) over a 0.6 s eased turn, and the rear follows 0.15 s behind the head, so the body curls round. While a half points at the viewer, a rounded cross-section the height of the body shows (width ∝ sin(angle)), and a half never shrinks to a hairline: it steps across the edge-on instant at 14 % width. A fish shorter than 36 px has two parts that turn together. |
| `lib/renderer.js`: swimming | A tail beat: the mid-body sways ±3.5° and the tail ±9° about its joint, a quarter-beat later (skewY, so the seams stay closed); shells and bells bend less. Beat rate depends on the fish's size. |
| `lib/renderer.js`: Python | The Python fish is drawn by `lib/snake.js` instead. |
| `lib/parts.js` (new) | Sorts the shapes of a fish into its parts, so that only what lies across a joint is drawn more than once. |
| `lib/shape-boxes.js` (new) | For every shape in `fish-shapes.js` its box, the body's height at the middle of the box and its painted area, all measured in Chrome. Used for the centring, the cross-section and the size above. |
| `lib/snake.js` (new) | Python is a banded sea snake, seen from the side like the fish. Its body is a chain of short rounded segments, each following the same closed track (`animateMotion` + `mpath`) a fixed distance behind the one before, so every part goes exactly where the head went. The track is laid out in runs joined by U-turns, with an S-wave along it that is gentler inside the U-turns. Tapered body (narrow neck, widest at a third of its length, thin tail), yellow bands and a dark stripe along the back; one dark outline round the whole body. Head in profile: rounded snout, dark top, a white eye like the Python logo's, a mouth line and a forked tongue that flicks. So that the back stays up on every run, the snake rolls over as it swims each U-turn: the stripe slides across the body, and on the head the dark top, the eyes and the mouth turn like marks on a cylinder, so for a moment at the apex it is seen from above with an eye on each side. |
| `lib/decorations.js` | A sunken ESP32 dev board with a blinking status LED replaces the castle. The sand reaches past the bottom of the glass, and the buried corner of the board is cut off. Exports its drawings for `scenery.js`. |
| `lib/scenery.js` (new) | The floor of the five larger tanks: the drawings of `decorations.js` and new ones (amphora, diver's helmet, robot, kelp, sea fans, …) in up to four rows, with more of them the longer the floor is, and a faint reef behind. |
| `lib/clip.js` (new) | Cuts the shading of stones, chest, ship and others to their outline once, when the picture is made, instead of leaving a mask for the browser to work out in every frame. |
| `cli.js` (new) | stdin JSON in, `{svg, colors}` out. |
