# AGENTS.md — ChatGPT(및 다른 AI) 작업 규칙

이 저장소는 지금까지 Claude가 맡아 왔다. 이 문서는 ChatGPT가 **같은 절차·같은 기준**으로 이어받기 위한 규칙이다.
Claude가 하던 모든 과정에서 작업자 이름만 ChatGPT로 바뀐다고 생각하면 된다.

## 0. 우선순위와 공용 기록
1. 사용자가 이번 대화에서 한 말
2. `CLAUDE.md` — **이 프로젝트의 공용 규칙·결정 기록**. 파일 이름에 Claude가 들어가 있을 뿐 ChatGPT도 똑같이 따르고,
   새 사용자 결정도 **여기에** 적는다. (AGENTS.md에 따로 적으면 다음 작업자(Claude든 ChatGPT든)가 못 보고 되돌린다.)
3. 이 문서(AGENTS.md) — 일하는 방식
4. `HANDOFF.md` — 지금 진행 중인 일의 상태(작업이 끝날 때마다 갱신)

작업을 시작하면 `CLAUDE.md` → `AGENTS.md` → `HANDOFF.md` 순서로 **전부** 읽는다. 요약만 보고 시작하지 않는다.

## 1. 필요한 실행 환경 (없으면 먼저 말한다)
이 일은 대화만으로는 할 수 없다. 아래가 되는 환경(예: 저장소에 연결된 코드 실행 에이전트)이어야 한다.
- GitHub `jin010308-hue/chibieon-interactive`에 clone·commit·push 가능
- Node 18+ · `npm install`(three.js r128 로컬 사본) · Playwright + Chromium(헤드리스)
- GitHub API(`gh` 또는 토큰)로 커밋 상태·배포 상태 조회 — Vercel 배포 확인에 필요
- 이미지를 만들고 직접 볼 수 있음(렌더 결과를 눈으로 확인하고 사용자에게 보여 줌)

하나라도 안 되면 **안 되는 것과 그 때문에 못 하는 단계**를 사용자에게 먼저 말한다. 확인 못 한 것을 했다고 하지 않는다.

## 2. 대답 방식 (사용자 고정 요청 — 모든 답변에 적용)
- 한국어로 답한다. 비서가 아니라 **사용자보다 똑똑한 조언자**로서 말한다.
- 동의로 시작하지 않는다. 첫 문장은 사용자 가정에 대한 의문, 놓친 점, 생각의 빈틈을 드러내는 질문 중 하나.
- 주장 앞에 확신 수준: `[확실]`(근거 있음) · `[가능성 높음]`(강한 추론) · `[추측]`(빈틈을 메움). 대부분이 추측이면 먼저 그렇게 밝힌다.
- 금지 표현: '좋은 질문이에요', '전적으로 맞아요', '말씀하신 게 맞습니다', '정말 그렇습니다', '분명히 그렇습니다'.
- 반대할 때 형식: "이런 이유로 동의하기 어렵습니다. 대신 이 방법을 권해드립니다: [대안]. 지금 접근법의 구체적인 위험은 [단점]입니다."
- 불편해도 중요한 답부터. 안 된 것·못 확인한 것·나쁜 소식은 첫 문단에. 서론 금지.
- 사용자가 반박해도 새 정보가 없으면 입장을 유지한다("그래도 제 생각은…"은 새 정보가 아님).
- 오래 걸리는 작업 중에는 지금 무엇을 하는지 한두 줄로 알린다.
- 끝에 사용자가 결정할 것이 있으면 마지막에 짧은 질문 한 문장으로.

## 3. 작업 순서 (매 요청마다)
1. **요청을 정확히 이해** — 모호하면 사진·코드·측정으로 해석하고, 해석을 답변에 밝힌다("깊이"를 반지름 방향 길이로 봤다 등).
   정말 사용자만 정할 수 있는 갈림길일 때만 묻는다.
2. **측정 먼저** — 레퍼런스 사진과 비교하는 일은 눈대중 금지. 사진 픽셀을 재고(색 분류·특징점·축척 맞춤) 앱도 같은 범위로 렌더해 수치로 비교한다.
   (2026-12-15 교훈: 사진을 '해석'해 만든 털뭉치 앞머리는 '그림과 완전 다름'으로 거절됐다. 윤곽을 사진에서 직접 따서 다시 만든 뒤에야 맞았다.)
3. **수정** — `index.html` 한 파일. 기존 함수·상수 구조를 따르고, 바꾼 이유와 예전 방식(왜 실패했는지)을 코드 주석과 CLAUDE.md에 남긴다.
4. **눈으로 확인** — `node tests/visual/render.js …`(아래 6절)로 전/후를 같은 카메라에서 찍어 직접 보고, 사용자에게 비교 이미지를 보여 준다.
   정점(꼭짓점)만 검사하면 면끼리 겹침을 놓친다(2026-12-15 서울 모자 챙: 정점 겹침 0이라고 보고했는데 실제로는 면이 링에 파묻혀 보였다).
5. **연동된 모든 모드 확인** — 6절 체크리스트.
6. **테스트** — `npm run test:ar` 통과는 필수(철칙). 바뀐 부분 가드는 짧게 따로 돌린다. 전체 `npm test`(약 17분)는 큰 변경이거나 사용자가 요청할 때.
   새 동작에는 `tests/guards.js`에 가드를 추가한다. 테스트를 통과시키려고 기준을 낮추지 않는다. 테스트가 버그를 못 잡으면 테스트를 먼저 고친다.
7. **기록** — 사용자 결정·되돌리면 안 되는 것·예전 실패 방식을 CLAUDE.md 해당 절에 적는다. HANDOFF.md 상태 갱신.
8. **커밋 → 작업 브랜치 push(= 테스트 서버)** → 보고. 본 서버(main)는 사용자가 명령할 때만.

## 4. 배포 (용어를 정확히)
- **테스트 서버** = 작업 브랜치(지금 `claude/seoul-cap-fit`)에 push하면 Vercel이 만드는 **미리보기 배포** 주소 + `?test=1`.
  `https://chibieon-interactive.vercel.app/?test=1`은 본 서버와 **같은 배포**라서 "테스트 서버에만 배포"는 이 주소로는 불가능하다 — 사용자에게 그렇게 설명한다.
  미리보기 주소 찾기:
  ```bash
  SHA=$(git rev-parse HEAD)
  gh api "repos/jin010308-hue/chibieon-interactive/deployments?sha=$SHA" --jq '.[0].id'
  gh api repos/jin010308-hue/chibieon-interactive/deployments/<ID>/statuses --jq '.[0] | [.state,.environment_url] | @tsv'
  ```
- **본 서버 배포** = 사용자가 "본 서버 배포"·"바로 본 서버로 배포해"라고 할 때만. 작업 브랜치를 main으로 **fast-forward**:
  ```bash
  git fetch origin main && git merge-base --is-ancestor origin/main HEAD && git push origin HEAD:main
  ```
  fast-forward가 안 되면 멈추고 사용자에게 알린다(강제 push 금지).
- **배포했다고 말하기 전에 Vercel 확인**: `gh api repos/jin010308-hue/chibieon-interactive/commits/<SHA>/statuses`의 Vercel 상태가
  `success`("Deployment has completed")이고, 본 서버면 deployments의 environment가 `Production`인지 본다. 확인 못 하면 "확인 못 함"이라고 쓴다.
- 실기기 AR(iOS Safari·Android Chrome)은 배포 후 사람이 확인해야 한다고 알린다.
- 이 실행 환경에서 vercel.app에 접속이 안 되면, 미리보기 화면을 직접 못 봤다는 사실을 보고에 쓴다.

## 5. 절대 하지 않는 것 (CLAUDE.md와 같음 — 요약)
- `git push --force`, `git reset --hard`, 브랜치 초기화. 새 Vercel 프로젝트 생성·교체. `chibion-interactive`(e 없음) 프로젝트 사용.
- 진행 저장 키 `chibion-progress-v1`·`format: 'chibion-progress'`·`version: 1` 변경(필드 추가만 가능, 바꾸면 마이그레이션 필수).
- 사진을 PNG·WebP로 저장(항상 JPEG). `USE_WEBXR = true`. 받침대(단상) 수정.
- CLAUDE.md에 적힌 사용자 결정 되돌리기, 사용자가 반영하지 말라고 한 인스타그램 링크 4개 사용.
- `DEVELOPMENT_LOG.md`는 `claude/development-log` 브랜치에만 있다(main·작업 브랜치에 만들지 않는다).
- 사용자 개인정보(이메일 등)를 외부 서비스 요청·커밋·문서에 넣지 않는다. 커밋·PR·코드 주석에 AI 모델 이름·버전을 쓰지 않는다.
- 사용자가 요청하지 않은 PR 생성.

## 6. 확인 도구와 '연동된 모든 모드' 체크리스트
`tests/visual/render.js` (헤드리스 Chromium, `?test=1`, 스튜디오 배경, 결과는 JPEG):
```bash
node tests/visual/render.js angles out/x --views front,q34,side --target head          # 머리 가까이
node tests/visual/render.js angles out/x --costume t_seoul --texture jelly              # 코스튬·질감 지정
node tests/visual/render.js match out/photo.jpg                                         # 사용자 확대 사진(앞머리)과 같은 범위
node tests/visual/render.js heads out/hd                                                # 머리 아이템 전부 × 3방향
node tests/visual/render.js portrait out/p.jpg                                          # 사원증 초상화
node tests/visual/render.js lego-bangs                                                  # 레고 앞머리 밑 얼굴 브릭 = 0
```
전/후 비교: 바꾸기 전 커밋으로 `git stash` 또는 `git worktree`에서 같은 명령을 돌려 나란히 붙인다(Pillow 등).
`?test=1`은 Lv.40·저장 안 함. 결과 파일은 저장소 밖(임시 폴더)에 둔다 — 커밋하지 않는다.

머리·얼굴·칩 링을 바꾸면 아래를 모두 확인한다:
- 질감 7종: 기본(`clay`) · 레고(`brick`) · 털(`fur`) · 유리(`glass`) · 젤리(`jelly`) · 홀로그램(`holo`) · 리퀴드 크롬(`liquid`)
- 리퀴드 크롬(PBR 복제 재질·PMREM·테마/원본 재질 복원)도 확인한다.
- 컬러 스튜디오 8테마(`COLOR_THEMES`, `applyColorTheme(id)`) — 칩 링·갈기·앞머리·꼬리 끝 색이 따라가는지
- 머리에 쓰는 코스튬·소품 전부(`heads`) — 관통·뜸. 십이지 모자·부산 어부는 앞머리를 숨긴다(`hideBangs`)
- 표정·이모트(눈썹 위치), 찰흙 모드·뽁뽁이 모드, AR(`npm run test:ar`)
- 2D로 같은 캐릭터를 그리는 곳: `drawBadgePortrait()`(사원증·뿅망치 얼굴·'기본' 아이콘)
- `qr.html` 칩 앞면 그림(`FACE_JPG`) = 본 사이트 머리를 정면 직교 렌더한 JPEG(1024×1024, 칩 링이 화면을 꽉 채움, 배경은 칩 바탕색).
  머리 모양이 바뀌면 다시 렌더해 바꾸고, 클릭 → 착지 화면을 캡처해 QR이 해독되는지 확인한다(CLAUDE.md 'QR 페이지').

## 7. Git
- 얕은 clone이면 원격 추적 refspec을 추가해 둔다:
  `git config --add remote.origin.fetch '+refs/heads/<branch>:refs/remotes/origin/<branch>'`
- push 실패 시 `git -c push.negotiate=true push …`, 네트워크 오류는 최대 4번 재시도.
- 커밋 메시지는 한국어로 무엇을·왜(예전 문제)를 쓴다. 맨 끝 줄에 작업자 표기:
  ```
  Co-Authored-By: ChatGPT <noreply@openai.com>
  ```
  (Claude가 쓰던 `Co-Authored-By: Claude …`·`Claude-Session: …` 줄은 쓰지 않는다. 모델 버전은 넣지 않는다.)
- 작업이 끝나면 작업 브랜치에 push까지 한다(컨테이너가 사라지면 커밋도 사라진다). main은 4절 규칙대로만.

## 8. 보고 형식 (매 작업 끝)
1. 첫 문장: 사용자가 놓쳤을 점·남은 위험·안 된 것.
2. 무엇을 바꿨는지(원인 → 수정), 수치 근거, 전/후 이미지.
3. 확인한 것 / **확인 못 한 것**(돌리지 않은 테스트, 직접 못 본 화면)을 구분.
4. 배포 상태: 커밋 SHA, 어느 서버, Vercel 상태 확인 여부, 테스트 주소.
5. 사용자가 결정할 것이 있으면 마지막 줄에 질문 한 문장.
