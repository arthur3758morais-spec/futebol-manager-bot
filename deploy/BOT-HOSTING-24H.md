# ☁️ Bot-Hosting 24h (plano grátis) — como este bot está rodando

O bot **não roda mais no seu PC**. Ele está hospedado em <https://bot-hosting.net>
e fica online mesmo com o computador desligado.

| Item | Valor |
|---|---|
| Host | Bot-Hosting.net (plano **Free**) |
| Implantação | `psal-bot` |
| Painel | <https://bot-hosting.net/dash/deployments/4f0bc746-f734-4b66-8f1c-b4cf713bfe3f> |
| Runtime | Node.js 24 |
| Arquivo de entrada | `src/index.js` |
| Comando | `npm install` + `node src/index.js` |
| Código | <https://github.com/arthur3758morais-spec/futebol-manager-bot> (público) |
| Atualização | pull automático do GitHub a cada reinício |
| Bot | `PSAL - BOT#5624` |

> ⚠️ **Só uma instância por vez.** Dois bots com o mesmo token duplicam respostas,
> botões e painéis. Por isso o bot local foi parado e o atalho de inicialização
> automática (`Futebol Bot.lnk`, na pasta Startup) foi removido. Se precisar
> voltar ao PC, crie o atalho de novo (clique direito em `rodar-bot.bat` → Enviar
> para → Área de trabalho) e **pare o bot no host antes**.

---

## 1. Renovação a cada 4 dias (importante)

O plano Free **expira a cada 4 dias** e precisa ser renovado na mão:

1. Abra <https://bot-hosting.net/dash/billings>
2. Clique em **Renovar** (custa R$ 0,00)
3. Confirme que a data "Expira em" avançou 4 dias

Se expirar, a implantação é pausada e o bot cai até você renovar.

## 2. Ver se está online

1. Painel da implantação → aba **Console**
2. Deve aparecer:

```
✅ Logado como PSAL - BOT#5624 em 1 servidor(es)
```

3. No topo da página, o selo precisa estar **Em execução**.
4. Se cair: botão **Reiniciar**.

## 3. Limites do plano Free

| Recurso | Limite |
|---|---|
| Memória | 256 MB |
| CPU | 25% |
| Armazenamento | 512 MB |
| Implantações | 1 |
| Backup automático | a cada 1 h, histórico de 24 h |

Para este bot (discord.js + JSON) 256 MB é suficiente. O backup automático do
host guarda o `data/db.json` das últimas 24 h na aba **Backups**.

## 4. Variáveis de ambiente

O `.env` foi enviado junto com os arquivos e é lido pelo `dotenv` na inicialização.
Ele **não** é mostrado na aba "Ambiente" (que lista só variáveis do sistema:
`SERVER_PORT` e `STARTUP_FILE`). Para editar:

- **Opção A** – aba **Arquivos** → pasta raiz → `.env` → editar → salvar → **Reiniciar**
- **Opção B** – aba **Ambiente** → **Adicionar variável** (essas têm prioridade
  sobre o `.env`)

Variáveis usadas:

```
DISCORD_TOKEN=
CLIENT_ID=
GUILD_ID=1581130393862668421
ADMIN_IDS=
INVITE_TTL_MINUTES=15
AUTO_TEAM_ROLES=true
TEAM_ROLE_PREFIX=
```

Opcionais (fallback por nome de canal já funciona): `MOD_LOG_CHANNEL_ID`,
`TICKET_CATEGORY_ID`, `TICKET_STAFF_ROLE_ID`, `TICKET_LOG_CHANNEL_ID`,
`FREE_AGENT_CHANNEL_ID`, `CONTRACT_CHANNEL_ID`.

## 5. Atualizar o código

O host está ligado ao GitHub com **pull automático a cada reinício**:

1. Edite no PC e envie:

```powershell
cd C:\Users\Usuario\futebol-manager-bot
& "C:\Program Files\Git\cmd\git.exe" add -A
& "C:\Program Files\Git\cmd\git.exe" commit -m "sua mudança"
& "C:\Program Files\Git\cmd\git.exe" push
```

2. Painel → **Reiniciar**
3. O host busca a branch `main` antes de subir (5–15 s) e inicia no commit novo

> O pull **só sobrescreve arquivos versionados**. `.env`, `data/` (banco),
> `node_modules` e uploads ficam intactos. Confira no console: `✅ Logado como
> PSAL - BOT#5624`.

O repositório está **público** porque o host só consegue puxar repositório
privado com uma conta GitHub vinculada, e o login Google é bloqueado dentro do
navegador do app. Não há segredo no código: `.env` e `data/` estão no
`.gitignore` e nunca foram commitados.

Se quiser voltar o repositório para **privado**:
1. Linke o GitHub no host: <https://bot-hosting.net/dash/settings> → **Contas
   conectadas** → **GitHub** → **Conectar** (faça pelo Chrome/Edge, onde o Google
   deixa entrar)
2. `gh repo edit arthur3758morais-spec/futebol-manager-bot --visibility private --accept-visibility-change-consequences`
3. Confirme que o pull ainda funciona (**Configurações → GitHub → Fazer pull agora**)

### Alternativa: upload de zip (sem GitHub)

1. Gerar o zip **sem** `node_modules`, `.git`, logs e lock:

```powershell
cd C:\Users\Usuario\futebol-manager-bot
tar.exe -a -c -f "$env:TEMP\fm-bot.zip" `
  --exclude=node_modules --exclude=.git --exclude=data-test `
  --exclude=*.log --exclude=*.bak --exclude=bot.lock .
```

2. Painel → **Arquivos** → **Enviar** → subir o zip (extraído na raiz)
3. **Reiniciar**

> Nesse caminho o zip inclui `data/db.json` do PC, que pode estar velho. Baixe o
> `data/db.json` atual do host antes (aba **Arquivos**) e restaure depois, ou
> envie o zip **sem** a pasta `data/`.

## 6. Onde ficam os dados

`data/db.json` no host é a **fonte da verdade** agora (times, elencos, resultados,
tickets, honeypot, free agents).

- Backup rápido: aba **Backups** (automático, 24 h)
- Backup manual: aba **Arquivos** → `data/db.json` → download
- Guarde uma cópia no PC de vez em quando em `data/backups-host/`

Se um dia voltar a rodar no PC, **pare o bot no host primeiro** e copie o
`data/db.json` do host para o PC.

## 7. Voltar para o PC (se precisar)

1. Painel → **Parar**
2. Baixar `data/db.json` do host e sobrescrever no PC
3. Rodar `INICIAR-BOT.bat`
4. Para voltar a iniciar com o Windows: crie um atalho de `rodar-bot.bat` na pasta
   `%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup`
