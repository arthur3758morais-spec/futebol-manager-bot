@echo off
cd /d "%~dp0"
echo parar> "parar.flag"
powershell -NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { ($_.Name -eq 'node.exe' -and $_.CommandLine -match 'src\\index.js') -or ($_.Name -eq 'cmd.exe' -and $_.CommandLine -match 'rodar-bot') } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }"
del "parar.flag" >nul 2>&1
echo.
echo Bot parado. Para ligar de novo, use o atalho "Futebol Bot" ou reinicie o PC.
pause
