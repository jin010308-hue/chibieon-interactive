# Chibieon 작업 규칙

## 철칙: AR 화면에서 캐릭터가 사라지지 않는지 업데이트마다 가장 먼저 확인한다
`index.html`을 수정한 뒤에는 다른 확인보다 먼저 아래를 실행하고, 통과하지 못하면 커밋·배포하지 않는다.

```bash
npm install          # 최초 1회 (three.js r128 로컬 사본)
npm run test:ar      # 실패 시 exit 1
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

## 사진 파일 규칙 (AR 촬영 · 📷 캡처 · 찰흙 사진)
- 형식은 항상 JPEG(`image/jpeg`, `.jpg`). 모바일 기본 사진 앱이 모두 연다. PNG(투명 배경)·WebP 금지.
- 저장 경로: iOS는 공유 시트(`navigator.share`)의 '이미지 저장' → 사진 앱. iOS에서 `<a download>`는
  '파일' 앱으로 가므로 쓰지 않는다. Android/데스크톱은 `<a download>` → 다운로드 폴더(갤러리에 표시).
- 파일명: `chibion[-ar|-clay]-YYYYMMDD-HHMMSS.jpg` (덮어쓰기 방지).

## 구조
- 빌드 없음. `index.html` 한 파일. 외부: Tailwind Play CDN, three.js r128(cdnjs), Google Fonts.
- 하단 바: … 360° · 🎯 정면 보기 · 📷 캡처(맨 오른쪽, 일반/찰흙/AR 모두 동작).
