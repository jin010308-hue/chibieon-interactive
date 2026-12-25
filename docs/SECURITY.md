# SECURITY.md — what must be protected, and what need not worry you (DRAFT)

Status: draft from the code and AGENTS.md. Items marked **확인 필요** need review.

## Must protect
- Secrets: the Upstash Redis URL and token (`KV_REST_API_URL`, `KV_REST_API_TOKEN`, and the `UPSTASH_*` names) are read from environment variables in `api/rank.js`. Never commit values. Never write them in docs, commits or chat.
- The user's personal data: no email or other personal details in external requests, commits or docs (AGENTS.md section 3). The account email is for identification only.
- Reference images: do not commit the user's reference photos. Vercel serves every repo file publicly.
- Deploy control: pushes to `main` deploy to production. Push to `main` only when the user says "본 서버 배포" or "바로 본 서버로 배포해". Never force-push or reset a branch.
- Vercel project: the correct project is `chibieon-interactive`. Never use `chibion-interactive` (no "e"), and never create or replace a Vercel project.

## Stored on the visitor's device (localStorage)
- Progress: `chibion-progress-v1`, including stamps, costume, and the best Pang score.
- Ranking identity: `chibion-rank-v1` (one device id per browser; a nickname is shared).
- Remember: this data stays on the device. Do not add personal fields without a migration (AGENTS.md section 3).

## Ranking API
- `/api/rank` (Upstash Redis). Writes are throttled per namespace, game and client IP: 30 writes / 10 minutes per board (DECISIONS "Ranking API isolation").
- The API returns explicit messages for device and store errors; keep those.

## Camera and location
- Camera is used only for AR and photos, after the visitor allows it. Photos are saved by the visitor (share sheet on iOS, download on Android).
- Location is used only to check arrival at a store for stamps. Inaccurate positions (for example ±1500 m) must not give stamps (guard in `tests/`). Whether location watching stops when the stamp screen closes: **확인 필요** (`index.html` around line 14649 clears the watch; not traced further).

## Do not worry about (within this repo)
- The test server and the `?test=1` mode are for testing; they are not a separate production system. `?test=1` on the production URL is a production deploy, not a test server (AGENTS.md section 6).
- Headless test runs use a fake camera from Chromium; that is expected.
- 확인 필요: whether the proxy-blocked Tailwind CDN (`cdn.tailwindcss.com`, used by the page) is an accepted dependency, and whether it should be self-hosted.

## Checks
- Before a deploy: `npm run test:ar`, then `npm test` (or the affected block), and the Vercel deployment status (AGENTS.md section 6).
- 확인 필요: a named owner for security issues and a way to report them.
