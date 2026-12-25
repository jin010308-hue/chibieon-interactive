# DESIGN.md — screen principles (DRAFT)

Status: draft from the code and DECISIONS.md. Items marked **확인 필요** need the user's decision.

## Typography (from `index.html`)
- Body: `Inter` (weights 400, 600, 700, 800), fallback `-apple-system`, `BlinkMacSystemFont`, `sans-serif`.
- Playful headings and labels: `Jua`, fallback `Inter`.
- Fonts load from Google Fonts (`fonts.googleapis.com`).
- 확인 필요: minimum font sizes for mobile.

## Colors
- The character's color follows the color studio: 8 themes in `COLOR_THEMES` (`index.html`, around line 2217).
- Theme colors apply to the character parts, the holo ring stripes and the chip ring (DECISIONS "Style textures", "Chip stripes").
- Holo stripes must keep contrast ≥ 40 across all 8 themes (guard).
- 확인 필요: the UI colors for buttons and panels outside the character (the brown `#92400e` used in the stamp prompt is one example; there is no written palette).

## Buttons and touch
- Stamp prompt buttons are at least 44px high (`min-height: 44px`, rounded 16px) — from the stamp styles.
- The phone-mode button grid is two columns so the bottom buttons are not cut off on iPhone (AR guard).
- The browser-drawn `<geolocation>` button must stay solid (no see-through or gradient background), because Chrome refuses clicks on those.
- Touch modes (clay, bubble) and finger controls are defined in DECISIONS "Touch modes" and "Camera & finger controls".

## Motion and feedback
- The character responds to touch and emotes; a stamp plays a seal motion when visitors arrive.
- Do not block the camera view with UI in AR (the canvas sits above the video, z-index 2).

## Rules that must not change
- The character stays visible in AR; the background hides in AR so the camera shows.
- The front camera mirrors the video only, never the character.
- Text is Korean first, with English support (`i18n/`).
