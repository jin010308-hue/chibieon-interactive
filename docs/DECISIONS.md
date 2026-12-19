# DECISIONS.md — user decisions and do-not-revert notes

Read only the sections for the area you touch (`grep -n '^## ' docs/DECISIONS.md`). Each entry = current design, what must not come back,
and the guard that protects it. Edited only by the doc owner (see `AGENTS.md` section 1). Dates are 2026.

## Platform & AR
- Iron rule: after any `index.html` edit, `npm run test:ar` passes before commit/deploy (character visible in camera AR: enter, re-enter,
  after capture, WebXR-failure fallback; real pixels drawn; canvas above the video). Returning users with saved progress are tested too.
- Do not remove or weaken: `html.ar-active` / `html.ar-xr` canvas CSS, `keepARCanvasVisible()`, the AR guard at the top of `animate()`,
  the fallback placement in `updateXRHitTest()`, cleanup in `startWebXR()` failure.
- Camera AR only, in every browser (user 12-11). `USE_WEBXR = false`. WebXR changed the view in Chrome and blocked capture behind
  "tap the floor first"; the user rejected it. Never show "이 기기는 바닥 인식을 지원하지 않아…" or similar — fall back silently.
- 🔄 in AR = front/back camera switch (`switchCamera()`, only with 2+ cameras, default back). Front camera mirrors the video only
  (`html.ar-mirror`), never the character; the saved photo matches the preview. Stop the old camera before opening the new one.
- Structure: no build, one `index.html`. External: Tailwind Play CDN, three.js r128 (cdnjs), Google Fonts.

## Photos
- Always JPEG (`image/jpeg`, 0.94, `.jpg`). Name `chibion[-ar|-clay]-YYYYMMDD-HHMMSS.jpg`.
- iOS: share sheet (`navigator.share`) → "Save image" → Photos. Never `<a download>` on iOS (goes to Files). Android/desktop: `<a download>`.
- In-app browsers (KakaoTalk, Instagram, Naver…) fail downloads silently: use the share sheet if present, else show a notice +
  "open in default browser" (KakaoTalk `kakaotalk://web/openExternal?url=…`, Android `intent://`).

## Progress save & restore
- `localStorage` key `chibion-progress-v1`, `format: 'chibion-progress'`, `version: 1`. Fields only added (`background`, `texture`,
  `badgeName`, …). Storage is per origin: preview URLs keep separate saves.
- `restoreProgress()` restores each item (level, unlocks, costume, props, color, panels, texture, background, badge) in its own try/catch,
  retries failed items once after the script ends, falls back to defaults, and **always re-enables saving**. Never read variables declared
  later (e.g. `AR`) in the restore path — that once stopped the render loop for returning users (12-12).
- Kept fixes: clay press → `addAffection(12, x, y)` once per new press; cake `propCake.position.set(0, 0.52, 0.44)` (do not raise again).
  3D interactions (belly, head, cheeks, mane, tail), sounds, expressions, affection/level unlocks, badge and chip-mane design are never removed or simplified.

## Test mode
- `?test=1`: affection always Lv.40 (everything unlocked), purple "테스트" label, never reads or writes progress (`saveProgress()` returns).
  Changes vanish on reload (intended). `LAB = true` turns on the former test-page features for every URL (user 12-14).

## Backgrounds
- Background panel (`#bg-panel`): DRAGON (id `casino`, default), LOTTE, COEX, STUDIO (id `studio`). Names are uppercase English everywhere.
  Saved in `background`. Halls are built once on first selection (`HALL_BUILDERS`, `BG.halls`); `BG.hall` = DRAGON. All halls hidden in AR
  (`updateBackground()` every frame). Wall text inside the cylinder uses `wallTex.repeat.x = -1` — keep it.
- DRAGON: ring chandelier, red grid walkway, green tables, slots, LED strips.
- LOTTE (user photos): white marble, gold openwork band, tiered gold ceiling + crystal chandelier, curved LEDs, POKER/CASINO signs.
  Carpet = plum purple with 26 sweeping bundles of thick bands that always include yellow (+ red/white/blue), curve radius ≥ 5 m.
  Aisle = black mirror tiles 85 cm with painted reflections + gold inlay ring (r 1.5 m) around the pedestal.
- COEX (user photos): white louvered square ceiling in 3 steps, chrome beams, blue/purple cove light, marble walls + chrome columns,
  CASINO light box, plants. Carpet = wide gold scroll ribbons (dark edge · gold · light grain), big loops 10×10 + small loops.
  Aisle = dark marble tiles 75 cm, green diamond inlays at joints, chrome edges (width 3.0; middle back tables moved to x ±3.7).
- Tables (12-15 rework, `HALL_TABLE`, `hallTableKit`, `hallTable`): players on the +z half-ellipse (1.35 × 1.05), dealer on the straight side.
  Rounded wood top, printed felt (7 betting spots, insurance band, curved text, cards), leather pad rail on the player side, chip tray,
  shoe, discard holder, limit sign, wood cabinet + black plinth. One kit per hall shared by 8 tables.
  Old bug, do not bring back: felt and pad rail sat on opposite halves and chairs faced the side without felt.
- Chairs (`hallChairKit`, `hallAddChairs`): high-back leather chair bent around the sitter (texture on the front only), gas lift,
  5-star base, casters. LOTTE beige button tufting + gold emblem + gold base; COEX white vertical channels + chrome. One InstancedMesh per part.
- Guards: hall meshes > 150, invisible walls, AR hides halls, uppercase names, saved background.

## Textures
- Texture tab (Lv.6): 기본 (`clay`, id kept for saves) · 털 `fur` · 레고 `brick` · 유리 `glass` · 코바늘 니트 `crochet`; Lv.13: 젤리 `jelly` · 홀로그램 `holo`
  (user 12-15). `TEX_MODES[id].level`, `STYLE_TEX_LEVEL` = 13, `texModeUnlocked()` from the current level (no saved field; test mode opens all).
  Locked tiles show 🔒 + "Lv.13" dimmed, tap → toast. Level-up to 13 → toast + opens the texture panel. Lv.6 toast lists five textures including crochet.
  A saved jelly/holo below Lv.13 restores as 기본. Guards: Lv.12 locked, unlock at 13, Lv.7 saved holo → clay.
- Ink-wash, Ghibli and mother-of-pearl textures were deleted by the user — do not bring back.
- `setTexture` order: remove lego/glass/style first, then turn fur on (fur clones the current skin material). Glass and style textures
  save/restore each other's material values: when leaving glass, turn glass off first; when entering glass, clear the style first.
  Guard: glass → jelly → glass → holo → 기본 returns identical materials and render.
- Liquid chrome texture: requested, but no code exists on GitHub. When the code arrives, merge to the work branch (test server) first.

## Fur
- `buildFur()` once per skin mesh (`userData.furBuilt`); skin = `texOrig || material`. Bubble mode hides fur strands (`FUR.suppressed`).
- Fur under clothes (user 12-15): each skin vertex's fur segment (normal × fur length 0.02–0.034) is cut 20% of fur length before the first
  clothing face it hits (`computeFurCover` → vertex attribute `aFurCut`; no attribute = full fur). Clothes = costume + worn items
  (not hand props, rides, floor props); both face sides count. Only clothes on the same rigid part cut it (`furAnchor`: left arm,
  right arm, head, **tail**, body — the tail wags). Recomputed when `furCoverKey` is stable for two 400 ms checks.
  Guards: fur tip pokes = 0 for 8 items via Raycaster, cut > 0 per item, 0 after undressing, witch dress never cuts tail fur.

## Lego
- Skin rebuilt as bricks (InstancedMesh, `frustumCulled = false`). Face uses half-size bricks incl. features (feature meshes on layer 7);
  only face bricks rebuild on expression change. Head bricks 0.7×, face 0.5×; no face bricks under the forelock.
- Clothes remove body bricks they cover (`clothCoverTests()`), only within the same rigid part (`rigidAnchor()`); sleeves use real radius
  per height and remove a brick only when both ends are inside (no flicker at the cuff). Guard: arms raised, largest hole < 100 px.
- Clay mode: `textureKey()` includes clothing visibility; enter/exit rebuilds bricks; `refreshSculptedBricks()` every 0.22 s while sculpting.
- Brick colors sample the texture by UV (`texelAt`); clamp textures must not wrap (v = 1.0 used to become 0). Guard: chip side/front colors.

## Glass
- No neck in glass (user 12-14): torso uses `matTorso` with `aGlassOff`/`aGlassN` folding neck vertices onto the neckless `torsoSdf(…, false)`
  surface, only under `CHIBI_GLASS`. Other textures unchanged.
- Dark tinted glass (min opacity 0.72, more saturation; user asked twice). The clear-glass variant was rolled back — same glass on every URL.

## Style textures (jelly/holo)
- `STYLE_TEX` via `CHIBI_STYLE` define on Standard/Phong/Basic/Lambert materials under `styleRoots()` (character + `cosFloor`); stage and
  background untouched. `CHIBI_FLATN` for materials without normals. Shaders multiply texture alpha (`sA *= texelColor.a`).
- Jelly = translucent slime: inner scattering, bright bits + bubbles, curved window reflection, slow wobble (shared vertex function, no seams).
  Colors come from each part's real color (color studio themes apply).
- Holo follows the color studio for `THEMED_MATS` (`CHIBI_THEMED`): theme hue glows, brightness contrast kept; others stay cyan/red.
  The "holo uses default colors" variant was cancelled. Guard: 8 themes stripe contrast ≥ 40 (measured vs. a solid-colored ring render).

## Touch modes (clay/bubble)
- Top button 촉감 (✋) → `#touch-panel`: 🪨 clay mode / 🫧 bubble-wrap mode (🧱 is the lego icon). Pressing again exits.
- Bubble mode (`BUBBLE`): hex-like bubble cover over all skin, `BUBBLE_GAP` 0.086 / `BUBBLE_R` 0.046, relaxation 18 passes + 2 gap fills
  (0.75D; 0.6D made ~3,100 mushy bubbles). Bubbles are child InstancedMeshes (`userData.isBubble`, no raycast, not sculpted).
  Tap pops only the nearest bubble; drag on empty space rotates. Popped bubbles persist until "🔄 원래대로".
  Entering really strips texture/props/costume (`stripForBubble`) and exiting restores them incl. layering times (`dressAfterBubble`);
  saving during the mode uses the pre-strip outfit (`state.bubbleOutfit`). Textures are blocked in the mode (two-line toast).
  Sound `SoundFX.bubblePop()` is noise-based (tick + pitched pop ±18% + low thump + rustle), 30 ms rate limit.

## Camera & finger controls
- One finger drag = rotate; two-finger pinch = zoom; two fingers up/down = look height (`state.lookPanY`, `LOOK_Y_MIN`..`LOOK_Y_MAX`).
  The first 12 px decide zoom vs. look and stay until release. PC: wheel zoom, drag rotate, right-drag or Shift+wheel = look height.
  Dragging from the belly (> 16 px) or straight across the head (> 44 px) rotates; rubbing the head = petting. After a pinch, the
  remaining finger rotates. Double-tap empty space = initial view (not in AR). Ignore emulated mouse events for 800 ms after touch.
- Free camera pan was rolled back (user 12-14) — no `panLook`, `lookPanX/Z`, `camPanX/Z`.
- Invisible walls: orbit camera stays above the floor, inside radius R − 0.7, below the ceiling (`cameraBounds`, `boundsReach`).
  Walls stop angle (`clampPhi`, `phiRange`) and zoom-out (`maxRadiusAt`), never auto-zoom in. Hall ceiling is one-sided.
- 🎯 `resetViewFull` = first-open view (angle, fit zoom, look height 0, turntable off, front).

## Hand props
- Every hand prop has `grip: 'one'` (`holdHand`, right hand, `mount: 'arm'` + `handQuat`) or `'two'`. One hand: magnifier, net, hammer,
  lightsaber, hand fan. Two hands: camera, clover bouquet, gift. Rides (`slot: 'ride'`) have `rideLift` (`BIKE_LIFT`); pedaling only on the bike.
  `emoteTakesHands()` is the single place deciding if an emote takes the hands.
- Held props never cover the face (front, ±30°: 0%) and never pierce the head in idle or during the action (user 12-12). Guards check all.
- Action button label 상호작용 ("상호 / 작용" in two lines). Actions: camera, gift, net, magnifier (one-eye peek), hammer (bonk forward),
  lightsaber (X slash + "I'm your father"). Hammer face = badge portrait. Costume selfie stick `GIMBAL_UP` = V3(-0.6, 1, 0.45).

## Costumes
- Lv.4 group 세븐럭 크루: dealer = burgundy V-neck vest, white long-sleeve shirt with cufflinks, black bow tie, 2 gold buttons, gold name tag "SEVEN LUCK".
- K-pop idol: black tee, black pants, red tartan asymmetric wrap skirt (`kpopTartanWrap()`) + belt, silver chain bracelet, mic. Clothes only, no real person's features.
- Belts follow the cloth surface (`partBelt` `fit: c.lastSdf()`); sleeves end with a thick torus cuff.
- Hanbok sleeves (songpyeon, cherry blossom): round `BAERAE` bulge, hanging out/down in arm poses (`SLEEVE_HANG` 0.85). Songpyeon right arm
  forward (`SONGPYEON_ARMS.r` z 0.2, x -1.5) — do not raise it again. Songpyeon table is a floor prop (`c.floor` → `cosFloor`) at (0.46, 0, 0.44) × 1.35.
- Liberation Day hanbok: flag leans forward/out (`V3(0.22, 1, 0.32)`, cloth `V3(-0.35, 0, 1)`); head piercing 0% over a full flutter.
- Soccer team: flag held open with both hands (`heldFlag()`), not a one-hand flag.
- Busan fisher headband: `ribbonLoop({ wrap })` around ring + mane. Sheep hat horns on the hat surface (spiral center y 0.77).

## Head items & hats
- Zodiac hats are Lv.9 props. Patterned hats (tiger, dragon, snake) use `polar: true` so patterns continue around the ring.
  Tiger `TIGER_STRIPE` 11 symmetric stripes. Sheep hat has no pattern (user). Monkey round muzzle (bottom y ≈ 0.56). Dragon/snake scales flow one way.
- Gat (`headGat()`): brim at y 0.9 above the ring top. Runner cap `RUNCAP.SZ` ≥ 0.62, `RUNCAP.R` 0.67.
- Witch hat `headWitchHat` y 0.87, tilt 0.09; travel hat `buildHat` y 0.86, tilt -0.04 (also Busan straw hat). The "ear piercing" the user saw
  was the chip ring top piercing a tilted brim; do not go back to y 0.80 with large tilt. Guard: ring vertices above the brim = 0.

## Seoul traveler cap
- `headCap()` wraps the crown in ring coordinates (`seoulCapW`, `ringWrap`, `SEOUL_CAP`): bottom edge follows the ring with a 0.015–0.028 gap
  hidden by a band; rotated −0.12 about the ring axis. Bill (`SEOUL_BILL`) roots on the crown's front bottom curve, tilted 0.12, ≥ 0.019 from the ring.
  Ring dimensions live only in `CHIP_RING` / `chipRingSdf()`. Crown is double-sided and has `userData.sdf` for lego.
- Rejected: a hemisphere sitting on the ring (floated), or lowered to 0.80 (ring pierced it).

## Forelock & chip stripes
- Front outline `FORELOCK_OUTLINE` traced from the user's close-up photo (closed Catmull-Rom `forelockCurve`); body = base surface
  (`forelockBaseZ`) + cushion (`FORELOCK` T 0.075, D 0.04), rounded edge rho 0.06. Badge portrait uses the same outline.
- Rejected: three-ellipse fur tuft ("completely different"), thin layer 0.03–0.04, max/smin seams (wrinkles, stitch lines).
- `CHIP_STRIPE_DEPTH` 0.60 (inner end at ring radius 0.646); one texture, so every texture/theme follows.

## Ears, cheeks, torso, smile
- Ear inner = shallow semicircle dent fitted to the face-outline circle (user 12-15 "ear shape good"): axis = face center → ear center, flat side
  = arc concentric with the face outline, round side r 0.12 outward (`EAR_INNER`), dent `EAR_DENT` 0.07, color `EAR_INNER_HEX`, sphere 80×60.
  Rejected: protruding inner sphere, flat painted shade, round center dent, ear-local axes (looked crooked), dent shifted up/down.
- Cheeks `CHEEK` x 0.315, y -0.19, rx 0.104, ry 0.116 (skin visible outside). Do not enlarge.
- Torso = straight column shoulder to hip (`TORSO`, `torsoSdf`), half-width 0.335, bottom corner r 0.14, top rTop 0.06, hips trimmed.
  `TORSO.yBot` 0.31, `LEG_TOP` 0.37 (shorter torso, longer legs). Costumes are `torsoSdf − thickness`.
- No side-of-face bulge (user rolled back): face is a pure ellipsoid (`faceSdf`). Rejected: snout bump, broad muzzle fill.
- Smile = ω-style open U + pink tongue (`mouthSmileGroup`, `MOUTH_SMILE_U`); happy/wink eyes turn 'open' mouth into 'smile'.

## Greeting
- Greeting is two lines: '안녕하세요! 세븐럭 카지노⏎마스코트 치비언입니다! 👋' (`#speech-text` pre-line). No jump: speech + `waveArm()` +
  `greetPose()` (hidden emote `greet`). One-hand prop → wave the other hand; two-hand prop → speech only.

## Badge
- Name button next to 인사 → max 10 chars, empty = 치비언, saved in `badgeName`. Texture 512×640, portrait `drawBadgePortrait()`.
- Badge always above clothes/worn items (`updateBadgeLift()`), except hand props, rides, arms. Belly press moves only the card by the real
  dent (`placeBadgeParts()`, `bellyInwardAt()`); lifted badges are not pushed. Guard waits until the lift converges (≤ 3 s).

## Bottom bar
- All buttons same height (mobile 50 px, desktop 46 px), no wrapping; narrow screens icon above label.
  Order: 애교 · 인사 · 이름 · (찰칵) · 360° · 🎯 · 📷 capture (rightmost). Top tools: mode · AR · 촉감 · emotes · props · costumes · texture · background · color studio · badge.
  기본 icon = badge face drawn on a canvas (`badgeIconEl()`), never a PNG data URL.

## QR page
- `qr.html` (/qr): tap the face chip → flips, lands QR side up, camera looks straight down; tapping the QR chip opens `SITE_URL` in the same tab.
  Text spelled `CHIBION`; domain `chibieon-interactive` is real. Hero chip material `toneMapped = false`, color 0.8 — don't change lighting.
- `FACE_JPG` = 1024² JPEG of `headModelGroup` only, front orthographic camera on the head axes, ring filling the frame, outside the ring
  painted (238,190,80), blink frozen (`state.blinkTimer = 99`). Re-render when the head changes; verify the QR decodes (jsQR) after a click.
- `QR_ROWS` = `QRCode.create(SITE_URL, { errorCorrectionLevel: 'Q' })` (npm `qrcode`), 33×33. Regenerate if the URL changes.

## Mini-game world ranking UI
- All seven mini-games use the same shared ranking contract: `/api/rank`, `chibion-rank-v1` device identity, one best score per device/game, shared nickname, TOP 10 list, name form, rank highlight, and `?test=1` test namespace.
- The result UI must use the same `.rk` component/classes and wording implemented in `index.html`. Chibion Pang uses `[data-rk="pang"]` with `rankShow(host, 'pang', score)`.
- Chibion Pang does **not** show a device-only/local TOP 5 history. Do not reintroduce `rankingList`, `chibion_pang_ranking_v1`, or a Pang-specific ranking widget. Its personal-best score may remain as a single game-stat field, but the only leaderboard shown is the shared world TOP 10.
- Future mini-games must use the same world-ranking API/component and must not invent a separate local-history leaderboard.


## Ranking API isolation and Pang score ceiling
- The API write throttle is scoped by namespace + game + client IP (30 writes / 10 minutes per board), so heavy testing of another mini-game or the live board cannot block Pang's test-board registration.
- Pang's score validation ceiling is 100,000,000; cascades and speed-streak multipliers can exceed the former 10,000,000 ceiling. Keep malformed/implausible values rejected above 100M.
- The shared ranking UI maps `device` and `store-error` responses to explicit, actionable messages in both the main app and standalone Pang page.


## Accessory geometry refinement (2026-12-18)
- KF-94 mask: use a rounded-rectangle ShapeGeometry panel and matching rounded piping; do not return to square-cornered grid geometry. Keep the straight ear bands and lower panel height.
- Tumbler: the U-shaped handle belongs to the cup local frame and both ends embed into the tapered body. The hand may intersect the handle rails. Do not rotate or deform the handle independently around the wrist. The cup body itself must clear the forearm.
- Wings: align primary/secondary rachises to a short regular shoulder-root seam; keep coverts in three orderly overlapping rows and extend shafts to the root. Preserve six body anchors and rear clearance.


## Tumbler grip and KF-94 mask follow-up (2026-12-18)
- Mask: retain the face-conforming curved grid. Round the four corners by narrowing the panel boundary per row; do not use a flat ShapeGeometry panel mapped onto the face. Match piping to the same contour.
- Tumbler: use a compact cup-mounted U-handle (grip width < 0.20 and height < 0.28 local units). Compensate the accessory quaternion for the relaxed right-arm pose so the vessel remains upright and the handle faces the projected wrist approach. The vessel must clear torso and arm; only handle rails may intersect the mitten hand.


## Accessory refinement: mask wrap, layered wings and outward tumbler grip (2026-12-18)
- KF-94: keep the face-conforming rounded grid style that the user approved; increase half-width from 0.265 to 0.282 and add only a subtle rear cheek wrap. Do not replace it with flat ShapeGeometry.
- Wings: retain the primary reference silhouette and original six back anchors. Add four smaller feather-wing layers at stepped front/back depths (0.78× and 0.58×); keep all added roots on the same back surface and clamp their depth behind the torso.
- Tumbler: the cup front points outward from Chibion (+world X). Mirror the handle to the negative local-X side and anchor the hand at the outer handle rail (local X≈-0.40), so the vessel body sits outboard from the hand. Test vessel-arm clearance separately from intended handle-hand contact.


## Accessory follow-up: upright arm-aligned tumbler, symmetric mask corners, eight wing layers (2026-12-18)
- Tumbler: keep local +Y (lid) aligned with world up; orient its local +Z facing axis along the horizontal projection of the right-arm extension heading. The hand stays on the outer handle rail and the vessel must not intersect the arm.
- KF-94: preserve the approved face-conforming grid and use one identical corner radius for all four corners. Bottom-left and bottom-right must match the upper pair; piping follows the same rounded contour.
- Wings: keep the existing four smaller layers and add four more, progressively smaller, at alternating front/back depths. Total mini-wing layer count is eight; preserve original six body anchors and torso/ring clearance.


## Accessory visual follow-up: arm heading and mask mesh smoothing (2026-12-18)
- Tumbler arm-facing direction must use the combined right-arm shoulder/elbow Z heading (`TUMBLER_POSE.x + TUMBLER_POSE.z`), not elbow-only `z`; the cup lid remains world-up. Regression compares the rendered world +Z axis against that combined heading.
- KF-94 lower corner finish: keep the same radius on all four corners and increase the actual face-conforming panel grid to 80×56 so the lower rounded contour is rendered smoothly, not only described by metadata.


## KF-94 accessory reconstruction (2026-12-18)
- Reconstruct the face accessory as a four-panel, face-conforming KF-94 tri-fold shell: left/right and upper/lower fabric panels, a raised nose-to-chin center weld, paired angled upper/lower fold seams, wrapped cheek-side gusset seams, flexible shaped nose wire and rolled perimeter binding.
- Keep the existing lower-face fit, identical rounded-corner radius, 80×56 backing mesh, KF94 product marking, and original straight ear-band endpoints. Do not change the hanger/ear-loop placement while refining the shell.
- The user's current priority is the KF-94 mask only; wings are on hold and must not be modified as part of this task.


## KF-94 front fold and rounded silhouette refinement (2026-12-18)
- Make the KF-94 mask visibly V-folded in front view/profile: the central nose bridge is the forward apex and both left/right shell halves recede toward the cheeks. Use a broad smooth fold profile plus a softly rounded central ridge, not a flat frontal plate.
- Increase the shared rounded-rectangle corner radius to 0.064 on all four corners. The face-conforming backing mesh, four shell panels, perimeter binding and original straight ear loops all follow the same rounded silhouette.
- Regression must measure the real center-to-cheek depth difference and fold angle on the generated 80×56 backing mesh, in addition to face clearance and corner radius.


## KF-94 lower-corner finish and ear-loop contact (2026-12-18)
- Both ear elastics keep their existing mask-side anchor, sweep around the outside of the cheeks, and physically terminate at the lower-outer corner of the corresponding ear. The endpoint is derived from the ear sphere's actual transform and mirrored for left/right.
- All four mask corners use one 0.075 radius, with the upper and lower boundary profiles generated from the same symmetric rounded-rectangle function. Increase backing resolution to 112×80 and perimeter arc sampling to 48 steps per corner.
- Regression compares the real upper/lower vertex profiles and the ear-loop tube end-ring centroids against the calculated ear-contact endpoints. Do not treat metadata flags alone as proof of contact or corner symmetry.


## Wing model reconstruction from user reference (2026-12-19)
- Replace the prior flat feather sheets plus eight repeated miniature-wing copies with one mirrored pair of sculpted volumetric wings. Use rounded feather volumes with elliptical cross-sections, overlapping primary/secondary feathers, three covert rows and a shoulder-cover row (six visible structural rows in the generated model).
- Preserve the original six shoulder/back anchors, outer wing silhouette envelope, body-SDF rear clearance and the existing back-accessory slot/persistence interface.
- Keep shafts and barbs subtle; dispose their LineSegments geometry/materials together with the feather Mesh on unequip.


## Crochet is a texture mode (2026-12-19)
- The amigurumi/crochet finish is one option inside the existing Texture picker, not a separate character skin, outfit layer or top-level toggle.
- Store it through the existing v1 texture field as crochet; do not create or save a separate skin property. Older v1 records without skin continue using their existing texture value, with missing texture falling back to clay.
- Migrate records from the short-lived interim implementation with skin='crochet' to texture='crochet' on restore. Crochet is mutually exclusive with fur, brick, glass, jelly, holo and chrome, and must restore the original character materials before another texture mode is applied.


## Reference-driven crochet refinement (2026-12-19)
- Match the uploaded amigurumi lion turnaround: pale ivory face/body, apricot-orange back mane/forelock/tail tuft, and alternating crimson/marigold crochet blocks across the full radial width of the mane ring.
- The crochet ring has its own full-band colour, height and roughness maps; do not reuse the smooth casino-chip stripe map for this mode. The rear mane uses radial UVs and concentric crochet rounds; restore its original UV attribute when leaving the texture.
- Keep the crochet finish mutually exclusive in the existing Texture picker. The forelock uses a larger stitch preset than the face/body so it reads as a separate sewn tuft. Preserve existing model geometry and non-crochet appearances.
