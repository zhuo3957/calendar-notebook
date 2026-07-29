@echo off
chcp 65001 >nul
echo ============================================
echo   📅 日历记事本 - 本地服务器
echo ============================================
echo.
echo 启动后请用浏览器打开：
echo   本地测试: http://localhost:3000
echo   手机访问: http://你的电脑IP:3000
echo.
echo 按 Ctrl+C 停止服务器
echo ============================================
echo.

:: 检查是否安装了 npx
where npx >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ 未找到 npx，请先安装 Node.js
    pause
    exit /b 1
)

:: 启动本地服务器
npx serve . -l 3000 --no-clipboard

pause
