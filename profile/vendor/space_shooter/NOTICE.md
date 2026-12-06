# gh-space-shooter, vendored

Source: <https://github.com/czl9707/gh-space-shooter> at commit `b24c979` (2026-10-05),
Copyright (c) 2026 Zane Chen, MIT licence (see `LICENSE` in this folder, kept unchanged).

Only the game engine is copied (`constants.py`, `game/`). The CLI, the GraphQL client, the console
printer and the GIF/WebP output providers are not used. `profile/shooter.py` drives the game.

Changes for this profile (each is marked `profile mod` in the code):

| File | Change |
|---|---|
| `contrib.py` (new) | The `ContributionData` types from upstream `github_client.py`, without the client. Data comes from `profile/data.json` (public contributions calendar). |
| `game/game_state.py` | Imports the types from `contrib.py`. Empty calendar cells are drawn, so the board reads as the contribution graph. |
| `game/animator.py` | Takes a `render_context` (theme) instead of always using dark mode. Holds the first frame ~0.8 s and the cleared board ~1.5 s. |
| `game/render_context.py` | `RenderContext.circuit("dark" / "light")`: the README's Circuit Lab palette. New fields: star colour, header offset, page/border/text colours, title, note, fonts. |
| `game/renderer.py` | Draws a rounded card with PCB mounting holes and a header (anti-aliased, drawn once), and clips sprites to the card. |
| `game/drawables/starfield.py` | Stars use the theme's colour, with brightness as alpha, so they also show on white. |
| `game/drawables/bullet.py` | Bullets leave the board just above the grid instead of crossing the header. |
