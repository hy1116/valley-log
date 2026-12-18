---
name: release-mod
description: Valley Log 모드의 새 버전을 낸다. 버전을 올리고, 릴리스 zip을 빌드해 게임에서 시험하게 하고, 공지와 TODO를 고친 뒤 커밋·푸시하고 사이트가 새 버전을 내려 주는지 확인한다. 사용자가 /release-mod [버전]을 입력할 때만 쓴다.
argument-hint: "[버전, 예: 1.13.0 (생략하면 마이너 버전을 하나 올린다)]"
disable-model-invocation: true
---

# 모드 배포

낼 버전: $ARGUMENTS

푸시하면 사이트가 배포되고, 사이트는 `mod/dist`에서 가장 높은 버전의 zip을 모든 이용자에게 내려 준다. 한 번 나간 zip은 이용자가 받았을 수 있으니 **같은 버전으로 다시 만들거나 덮어쓰지 않는다.** 문제가 있으면 다음 버전을 낸다.

## 0. 이 컴퓨터에서 할 수 있는지

모드 빌드에는 Stardew Valley 1.6과 SMAPI 4가 설치되어 있어야 한다. 게임이 있는 Mac이나 Windows PC가 아니면 여기서 멈추고, 할 일을 `TODO.md`에 적자고 말한다.

## 1. 준비

1. `git pull --ff-only`, 그리고 `git status`. 버전 파일이나 `mod/dist`에 이미 변경이 있으면 다른 세션이 배포를 준비 중일 수 있다. 무엇인지 보여 주고 이어서 할지 묻는다.
2. 지난 배포 이후 바뀐 것을 모은다: `git log --oneline <마지막 zip을 추가한 커밋>..HEAD -- mod/ src/main/java/com/valleylog/` 정도로 보고, 이번 버전에 무엇이 들어가는지 사용자에게 한두 줄로 말한다. 모드 쪽 변경이 없으면 낼 이유가 있는지 묻는다.
3. 버전을 정한다. 인자가 없으면 `mod/ValleyLog/manifest.json`의 버전에서 마이너를 하나 올린다(1.12.0 → 1.13.0). `mod/dist`에 그 버전 zip이 이미 있으면 멈추고 묻는다.
4. **서버가 먼저 받을 수 있어야 한다.** 새 모드가 보내는 필드나 API를 서버가 처리하는지 확인한다. 서버 변경이 아직 `origin/main`에 없다면 이번 커밋에 같이 들어가야 한다(같은 배포로 나간다). 서버가 거부하는 값을 보내면 그 이용자의 동기화가 멈춘다(`Sync/SnapshotLimits.cs`).

## 2. 확인과 빌드

1. `dotnet test mod/ValleyLog.Tests`
2. `mod/ValleyLog/ValleyLog.csproj`의 `<Version>`과 `mod/ValleyLog/manifest.json`의 `"Version"`을 둘 다 같은 값으로 바꾼다.
3. `dotnet build mod/ValleyLog -c Release`. 게임의 `Mods` 폴더에 설치되고 `mod/dist/ValleyLog <버전>.zip`이 만들어진다. 게임 위치를 못 찾으면 `mod/README.md`대로 `-p:GamePath=...`를 넘긴다.
4. zip 안의 `ValleyLog/manifest.json` 버전이 맞는지, `config.json`이 들어 있지 않은지 확인한다(`unzip -l`, `unzip -p`).

## 3. 게임에서 시험 (사용자가 한다)

사용자에게 게임을 켜서 시험해 달라고 하고, 결과를 들을 때까지 커밋하지 않는다. 이번 변경에 맞춰 무엇을 보면 되는지 짧게 적어 준다. 보통은 다음과 같다.

- SMAPI 콘솔에 오류 없이 새 버전이 뜨는지
- 세이브를 불러오면 대시보드에 바로 반영되는지(`valleylog_status`, `valleylog_sync`)
- 이번에 바뀐 기능이 실제로 보이는지

시험한 운영체제와 날짜, 시험하지 못한 것(macOS, 멀티플레이 등)을 `TODO.md`의 해당 항목에 적는다. 문제가 있으면 고치고 2번부터 다시 한다. 아직 커밋 전이라 같은 버전으로 다시 빌드해도 된다.

## 4. 공지와 TODO

- `frontend/src/notices.ts` 맨 위에 공지를 추가한다. `id`는 `'<오늘 날짜>-mod-<버전의 점을 하이픈으로>'`(예: `'2026-12-17-mod-1-12-0'`), 제목은 `'모드 <버전>: <가장 눈에 띄는 변화>'`. 이용자 눈높이의 해요체로 쓰고 기술 용어를 피한다. 새로 공개되는 데이터가 있으면 농장 주소를 아는 사람에게 보인다는 점을 적는다. 마지막 문단은 업데이트 방법이다:
  > 농장의 모드 탭에서 업데이트를 받아, 게임을 끄고 지금 쓰는 ValleyLog 폴더에 덮어쓰면 돼요. 예전 폴더를 지우면 농장 연결이 끊기니 지우지 마세요.
- 개인정보 처리방침(`PrivacyPage.tsx`)과 달라지는 것을 모으게 됐다면 공지를 먼저 올리는 규칙(CLAUDE.md)을 따른다. 이 경우 사용자에게 먼저 묻는다.
- `TODO.md`에서 이번 배포로 끝난 항목을 체크한다.
- `cd frontend && npm run build && npm run lint`

## 5. 커밋과 확인

1. `git status`를 보고 바꾼 파일만 이름으로 스테이징한다: 버전 파일 두 개, 새 zip, `notices.ts`, `TODO.md`, 같이 나가는 서버 변경.
2. 커밋 제목은 `모드 <버전> 배포: <바뀐 것 요약>`.
3. 다시 `git pull --ff-only` 후 푸시한다.
4. 몇 분 뒤 `curl -s https://valleylog.hypepia.com/actuator/info`에 커밋이 보이고 `curl -s https://valleylog.hypepia.com/api/mod/latest`가 새 버전을 돌려주는지 확인한다. 안 바뀌면 빌드가 실패했을 수 있다(다음 푸시까지 다시 시도하지 않는다). 사이트를 돌리는 Mac이면 배포 로그를 보고, 아니면 사용자에게 알린다.

끝나면 낸 버전, 들어간 변경, 시험한 것과 못 한 것을 짧게 보고한다.
