#!/usr/bin/env bash
# Instala o bot em uma VPS Linux (Ubuntu/Debian) já com o projeto copiado.
# Uso, dentro da pasta do projeto:
#   chmod +x deploy/instalar-vps.sh
#   sudo bash deploy/instalar-vps.sh
set -euo pipefail

cd "$(dirname "$0")/.."

if [ ! -f .env ]; then
  echo "❌ Crie o .env (copie de .env.example) antes de rodar este script."
  exit 1
fi

# VPS pequena (1 GB) precisa de swap para o build do Docker não travar.
mem_kb=$(awk '/MemTotal/ {print $2}' /proc/meminfo)
if [ "$mem_kb" -lt 2000000 ] && [ ! -f /swapfile ]; then
  echo "💾 Criando 2 GB de swap..."
  fallocate -l 2G /swapfile || dd if=/dev/zero of=/swapfile bs=1M count=2048
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

if ! command -v docker >/dev/null 2>&1; then
  echo "📦 Instalando Docker..."
  curl -fsSL https://get.docker.com | sh
fi

if ! docker compose version >/dev/null 2>&1; then
  echo "❌ Docker Compose v2 não encontrado. Instale o plugin docker-compose-plugin."
  exit 1
fi

mkdir -p data
rm -f data/bot.lock

echo "🔨 Build e subida do bot..."
docker compose up -d --build

echo "⏳ Aguardando o bot conectar..."
sleep 8

echo
docker compose ps
echo
echo "📜 Últimas linhas do log:"
docker compose logs --tail=20 bot

echo
echo "✅ Pronto. O container reinicia sozinho se cair e após reboot da VPS."
echo "   Logs:    docker compose logs -f bot"
echo "   Parar:   docker compose down"
echo "   Atualizar: git pull && docker compose up -d --build"
