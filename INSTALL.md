# 설치 가이드

## 📦 Clawdbot Skills Starter Pack

구매해 주셔서 감사합니다!

## 사전 요구사항

- Clawdbot 설치 완료
- Node.js 18 이상
- 워크스페이스 설정 완료

## 설치 단계

### 1. 파일 압축 해제

다운로드한 `clawdbot-skills-starter-pack.zip` 파일을 워크스페이스에 압축 해제합니다.

```bash
cd ~/clawd  # 또는 당신의 워크스페이스 경로
unzip clawdbot-skills-starter-pack.zip
```

### 2. 스킬 복사

압축 해제된 스킬들을 워크스페이스로 복사합니다.

```bash
# 자동 설치 (권장)
./install.sh

# 또는 수동 설치
mkdir -p skills
cp -r daily-report skills/
cp -r smart-todo skills/
# ... 나머지 스킬들
```

### 3. 스킬 활성화

각 스킬의 `SKILL.md` 파일을 읽고 필요한 설정을 완료하세요.

#### Daily Report 시작하기

```bash
# cron 작업 추가
clawdbot cron add --schedule "0 9 * * *" --text "daily-report 실행"
```

#### Smart Todo 시작하기

워크스페이스에 `smart-todo-config.json` 생성:
```json
{
  "storage": "memory/todos.json",
  "defaultPriority": "normal"
}
```

### 4. 테스트

```bash
# Clawdbot과 대화
"daily-report 보여줘"
"오늘 할일 추가: 테스트 작업"
```

## 🎯 빠른 시작 (5분)

바쁘신 분들을 위한 최소 설정:

```bash
# 1. 압축 해제
unzip clawdbot-skills-starter-pack.zip
cd clawdbot-skills-starter-pack

# 2. 자동 설치
./install.sh

# 3. 아침 리포트 활성화
clawdbot cron add --schedule "0 9 * * *" --text "daily-report"

# 끝!
```

## 🔧 문제 해결

### 스킬이 작동하지 않아요
1. 워크스페이스 경로가 맞는지 확인
2. `SKILL.md` 파일이 올바른 위치에 있는지 확인
3. Clawdbot을 재시작: `clawdbot gateway restart`

### cron 작업이 실행되지 않아요
```bash
# cron 상태 확인
clawdbot cron list

# 수동 실행 테스트
# Clawdbot과 대화: "daily-report 실행"
```

### 설정을 어떻게 바꾸나요?
각 스킬 폴더의 `*-config.json` 파일을 편집하세요.

## 📚 다음 단계

1. 각 스킬의 `SKILL.md` 읽기
2. 개인 워크플로우에 맞게 설정 조정
3. 추가 스킬 탐색

## 💬 지원

- 이메일: [support email]
- Discord: [community link]
- 문서: 각 스킬의 SKILL.md

구매 후 30일간 이메일 지원이 포함됩니다.

## 🎁 보너스

- 스킬 업데이트: 무료 평생 제공
- 커뮤니티 액세스
- 새 스킬 출시 시 할인

---

즐거운 자동화 되세요! 🚀
