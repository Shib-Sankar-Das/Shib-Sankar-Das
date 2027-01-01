# GitHub-Fish-Tank, vendored

Source: <https://github.com/hadoyyo/GitHub-Fish-Tank> at commit `2e61095` (2026-11-22),
Copyright (c) 2026 hadoyyo, MIT licence (see `LICENSE` in this folder, kept unchanged).

Copied: `lib/renderer.js`, `lib/swim.js`, `lib/decorations.js`.
New here: `lib/animals/`, `lib/scenery.js`, `lib/clip.js`, `lib/snake.js`, `cli.js`.
Not copied: the Vercel API, the Express server, the GitHub client and the cache (no network here), and the
fish drawings (`lib/fish-shapes.js`), which the animals of `lib/animals/` have replaced.
`profile/render.py` pipes a JSON job to `cli.js` and embeds the returned SVG in the "Language aquarium"
card, so the tank runs only inside this repo.

`lib/linguist.json` lists the 869 languages GitHub can detect, with their type, official colour and group.
`profile/fetch_languages.py` makes it from <https://github.com/github-linguist/linguist> v9.8.2,
Copyright (c) 2017 GitHub, Inc., MIT licence (see `LICENSE-linguist`).

Changes (marked `profile mod` in the code):

| File | Change |
|---|---|
| `lib/swim.js` | `buildFishRoute` can be told how near to the glass a fish turns. |
| `lib/animals/which.js` (new) | An animal for every language GitHub can detect. 480 of the 869 are chosen by hand to fit the language's logo, mascot, name or work (a hermit crab living in a steaming cup for Java, a dumbo octopus with elephant's ears for PostgreSQL, a whale with containers for Docker). The others go by a word in their name, or by its first letter ("A is for anglerfish"). Each has its official GitHub colour. A language newer than the table gets its animal in the same way. |
| `lib/animals/fish.js`, `fishes.js`, `ray.js`, `turtle.js`, `crust.js`, `soft.js`, `seahorse.js`, `floor.js` (new) | 58 kinds of animals. Each is a body in space (cross-sections along a spine, thin fins, tubes, jointed legs) seen by a camera a little above it, and moves as its kind does: the wave of a fish runs from its head to its tail; rays beat their wings; turtles row; jellyfish, octopus and squid push themselves along with water; crabs run sideways, lobsters and hermit crabs forwards, on feet that stay where they are put; a seahorse hovers upright on a humming back fin; a starfish creeps. |
| `lib/animals/engine.js`, `bake.js`, `score.js`, `arrange.js`, `creature.js`, `animals.js` (new) | The mathematics of the bodies; the moments of a movement as keyframes of an SVG animation, without those that are not needed; the way of an animal through the tank; which way each one takes and where on it it starts, so that labels hide as few animals, and animals as few labels, as possible; the animal as a whole; the list of the kinds. |
| `lib/renderer.js` | Input is pre-measured languages (name, share, label, icon) from `render.py`. Circuit Lab water gradient and light shafts. Each animal carries a pill with the language's logo (Simple Icons, CC0), or a tile with its letters if there is none, and its share; below 0.5 % only the name, in a smaller pill. On hover it opens into a callout with share and amount of code (works when the SVG is opened on its own); animals turn early enough for the glass never to cut it off. All of them are already on their way when the image appears (negative SMIL begin) instead of arriving one by one. Those that walk have a stretch of the floor each. Colours are nudged until they can be told from the water. No outer frame or legend panel (the card draws them). Ids prefixed so the tank can be nested. |
| `lib/renderer.js`: size of an animal | The painted area follows the language's share: its side is 13 + 62·√share, so an animal grows and shrinks with its language, and a round one and a thin one with the same share look equally big. One that would get too long to turn before the glass grows ever more slowly, but never stops growing. |
| `lib/renderer.js`: size of the tank | Every language gets an animal, and their number picks one of six tanks: up to 8, 14, 20, 28 and 40 languages, or more. Each is wider than the one before (800 to 1760 units) and drawn to fit the same place, so animals and scenery shrink and the water gets roomier. Labels shrink less, to stay readable. |
| `lib/renderer.js`: turning | Upstream flipped the whole fish flat and out again, like a card. Now an animal turns as the solid body it is, head first and through the viewer: every moment of the turn is worked out in space, so nothing is ever squeezed, fins and legs go behind the body and come out again when their roots do, and both eyes can be seen while it looks at you. |
| `lib/renderer.js`: Python | Python is drawn by `lib/snake.js` instead. |
| `lib/snake.js` (new) | Python is a banded sea snake, seen from the side like the others. Its body is a chain of short rounded segments, each following the same closed track (`animateMotion` + `mpath`) a fixed distance behind the one before, so every part goes exactly where the head went. The track is laid out in runs joined by U-turns, with an S-wave along it that is gentler inside the U-turns. Tapered body (narrow neck, widest at a third of its length, thin tail), yellow bands and a dark stripe along the back; one dark outline round the whole body. Head in profile: rounded snout, dark top, a white eye like the Python logo's, a mouth line and a forked tongue that flicks. So that the back stays up on every run, the snake rolls over as it swims each U-turn: the stripe slides across the body, and on the head the dark top, the eyes and the mouth turn like marks on a cylinder, so for a moment at the apex it is seen from above with an eye on each side. |
| `lib/decorations.js` | A sunken ESP32 dev board with a blinking status LED replaces the castle. The sand reaches past the bottom of the glass, and the buried corner of the board is cut off. Exports its drawings for `scenery.js`. |
| `lib/scenery.js` (new) | The floor of the five larger tanks: the drawings of `decorations.js` and new ones (amphora, diver's helmet, robot, kelp, sea fans, …) in up to four rows, with more of them the longer the floor is, and a faint reef behind. |
| `lib/clip.js` (new) | Cuts the shading of stones, chest, ship and others to their outline once, when the picture is made, instead of leaving a mask for the browser to work out in every frame. |
| `cli.js` (new) | stdin JSON in, `{svg, colors}` out; or a list of languages in, the name of each one's animal and the reason for it out. |
