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

## Texto compacto para o canal #fixtures (embed)

```bash
/embed canal:#fixtures titulo:AFCOPA 2027 - Fixtures cor:#f1c40f descricao:<cole o texto abaixo>
```

---

**AFCOPA 2027 - FIXTURES**

8 seleções | turno único | 7 rodadas | 28 jogos
Vitória 3 pts, empate 1. Top 4 avançam. Desempate: pontos, vitórias, saldo, gols pró e nome.
Semifinais: 1º x 4º e 2º x 3º. 3º lugar e final em jogo único. Empate no mata-mata: pênaltis.

**Rodada 1**
Marrocos x Canadá | Senegal x Uruguai | Nigéria x Argentina | Egito x Brasil

**Rodada 2**
Uruguai x Marrocos | Canadá x Argentina | Brasil x Senegal | Nigéria x Egito

**Rodada 3**
Argentina x Marrocos | Uruguai x Brasil | Canadá x Egito | Senegal x Nigéria

**Rodada 4**
Marrocos x Brasil | Egito x Argentina | Nigéria x Uruguai | Senegal x Canadá

**Rodada 5**
Marrocos x Egito | Brasil x Nigéria | Argentina x Senegal | Uruguai x Canadá

**Rodada 6**
Nigéria x Marrocos | Egito x Senegal | Canadá x Brasil | Argentina x Uruguai

**Rodada 7**
Senegal x Marrocos | Canadá x Nigéria | Egito x Uruguai | Brasil x Argentina

**Playoffs**
Semifinais: 1º x 4º e 2º x 3º
3º lugar: perdedores das semifinais
Final: vencedores das semifinais

Resultados oficiais com /resultado. Adiamentos via ticket Adiamento.
