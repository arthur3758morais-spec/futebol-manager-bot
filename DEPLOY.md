# 🚀 Guia de hospedagem

O Discord **não hospeda** bots: ele só conecta. O bot é um processo Node.js que
precisa ficar rodando 24/7 em algum lugar. Aqui o caminho completo, do zero.

---

## Parte 1 — Criar o app no Discord (do zero)

1. Abra <https://discord.com/developers/applications> e clique em **New Application**.
   Dê um nome (ex.: `Futebol Manager`) e aceite os termos.
2. Na aba **General Information**, copie o **Application ID**. Esse é o seu `CLIENT_ID`.
3. Na aba **Bot**:
   - Clique em **Reset Token** → **Copy**. Esse é o seu `DISCORD_TOKEN`.
   - ⚠️ O token aparece **uma vez**; se perder, gere outro. Nunca compartilhe nem
     comite ele.
   - Em **Privileged Gateway Intents**, ative **Server Members Intent** se quiser a
     mensagem de boas-vindas automática. Sem ele o bot roda normal, só não detecta
     entradas (e avisa no `/boas-vindas`).
4. Ainda na aba **Bot**, desligue **Public Bot** se quiser que só você consiga
   convidar o bot.
5. Monte o link de convite em **OAuth2 → URL Generator**:
   - **Scopes**: `bot` e `applications.commands`
   - **Bot Permissions**: `Send Messages`, `Embed Links`, `Read Message History`,
     `Use Application Commands`, `Manage Roles` (cargos de time) e, para moderação,
     `Kick Members`, `Ban Members`, `Moderate Members`, `Manage Messages` e
     `Manage Channels`.
   - Copie a URL gerada, abra no navegador e adicione o bot ao seu servidor.

Guarde: `DISCORD_TOKEN` e `CLIENT_ID`.

> Se usar cargos automáticos por time, o **cargo do bot** precisa ficar acima dos
> cargos `⚽ Time` na lista de cargos do servidor (Configurações do Servidor → Cargos).

---

## Parte 2 — Testar na sua máquina

```bash
cd futebol-manager-bot
cp .env.example .env
```

Preencha no `.env`:

```env
DISCORD_TOKEN=seu_token
CLIENT_ID=seu_application_id
GUILD_ID=id_do_seu_servidor   # opcional, mas deixa os comandos instantâneos
```

Para pegar o `GUILD_ID`: no Discord, ative **Configurações → Avançado → Modo
desenvolvedor**, clique com o botão direito no servidor → **Copiar ID do servidor**.

```bash
npm install
npm run deploy   # registra os slash commands
npm start        # liga o bot
```

Se aparecer `✅ Logado como ...`, está funcionando. Teste `/teams` no servidor.
`Ctrl+C` desliga.

---

## Parte 3 — Hospedar no Railway (recomendado)

Railway roda o `Dockerfile` do projeto, reinicia sozinho se cair e tem volume para
os dados. Custa cerca de US$ 5/mês (tem crédito de teste).

### 3.1 Subir o código para o GitHub

> Precisa do **Git** instalado (<https://git-scm.com/download/win>). Se preferir
> sem terminal, use o **GitHub Desktop**. Não quer usar GitHub? O Railway também
> aceita `npm i -g @railway/cli` e `railway up` dentro da pasta do projeto.

```bash
cd futebol-manager-bot
git init
git add .
git commit -m "bot de futebol"
```

Crie um repositório **privado** no GitHub e envie:

```bash
git remote add origin https://github.com/SEU_USUARIO/futebol-manager-bot.git
git branch -M main
git push -u origin main
```

O `.gitignore` já bloqueia `.env`, `node_modules` e `data/` — confira com
`git status` que o `.env` não aparece.

### 3.2 Criar o projeto

1. <https://railway.com> → login com GitHub → **New Project** →
   **Deploy from GitHub repo** → escolha o repositório.
2. Railway detecta o `Dockerfile` e começa o build.

### 3.3 Variáveis de ambiente

No serviço → aba **Variables** → **New Variable**:

| Variável | Valor |
|---|---|
| `DISCORD_TOKEN` | seu token |
| `CLIENT_ID` | seu Application ID |
| `INVITE_TTL_MINUTES` | `15` |
| `AUTO_TEAM_ROLES` | `true` |
| `ADMIN_IDS` | seu ID do Discord (opcional) |
| `MOD_LOG_CHANNEL_ID` | canal de logs de moderação (opcional) |
| `TICKET_CATEGORY_ID` | categoria dos tickets (opcional) |
| `TICKET_STAFF_ROLE_ID` | cargo da equipe que vê os tickets (opcional) |
| `TICKET_LOG_CHANNEL_ID` | canal que recebe os históricos HTML (opcional) |

Não defina `GUILD_ID` em produção (comandos globais bastam). Se quiser comandos
só no seu servidor, defina e rode o deploy de comandos de novo.

### 3.4 Volume para os dados (importante)

Sem volume, o `data/db.json` é apagado a cada deploy e você perde os times.

No serviço → **Settings → Volumes → Add Volume**:
- **Mount path**: `/app/data`

O código já grava em `./data`, então o volume cobre tudo.

### 3.5 Deploy e verificação

- Aba **Deployments** → o log deve mostrar `✅ Logado como ...`.
- Se os comandos não aparecerem, registre uma vez a partir da sua máquina
  (`npm run deploy`) ou use o botão **Deploy** de novo com `GUILD_ID` definido.

---

## Parte 4 — Alternativa: Render

O `render.yaml` já está pronto. **Mas atenção**: no plano free o serviço web
hiberna após ~15 min sem tráfego, e o bot cai. Use o plano pago (Starter) ou o
Railway.

Se for usar Render pago:
1. **New → Blueprint** → conecte o repositório.
2. Preencha `DISCORD_TOKEN` e `CLIENT_ID` (os demais já vêm do yaml).
3. Adicione um **Persistent Disk** em `/app/data` (também pago).

## Parte 4b — VPS própria (24/7 sem depender do seu PC)

O jeito mais barato/confiável de ficar online sem o PC ligado é uma VPS Linux.
Com o `docker-compose.yml` do projeto, o bot sobe sozinho, reinicia se cair e
volta após reboot da máquina.

**O que você precisa:** uma VPS Ubuntu 22.04/24.04 (Oracle Always Free, Hostinger,
Contabo, OVH, etc.) e acesso SSH.

### 4b.1 Enviar o projeto para a VPS

No seu PC, dentro da pasta do projeto:

```powershell
scp -r . usuario@IP_DA_VPS:~/futebol-manager-bot
```

> Se preferir, suba no GitHub e use `git clone` na VPS. O `.gitignore` já bloqueia
> `.env`, `node_modules` e `data/`.

### 4b.2 Configurar o `.env` na VPS

```bash
cd ~/futebol-manager-bot
nano .env
```

Preencha `DISCORD_TOKEN`, `CLIENT_ID` e `GUILD_ID` (mesmos valores do seu PC).

### 4b.3 Levar os dados atuais (times, elencos, resultados)

No seu PC:

```powershell
scp -r data usuario@IP_DA_VPS:~/futebol-manager-bot/
```

Isso preserva `db.json`, emojis já cadastrados no servidor e tickets.

### 4b.4 Instalar e subir

```bash
cd ~/futebol-manager-bot
sudo bash deploy/instalar-vps.sh
```

O script instala o Docker (se preciso), faz o build e sobe o container com
`restart: unless-stopped` e o volume `./data:/app/data`.

Comandos do dia a dia:

```bash
docker compose logs -f bot          # acompanhar logs
docker compose restart bot          # reiniciar
docker compose down                 # parar
docker compose up -d --build        # atualizar depois de mudar o código
```

### 4b.5 Oracle Cloud Always Free (opcional)

1. Crie uma conta em <https://cloud.oracle.com> (pede cartão só para validar).
2. **Compute → Instances → Create Instance**:
   - Image: **Ubuntu 22.04** ou **24.04**
   - Shape: **Ampere A1 (ARM)** com 1 OCPU / 6 GB (Always Free)
   - Adicione sua chave SSH pública.
3. Libere a porta 22 no Security List (já vem liberada por padrão).
4. Conecte por SSH e siga os passos 4b.1 a 4b.4.

O bot só faz conexões de saída, então **não precisa abrir portas** no firewall.

> ⚠️ Segurança: o `.env` tem o token do bot. Nunca suba ele no GitHub nem deixe
> a VPS com senha fraca. Use chave SSH e mantenha o sistema atualizado
> (`sudo apt update && sudo apt upgrade -y`).

---

## Parte 4c — Railway/Render sem PC

As mesmas regras valem para hospedagem gerenciada: conecte o repositório, defina
as variáveis e **monte um volume em `/app/data`**. Sem volume, os dados somem a
cada deploy.

---

## Checklist final

- [ ] Bot aparece online no servidor
- [ ] `/teams` responde
- [ ] `/give-team` funciona para você (admin)
- [ ] `/contract` funciona para o manager
- [ ] Logs do host sem erro de token
- [ ] Volume configurado (dados sobrevivem a um redeploy)
- [ ] Token **nunca** foi comitado no Git

## Problemas comuns

| Sintoma | Causa provável |
|---|---|
| `Falha no login: An invalid token was provided` | Token errado/expirado → gere outro |
| Bot online, comandos não aparecem | `npm run deploy` não rodou (global leva até 1h) |
| `/give-team` responde "só administradores" | Você não tem *Gerenciar Servidor* e não está em `ADMIN_IDS` |
| Perdeu os times após deploy | Volume não montado em `/app/data` |
| Cargo do time não é atribuído | Falta permissão *Gerenciar Cargos* ou o cargo do bot está abaixo |
