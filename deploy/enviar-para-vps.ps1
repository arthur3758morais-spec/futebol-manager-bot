param(
  [Parameter(Mandatory = $true)][string]$Servidor,
  [string]$Usuario = 'ubuntu',
  [string]$Chave = ''
)

# Uso:
#   powershell -ExecutionPolicy Bypass -File deploy\enviar-para-vps.ps1 -Servidor 123.45.67.89
#   powershell -ExecutionPolicy Bypass -File deploy\enviar-para-vps.ps1 -Servidor 123.45.67.89 -Chave C:\Users\Voce\Downloads\ssh-key.key

$ErrorActionPreference = 'Stop'
$projeto = Split-Path -Parent $PSScriptRoot
Set-Location $projeto

Write-Host "📦 Empacotando o bot (sem node_modules, sem logs antigos)..."
$itens = @(
  'src', 'config', 'scripts', 'deploy',
  'package.json', 'package-lock.json',
  'Dockerfile', 'docker-compose.yml',
  '.env', '.env.example'
)
tar -czf bot.tgz @itens
tar -czf dados.tgz --exclude=data/bot.lock --exclude=data-test data

$destino = "$Usuario@$Servidor"
$scpArgs = @()
if ($Chave) { $scpArgs += @('-i', $Chave) }

Write-Host "🚀 Enviando para ${destino}:~/ ..."
& scp @scpArgs bot.tgz dados.tgz "${destino}:~/"

if ($LASTEXITCODE -ne 0) {
  Write-Host "❌ Falha no envio. Confira o IP, o usuário (ubuntu) e a chave SSH." -ForegroundColor Red
  exit 1
}

Write-Host ""
Write-Host "✅ Arquivos enviados. Agora conecte na VPS e rode:" -ForegroundColor Green
Write-Host ""
Write-Host "   ssh $Usuario@$Servidor"
Write-Host "   mkdir -p ~/futebol-manager-bot && cd ~/futebol-manager-bot"
Write-Host "   tar -xzf ~/bot.tgz && tar -xzf ~/dados.tgz"
Write-Host "   rm -f data/bot.lock"
Write-Host "   sudo bash deploy/instalar-vps.sh"
