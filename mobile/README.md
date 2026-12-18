# 15GG 앱 (베타)

롤 전적 + **진 판만 AI가 돌아봐 주는** 앱. 2차 시안(어두운 바탕 + 금색) 그대로.

```
api/   앱 전용 서버 (Node, 의존성 없음). 라이엇 키·제미나이 키는 여기에만.
app/   플러터 앱 (안드로이드)
```

## 베타 규칙 (코드에 반영됨)
- 광고·결제·PRO 없음, MMR 없음, 실시간 인게임 정보 없음
- AI는 **내 플레이만** 분석, 다른 사람 평가 안 함
- AI 분석은 진 판에서 **직접 눌러야** 시작, **하루 3회**(한국 시간 0시 초기화, 서버가 기기별로 셈)
- 만든 리포트는 서버에 저장 → 다시 봐도 횟수 안 씀, AI가 실패하면 차감 안 함
- 라이엇 개인 키 한도(1초 20번, 2분 100번)를 서버가 줄 세워서 지킴, 경기 데이터는 한 번 받으면 저장

## 1. 서버 띄우기 (도랭킹 서버 같은 상시 서버)
```bash
cd mobile/api
cp .env.example .env   # RIOT_API_KEY, GEMINI_API_KEY 채우기
npm start              # 포트 8787
```
주소: `/health`, `/api/profile`, `/api/matches`, `/api/match`, `/api/usage`, `/api/report`, `/api/analyze`, `/api/delete`
약관 `/terms`, 개인정보처리방침 `/privacy` 도 이 서버가 보여 줌 (라이엇 신청서에 넣을 주소).

## 2. 앱 빌드 (말씀넘김과 같은 방식)
```bash
cd mobile/app
API_BASE=https://서버주소 ./build.sh
```
- 처음 한 번 `flutter create` 로 android 폴더를 만들고 인터넷 권한·앱 이름(15GG)을 넣음
- `API_BASE` 를 비우면 **샘플 데이터로 도는 체험용 앱** (화면 확인용)
- 플레이 업로드용 aab 는 `android/key.properties`(업로드 키) 가 있을 때만 만듦
- 패키지 이름: `kr.gg15.gg15`

## 화면
시작(라이엇 ID 입력) → 홈(티어·최근 10판·많이 한 챔피언·"방금 진 판 분석" 카드) / 전적(솔랭·자랭 필터, 분석하기·리포트 표시) / 경기 상세(내 평균과 비교, 팀 골드 차이) / AI 리포트(확인 → 분석 → 요약·바꿀 3가지·잘한 점, 다 쓰면 안내) / AI 코칭 탭 / 설정(라이엇 ID 변경, 말투, 약관, 내 데이터 삭제)

## 깃허브에서 자동 빌드
`flutter-beta` 브랜치에 `mobile/app` 이 바뀌면 깃허브 액션(공개 저장소라 무료)이 APK를 만든다.
Actions 탭 → "15GG 베타 APK" → 맨 아래 Artifacts 에서 받는다 (zip 안에 apk).
실제 서버에 붙이려면 저장소 Settings → Secrets and variables → Actions → Variables 에 `API_BASE` 를 넣고 다시 실행.
