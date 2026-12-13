@echo off
chcp 65001 >nul
title Futebol Manager Bot
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo ERRO: Node.js nao encontrado. Instale em https://nodejs.org
  echo.
  pause
  exit /b 1
)

REM 1) Configuracao
if not exist .env (
  echo Configuracao inicial...
  node scripts\setup.mjs
)

node scripts\setup.mjs --check
if errorlevel 1 (
  echo.
  echo Configure com CONFIGURAR.bat e tente de novo.
  echo.
  pause
  exit /b 1
)

REM 2) Dependencias
if not exist node_modules (
  echo Instalando dependencias...
  call npm install
  if errorlevel 1 (
    echo ERRO no npm install.
    pause
    exit /b 1
  )
)

echo.
echo Registrando comandos no Discord...
call npm run deploy
echo.

REM 3) Ligar o bot em segundo plano (fica rodando sozinho, sem janela)
echo Iniciando o bot em segundo plano...
wscript.exe "%~dp0iniciar-oculto.vbs"
timeout /t 3 /nobreak >nul

echo.
echo O bot foi iniciado em segundo plano e reinicia sozinho se cair.
echo Log: %~dp0data\bot.log
echo Para parar: use PARAR-BOT.bat
echo.
timeout /t 5 /nobreak >nul
exit /b 0
