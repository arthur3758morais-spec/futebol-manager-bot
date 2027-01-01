# AFCOPA 2027 — Fixtures e formato do campeonato

## Formato

- **8 seleções:** Marrocos, Senegal, Nigéria, Egito, Brasil, Argentina, Uruguai e Canadá.
- **Fase de liga (turno único):** todos contra todos, em **7 rodadas** com **4 jogos por rodada** (28 jogos no total).
- Cada seleção joga **uma vez por rodada**; todas jogam 7 partidas (3 ou 4 como mandante).
- **Pontuação:** vitória = 3 pontos, empate = 1 ponto, derrota = 0.
- **Desempate:** pontos, vitórias, saldo de gols, gols pró e, por fim, nome (mesma ordem da tabela automática do bot).
- **Classificação:** as **4 primeiras** avançam para as semifinais.
- **Semifinais (jogo único):** 1º colocado x 4º colocado; 2º colocado x 3º colocado.
- **Disputa de 3º lugar:** perdedores das semifinais.
- **Final (jogo único):** vencedores das semifinais.
- Em caso de empate nas semifinais, disputa de 3º lugar ou final, a vaga/título é decidida nos pênaltis, conforme registro da arbitragem.

## Calendário sugerido (2027)

As datas são uma sugestão de janela para cada rodada (sexta a domingo). A administração pode ajustar os dias e horários; adiamentos seguem as regras da liga (ticket **Adiamento**).

| Fase | Janela |
|---|---|
| Rodada 1 | 1 a 3 de janeiro |
| Rodada 2 | 8 a 10 de janeiro |
| Rodada 3 | 15 a 17 de janeiro |
| Rodada 4 | 22 a 24 de janeiro |
| Rodada 5 | 29 a 31 de janeiro |
| Rodada 6 | 5 a 7 de fevereiro |
| Rodada 7 | 12 a 14 de fevereiro |
| Semifinais | 19 a 21 de fevereiro |
| Disputa de 3º lugar | 26 ou 27 de fevereiro |
| Final | 28 de fevereiro |

## Fixtures — Fase de liga

### Rodada 1 — 1 a 3 de janeiro

- **Jogo 1:** Marrocos x Canadá
- **Jogo 2:** Senegal x Uruguai
- **Jogo 3:** Nigéria x Argentina
- **Jogo 4:** Egito x Brasil

### Rodada 2 — 8 a 10 de janeiro

- **Jogo 5:** Uruguai x Marrocos
- **Jogo 6:** Canadá x Argentina
- **Jogo 7:** Brasil x Senegal
- **Jogo 8:** Nigéria x Egito

### Rodada 3 — 15 a 17 de janeiro

- **Jogo 9:** Argentina x Marrocos
- **Jogo 10:** Uruguai x Brasil
- **Jogo 11:** Canadá x Egito
- **Jogo 12:** Senegal x Nigéria

### Rodada 4 — 22 a 24 de janeiro

- **Jogo 13:** Marrocos x Brasil
- **Jogo 14:** Egito x Argentina
- **Jogo 15:** Nigéria x Uruguai
- **Jogo 16:** Senegal x Canadá

### Rodada 5 — 29 a 31 de janeiro

- **Jogo 17:** Marrocos x Egito
- **Jogo 18:** Brasil x Nigéria
- **Jogo 19:** Argentina x Senegal
- **Jogo 20:** Uruguai x Canadá

### Rodada 6 — 5 a 7 de fevereiro

- **Jogo 21:** Nigéria x Marrocos
- **Jogo 22:** Egito x Senegal
- **Jogo 23:** Canadá x Brasil
- **Jogo 24:** Argentina x Uruguai

### Rodada 7 — 12 a 14 de fevereiro

- **Jogo 25:** Senegal x Marrocos
- **Jogo 26:** Canadá x Nigéria
- **Jogo 27:** Egito x Uruguai
- **Jogo 28:** Brasil x Argentina

## Playoffs

- **Semifinal 1:** 1º colocado da liga x 4º colocado da liga
- **Semifinal 2:** 2º colocado da liga x 3º colocado da liga
- **Disputa de 3º lugar:** perdedor da Semifinal 1 x perdedor da Semifinal 2
- **Final:** vencedor da Semifinal 1 x vencedor da Semifinal 2

## Como lançar os resultados

Os resultados oficiais são lançados pela administração/arbitragem com `/resultado competicao:AFCOPA casa:<time> gols_casa:<n> fora:<time> gols_fora:<n>` (com relatório da partida). A tabela, a artilharia e os painéis são atualizados automaticamente.

- Tabela: `/tabela competicao:AFCOPA` (ou `/tabela competicao:AFCOPA fixar:true` para painel fixo)
- Artilharia: `/artilharia competicao:AFCOPA`
- Painel de donos dos times: `/placar competicao:AFCOPA`

## Texto pronto para o canal #fixtures (embed)

```bash
/embed canal:#fixtures titulo:AFCOPA 2027 - Fixtures e formato cor:#f1c40f descricao:<cole o texto abaixo>
```

---

**AFCOPA 2027 - FORMATO**

8 seleções, turno único: 7 rodadas, 4 jogos por rodada, 28 jogos. Todos contra todos. Vitória = 3 pontos, empate = 1 ponto. Critérios de desempate: pontos, vitórias, saldo de gols, gols pró e nome. As 4 primeiras avançam para as semifinais (1º x 4º e 2º x 3º), em jogo único. Disputa de 3º lugar entre os perdedores das semifinais e final entre os vencedores. Empate no mata-mata: decisão nos pênaltis.

**CALENDÁRIO (sugestão)**
Rodada 1: 1 a 3 de janeiro
Rodada 2: 8 a 10 de janeiro
Rodada 3: 15 a 17 de janeiro
Rodada 4: 22 a 24 de janeiro
Rodada 5: 29 a 31 de janeiro
Rodada 6: 5 a 7 de fevereiro
Rodada 7: 12 a 14 de fevereiro
Semifinais: 19 a 21 de fevereiro
3º lugar: 26 ou 27 de fevereiro
Final: 28 de fevereiro

**RODADA 1**
Jogo 1: Marrocos x Canadá
Jogo 2: Senegal x Uruguai
Jogo 3: Nigéria x Argentina
Jogo 4: Egito x Brasil

**RODADA 2**
Jogo 5: Uruguai x Marrocos
Jogo 6: Canadá x Argentina
Jogo 7: Brasil x Senegal
Jogo 8: Nigéria x Egito

**RODADA 3**
Jogo 9: Argentina x Marrocos
Jogo 10: Uruguai x Brasil
Jogo 11: Canadá x Egito
Jogo 12: Senegal x Nigéria

**RODADA 4**
Jogo 13: Marrocos x Brasil
Jogo 14: Egito x Argentina
Jogo 15: Nigéria x Uruguai
Jogo 16: Senegal x Canadá

**RODADA 5**
Jogo 17: Marrocos x Egito
Jogo 18: Brasil x Nigéria
Jogo 19: Argentina x Senegal
Jogo 20: Uruguai x Canadá

**RODADA 6**
Jogo 21: Nigéria x Marrocos
Jogo 22: Egito x Senegal
Jogo 23: Canadá x Brasil
Jogo 24: Argentina x Uruguai

**RODADA 7**
Jogo 25: Senegal x Marrocos
Jogo 26: Canadá x Nigéria
Jogo 27: Egito x Uruguai
Jogo 28: Brasil x Argentina

**PLAYOFFS**
Semifinal 1: 1º x 4º
Semifinal 2: 2º x 3º
3º lugar: perdedores das semifinais
Final: vencedores das semifinais

Resultados oficiais são lançados pela administração/arbitragem com /resultado. Adiamentos somente via ticket Adiamento, conforme as regras da liga.
