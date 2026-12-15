# Chibieon interactive

GKL mascot 3D interactive page. No build — `index.html` is the whole app (three.js r128, Tailwind Play CDN, Google Fonts).
Deployed at https://chibieon-interactive.vercel.app/ (Vercel Git integration: push to `main` = production).

Rules for anyone (human or AI) changing this repo: `AGENTS.md`. Current state: `HANDOFF.md`. Decisions: `docs/DECISIONS.md`.

```bash
npm install            # once
npm run test:ar        # required after every index.html edit
node tests/run-block.js --list   # run one guard block instead of the full suite
```
