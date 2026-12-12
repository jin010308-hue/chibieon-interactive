# Chibieon 작업 규칙

## 프로젝트 식별 (혼동 금지)
- 서비스: https://chibieon-interactive.vercel.app/
- Vercel 프로젝트 `chibieon-interactive` · Project ID `prj_J78UibSh0wYGJWh0Q0TihnUdqBAl` · Team ID `team_LtnP4uP3GiSq0aZNYuXaW51V`
- `chibion-interactive`(e 없음)는 **다른 프로젝트**다. 연결·배포 대상으로 쓰지 않는다.
- 새 Vercel 프로젝트를 만들거나 기존 프로젝트를 교체하지 않는다. 배포는 GitHub `main` push → Vercel Git 연동.
- `git push --force`, `reset --hard`, 브랜치 초기화 금지.

## 철칙: AR 화면에서 캐릭터가 사라지지 않는지 업데이트마다 가장 먼저 확인한다
`index.html`을 수정한 뒤에는 다른 확인보다 먼저 아래를 실행하고, 통과하지 못하면 커밋·배포하지 않는다.

```bash
npm install          # 최초 1회 (three.js r128 로컬 사본)
npm test             # = test:ar(AR 캐릭터 표시, 먼저) → test:guards(기존 수정 사항 회귀). 실패 시 exit 1
```

- 검사 내용: 카메라 AR 진입/재진입/촬영 후/WebXR 실패 폴백에서 캐릭터 메시가 보이고, 화면 안에 투영되고,
  실제 픽셀로 그려지는지(캐릭터 메시를 숨긴 화면과 비교), 캔버스가 카메라 영상 위에 있는지.
  WebXR 실기기 경로는 헤드리스에서 돌릴 수 없어 정적 가드(CSS·`keepARCanvasVisible`·`updateXRHitTest`)로 확인한다.
- 실패 스크린샷: `test-results/`
- 아래 AR 보호 코드를 지우거나 약화하지 말 것:
  `html.ar-active` / `html.ar-xr` 캔버스 CSS, `keepARCanvasVisible()`, `animate()` 첫머리의 AR 가드,
  `updateXRHitTest()`의 폴백 위치 지정, `startWebXR()` 실패 시 정리 코드.
- 테스트가 실제 버그를 못 잡는 걸 발견하면 테스트를 먼저 고친다. 통과시키려고 기준을 낮추지 않는다.
- 실기기(iOS Safari, Android Chrome) AR은 배포 후 사람이 한 번 더 확인한다.

## AR 방식: 모든 브라우저에서 카메라 AR 하나로 통일 (사용자 결정, 2026-12-11)
- 카카오톡 인앱·크롬·사파리 모두 카메라 영상 위에 치비언을 겹치는 모드만 쓴다. `USE_WEBXR = false` 유지.
- WebXR(바닥 인식) 모드는 크롬에서 시점이 달라지고 '먼저 바닥을 탭해서…' 문구와 함께 촬영이 막혀 사용자가 거부했다.
  다시 켜지 않는다. XR 코드는 남아 있지만 호출되지 않는다.

## 사진 파일 규칙 (AR 촬영 · 📷 캡처 · 찰흙 사진)
- 형식은 항상 JPEG(`image/jpeg`, `.jpg`). 모바일 기본 사진 앱이 모두 연다. PNG(투명 배경)·WebP 금지.
- 저장 경로: iOS는 공유 시트(`navigator.share`)의 '이미지 저장' → 사진 앱. iOS에서 `<a download>`는
  '파일' 앱으로 가므로 쓰지 않는다. Android/데스크톱은 `<a download>` → 다운로드 폴더(갤러리에 표시).
- 인앱 브라우저(카카오톡·인스타그램·네이버 등)는 다운로드가 조용히 실패한다. 저장 시 공유 시트가 있으면 쓰고,
  없으면 안내 + '기본 브라우저로 열기'(카카오톡: `kakaotalk://web/openExternal?url=…`, 안드로이드: `intent://`)를 보여준다.
- 파일명: `chibion[-ar|-clay]-YYYYMMDD-HHMMSS.jpg` (덮어쓰기 방지).

## 되돌리면 안 되는 기존 수정 사항 (`npm run test:guards`가 확인)
- 문구 '이 기기는 바닥 인식을 지원하지 않아 카메라 모드를 열었어요' 및 유사 문구 재노출 금지. 바닥 인식 실패는 조용히 카메라 AR로 폴백.
- 찰흙 모드: 새로 누를 때마다 `addAffection(12, x, y)` 보상 (누르고 있는 동안 반복 지급 아님).
- 케이크: `propCake.position.set(0, 0.52, 0.44)` — 손바닥이 접시 밑받침을 받치는 높이. "더 높이"는 이미 반영된 값이므로 세션마다 올리지 않는다.
- 진행 저장: localStorage `chibion-progress-v1`, `format: 'chibion-progress'`, `version: 1`. 키·형식을 바꾸면 기존 사용자 데이터가 사라지므로 바꿀 땐 마이그레이션 필수.
- 3D 인터랙션(배·머리·볼·갈기·꼬리), 효과음, 표정, 애정도/레벨 해금, 사원증·칩 갈기 디자인은 삭제·단순화하지 않는다.

## 소품 손 구분 (`grip`)
- 손 소품은 `grip: 'one'`(한 손, `holdHand`) 또는 `'two'`(두 손)를 반드시 가진다. 새 손 소품을 추가할 때도 지정한다.
  현재: 한 손 = 돋보기·잠자리채·뿅망치·광선검·손선풍기(오른손), 두 손 = 카메라·네잎클로버 꽃다발·선물상자.
- 한 손 소품은 `mount: 'arm'` + `handQuat(포즈, 위, 앞)`으로 오른손에 붙인다(팔 동작을 따라감).
- 탈것(`slot: 'ride'`)은 `rideLift`를 가진다(자전거·오토바이 = `BIKE_LIFT`). 페달 동작은 자전거만.
- 이모트가 손을 가져가는지는 `emoteTakesHands()` 한 곳에서만 판단한다(소품 표시·코스튬 슬롯 모두 이 함수 사용).

## 👋 인사 (사용자 결정, 2026-12-12)
- 인사 버튼은 점프하지 않는다. 인삿말 + 손 흔들기(숨은 이모트 `greet`, 감정표현 패널 13종에는 안 보임).
- 손 흔들기는 `waveArm()`(올리기 → 좌우 흔들기 + 손목 비틀림 → 내리기) + `greetPose()`(머리 기울임·끄덕임·몸 흔들림)를
  인사 버튼과 👋 안녕 이모트가 함께 쓴다.
- 한 손 소품: 소품을 쥔 채 다른 손으로 흔든다. 두 손 소품: 인삿말만 하고 손은 소품에서 떼지 않는다.

## 사원증 이름
- 하단 바 '인사' 옆 '이름' 버튼 → 입력창. 최대 10자, 비우면 기본 '치비언'. 진행 저장의 `badgeName` 필드에 보관
  (필드 추가만 했으므로 `chibion-progress-v1`·`version: 1` 그대로).
- 사원증 텍스처는 512×640(2배)로 그린다. 초상화는 `drawBadgePortrait()`.
- 사원증은 항상 옷·착용 소품 위 (사용자 결정, 2026-12-12): `updateBadgeLift()`가 착용 상태가 바뀔 때마다
  카드 앞을 레이캐스트해 카드·클립을 앞으로 내고 목줄 앞부분을 따라오게 한다. 손에 든 소품·탈것·팔은 예외
  (몸 앞에 들고 있는 물건이라 사원증이 그 앞에 뜨면 부자연스러움). 코스튬 32종 × (단독·목도리) 가드로 확인.

## 구조
- 빌드 없음. `index.html` 한 파일. 외부: Tailwind Play CDN, three.js r128(cdnjs), Google Fonts.
- 하단 바: 애교 · 인사 · 이름 · (찰칵) · 360° · 🎯 정면 보기 · 📷 캡처(맨 오른쪽, 일반/찰흙/AR 모두 동작).
