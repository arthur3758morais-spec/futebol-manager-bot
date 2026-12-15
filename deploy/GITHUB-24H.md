# 🐙 GitHub + hospedagem 24h

**O GitHub não roda bots.** Ele guarda o código, e um host puxa esse código e
mantém o bot online. O GitHub Actions também não serve: cada job é encerrado
depois de **6 horas**, os dados do bot seriam perdidos e o uso para operar um
bot 24h vai contra os termos.

O caminho abaixo usa o GitHub como **fonte do código** e um host grátis que
importa o repositório. Tudo sem cartão.

> ℹ️ Este projeto já está assim: código em
> <https://github.com/arthur3758morais-spec/futebol-manager-bot> (público) e bot
> rodando no Bot-Hosting com pull automático. O passo a passo real está em
> **[BOT-HOSTING-24H.md](BOT-HOSTING-24H.md)**; o guia abaixo é para montar do zero.

---

## 1. Subir para o GitHub (uma vez)

### Opção A — pelo terminal (Git)

```bash
cd futebol-manager-bot
git init -b main
git add .
git commit -m "bot de futebol"
```

Crie um repositório **privado** em <https://github.com/new> (sem README, sem
`.gitignore`) e rode:

```bash
git remote add origin https://github.com/SEU_USUARIO/futebol-manager-bot.git
git push -u origin main
```

Na primeira vez o Git abre o navegador para você entrar na conta. O `.gitignore`
já bloqueia `.env`, `data/` e `node_modules/` — **confira** com `git status` que
o `.env` não aparece.

### Opção B — sem terminal (GitHub Desktop)

1. Instale o **GitHub Desktop** (<https://desktop.github.com>).
2. **File → Add local repository** → escolha a pasta do projeto.
3. **Publish repository** → marque **Keep this code private**.

### Opção C — upload manual

No GitHub: **New repository** (privado) → **uploading an existing file**.
Arraste `src/`, `config/`, `scripts/`, `package.json`, `package-lock.json`,
`Dockerfile` e `docker-compose.yml`. **Nunca** envie `.env` nem `data/`.

---

## 2. Escolher o host (grátis, sem cartão)

| Host | RAM grátis | Renovação | GitHub | Backup |
|---|---|---|---|---|
| **Bot-Hosting.net** | 256 MB | a cada 4 dias | ✅ import | a cada hora (24h) |
| **Wispbyte** | 512 MB | login a cada 14 dias | ✅ clone | snapshot 14 dias |
| **FPS.ms** | 128 MB | todo dia | ❌ | ❌ |

O bot usa ~100–150 MB. **Recomendo o Bot-Hosting.net** (256 MB + backups) ou o
**Wispbyte** (mais RAM, renova menos).

> Pella e Discloud têm só 100 MB no grátis — pouco para `discord.js`.

### Bot-Hosting.net

1. Crie a conta em <https://bot-hosting.net> e entre no Discord deles (é exigido).
2. **Create Server** → escolha **Node.js** → plano **Free**.
3. Na aba **Startup**, cole a URL do repositório:
   `https://github.com/SEU_USUARIO/futebol-manager-bot.git`
   (se for privado, informe usuário + token de leitura).
4. Em **Variables**, adicione:
   - `DISCORD_TOKEN`
   - `CLIENT_ID`
   - `GUILD_ID`
   - `DATA_DIR` = `/home/container/data`
   - `AUTO_TEAM_ROLES` = `true`
5. **Start**. O painel mostra o console; deve aparecer
   `✅ Logado como PSAL - BOT#5624`.

### Wispbyte

1. Conta em <https://wispbyte.com> → **Create Server** → **Node.js** → Free.
2. **GitHub** → conecte e escolha o repositório.
3. Variáveis iguais às acima (`DATA_DIR` = `/home/container/data`).
4. **Start**.

---

## 3. Levar os dados atuais

O `data/` **não** vai no Git (contém dados e logs). Depois do primeiro start:

1. No painel do host, abra o **File Manager** e pare o servidor.
2. Envie `data/db.json` do seu PC para a pasta `data/` do host
   (crie a pasta se não existir).
3. Inicie de novo.

Sem isso o bot começa vazio (times/elencos/tickets zerados).

---

## 4. Depois que estiver online

- Pare o bot do PC: **`PARAR-BOT.bat`**.
- Remova o atalho de inicialização: `Win + R` → `shell:startup` → apague
  **`Futebol Bot.lnk`**.
- Dois bots com o mesmo token respondem **duplicado**.

### Atualizações

Alterou o código? `git add . && git commit -m "..." && git push`. No painel do
host, clique em **Pull / Redeploy** (ou reinicie). Os dados em `data/` ficam.

### Renovação

O plano grátis **para** se você esquecer de renovar (4 dias no Bot-Hosting,
14 dias de login no Wispbyte). Configure um lembrete no celular.

---

## 5. Se quiser 100% de estabilidade

Hosts grátis podem mudar de plano, cair ou apagar dados. Para produção séria:

- **Oracle Cloud Always Free** (grátis, pede cartão): veja `deploy/ORACLE-24H.md`;
- **Railway** (~US$5/mês) com volume em `/app/data`;
- **VPS** barata com o `docker-compose.yml` do projeto.

O GitHub continua sendo a fonte do código em qualquer um deles.
