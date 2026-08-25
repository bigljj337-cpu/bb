@echo off
chcp 65001 > nul
echo ========================================================
echo   🥜 견과류 포장하기 앱 로컬 테스트 서버를 시작합니다
echo ========================================================
echo.
echo 브라우저에서 아래 주소로 접속하거나,
echo 같은 와이파이에 연결된 갤럭시 탭에서 PC IP로 접속하세요.
echo.
echo http://localhost:8080
echo.
python -m http.server 8080 || py -m http.server 8080 || npx http-server -p 8080
pause
