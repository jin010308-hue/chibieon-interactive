---
name: verify
description: Break-it checklist to run on the real app before reporting any index.html change as done. Covers the AR character-visibility check first, then stress inputs, rapid switching, cancelled capture, repeated actions, feature-off state, and the test suite. Do not use for docs-only changes.
---

# Verify (run before saying "done")

Purpose: do not trust "it compiles" or "the tests pass" alone. Try to break the change yourself, then report what you actually saw.

When to use: any change to `index.html` or another file that runs in the app.
When NOT to use: docs-only changes (`AGENTS.md`, `HANDOFF.md`, `docs/*`, `.claude/**`, `README*`). Skip this file for those and say so in the report.

Rule order follows `AGENTS.md` (sections 5 and 6) and `docs/DECISIONS.md` "Platform & AR":
the AR character check is the highest priority. If it fails, stop there and do not commit.

## 0. Make the app runnable

- `npm install` once (local three.js r128 copy, Playwright).
- Serve the repo or open `index.html` through the same path the tests use. Do not change feature code to make it run.
- Record: commit SHA, branch, and `git status --short` (should show only the intended files).
- Pass: the page loads with no uncaught exception in the console.

## 1. AR character check (highest priority)

- Run `npm run test:ar` first. It checks that the character stays visible in camera AR: enter, re-enter, after capture, WebXR-failure fallback, and returning users with saved progress.
- Pass: exit code 0, and no `❌` lines in the output.
- Failure: do not commit. Fix the cause, or revert the change. Never weaken a threshold to get a pass.
- Real iPhone Safari and Android Chrome are NOT covered here. Say so in the report; a human checks after deploy.

## 2. Break the name field

Enter each of these in the name input, one at a time, then save and reload:

- Very long text: 300+ characters with no spaces.
- Spaces only, and leading/trailing spaces.
- Special characters: `<script>alert(1)</script>`, `"'&;`, `\`, emoji, RTL text, zero-width characters.
- Empty input.

Check: nothing executes, nothing overflows the badge or bottom bar, the saved value round-trips, and the progress key `chibion-progress-v1` still has `format: 'chibion-progress'` and `version: 1`.

## 3. Switch costume and mode twice, fast

- Change costume, then change it again within one second. Repeat with a touch mode (clay / bubble) and a texture (`clay`, `fur`, `brick`, `glass`, `jelly`, `holo`).
- Check: the final state matches the last click, the character is visible, and no old geometry or texture stays on screen.

## 4. Cancel an AR capture in the middle

- Start AR capture, then cancel or leave before the photo is taken.
- Check: the camera stream stops, the character is still shown after re-entering AR, and no half-saved photo appears.
- Also tap the 🔄 camera switch during capture if the change touches the camera.

## 5. Do the same action twice

- Run the same action (capture, save, costume change) twice in a row.
- Check: the second result is identical to the first, no duplicate DOM elements or canvases, and no growing memory from repeated `animate()` loops.

## 6. Turn the new feature off

- For a new feature, run once with it disabled (flag or default off) and once with it enabled.
- Check: with it off, the old behavior is unchanged. Example: `USE_WEBXR = false` must stay off.

## 7. Run the test suites

Run in this order and keep the raw output:

1. `npm run test:ar` (already done in step 1; run again after the last edit).
2. `npm test` (about 25 minutes; the full suite, required for large changes or when asked). For a small change, run only the affected block: `node tests/run-block.js --list`, then `node tests/run-block.js "<title part>"`.

Use `--trace off` for any Playwright suite unless traces are needed.

## 8. Report

Copy the results as they are. Do not summarize a failure away.

- First line: the biggest risk or anything that failed or was not run.
- Per step (0–7): PASS / FAIL / NOT RUN, with the command and the last lines of its output.
- Verified vs NOT verified (for example: real iPhone, real Android, full `npm test` not run).
- Commit SHA, which branch or server it is on, and the Vercel status if it was deployed.
- One short question if the user must decide.

## Rules for this memo

- Never write "verified" for a step you did not run.
- Do not change feature code to make a step pass. If a step exposes a bug, report it and fix it in a separate commit with its own test.
- Do not add test files or change thresholds from inside this checklist.
- Do not push to `main` from this checklist. Production deploy happens only on the user's exact command (see `AGENTS.md` section 6).
