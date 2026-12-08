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
C moeda, H coração, M mola, K espinhoso, U voador vertical, G item secreto, P plataforma
móvel e Q plataforma que cai (ADR 0017), desenhadas no início do trilho; o trilho da móvel
aparece tracejado.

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
| Lava (camada `terrain`; no desenho em texto, `~`): a superfície da água marca a célula, o jogo e a prévia desenham com `assets/own/hazards.png` | 34 |
| Decoração: broto, planta alta, pinheiro, cogumelo | 125, 126, 127, 129 |
| Decoração: placa com seta | 86 |

Bordas: a coluna com vazio à esquerda (vão ou chão mais baixo) leva a borda esquerda; com
vazio à direita, a borda direita. A borda do mapa conta como chão que continua. Vão fica
aberto até a última linha (queda, ADR 0014). Espinhoso (`spiky`) fica no chão, como o andador; voador vertical (`flyer-v`) no ar, em
célula livre; `secret` é o item secreto (no máximo um por fase; o gerador sorteia um entre os
dos trechos). `minTier` vale também nesses três.

Plataformas (ADR 0017): `mover` (letra `P`, a tábua) vai e volta na horizontal, com `length`
(2 ou 3 tiles) e `travel` (2 a 6 células para a direita); `faller` (letra `Q`, a nuvem) cai
meio segundo depois de pisada e volta 3 s depois, com `length` (1 a 3). O ponto fica na
célula da esquerda, na linha da plataforma; o trilho e as 2 linhas acima ficam livres. No
desenho em texto, depois de `minTier`, a seção `platforms` tem uma linha por plataforma:
`col,row length=N travel=N` (sem `travel` na que cai). Sem `minTier` nelas; a móvel desde a
dificuldade 2, a que cai desde a 3, nunca no túnel.

Espinhos que se mexem (ADR 0017): `spike-timed` (letra `T`) sobe e desce num ritmo fixo, numa
célula livre sobre chão sólido, com `phase` opcional (0 a 3, quartos do ciclo de 3 s);
`spike-drop` (letra `D`) fica preso na face de baixo de um bloco sólido e cai quando o jogador
chega à coluna vizinha, com 2 a 8 células livres embaixo e então chão sólido. No desenho em
texto, depois de `platforms`, a seção `phase` tem `col,row=N` para cada `spike-timed` com
`phase`. Sem `minTier` neles; o periódico desde a dificuldade 4, o do teto desde a 5, nunca no
túnel. Na prévia, o periódico aparece levantado e o do teto virado, com a coluna da queda
tracejada. O validador trata os dois como espinho fixo, exceto o periódico do piso do túnel
(passagem com espera, 1h4a).

Lava e bola de fogo (plano 1h4b): lava (`~`) em **poça** (1 linha afundada no chão: sólido
embaixo, livre em cima, chão ou lava dos dois lados; para o validador é um vão raso que mata) ou em **poço** (coluna sem sólido, lava nas linhas 13 e 14,
bordas com chão na 12 ou acima); encostar mata. Desde a dificuldade 3. `fireball` (letra `B`)
fica sobre a superfície de um poço de 3 colunas, na do meio, com 2 colunas de chão de espera de
cada lado e 7 células livres em cima, e `phase` opcional (0 a 3, quartos do ciclo de 4 s), na
mesma seção `phase`; desde a dificuldade 5. Na prévia, a bola aparece no alto do salto, com a
coluna tracejada.

## Fase gerada

Do número da fase saem a semente e o tier; a fase é o trecho de início, os trechos do
meio sorteados pela curva e o trecho de chegada, lado a lado, nesta ordem. A lista fica na
propriedade `chunks` da fase. Regras do sorteio, do encaixe e do validador: ADR 0013. Cada
faixa de dificuldade precisa de 2 trechos do meio diferentes, ou a fase não fecha.

Nome do trecho: só `a-z`, `0-9` e `-`. `tags`: `start` (tem o `S`) ou `finish` (tem o
`F`); sem tag é trecho do meio. Trecho de rota (ADR 0016): `route-entry`, `route` ou
`finish, route`, com `routeKind` (`high` ou `tunnel`) e a camada `routes`. `entryRow` e
`exitRow` são a linha da grama na primeira e
na última coluna.

## Biblioteca de trechos (1h)

69 trechos do meio sem rota (34 do 1h: 6 na dificuldade 1, 4 na 2 e 3 nas outras; mais 29 do 1h4d (lotes 1 a 4): 6 na 1, 5 na 2, 1 na 3, 1 na 4, 2 na 5, 2 na 6, 1 na 7, 3 na 8, 3 na 9 e 4 na 10, sem vão de 4 porque o salto vence 3; 6 com
plataformas, do 1h3) e 3 de início; os trechos de rota e de chegada estão na seção seguinte.
Os 11 de dificuldade 1 e 2 do 1h foram refeitos no 1h4d (lote 2): vãos de 3 (o salto vence 3, não 4), degraus de 2 linhas, espinhos e mais andadores no lugar do chão plano; `bluff` e `canopy` mantêm a mola, `pits` e `ferry` o `mover`, e `canopy` ficou sem o voador. Os do 1h4d têm também a decoração (plantas e cogumelos) sobre o chão. Cada trecho tem uma rota só, pelo chão: vãos, blocos, degraus e espinhos, sem plataforma
suspensa sobre o chão (a cabeça não pode bater; `scripts/library.test.ts` confere). G é o item
secreto, sempre depois de um vão ou atrás de espinhos (ADR 0014). O desenho em texto de cada
um sai de `pnpm levels:ascii` (ADR 0012, "Autoria"). Rotas alternativas: ADR 0016.
Todo trecho do meio tem exatamente um `H` (coração) no chão da rota, fora de vão e de
espinho; início e chegada não têm (o build confere, ADR 0013, "Corações"). Os de dificuldade
1 e 2 têm pelo menos 2 andadores e um vão ou espinho.

| Trecho | Dif. | Entrada → saída | G | Inimigos |
|---|---|---|---|---|
| `start`, `start-mound`, `start-dip` | início | 12 → 12 | — | nenhum |
| `meadow`, `hop`, `stepup`, `lane`, `dip` | 1 | 12 → 12 | não | andador |
| `brook` | 1 | 12 → 12 | sim | andador (três vãos de 2 e 3) |
| `terrace` | 1 | 12 → 10 | não | andador (três degraus de 2 linhas, espinho no topo) |
| `knoll` | 1 | 12 → 12 | não | andador (morro de 3 linhas e vão de 3) |
| `furrow` | 1 | 12 → 12 | sim | andador (baixada com espinho e vão em cada borda) |
| `pebble` | 1 | 12 → 11 | não | andador (três espinhos isolados e degrau) |
| `hedge` | 1 | 12 → 12 | não | andador (travessia com mola, paredão de 5, e descida em degraus) |
| `bluff` | 1 | 12 → 12 | sim | andador |
| `pits`, `canopy`, `steeple` | 2 | 12 → 12 | sim | andador (`canopy`: voador) |
| `lowland` | 2 | 13 → 12 | não | andador, voador |
| `gully` | 2 | 12 → 12 | sim | andador (vão de 3, degrau de 2, vão de 3) |
| `ramble` | 2 | 12 → 11 | não | andador (sobe e desce em degraus de 2 com espinho) |
| `ditch` | 2 | 13 → 12 | não | andador (começa baixo, dois vãos de 3, espinho na ilha) |
| `trestle` | 2 | 12 → 12 | sim | andador (móvel de 2 sobre vão de 7, 1h4d) |
| `hollow` | 2 | 12 → 12 | sim | andador (travessia com mola, paredão de 6, e vão de 3) |
| `gaps` | 3 | 12 → 12 | sim | andador, voador vertical |
| `sawtooth` | 3 | 12 → 12 | não | andador, voador |
| `brink` | 3 | 12 → 12 | sim | andador, espinhoso |
| `cinders` | 3 | 12 → 12 | sim | espinhoso, andador (três que caem de 1 sobre um poço de lava de 9, 1h4d) |
| `climb` | 4 | 12 → 9 | não | andador, espinhoso |
| `drop` | 4 | 12 → 13 | sim | andador, voador |
| `gantry` | 4 | 12 → 12 | sim | andador, voador vertical |
| `bellows` | 4 | 12 → 11 | não | andador, voador vertical (dois periódicos em degrau e uma poça de lava, 1h4d) |
| `ridge` | 5 | 12 → 12 | sim | espinhoso |
| `fenway` | 5 | 12 → 11 | não | andador, voador |
| `parapet` | 5 | 12 → 12 | sim | andador, voador vertical |
| `ladder` | 5 | 12 → 9 | não | andador, voador vertical (escada de pilares de 1 e 2 colunas com lava entre eles, 1h4d) |
| `scorch` | 5 | 12 → 12 | não | andador (poço de 3 com bola de fogo e três que caem sobre vão de 8, 1h4d) |
| `spikes` | 6 | 12 → 12 | sim | andador, voador, espinhoso |
| `mesa` | 6 | 12 → 12 | sim | andador, espinhoso |
| `chasm` | 6 | 12 → 12 | não | andador, espinhoso, voador vertical |
| `quarry` | 6 | 12 → 12 | sim | espinhoso, andador (mola sobre poço de lava e espinho do teto, 1h4d) |
| `belfry` | 6 | 12 → 12 | sim | espinhoso, andador (quatro que caem sobre poço de 12 e periódicos na chegada, 1h4d) |
| `ledge` | 7 | 12 → 10 | sim | andador, voador |
| `gauntlet` | 7 | 12 → 12 | sim | andador, voador |
| `pylons` | 7 | 12 → 12 | não | andador, espinhoso, voador vertical |
| `scaffold` | 7 | 12 → 10 | não | andador, voador vertical (escada de pilares sobre lava e poço de 3 com bola de fogo, 1h4d) |
| `shaft` | 8 | 12 → 12 | sim | andador, espinhoso, voador vertical |
| `maze` | 8 | 12 → 12 | sim | andador, voador |
| `stilts` | 8 | 12 → 12 | não | andador, espinhoso, voador vertical |
| `smelter` | 8 | 12 → 12 | sim | andador, espinhoso (dois poços de 3 com bola de fogo em fases opostas e espinho do teto, 1h4d) |
| `rookery` | 8 | 12 → 11 | sim | andador, voador vertical (escada de pilares sobre lava e três que caem sobre vão de 8, 1h4d) |
| `catwalk` | 8 | 12 → 12 | não | andador, voador (móvel alta sobre poço de lava e periódicos nas margens, 1h4d) |
| `tower` | 9 | 9 → 12 | não | andador, voador |
| `stack` | 9 | 12 → 12 | sim | andador, espinhoso, voador |
| `kiln` | 9 | 12 → 12 | sim | espinhoso, voador vertical |
| `cauldron` | 9 | 12 → 10 | sim | andador, espinhoso (cinco que caem sobre poço de 13 e poças duplas, 1h4d) |
| `bastion` | 9 | 12 → 12 | não | andador, espinhoso (três passagens com espinho do teto e travessia com mola, 1h4d) |
| `ember` | 9 | 12 → 12 | não | andador, voador vertical (escada de pilares sobre lava, poço de 3 com bola de fogo e periódicos, 1h4d) |
| `summit` | 10 | 12 → 10 | sim | andador, voador, voador vertical |
| `crown` | 10 | 12 → 12 | sim | andador, espinhoso, voador |
| `abyss` | 10 | 12 → 12 | não | espinhoso, voador vertical |
| `inferno` | 10 | 12 → 12 | não | espinhoso, andador (três poços de 3 com bolas de fogo em fases 0, 1 e 2 e espinho do teto, 1h4d) |
| `spire` | 10 | 12 → 9 | não | andador, voador vertical (escada de pilares subindo 6 linhas e móvel sobre vão de 7, 1h4d) |
| `rampart` | 10 | 12 → 12 | não | andador, espinhoso, voador (quatro que caem sobre poço e periódicos nas ilhas, 1h4d) |
| `meltdown` | 10 | 12 → 12 | não | espinhoso, voador vertical (mola sobre lava, poças duplas e periódicos em pares, 1h4d) |

Molas (1h4b2, ADR 0013): `bluff`, `hedge`, `hollow`, `quarry`, `bastion`, `meltdown`, `canopy`, `brink`, `sawtooth`, `drop`, `gantry`, `ridge`, `mesa`,
`pylons`, `stilts`, `kiln` e `crown` têm uma travessia com mola: 2 colunas de chão para a corrida,
a mola, um buraco de 2 colunas e um paredão de 2 colunas com o topo 5 linhas acima (moedas em
cima). O pulo não sobe o paredão; a mola, sim, e o validador conta com ela (sobe até 6 linhas,
alcance de 5 a 3 colunas conforme a altura, `springLaunch` em `physics.ts`). `pits` e `gaps`
ganharam uma plataforma móvel sobre um vão de 4, e `high-2` numa abertura da faixa.

Trechos com plataformas (1h3, ADR 0017):

| Trecho | Dif. | Plataformas | G | Inimigos |
|---|---|---|---|---|
| `ferry` | 2 | móvel de 3 sobre um vão de 6, no chão (a do E2E) | não | andador |
| `crumble` | 3 | móvel sobre um vão de 5, depois uma que cai no meio de um vão de 6 | não | andador, espinhoso |
| `raft` | 5 | duas móveis no chão, com uma ilha entre elas | sim | andador, voador vertical, espinhoso |
| `stepping` | 6 | três que caem, de 1 tile, sobre um poço de 11 | sim | andador, voador, espinhoso |
| `cable` | 8 | móvel alta entre dois pilares, sobre um poço | sim | andador, voador, espinhoso |
| `cloudwalk` | 9 | duas que caem sobre um campo de 11 espinhos | não | andador, voador, espinhoso |

Trechos com espinhos que se mexem (1h3b, ADR 0017):

| Trecho | Dif. | Espinhos e plataformas | G | Inimigos |
|---|---|---|---|---|
| `pulse` | 4 | dois periódicos no chão e dois no degrau de cima, fora de fase | sim | andador, voador vertical |
| `drip` | 5 | um no teto de uma passagem baixa, com moedas embaixo | não | andador, voador, espinhoso |
| `workshop` | 6 | móvel sobre um vão de 6, dois espinhos fixos, uma que cai (1h4a: no máximo 2 tipos) | sim | andador |
| `piston` | 7 | três grupos de periódicos (2, 3 e 3 seguidos), entre vãos | sim | andador, voador, voador vertical |
| `stalactite` | 8 | duas passagens, com um e dois no teto | sim | andador, voador, espinhoso |
| `foundry` | 9 | móvel sobre um vão de 6, uma que cai, três espinhos fixos (1h4a: no máximo 2 tipos) | sim | andador, espinhoso, voador, voador vertical |
| `lava-pool` | 3 | uma poça, duas poças e um espinho seguidos (poças afundadas no chão), um poço de 3 (1h4b) | não | andador |
| `fire-pit` | 5 | dois poços de 3 com bola de fogo no meio, fases 0 e 2, espinho longe da aterrissagem (1h4b, o do E2E) | não | nenhum |
| `forge` | 10 | periódicos dos dois lados de um espinho fixo, mais dois depois de um vão | sim | andador, voador |
| `grotto` | 10 | passagem com três no teto, depois um espinho fixo | sim | andador, voador, voador vertical, espinhoso |

## Trechos de rota (1h2)

Toda fase gerada tem uma rota alternativa, alta (`high`) ou túnel (`tunnel`, a partir da
fase 11), de 2 a 5 trechos (ADR 0016, revisão 1h4c): pelo menos 2 trechos sem rota antes da
entrada; na entrada, um `route-entry`; depois, trechos `route`; e então um `route-exit`, que
devolve à principal, seguido de trechos sem rota e do `finish` sem rota, ou, se a rota chega
ao fim, o `finish` do mesmo tipo. O gerador planeja as fases em ordem e não repete: nenhum
trecho mais de 2 vezes por fase, nenhuma sequência de 3 trechos entre fases, e nenhum trecho
sem rota das posições 1 e 2 do meio repetido nas posições 1 e 2 de outra fase do bloco (R3,
ADR 0013); por isso cada janela precisa de 18 a 20 trechos sem rota que encaixam depois do início.
Nas colunas de borda as faixas são fixas: `high` com a rota de baixo no chão da linha 12 e a
faixa alta na linha 6; `tunnel` com a rota de cima na linha 9 e o piso do túnel na linha 13.

| Trechos | Dif. | Entrada → saída | Como é |
|---|---|---|---|
| `high-entry-1`, `-4`, `-7`, `-10` | 1, 4, 7, 10 | 12 → 12 | pilar de 3 blocos com a placa de seta em cima, de onde se pula para a faixa; 7 e 10 têm um segundo pilar sob um vão da faixa |
| `high-entry-2`, `-6` | 2, 6 | 12 → 12 | forma escada (1h4d): pilares de 3 e 5 blocos (2: com um vão de 3 antes; 6: três degraus depois de um poço de lava, com 2 voadores verticais) e a descida do outro lado, de onde se pula para a faixa |
| `high-entry-9` | 9 | 12 → 12 | escadaria de terreno (1h4d, opção b do plano): vão de 3, degraus de 2 linhas da 12 à 8 e de volta à 10, de onde se pula para a faixa (com um vão de 2); embaixo espinhoso, espinho e voador |
| `high-1a`, `-1b`, `-1c`, `high-2` a `high-10` | 1 a 10 | 12 → 12 | faixa com vãos de até 3; embaixo, buraco ou espinho só sob um vão |
| `high-2b`, `high-9b` | 2, 9 | 12 → 12 | 1h4d: a faixa com vãos de 2 e 3 e um espinho sob ela (pulo sob teto); ou a faixa com 2 `faller` sobre vão de 6, `spike-drop` preso sob ela e espinhoso |
| `high-mover`, `high-faller` | 4, 7 | 12 → 12 | a faixa tem um vão de 5 com uma plataforma móvel, ou de 6 com uma que cai no meio (1h3); embaixo do vão com plataforma, só chão |
| `high-drip`, `high-pulse` | 6, 10 | 12 → 12 | dois espinhos no teto da principal, presos sob a faixa; ou dois pares de periódicos na faixa (1h3b) |
| `finish-high` | chegada | 12 → 12 | a faixa acaba antes da bandeira; quem está nela cai na coluna da bandeira |
| `tunnel-entry-2`, `-5`, `-8` | 2, 5, 8 | 12 → 9 | degrau, um buraco que mata e, depois da placa de seta, o buraco do túnel |
| `tunnel-entry-3`, `-10` | 3, 10 | 12 → 9 | forma descida (1h4d): o buraco do túnel tem 2 degraus até o piso; buraco que mata antes (e, no 10, `spike-drop` sobre a principal) |
| `tunnel-entry-7` | 7 | 12 → 9 | forma poço (1h4d): três `faller` sobre um poço de 8 que mata, antes do buraco do túnel |
| `tunnel-3b`, `-7b`, `-9b`, `-10b` | 3, 7, 9, 10 | 9 → 9 | 1h4d: em cima espinhos, bloco, espinhoso, voador, ou `mover` sobre um campo de espinhos; no túnel andadores, periódicos no piso (passagens separadas) e `spike-drop` no teto |
| `tunnel-2a`, `-2b`, `-2c`, `tunnel-3` a `tunnel-10` | 2 a 10 | 9 → 9 | em cima, espinhos, blocos e inimigos (2a a 2c: móvel sobre os espinhos); no túnel, um andador e, da dificuldade 4 em diante, um espinho periódico no piso (passagem com espera, ADR 0017) |
| `high-exit-1`, `-4`, `-8` | 1, 4, 8 | 12 → 12 (o 4: 11) | saída (1h4d): a faixa acaba e a principal sobe e desce em pilares (1), passa por uma poça de lava (4, com periódico sob a faixa) ou por um `spike-drop` sob a faixa e um poço de 6 com 2 que caem, na principal (8: o que cai fica fora da zona, ADR 0017) |
| `high-exit-2`, `-6`, `-10` | 2, 6, 10 | 12 → 12 | saída (1h4c): a faixa acaba na coluna 16 e quem está nela cai na principal; espinhos sob a faixa, andador depois (e voador da 6 em diante) |
| `tunnel-exit-3`, `-4`, `-8` | 3, 4, 8 | 9 → 12, 10, 12 | saída (1h4d): o túnel sobe por degraus até a principal (3: 3 degraus de 1, a principal desce para a 12; 4: periódico no piso e espinhoso em cima; 8: `spike-drop` no teto e, depois da saída, poço de 3 com bola de fogo) |
| `tunnel-exit-2`, `-6`, `-10` | 2, 6, 10 | 9 → 9 | saída (1h4c): o teto abre nas colunas 14 e 15 e dois degraus sobem à principal; andador no túnel (e espinho do teto da 6 em diante) |
| `finish` | chegada | 12 → 12 | chegada sem rota (1h4c): chão, dois espinhos, a bandeira |
| `finish-tunnel` | chegada | 9 → 10 | bandeira no piso do túnel; quem vem por cima cai nela e volta por um degrau à direita |
| `finish-steps` | chegada | 12 → 12 | chegada sem rota (1h4d): degrau de 2, vão de 3 e espinho antes da bandeira; sem inimigo nem coração |

Os trechos de rota foram desenhados por um script fora do repositório e gravados pelo
`levels:draw`; o desenho de cada um sai de `pnpm levels:ascii`. No desenho, `routeKind` vai no
cabeçalho e a seção `routes` é uma grade de 15 linhas (`z` zona, `.` fora), que vira
retângulos por corridas de `z` em cada linha, juntadas com a linha de baixo quando iguais.
Na prévia em PNG a zona aparece em rosa e os pontos de entrada com um `E`.
