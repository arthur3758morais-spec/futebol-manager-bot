@echo off
setlocal
cd /d "%~dp0"

if not exist "data" mkdir "data"

:loop
if exist "parar.flag" (
  del "parar.flag" >nul 2>&1
  exit /b 0
)

echo.>> "data\erros.log"
echo [%date% %time%] iniciando bot>> "data\erros.log"
"C:\Program Files\nodejs\node.exe" src\index.js 2>> "data\erros.log"
echo [%date% %time%] bot parou (codigo %errorlevel%), reiniciando em 10s>> "data\erros.log"
ping -n 11 127.0.0.1 >nul
goto loop
