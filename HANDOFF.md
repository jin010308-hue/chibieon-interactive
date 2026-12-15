# HANDOFF.md — current state (doc owner keeps this short)

**Docs synced through:** `87b76bd` — commits after it may carry `Decision:` / `Do-not-revert:` / `Todo:` trailers not yet folded in.

## Branches & deploys
- Work branch (test server): `claude/seoul-cap-fit` — Vercel preview + `?test=1`.
- Production `main` = `e903c95` (background rework, 12-15). It has the same `index.html` as the work branch.
  Its docs are the old Korean set; the next production fast-forward replaces them with this English set.
- Other branches are old/unused: `claude/costume-polish`, `claude/lego-chip-side`, `claude/development-log` (dev log only),
  `feature/liquid-chrome-texture`, `feature/test-liquid-chrome` (both = old main `258d51f`, no liquid chrome code).

## Open tasks
0. **Not yet verified: can ChatGPT and Gemini actually develop here?** As of 12-15 both have pushed only Markdown commits
   (8 commits, 0 touching `index.html`/`tests`; the liquid chrome code never reached GitHub). Before giving either a code task,
   run the start prompt in `docs/AI_SETUP.md` and confirm: `npm install` + `npm run test:ar` pass, a render image can be viewed,
   a push to the work branch works, and `gh api` reads the Vercel deployment status.
1. Liquid chrome texture: the user will upload the code. Merge into the work branch first (check `setTexture`, Lv.13 unlock, fur `aFurCut`,
   glass/style material save/restore, saved `texture`), run `test:ar` + texture/fur/hat blocks, then production only on command.
2. Add a forelock guard (outline points in front of the face; `bangsSdf` not buried under the face surface).
3. Open question to the user: switch the forelock to the 2D illustration style? (no answer yet)
4. If the head changes before a production deploy: re-render `qr.html` `FACE_JPG` (DECISIONS "QR page").

## Reference images (not in the repo — ask the user to re-attach)
1. 3D render sheet (front/back/side) — main reference. 2. 2D turnaround sheet (6 views). 3. Forelock close-up (2032×1996) —
   `render.js match` uses its framing (scale: ring outer radius 379 px on the 3D sheet = 0.85 app units).
4. LOTTE/COEX casino photos (4) — used for the 12-15 background rework.

## Backlog (suggested, not requested)
Ring tilt (reference ~10–12° back), crimson vs. coral red, pointed back mane, arms ~17% wider, side tail position.
