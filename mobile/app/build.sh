#!/usr/bin/env bash
# 15GG 앱 빌드 (말씀넘김과 같은 방식: 서버에서 플러터로 빌드)
# 사용법: API_BASE=https://내서버주소 ./build.sh
#   API_BASE 를 비우면 샘플 데이터로 도는 체험용 앱이 나온다.
set -euo pipefail
cd "$(dirname "$0")"
if [ ! -d android ]; then
  flutter create --org kr.gg15 --project-name gg15 --platforms android .
  rm -f test/widget_test.dart
fi
python3 tool/patch_android.py
flutter pub get
DEFINE="--dart-define=API_BASE=${API_BASE:-}"
flutter build apk --release $DEFINE
if [ -f android/key.properties ]; then
  flutter build appbundle --release $DEFINE
fi
ls -la build/app/outputs/flutter-apk/ build/app/outputs/bundle/release/ 2>/dev/null || true
