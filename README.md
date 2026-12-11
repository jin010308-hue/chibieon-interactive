# Chibieon (치비언) 인터랙티브

GKL 마스코트 3D 인터랙티브 페이지. 빌드 없음 — `index.html` 한 파일이 전부.

- 배포: https://chibieon-interactive.vercel.app/ (Vercel, 정적 사이트)
- 외부 의존: Tailwind Play CDN, three.js r128(cdnjs), Google Fonts

## 작업 흐름
1. `index.html` 수정
2. **검사 먼저**: `npm install` (최초 1회) → `npm test` (AR 캐릭터 표시 → 회귀 가드) — 실패하면 배포 금지 (CLAUDE.md 참고)
3. 로컬 확인: `npx serve .` 후 브라우저로 열기
4. `main`에 push → Vercel이 자동 배포 (GitHub 연동 후)
