# 🟢 Bot 24h na Oracle Cloud (Always Free)

Passo a passo para o bot rodar sem o seu PC ligado. Tempo estimado: 20–30 min.

> O PC só é usado para **enviar os arquivos** uma vez. Depois disso pode desligar.

---

## 1. Criar a conta

1. Acesse <https://cloud.oracle.com/free> → **Start for free**.
2. Preencha os dados. Vai pedir **cartão internacional** para validar (cobrança
   simbólica, devolvida) e confirmação por telefone/e-mail.
3. Escolha a **região** mais próxima (ex.: **Brazil East (São Paulo)**).
   A região não pode ser trocada depois.

---

## 2. Criar a máquina (VM)

No menu **☰ → Compute → Instances → Create instance**:

| Campo | Valor |
|---|---|
| Name | `futebol-bot` |
| Image | **Canonical Ubuntu 22.04** (ou 24.04) |
| Shape | **VM.Standard.E2.1.Micro** (AMD, 1 GB) — sempre disponível |
| Shape alternativo | **VM.Standard.A1.Flex** (ARM) com **1 OCPU / 6 GB** |
| Networking | marque **Assign a public IPv4 address** |
| SSH keys | **Generate a key pair for me** → **Save private key** |

> O shape ARM é mais rápido, mas às vezes aparece “out of host capacity”.
> Nesse caso use o Micro (o bot roda tranquilo nele).

Clique em **Create**. Em ~1 min a instância fica **Running**. Copie o
**Public IP address**.

---

## 3. Conectar por SSH (Windows)

Abra o **PowerShell** na pasta do projeto. Ajuste o caminho da chave baixada:

```powershell
icacls "$env:USERPROFILE\Downloads\ssh-key-2026-12-13.key" /inheritance:r /grant:r "$($env:USERNAME):(R)"
ssh -i "$env:USERPROFILE\Downloads\ssh-key-2026-12-13.key" ubuntu@IP_DA_VPS
```

Na primeira vez digite `yes`. Se aparecer o prompt `ubuntu@...:~$`, conectou.

---

## 4. Enviar o bot e os dados

Ainda no **PowerShell, na pasta do projeto**:

```powershell
powershell -ExecutionPolicy Bypass -File deploy\enviar-para-vps.ps1 -Servidor IP_DA_VPS -Chave "$env:USERPROFILE\Downloads\ssh-key-2026-12-13.key"
```

O script empacota o código **e** a pasta `data/` (times, elencos, resultados,
tickets), envia e mostra os próximos comandos.

> Se preferir sem script: `tar -czf bot.tgz src config scripts deploy package.json package-lock.json Dockerfile docker-compose.yml .env` e
> `scp bot.tgz dados.tgz ubuntu@IP_DA_VPS:~/`.

---

## 5. Instalar e subir

No SSH da VPS:

```bash
mkdir -p ~/futebol-manager-bot && cd ~/futebol-manager-bot
tar -xzf ~/bot.tgz
tar -xzf ~/dados.tgz
rm -f data/bot.lock
sudo bash deploy/instalar-vps.sh
```

O script:

- cria 2 GB de swap (necessário em VPS de 1 GB);
- instala o Docker;
- monta `./data` como volume (dados sobrevivem a updates);
- sobe o container com `restart: unless-stopped`.

No fim ele mostra o log. Deve aparecer:

```
✅ Logado como PSAL - BOT#5624 ...
```

Teste no Discord: `/teams`.

---

## 6. Desligar o bot do seu PC (importante)

Dois bots com o mesmo token ao mesmo tempo podem responder **duplicado**.
Depois que a VPS estiver online:

1. No PC, rode **`PARAR-BOT.bat`** (para o loop do `rodar-bot.bat`).
2. Remova o atalho da inicialização automática:
   - `Win + R` → `shell:startup` → apague **`Futebol Bot.lnk`**.

Pronto: pode desligar o PC.

---

## 7. Dia a dia

```bash
cd ~/futebol-manager-bot

docker compose logs -f bot       # ver logs ao vivo (Ctrl+C sai)
docker compose restart bot       # reiniciar
docker compose down              # parar
docker compose up -d --build     # aplicar mudanças no código
```

Para atualizar o código depois de mudar algo no PC, rode o
`deploy\enviar-para-vps.ps1` de novo e na VPS:

```bash
tar -xzf ~/bot.tgz
sudo docker compose up -d --build
```

Backup dos dados (na VPS):

```bash
cd ~/futebol-manager-bot
tar -czf ~/backup-$(date +%F).tgz data
```

Baixe com `scp ubuntu@IP_DA_VPS:~/backup-*.tgz .` no PowerShell.

---

## 8. Se algo der errado

| Sintoma | Solução |
|---|---|
| `Permission denied (publickey)` | Chave errada ou permissões abertas → refaça o `icacls` |
| `Connection timed out` | IP errado ou instância parada (veja no painel Oracle) |
| `docker: command not found` | Rode o script com `sudo` de novo |
| Bot não conecta | `docker compose logs bot` → token inválido no `.env` |
| Comandos não aparecem | Rode `npm run deploy` no PC (comandos ficam salvos na conta do bot) |
| Dados zerados | O volume `./data` não foi montado; confira o `docker-compose.yml` |

> **Segurança:** o `.env` fica só na VPS e no seu PC. Nunca suba no GitHub.
> Mantenha a VPS atualizada: `sudo apt update && sudo apt upgrade -y`.
