# PRODUCT.md — who this is for and what to protect first (DRAFT)

Status: draft written from the code and AGENTS.md. Items marked **확인 필요** need the user's answer.

## What it is
- Chibieon (치비언) is the GKL casino mascot as a 3D interactive web page (`index.html`, three.js r128, no build).
- Visitors can turn the character, change costumes, textures and color themes, take a photo in camera AR, and play small mini-games.
- Service: https://chibieon-interactive.vercel.app/ (Vercel project `chibieon-interactive`).

## Who it is for
- 확인 필요: the primary audience (casino visitors? event visitors? general public?) and the main language (Korean; English is also supported).

## What comes first (priority order, from the code and DECISIONS.md)
1. The character must stay visible in camera AR. This is checked first by `npm run test:ar` on every `index.html` change.
2. Photos save as JPEG and work on phones (iOS share sheet, Android download).
3. Progress saves and restores (`chibion-progress-v1`, `format: 'chibion-progress'`, `version: 1`).
4. Store stamps use the visitor's location and must not award stamps from inaccurate positions (guards exist in `tests/`).
5. Mini-game world rankings use one best score per device and game.

## What is out of scope or fixed by the user
- Camera AR only; WebXR is off (`USE_WEBXR = false`).
- The pedestal (받침대) must not be changed.
- Four Instagram links the user excluded must not be used.
- Do not build recreations of existing games or copy real brand logos beyond the generic signs already present.

## Open questions
- 확인 필요: launch goals and success measures (visits, photos saved, stamps, ranking participation).
- 확인 필요: which mini-games are live now and which are planned.
