# GitHub-Fish-Tank, vendored

Source: <https://github.com/hadoyyo/GitHub-Fish-Tank> at commit `2e61095` (2026-11-22),
Copyright (c) 2026 hadoyyo, MIT licence (see `LICENSE` in this folder, kept unchanged).

Copied: `lib/renderer.js`, `lib/swim.js`, `lib/fish-shapes.js`, `lib/decorations.js`.
Not copied: the Vercel API, the Express server, the GitHub client and the cache (no network here).
`cli.js` is new: `profile/render.py` pipes a JSON job to it and embeds the returned SVG in the
"Language aquarium" card, so the tank runs only inside this repo.

Changes (marked `profile mod` in the code):

| File | Change |
|---|---|
| `lib/swim.js`, `lib/fish-shapes.js` | Unchanged. |
| `lib/renderer.js` | Input is pre-measured fish (language, share, label, icon) from `render.py`. Circuit Lab water gradient and light shafts. Each fish carries a pill with the language logo (Simple Icons, CC0) and its percentage; the pill sits outside the facing flip, so it is never mirrored. A hover callout with share and bytes (works when the SVG is opened on its own). Every fish is already swimming when the image appears (negative SMIL begin) instead of arriving one by one. Fish colours are nudged until they reach about 2.4:1 against the water. At most nine fish. No outer frame or legend panel (the card draws them). Ids prefixed so the tank can be nested. |
| `lib/decorations.js` | A sunken ESP32 dev board with a blinking status LED replaces the castle. |
| `cli.js` (new) | stdin JSON in, `{svg, colors}` out. |
