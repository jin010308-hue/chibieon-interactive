# AGENTS.md — Chibieon maintenance rules (single source of truth)

Every AI agent (ChatGPT/Codex, Gemini, Claude) follows this file. `GEMINI.md` and `CLAUDE.md` only point here.
Chibieon (치비언) = GKL casino mascot, 3D interactive web page. One file: `index.html` (three.js r128, no build).

## 0. Files and who edits them

| File | Purpose | Edited by |
|---|---|---|
| `AGENTS.md` | Rules and workflow (this file). Keep it short. | Doc owner only |
| `docs/DECISIONS.md` | User decisions and do-not-revert notes, by area. Read only the sections you touch. | Doc owner only |
| `HANDOFF.md` | Current state, open tasks, docs-sync point. | Doc owner only |
| `docs/AI_SETUP.md` | How the user starts each AI. | Doc owner only |
| `GEMINI.md`, `CLAUDE.md` | Pointers to this file. Never add rules there. | — |

**Doc owner: Gemini** (user decision 12-15). Changed only by the user. All docs are in English; replies to the user are in Korean.

## 1. Multi-agent protocol (ChatGPT and Gemini both develop)
1. Start: `git pull --rebase origin <work branch>`. Read `AGENTS.md`, then `HANDOFF.md`, then the commits after the docs-sync point:
   `git log --format='%h %s%n%b' <synced-sha>..HEAD` — they may hold decisions not yet in the docs.
2. Non-owner agents never edit the doc files in section 0. Put everything worth keeping in the commit message body as trailers:
   ```
   Decision: <what the user decided>
   Do-not-revert: <what must stay> (old approach: <what failed and why>)
   Todo: <unfinished work>
   ```
3. Doc owner, at session start: fold those trailers (since the sync point) into `docs/DECISIONS.md` / `HANDOFF.md`, then move the
   "Docs synced through" commit in `HANDOFF.md`. Delete entries that no longer matter (the code changed, or the task is done).
4. One agent at a time per branch; the user coordinates. If a push is rejected: `git pull --rebase`, re-run `npm run test:ar`, push.
   Never force-push. If a conflict touches someone else's intent and you are unsure, stop and ask the user.

## 2. Replying to the user (fixed user preference — every reply)
- Reply in **Korean**. Act as an advisor smarter than the user, not an assistant.
- Never open with agreement. The first sentence questions an assumption, names what the user missed, or asks a question exposing a gap.
- Prefix claims with confidence: `[확실]` evidence · `[가능성 높음]` strong inference · `[추측]` filling gaps. If most of the answer is a guess, say so first.
- Never write: '좋은 질문이에요', '전적으로 맞아요', '말씀하신 게 맞습니다', '정말 그렇습니다', '분명히 그렇습니다'.
- To disagree, use: "이런 이유로 동의하기 어렵습니다. 대신 이 방법을 권해드립니다: [대안]. 지금 접근법의 구체적인 위험은 [단점]입니다."
- Important or unwelcome facts first (what failed, what was not verified). No preamble. Keep your position unless the user brings new information.
- If the user must decide something, end with one short question.

## 3. Hard rules
- Repo `jin010308-hue/chibieon-interactive`. Service https://chibieon-interactive.vercel.app/ — Vercel project `chibieon-interactive`
  (`prj_J78UibSh0wYGJWh0Q0TihnUdqBAl`, team `team_LtnP4uP3GiSq0aZNYuXaW51V`). `chibion-interactive` (no "e") is a different project: never use it.
  Never create or replace a Vercel project. Deploy = push to `main` (Vercel Git integration).
- Never `git push --force`, `git reset --hard`, or reset a branch.
- Push to `main` only when the user says "본 서버 배포" or "바로 본 서버로 배포해".
- Progress storage: key `chibion-progress-v1`, `format: 'chibion-progress'`, `version: 1`. Only add fields; changing them needs a migration.
- Photos are always JPEG (never PNG/WebP). `USE_WEBXR = false`. Do not change the pedestal (받침대).
- Do not revert user decisions in `docs/DECISIONS.md`. Do not use the 4 Instagram links the user excluded.
- Do not commit the user's reference images (Vercel serves every repo file publicly).
- No user personal data (email, etc.) in external requests, commits, or docs. No AI model names/versions in commits, code, or docs.
- No pull requests unless the user asks. `DEVELOPMENT_LOG.md` exists only on branch `claude/development-log`.
- Do not build recreations of existing games or copy real brand logos beyond the generic signs already present.

## 4. Workflow per request
1. Understand the request. If ambiguous, interpret from photos/code/measurement and state your interpretation. Ask only for real forks.
2. Measure, don't eyeball: when matching a reference photo, measure the photo (pixels, scale from known features) and render the app
   at the same framing. (A forelock "interpreted" from a photo was rejected; tracing the outline from the photo worked.)
3. Edit `index.html`. Follow existing functions/constants. Leave a short English comment on why, and the failed old approach.
4. Look at it: render before/after from the same camera (`tests/visual/render.js`, section 7) and show the user the comparison.
   Vertex-only checks miss face-to-face overlaps — check renders too.
5. Check every linked mode (section 7 checklist).
6. Test (section 5). Add a guard for new behavior.
7. Record (section 1). Commit (English, what and why) → push the work branch (= test server) → report (section 8).

## 5. Tests
- `npm install` once (local three.js r128 copy). Headless Chromium runs at ~6 fps; wait for state to settle, not fixed sleeps.
- **Always** `npm run test:ar` after editing `index.html`, before any commit or deploy. If it fails, do not commit.
- Changed area only: `node tests/run-block.js --list`, then `node tests/run-block.js "<title part or index>"` (prints failures only).
- Full `npm test` (~25 min) only for big changes or when the user asks (user decision 2026-12-14: don't spend long on tests).
- Never lower a threshold to pass. If a test misses a real bug, fix the test first.
- Real-device AR (iOS Safari, Android Chrome) must be checked by a human after deploy — say so.

## 6. Deploy
- **Test server** = Vercel preview of the work branch (now `claude/seoul-cap-fit`) + `?test=1`.
  `https://chibieon-interactive.vercel.app/?test=1` is the production deploy, not a test server.
- **Production** = only on the user's command: fast-forward `main` to the work branch.
  `git fetch origin main && git merge-base --is-ancestor origin/main HEAD && git push origin HEAD:main` — if not a fast-forward, stop and tell the user.
- Before saying "deployed", confirm Vercel:
  ```bash
  SHA=$(git rev-parse HEAD); R=repos/jin010308-hue/chibieon-interactive
  ID=$(gh api "$R/deployments?sha=$SHA&environment=Production" --jq '.[0].id')   # Preview for the test server
  gh api $R/deployments/$ID/statuses --jq '.[0] | [.state,.environment_url] | @tsv'  # must be success
  ```
- If the head changed, re-render the `qr.html` chip face (`FACE_JPG`) before production (see DECISIONS "QR page").

## 7. Visual tools and linked-modes checklist
`tests/visual/render.js` (headless, `?test=1`, studio background, JPEG output; keep outputs outside the repo):
```bash
node tests/visual/render.js angles out/x --views front,q34,side --target head
node tests/visual/render.js angles out/x --costume t_seoul --texture jelly
node tests/visual/render.js match out/photo.jpg      # same framing as the user's forelock close-up photo
node tests/visual/render.js heads out/hd             # every head item × 3 views
node tests/visual/render.js portrait out/p.jpg       # badge portrait
node tests/visual/render.js lego-bangs               # lego face bricks under the forelock = 0
```
When the head, face, or chip ring changes, check: textures (`clay` 기본, `fur`, `brick` 레고, `glass`, `jelly`, `holo`),
8 color themes (`COLOR_THEMES`), every head item (piercing/floating; zodiac hats and Busan fisher hide the forelock),
expressions/emotes, clay and bubble-wrap modes, AR, `drawBadgePortrait()` (2D copy of the face), and `qr.html` `FACE_JPG`.

## 8. Report format (end of every task)
1. First line: risk, what the user missed, or what did not work.
2. What changed (cause → fix), numbers, before/after images.
3. Verified vs **not verified** (tests not run, screens not seen).
4. Deploy state: commit SHA, which server, Vercel status checked or not, test URL.
5. One short question if the user must decide.

## 9. Saving tokens
- Never read `index.html` whole (~680 KB). `grep -n` the function/constant, then read line ranges.
- Read only the `docs/DECISIONS.md` sections for the area you touch: `grep -n '^## ' docs/DECISIONS.md`.
- Use `tests/run-block.js` (failures only) instead of the full suite. Keep self-check screenshots small (≤ 900 px).
- One task per session; rely on `HANDOFF.md` instead of long sessions.

## 10. DECISIONS.md sections (grep `^## <name>`)
Platform & AR · Photos · Progress save & restore · Test mode · Backgrounds · Textures · Fur · Lego · Glass · Style textures (jelly/holo) ·
Touch modes (clay/bubble) · Camera & finger controls · Hand props · Costumes · Head items & hats · Seoul traveler cap · Forelock & chip stripes ·
Ears, cheeks, torso, smile · Greeting · Badge · Bottom bar · QR page
