# ⚽ Futebol Manager Bot

Bot de Discord com **competições/temporadas**: cada campeonato tem seus próprios
times e managers. Um admin entrega um time a alguém, e essa pessoa (manager) usa
`/contract` para montar o elenco. Um admin também pode nomear **assistentes
(assistant managers)** para um time; eles podem dar contratos, dispensar jogadores
e usar o scouting.

A mesma pessoa pode comandar times diferentes na mesma competição — cada time é
independente. (O bot suporta várias competições em `config/competitions.json`,
mas hoje só a **AFCOPA** está ativa.)

## Competições já configuradas

| Competição | Tipo | Times |
|---|---|---|
| 🌐 AFCOPA | seleções | 8 (África + Américas) |

As competições antigas (Brasileirão, Copa do Brasil, Libertadores, Champions,
Eurocopa e Copa do Mundo) foram removidas do `config/competitions.json`.
Para reativar alguma, basta adicionar o bloco dela de volta no arquivo (veja o
histórico do Git antes do commit `afcopa 8 seleções`).

## Como funciona

1. Um **admin** usa `/give-team usuario:@fulano competicao:AFCOPA time:Brasil`.
2. O fulano vira o **manager** e recebe o cargo `⚽ Brasil · COPA`.
   Opcional: `/give-assistant usuario:@assist competicao:AFCOPA time:Brasil` nomeia
   um **assistant manager** (recebe o cargo global `Assistant Manager`).
3. O manager (ou assistente) usa `/contract usuario:@jogador` (a competição é
   automática se ele só cuida de um time; com vários, ele escolhe no `competicao:`).
4. O convite aparece no canal **#contracts** com os botões **Assinar contrato** e
   **Recusar**. Se o canal não existir, o bot cria.
5. Convites expiram em 15 minutos (configurável).

Regras: um manager por time **por competição**, um time por jogador **por
competição**, manager/assistente não pode ser contratado, e ninguém entra sozinho
em time. Um assistente só pode assistir um time por competição e não pode ser
manager de outro time na mesma competição.

## Comandos

| Comando | Quem pode usar | O que faz |
|---|---|---|
| `/give-team usuario:<@pessoa> competicao:<nome> time:<nome>` | admin | Entrega o time — a pessoa vira manager |
| `/remove-team competicao:<nome> time:<nome>` | admin | Apaga o time e libera os jogadores |
| `/give-assistant usuario:<@pessoa> competicao:<nome> time:<nome>` | admin | Torna a pessoa assistant manager do time |
| `/remove-assistant usuario:<@pessoa> competicao:<nome> time:<nome>` | admin | Remove o assistant manager do time |
| `/contract usuario:<@pessoa> [competicao]` | manager ou assistente | Envia a proposta no canal `#contracts` |
| `/team [time]` | todos | Mostra um time ou todos os seus times |
| `/release usuario:<@pessoa> [competicao]` | manager ou assistente | Dispensa um jogador |
| `/leave [competicao]` | jogadores | Sai do time em que está |
| `/free-agent posicao:<texto livre> [mensagem]` | jogadores | Publica seu anúncio no canal `#free_agents` |
| `/free-agents [posicao]` | todos | Lista os agentes livres (dá para filtrar por posição) |
| `/free-agent-sair` | jogadores | Sai da lista e apaga seu anúncio |
| `/scouting [competicao] [posicao]` | manager ou assistente | Mostra seu time, elenco e agentes livres |
| `/honeypot configurar\|status\|desativar\|resetar` | admin | Canal armadilha para contas invadidas |
| `/teams [competicao]` | todos | Lista competições ou os times de uma delas |
| `/placar [competicao] [fixar:true]` | todos | Mostra quais times já foram ownados e quais estão livres |
| `/resultado competicao casa gols_casa fora gols_fora` | admin | Abre o formulário do relatório e lança o jogo |
| `/artilharia [competicao]` | todos | Gols e assistências dos relatórios lançados |
| `/tabela [competicao] [fixar:true]` | todos | Mostra a classificação (ou cria painel automático) |
| `/desfazer-resultado competicao` | admin | Apaga o último resultado e recalcula |
| `/boas-vindas canal [titulo] [mensagem] [cor] [imagem] [testar]` | admin | Configura a mensagem de boas-vindas (embed) |
| `/embed canal titulo descricao [cor] [imagem]` | admin | Posta um embed personalizado em qualquer canal |
| `/dashboard criar canal` | admin | Cria o painel de estatísticas automático |
| `/dashboard atualizar` | admin | Força a atualização do painel agora |
| `/dashboard remover` | admin | Para de atualizar o painel deste canal |
| `/ticket abrir` | todos | Abre um canal privado com a equipe |
| `/ticket painel [canal]` | admin | Posta o botão "Abrir ticket" no canal |
| `/ticket fechar [motivo]` | dono/staff | Fecha o ticket e gera o histórico |
| `/ticket adicionar usuario:<@x>` | dono/staff | Dá acesso a mais alguém no ticket |

Todos os comandos são slash commands, com autocomplete de competição e de time.

## Agentes livres

Quem está sem time se anuncia no canal **#free_agents**:

```bash
/free-agent posicao:Atacante mensagem:Jogo de segunda a sexta
```

- A **posição é texto livre** — pode escrever `Atacante`, `GK`, `Ponta direita`,
  `Zagueiro e volante` etc.
- O anúncio é postado **só no canal `free_agents`**. Rodar o comando de novo
  **edita** o mesmo anúncio, sem floodar o canal.
- O `mensagem` é opcional.
- O anúncio é apagado automaticamente quando a pessoa assina com um time, e
  também com `/free-agent-sair`.
- Qualquer pessoa consulta a lista com `/free-agents` (ou
  `/free-agents posicao:atacante`). A resposta é só para quem usou o comando.

| Variável no `.env` | Para quê |
|---|---|
| `FREE_AGENT_CHANNEL_ID` | ID do canal dos anúncios (opcional) |
| `FREE_AGENT_CHANNEL_NAME` | Nome do canal quando o ID não é definido (padrão: `free_agents`) |

## Scouting

Se você é manager ou assistente, o `/scouting` mostra só para você:

- o **time que você gerencia/assiste** e a competição;
- o **elenco** atual e a classificação;
- os **agentes livres** anunciados (dá para filtrar com `/scouting posicao:atacante`).

Se você gerencia mais de um time, escolha a competição com
`/scouting competicao:<...>`.

## Honeypot (contas invadidas)

Cria um canal armadilha: se uma conta invadida mandar mensagem nele, o bot apaga
a mensagem, pune o autor e registra a captura.

```bash
/honeypot configurar canal:#honeypot acao:timeout duracao:1440 logs:#logs
```

- Se `canal` for omitido, o bot usa (ou cria) o canal `#honeypot`.
- `acao` pode ser `timeout` (padrão, 24h), `kick` (expulsar) ou `ban` (banir).
- `duracao` é em minutos e vale só para `timeout` (máximo 28 dias).
- `logs` é opcional; sem ele, o aviso vai para `MOD_LOG_CHANNEL_ID` ou por DM
  para o dono do servidor.
- São ignorados: bots, o dono do servidor e membros com **Administrador** ou
  **Gerenciar Servidor**.
- A pessoa punida recebe uma DM avisando para trocar a senha e ativar 2FA.

Contagem e histórico:

```bash
/honeypot status     # canal, ação, membros pegos e últimas capturas
/honeypot desativar  # desliga o canal armadilha (mantém a contagem)
/honeypot resetar    # zera a contagem
```

O comando lê as mensagens do servidor usando o intent **GuildMessages**, que não
é privilegiado. O conteúdo das mensagens não é lido nem salvo.

## Placar de donos (ownados)

Mostra todos os times de uma competição e quem já é dono (manager) de cada um:

```bash
/placar competicao:AFCOPA
```

- `🟩 **Brasil** — <@dono>` = time já ownado
- `⬜ **Marrocos** — livre` = time sem dono
- O topo mostra `X/8 ownados`.

Para deixar um painel fixo no canal, que se atualiza sozinho:

```bash
/placar competicao:AFCOPA fixar:true
```

O painel é editado automaticamente quando um admin entrega um time
(`/give-team`) ou remove (`/remove-team`), e também é revisado a cada 5 minutos.

## Classificação automática

A tabela é calculada na hora a partir dos resultados lançados:

```bash
/resultado competicao:AFCOPA casa:Brasil gols_casa:2 fora:Argentina gols_fora:1
```

- Vitória = 3 pts, empate = 1 pt.
- Critérios de desempate: pontos → vitórias → saldo de gols → gols pró → nome.
- `/tabela` mostra a tabela completa com P, J, V, E, D, GP, GC e SG.
- `/tabela competicao:X fixar:true` posta um **painel fixo** no canal: ele é editado
  sozinho a cada `/resultado` (e some da lista se o canal/mensagem for apagado).
- O `/team` já mostra a posição, pontos e campanha do time — sempre atualizado.

Times precisam ter manager para entrar em um resultado (`/give-team` primeiro).
Ao remover um time, os resultados dele também são apagados.

## Relatório da partida (estilo transmissão)

`/resultado` agora abre um **formulário** com dois campos: *fase* (ex.: `QUARTAS DE
FINAIS`) e o *relatório colado*. O bot lê o texto, posta a partida no canal e
atualiza tabela + artilharia.

Formato aceito (o mesmo do exemplo):

```
INICIANDO 6
| nnnattttt (GK) 7,0
| davidisown 🎯🎯⚽⚽⚽⚽ 9,5
| ryanltn51 ⚽⚽⚽🎯🎯🎯⚽ 10,0

INICIANDO 6
| luck_abcdefhi (GK) 1,0
| chedow19 ⚽ 6,0

ARBITRAGEM
| lutz910
| JanelinhaPepeu114
```

Regras da leitura:

- O **primeiro bloco `INICIANDO`** é o time da casa; o segundo, o visitante.
- A **nota** pode vir antes ou depois dos emojis (`nome 7,0 🎯` ou `nome 🎯 7,0`).
- `(GK)` marca o goleiro.
- Contam `:Gol:`, `:assistencia:`, `:YellowCard:` e `:RedCard:` — tanto os emojis
  do servidor quanto ⚽ 🎯 🟨 🟥 digitados.
- Nomes são ligados aos membros do servidor (username, apelido ou display) para
  virar menção.
- O **MVP, 2º e 3º** saem automaticamente das maiores notas (desempate por gols e
  assistências). O bloco `MENTIONS` colado é ignorado.
- Emojis de **outro servidor** são trocados pelos locais de mesmo nome; se não
  existir um igual, o emoji é removido (o texto continua legível).

Sem relatório, o `/resultado` funciona como antes: só o placar e a tabela.

`/artilharia competicao:<...>` mostra os 15 maiores goleadores (gols, assistências
e time), calculados a partir de todos os relatórios.

## Boas-vindas

```
/boas-vindas canal:#geral titulo:Bem-vindo(a)! mensagem:Chegou o {usuario} no {servidor}! cor:#2ecc71
```

- Marcadores disponíveis: `{usuario}` (menção), `{nome}`, `{servidor}`, `{membros}`.
- `imagem:` aceita uma URL para usar de banner.
- `testar:true` envia uma mensagem de teste no canal na hora.
- A mensagem é enviada automaticamente quando alguém entra no servidor.
- Rode de novo o comando para trocar textos/cor/canal (o que você omitir é mantido).

**Importante:** o bot precisa do intent **Server Members** ligado em
<https://discord.com/developers/applications> → seu app → *Bot* → *Privileged
Gateway Intents* → **Server Members Intent**. Se estiver desligado, o bot avisa
no `/boas-vindas` e continua funcionando sem o boas-vindas automático.

## Embeds personalizados

```
/embed canal:#regras titulo:Regras descricao:1. Respeite todo mundo... cor:#e74c3c
```

Aceita markdown normal do Discord (`**negrito**`, listas, links) e uma imagem
opcional. Só administradores podem usar.

## Dashboard automático

```
/dashboard criar canal:#painel
```

O bot posta um embed com membros, times com manager, número de resultados,
competições ativas e os últimos placares. Ele **se edita sozinho**:

- a cada 5 minutos,
- logo depois de `/resultado`, `/desfazer-resultado`, `/give-team` e `/remove-team`,
- e quando você roda `/dashboard atualizar`.

O painel é único por canal (rodar `/dashboard criar` de novo reaproveita a mesma
mensagem). Use `/dashboard remover` para o bot parar de atualizar aquele canal.

## Tickets

```
/ticket painel canal:#suporte
```

Posta o painel **📩 Suporte PSAL** com as categorias **Concept**, **Suporte**,
**Adiamento** e **Resgate** em um menu de seleção. Ao escolher uma categoria:

- O bot cria o canal (`concept-0001`, `suporte-0001`, `adiamento-0001`,
  `resgate-0001`) dentro da categoria **🎫 Tickets** (ou em
  `TICKET_CATEGORY_ID`), visível só para quem abriu, para a equipe e para o bot.
- A mensagem inicial mostra a categoria, as instruções específicas dela e os
  botões **Assumir** (a equipe marca quem está atendendo) e **Fechar**.
- Cada pessoa só pode ter **um ticket aberto** por vez.

Ao fechar (botão, `/ticket fechar` ou `/close` dentro do ticket):

- O bot pede o motivo, gera um **histórico HTML** com todas as mensagens e
  envia para `TICKET_LOG_CHANNEL_ID` (ou por DM para quem abriu, se não houver
  canal de log).
- O canal é apagado 5 segundos depois.

Quem vê os tickets:

- os cargos configurados em `TICKET_STAFF_ROLE_ID`; ou, se estiver vazio, os
  cargos com permissão **Gerenciar Canais**;
- administradores do servidor.

| Variável no `.env` | Para quê |
|---|---|
| `TICKET_CATEGORY_ID` | Categoria onde os canais são criados |
| `TICKET_STAFF_ROLE_ID` | Cargo da equipe que vê todos os tickets |
| `TICKET_LOG_CHANNEL_ID` | Canal que recebe os históricos HTML |

Dentro do ticket, `/ticket adicionar usuario:@x` libera o acesso para outra pessoa.

## Moderação (estilo Loritta)

| Comando | Permissão exigida | O que faz |
|---|---|---|
| `/kick usuario:<@x> [motivo]` | Expulsar membros | Expulsa do servidor |
| `/ban usuario:<@x> [motivo] [apagar_mensagens]` | Banir membros | Bane (opcionalmente apaga 1–7 dias de mensagens) |
| `/unban usuario:<@x> [motivo]` | Banir membros | Remove o banimento |
| `/timeout usuario:<@x> duracao:<...> [motivo]` | Moderar membros | Silencia de 1 min a 7 dias |
| `/clear quantidade:<1-100>` | Gerenciar mensagens | Apaga mensagens do canal |
| `/close [motivo] [apagar:true]` | Gerenciar canais | Impede que as pessoas falem no canal (ou apaga em 5s) |
| `/close-all [categoria] [motivo]` | Gerenciar canais | Abre um painel para escolher vários canais (ou todos os de uma categoria) e fechá-los de uma vez |
| `/fechar-tudo [motivo]` | Gerenciar canais | Abre um painel com **todos os canais de texto do servidor** já selecionados para fechar de uma vez |
| `/ver-canais cargo:<@cargo> [todos:true] [motivo]` | Gerenciar canais | Abre um painel para escolher canais que **só o cargo escolhido poderá VER e LER** (sem enviar nem gerenciar) |
| `/unlock [motivo]` | Gerenciar canais | Libera o canal para todos falarem de novo |
| `/reset-afcopa` | Gerenciar Servidor / `ADMIN_IDS` | Reinicia a AFCOPA: remove todos os times, managers, assistentes, jogadores, resultados e convites (com confirmação) |

Os comandos já aparecem no Discord só para quem tem a permissão. Além disso o bot
checa **hierarquia de cargos**: ninguém pune alguém com cargo igual/superior, e o
cargo do bot precisa estar acima do alvo. Quem for punido recebe uma DM explicando
o motivo (quando a DM está aberta).

Se quiser um **canal de log** das punições, defina `MOD_LOG_CHANNEL_ID` no `.env`
com o ID do canal.

## Fechar todos os canais (`/fechar-tudo`)

O `/fechar-tudo` é parecido com o `/close-all`, mas já abre o painel com **todos os
canais de texto do servidor selecionados** (canais de ticket ficam de fora) para
fechar tudo de uma vez, com confirmação:

```bash
/fechar-tudo motivo:Manutenção
```

- Botões: **Selecionar todos**, **Limpar seleção**, **Cancelar** e
  **Fechar N canal(is)**.
- O menu de canais permite tirar/colocar um canal específico da lista (um por vez).
- Limite de 100 canais por vez (use `/close-all` por categoria em servidores maiores).
- Só quem tem **Gerenciar canais** (ou administradores) usa.

## Cargo que só pode VER canais (`/ver-canais`)

O `/ver-canais` restringe canais a um cargo: o cargo escolhido passa a **ver e ler**
os canais, sem enviar mensagens e sem gerenciar nada. `@everyone` e os outros cargos
deixam de ver esses canais.

```bash
/ver-canais cargo:@Visitante
/ver-canais cargo:@Visitante todos:true motivo:Área liberada
```

- Sem `todos:true`, o painel começa vazio; use o menu para escolher os canais (um
  por vez) ou o botão **Selecionar todos**.
- Com `todos:true`, todos os canais de texto do servidor já vêm selecionados.
- Botões: **Selecionar todos**, **Limpar seleção**, **Cancelar** e
  **Aplicar em N canal(is)**.
- Ao confirmar, em cada canal selecionado o bot:
  - bloqueia `ViewChannel` para `@everyone`;
  - bloqueia `ViewChannel` de outros cargos/usuários que viam o canal explicitamente;
  - libera `Ver canal` e `Ler histórico` para o cargo escolhido;
  - bloqueia envio de mensagens, reações, anexos e permissões de gerenciamento
    (canais, mensagens, cargos, webhooks) para o cargo escolhido.
- Canais de ticket ficam de fora.
- Cargos com **Administrador** ignoram bloqueios do Discord: o painel mostra um aviso.
- O bot precisa de **Gerenciar canais** e **Gerenciar cargos**.
- Limite de 100 canais por vez.

Para desfazer, ajuste as permissões do canal manualmente em **Editar canal →
Permissões** (ou rode `/ver-canais` de novo escolhendo outro cargo).

## Quem é admin

`/give-team` e `/remove-team` liberam para:

- quem tem a permissão **Gerenciar Servidor**, ou
- os IDs em `ADMIN_IDS` no `.env` (separados por vírgula).

## Instalação

Pré-requisito: Node.js 18+.

1. Crie a aplicação em <https://discord.com/developers/applications>:
   - **Bot** → *Reset Token* → copie o token.
   - **General Information** → copie o *Application ID*.
2. Convide o bot com `bot` + `applications.commands` e as permissões
   *Enviar mensagens*, *Inserir links*, *Ler histórico* e, para cargos,
   *Gerenciar cargos*.
3. Configure e rode:

```bash
cp .env.example .env      # ou use o CONFIGURAR.bat
npm install
npm run deploy            # registra/atualiza os comandos
npm start
```

No Windows, os atalhos `CONFIGURAR.bat` e `INICIAR-BOT.bat` fazem isso sozinhos.

## Rodar 24 horas no PC (Windows)

O bot já foi configurado para se virar sozinho:

- **Abre junto com o Windows** (atalho na pasta *Inicializar* do usuário).
- **Reinicia sozinho** se cair: o `rodar-bot.bat` fica em loop e tenta de novo a cada 10s.
- **Roda escondido**, sem janela para fechar sem querer.
- **Uma instância só**: se você abrir de novo, ele avisa e não duplica (dois processos
  ao mesmo tempo sobrescreveriam o `data/db.json`).
- **Suspensão desativada na tomada**, para o PC não dormir e derrubar o bot.

Arquivos úteis:

| Arquivo | Para quê |
|---|---|
| `INICIAR-BOT.bat` | Liga o bot em segundo plano |
| `PARAR-BOT.bat` | Para o bot |
| `data/bot.log` | Log normal (com data/hora) |
| `data/erros.log` | Erros de inicialização/queda |

Limitação: o PC precisa estar **ligado e com o Windows logado**. Se reiniciar, o bot
volta no próximo login.

> ☁️ **Atualmente o bot roda 24h no Bot-Hosting (grátis), sem o PC ligado.**
> Veja **[deploy/BOT-HOSTING-24H.md](deploy/BOT-HOSTING-24H.md)** (renovação a cada
> 4 dias, logs, backups e como atualizar). Rode **só uma instância**: com o bot no
> host, não use `INICIAR-BOT.bat` no PC.

Outras opções de host: **[deploy/ORACLE-24H.md](deploy/ORACLE-24H.md)** (Oracle
Cloud grátis) ou **[DEPLOY.md](DEPLOY.md)** (Railway/VPS).

## Personalizando

### Times e competições

Tudo em `config/competitions.json`. Cada competição tem `key`, `name`, `short`,
`emoji`, `kind` (`clube` ou `selecao`) e a lista de `teams`:

```json
{
  "key": "sul-americana",
  "name": "Sul-Americana",
  "short": "SUL",
  "emoji": "🏆",
  "kind": "clube",
  "teams": [
    { "name": "Athletico-PR", "short": "CAP" },
    { "name": "Independiente", "short": "IND" }
  ]
}
```

Para reaproveitar os times de outra competição, use `"teamsFrom": "afcopa"`
no lugar de `teams` (as duas precisam existir no arquivo).

Depois de mudar, reinicie o bot (`npm start`); não precisa rodar o deploy de novo
a menos que tenha mudado algum comando.

### Outros ajustes

- **Tempo do convite**: `INVITE_TTL_MINUTES` no `.env`.
- **Canal de contratos**: `CONTRACT_CHANNEL_ID` (ID) ou `CONTRACT_CHANNEL_NAME`
  (padrão: `contracts`). Se o canal não existir, o bot cria na primeira proposta.
- **Cargos automáticos**: `AUTO_TEAM_ROLES=true` cria `⚽ Time · SIGLA` por time.
- **Assistant Manager**: `ASSISTANT_MANAGER_ROLE_ID` (opcional) define o cargo
  global dado por `/give-assistant`; se vazio, o bot procura/cria o cargo
  `Assistant Manager` (precisa da permissão Gerenciar Cargos).
- **Dados**: `data/db.json` (times, elencos e convites). Dados antigos são
  migrados automaticamente para a primeira competição do `config/competitions.json`.

## Hospedagem

O bot está no ar 24h no **Bot-Hosting (plano Free)**:
**[deploy/BOT-HOSTING-24H.md](deploy/BOT-HOSTING-24H.md)** — inclui a renovação
obrigatória a cada 4 dias, limites do plano, como ver logs e como atualizar.
O código está ligado ao GitHub com **pull automático**: `git push` + **Reiniciar**
no painel já atualiza o bot (só arquivos versionados mudam; `data/` e `.env` ficam).

Guia completo em **[DEPLOY.md](DEPLOY.md)**: criar o app no Discord, Railway,
Render, Oracle Cloud e checklist. Para o caminho **GitHub + host grátis** (sem
cartão), veja **[deploy/GITHUB-24H.md](deploy/GITHUB-24H.md)**.

## Estrutura

```
src/
  index.js                     # cliente Discord + handlers
  deploy-commands.js           # registro dos slash commands
  config.js                    # env + competições + cores
  db.js                        # persistência em JSON atômica
  migrate.js                   # migração de dados antigos
  teams.js                     # times/elencos/convites por competição
  resolve.js                   # descobre o time do usuário na competição
  choices.js                   # autocomplete de competição/time
  ui.js                        # embeds de time
  roles.js                     # cargos por time + competição
  permissions.js               # quem pode dar/remover times
  standings.js                 # classificação calculada dos resultados
  scorers.js                   # artilharia a partir dos relatórios
  report.js                    # lê/formata o relatório da partida
  pending-results.js           # formulários de resultado em aberto
  panels.js                    # painel fixo da tabela
  welcome.js                   # embed + envio de boas-vindas
  dashboard.js                 # painel de estatísticas automático
  logger.js                    # log síncrono em data/bot.log
  moderation.js                # helpers de punição/log/DM
  commands/                    # give-team, remove-team, contract, team,
                               # release, leave, teams, resultado, tabela,
                               # artilharia, desfazer-resultado, kick, ban,
                               # unban, timeout, clear, close, unlock,
                               # boas-vindas, embed, dashboard
  interactions/contract-buttons.js  # botões Aceitar/Recusar
  interactions/result-modal.js # formulário do relatório da partida
tests/smoke.mjs                # testes das regras (usa data-test/)
```

## Teste rápido

```bash
npm test
```
