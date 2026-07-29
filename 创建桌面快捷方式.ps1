# 日历记事本 - 创建桌面快捷方式
# 右键此文件 → 使用 PowerShell 运行

$appPath = Split-Path -Parent $MyInvocation.MyCommand.Path
$htmlPath = Join-Path $appPath "index.html"
$shortcutPath = [Environment]::GetFolderPath("Desktop") + "\日历记事本.url"

$WshShell = New-Object -ComObject WScript.Shell
$Shortcut = $WshShell.CreateShortcut($shortcutPath)
$Shortcut.TargetPath = $htmlPath
$Shortcut.IconLocation = "C:\Program Files\internet explorer\iexplore.exe,12"
$Shortcut.Save()

Write-Host "✅ 桌面快捷方式已创建：日历记事本" -ForegroundColor Green
Write-Host ""
Read-Host "按 Enter 退出"
