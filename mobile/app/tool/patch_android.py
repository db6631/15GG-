"""flutter create 로 만든 android 폴더에 15GG 설정을 넣는다 (여러 번 돌려도 안전)."""
import re, pathlib
m = pathlib.Path('android/app/src/main/AndroidManifest.xml')
s = m.read_text()
if 'android.permission.INTERNET' not in s:
    s = s.replace('<application', '<uses-permission android:name="android.permission.INTERNET"/>\n    <application', 1)
s = re.sub(r'android:label="[^"]*"', 'android:label="15GG"', s, count=1)
https = '''        <intent>
            <action android:name="android.intent.action.VIEW" />
            <data android:scheme="https" />
        </intent>
'''
if 'android:scheme="https"' not in s:
    if '<queries>' in s:
        s = s.replace('<queries>', '<queries>\n' + https, 1)
    else:
        s = s.replace('</manifest>', '    <queries>\n' + https + '    </queries>\n</manifest>', 1)
m.write_text(s)
print('manifest ok')
