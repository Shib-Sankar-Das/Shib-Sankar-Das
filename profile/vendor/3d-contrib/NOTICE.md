# github-profile-3d-contrib, ported

Source: <https://github.com/yoshi389111/github-profile-3d-contrib> at commit `e235d11`,
MIT licence (see `LICENSE` in this folder, kept unchanged).

No JavaScript from the project is run. The isometric bar geometry of `src/create-3d-contrib.ts`
(`create3DContrib`) and the radar idea of `src/create-radar-contrib.ts` were ported to Python in
`profile/render.py` (`city()`), which reads the public contributions calendar from `profile/data.json`.

What was kept: one bar per calendar day placed at `(week - weekday, week + weekday)` on an isometric
grid, bar height `log10(count / 20 + 1) * 144 + 3` (scaled to the card), and faces coloured top /
`darker(0.5)` / `darker(1)` like d3. The radar keeps the five-axis log scale (1, 10, 100, 1K, 10K).

What changed: a 2:1 (26.6°) projection instead of 30° so the card stays compact; faces are drawn as
paths in the README's Circuit Lab heat colours; bars rise with a CSS animation (inside
`prefers-reduced-motion: no-preference`) instead of SMIL; the radar axes are public totals (commits,
pull requests, repos, stars, followers) taken from the REST and search APIs without a token; a beacon
marks the best day.
