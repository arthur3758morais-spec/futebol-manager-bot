@echo off
chcp 65001 >nul
title Configurar Futebol Manager Bot
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo ERRO: Node.js nao encontrado.
  echo Baixe em https://nodejs.org e instale, depois rode este arquivo de novo.
  echo.
  pause
  exit /b 1
)

node scripts\setup.mjs
echo.
pause
