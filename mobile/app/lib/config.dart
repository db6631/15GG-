/// 빌드할 때 서버 주소를 넣는다:
///   flutter build apk --dart-define=API_BASE=https://내서버주소
/// 비워 두면 체험용 샘플 데이터로 화면만 돌아간다.
const apiBase = String.fromEnvironment('API_BASE', defaultValue: '');
bool get demoMode => apiBase.isEmpty;

const termsUrl = String.fromEnvironment('TERMS_URL', defaultValue: '');
const privacyUrl = String.fromEnvironment('PRIVACY_URL', defaultValue: '');

const riotLegal =
    "15GG isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.";
