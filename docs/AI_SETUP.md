# AI_SETUP.md — starting an agent on this repo

## What every agent needs
Repo access with push (`jin010308-hue/chibieon-interactive`), Node 18+, `npm install`, Playwright + Chromium (headless),
GitHub API (`gh` or token) to read Vercel deployment status, and the ability to view images it renders.
If something is missing, the agent must say what it cannot do before starting.

## How each tool finds the rules
- ChatGPT (Codex): reads `AGENTS.md` automatically.
- Gemini (Gemini CLI / Code Assist agent): reads `GEMINI.md`, which imports `AGENTS.md`.
- Claude Code: reads `CLAUDE.md`, which imports `AGENTS.md`.
Only the doc owner named in `AGENTS.md` edits the docs; the others leave trailers in commit messages.

## Start prompt (paste at the start of a new session)
```
You maintain the Chibieon 3D interactive web project. I decide; you advise and develop.
1. Clone jin010308-hue/chibieon-interactive, check out claude/seoul-cap-fit, git pull --rebase.
2. Read AGENTS.md fully, then HANDOFF.md, then `git log --format='%h %s%n%b' <Docs synced through>..HEAD`.
   Read docs/DECISIONS.md only for the sections you will touch.
3. npm install, then npm run test:ar to confirm the environment. Tell me anything you cannot do (push, Playwright, GitHub API, images).
4. Then do the task below. Never push to main unless I say "본 서버 배포". Reply to me in Korean, following AGENTS.md section 2.
Task: <write the task here>
```
