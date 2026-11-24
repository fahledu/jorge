# Fases e trechos

- `manual/NNN.tmj`: fases feitas à mão (no MVP, só a 001, o tutorial).
- `chunks/`: trechos do gerador. Biblioteca do 1h (tabela abaixo).
- `generated/NNN.json`: saída do build, versionada; o jogo só lê esta pasta. Não edite à
  mão: o `levels:check` (no CI) falha com qualquer diferença.

O formato aceito, quem escreve e como o arquivo é conferido estão no ADR 0012 (camadas e
propriedades no ADR 0013). Os arquivos são escritos por um agente direto em JSON do Tiled
e podem ser abertos e salvos no Tiled.

## Comandos

```bash
pnpm levels:build                         # gera as 100 fases (manuais e geradas) em generated/
pnpm levels:check                         # gera em memória e compara com generated/
pnpm levels:preview levels/manual/001.tmj # PNG em .preview/001.png (régua a cada 5 colunas)
pnpm levels:preview levels/generated/050.json # prévia de uma fase gerada
pnpm levels:preview --sheet               # folha de tiles numerada (id local/GID)
pnpm levels:preview --sheet characters    # folha dos personagens (quadros de 24 px)
pnpm levels:preview --sheet backgrounds   # folha das faixas de fundo
pnpm levels:preview --sheet farm          # folha de uma expansão (farm, industrial, food,
                                          # marble, rock), com o GID da fase (181 + id local)
```

Na prévia, os spawns aparecem como letras: S início, F bandeira, W andador, V voador,
C moeda, H coração, M mola, K espinhoso, U voador vertical, G item secreto.

## Paleta de tiles (GID = id local + 1)

Trechos e fases manuais usam só esta paleta, a do campo; qualquer outro GID (areia, neve...)
falha o build com "outside the base palette". O build troca os tiles pelos do tema do bloco
de fases (tabelas em `src/domain/tiles.ts`, `THEME_TILES`; ADR 0015), então a geometria é a
mesma em todos os temas. Os temas fazenda, fábrica, templo, doces e castelo desenham com a
folha da sua expansão, embutida na fase como segundo tileset (`firstgid` 181; folhas em
`EXPANSION_SHEETS`, no mesmo arquivo; ADR 0012).

| Uso | GID |
|---|---|
| Grama no topo do chão: coluna sozinha, borda esquerda, meio, borda direita | 21, 22, 23, 24 |
| Terra abaixo da grama: coluna sozinha, borda esquerda, meio, borda direita | 121, 122, 123, 124 |
| Plataforma de uma linha: bloco sozinho, borda esquerda, meio, borda direita | 1, 2, 3, 4 |
| Espinho (camada `terrain`) | 69 |
| Decoração: broto, planta alta, pinheiro, cogumelo | 125, 126, 127, 129 |
| Decoração: placa com seta | 86 |

Bordas: a coluna com vazio à esquerda (vão ou chão mais baixo) leva a borda esquerda; com
vazio à direita, a borda direita. A borda do mapa conta como chão que continua. Vão fica
aberto até a última linha (queda, ADR 0006). Espinhoso (`spiky`) fica no chão, como o andador; voador vertical (`flyer-v`) no ar, em
célula livre; `secret` é o item secreto (no máximo um por fase; o gerador sorteia um entre os
dos trechos). `minTier` vale também nesses três.

## Fase gerada

Do número da fase saem a semente e o tier; a fase é o trecho de início, os trechos do
meio sorteados pela curva e o trecho de chegada, lado a lado, nesta ordem. A lista fica na
propriedade `chunks` da fase. Regras do sorteio, do encaixe e do validador: ADR 0013. Cada
faixa de dificuldade precisa de 2 trechos do meio diferentes, ou a fase não fecha.

Nome do trecho: só `a-z`, `0-9` e `-`. `tags`: `start` (tem o `S`) ou `finish` (tem o
`F`); sem tag é trecho do meio. `entryRow` e `exitRow` são a linha da grama na primeira e
na última coluna.

## Biblioteca de trechos (1h)

34 trechos do meio (6 na dificuldade 1, 4 na 2 e 3 nas outras), 3 de início e 1 de chegada.
Cada trecho tem uma rota só, pelo chão: vãos, blocos, degraus e espinhos, sem plataforma
suspensa sobre o chão (a cabeça não pode bater; `scripts/library.test.ts` confere). G é o item
secreto, sempre depois de um vão ou atrás de espinhos (ADR 0014). O desenho em texto de cada
um sai de `pnpm levels:ascii` (ADR 0012, "Autoria"). Rotas alternativas: ADR 0016.
Todo trecho do meio tem exatamente um `H` (coração) no chão da rota, fora de vão e de
espinho; início e chegada não têm (o build confere, ADR 0013, "Corações"). Os de dificuldade
1 e 2 têm pelo menos 2 andadores e um vão ou espinho.

| Trecho | Dif. | Entrada → saída | G | Inimigos |
|---|---|---|---|---|
| `start`, `start-mound`, `start-dip` | início | 12 → 12 | — | nenhum |
| `finish` | chegada | 12 → 12 | — | nenhum |
| `meadow`, `hop`, `stepup`, `lane`, `dip` | 1 | 12 → 12 | não | andador |
| `bluff` | 1 | 12 → 12 | sim | andador |
| `pits`, `canopy`, `steeple` | 2 | 12 → 12 | sim | andador (`canopy`: voador) |
| `lowland` | 2 | 13 → 12 | não | andador, voador |
| `gaps` | 3 | 12 → 12 | sim | andador, voador vertical |
| `sawtooth` | 3 | 12 → 12 | não | andador, voador |
| `brink` | 3 | 12 → 12 | sim | andador, espinhoso |
| `climb` | 4 | 12 → 9 | não | andador, espinhoso |
| `drop` | 4 | 12 → 13 | sim | andador, voador |
| `gantry` | 4 | 12 → 12 | sim | andador, voador vertical |
| `ridge` | 5 | 12 → 12 | sim | espinhoso |
| `fenway` | 5 | 12 → 11 | não | andador, voador |
| `parapet` | 5 | 12 → 12 | sim | andador, voador vertical |
| `spikes` | 6 | 12 → 12 | sim | andador, voador, espinhoso |
| `mesa` | 6 | 12 → 12 | sim | andador, espinhoso |
| `chasm` | 6 | 12 → 12 | não | andador, espinhoso, voador vertical |
| `ledge` | 7 | 12 → 10 | sim | andador, voador |
| `gauntlet` | 7 | 12 → 12 | sim | andador, voador |
| `pylons` | 7 | 12 → 12 | não | andador, espinhoso, voador vertical |
| `shaft` | 8 | 12 → 12 | sim | andador, espinhoso, voador vertical |
| `maze` | 8 | 12 → 12 | sim | andador, voador |
| `stilts` | 8 | 12 → 12 | não | andador, espinhoso, voador vertical |
| `tower` | 9 | 9 → 12 | não | andador, voador |
| `stack` | 9 | 12 → 12 | sim | andador, espinhoso, voador |
| `kiln` | 9 | 12 → 12 | sim | espinhoso, voador vertical |
| `summit` | 10 | 12 → 10 | sim | andador, voador, voador vertical |
| `crown` | 10 | 12 → 12 | sim | andador, espinhoso, voador |
| `abyss` | 10 | 12 → 12 | não | espinhoso, voador vertical |
