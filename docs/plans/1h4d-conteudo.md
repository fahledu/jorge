# Conteúdo das fases

- Item do roadmap: 1h4d (plano-mãe: `docs/plans/1h4-ajuste-da-curva.md`, "Regras e casos de
  borda", decisões 2, 4 e 10; folga de trechos: `docs/plans/1h4c-rotas-variadas.md`, "Trechos
  necessários")
- Status: Aprovado (2026-11-25). É execução dos dois planos aprovados; a R3 completa (pedido do
  dono aprovado no 1h4c) já está escrita no ADR 0013 (revisão 1h4d). Nenhuma decisão nova,
  exceto a pendente abaixo, que só trava um trecho.

## Decisões pendentes

1. **Terceira forma de entrada alta (`high-entry-9`).** A decisão 11 do plano-mãe lista as
   formas "pilar com placa, escada de blocos, plataforma móvel"; o ADR 0017 ("Onde aparecem")
   diz que na rota alta os elementos que se mexem ficam **só em trechos `route`**, o que tira
   o `mover` do `route-entry` alto. Opções para o dono:
   - (a) revisão do ADR 0017 permitindo `mover` na principal do `route-entry` alto, como
     degrau até a faixa (vão ≥ 6 embaixo, como toda plataforma);
   - (b) sem revisão: a terceira forma é uma **escadaria de terreno** (degraus sólidos de 2
     linhas subindo da 12 à 8, encostados num paredão, e o pulo da última para a faixa).
   Sem resposta, o `high-entry-9` fica para o fim do lote 5 e os outros 46 trechos seguem; a
   composição do ADR 0016 já passa sem ele.

## Objetivo

O dono joga fases em que nenhum trecho é só andar, de nota 3 na fase 2 a 4,5 na 100: começos
diferentes em todas as fases de um bloco (R3), sequências de plataformas que caem, escadas de
blocos com voadores, lava com bola de fogo, travessias com mola e entradas de rota em três
formas por tipo.

## Critérios de aceitação

- Dadas as fases 2, 50 e 100 do conteúdo novo, quando o dono as joga pela ficha, então cada
  trecho (antes da bifurcação, principal, alternativa) fica a até 0,5 da nota-alvo (3, 4 e
  4,5; decisão 2 do plano-mãe), nenhum abaixo de 3 e nenhum 5.
- Dadas as fases de um bloco, quando o dono joga o começo de cada uma, então nenhuma começa
  pelos mesmos trechos que outra (R3, ADR 0013).
- Dada a fase 2, quando o dono a joga, então encontra vãos, degraus e andadores logo depois
  do início, sem trecho de chão plano longo.
- Dadas três fases indicadas pelo `qa` (uma por forma), quando o dono entra na rota, então vê
  formas de entrada diferentes.
- Dadas as 100 fases regeneradas, quando o CI roda o `levels:check`, então passa, e a fase 1
  continua igual (`75fcce77239d9109`).

## Fora de escopo

- Ponto de controle (1h4e) e hashes fixados (1h4f).
- Mudança de física, curva, gerador além da R3, ou de regra do validador.
- Trechos além dos 47 da folga: se uma conferência pedir mais, o `game` acrescenta o mínimo e
  registra aqui.
- Refazer trechos de dificuldade 3 ou mais além do que uma conferência (frequência do ADR
  0017, faixas do ADR 0016, molas) obrigar.

## ADRs aplicáveis

0012, 0013, 0014, 0016, 0017, 0008, 0004, 0010.

## Modelo de dados

Sem save. Muda a saída do build: as 99 fases geradas com `chunks` e `contentHash` novos e
`generatorVersion` 7 (R3, ADR 0013); a 001 igual.

## Contratos

- `src/domain/generator.ts`: R3 no lugar da R3' (histórico com os trechos das posições 1 e 2
  do bloco), conta da biblioteca curta 18/20 e a mensagem do ADR 0013; `GENERATOR_VERSION` 7.
- `scripts/variety.test.ts`: o caso da R3' vira o da R3.
- Formato dos trechos: sem mudança (ADR 0012).

## Regras e casos de borda

Regras que todo trecho novo ou refeito respeita (o build e `scripts/library.test.ts` conferem
quase todas; o detalhe está no ADR citado):

- No máximo 2 tipos entre `mover`, `faller`, `spike-timed`, `spike-drop` e `fireball` por
  trecho; lava não conta (ADR 0017).
- Reta máxima de 10 colunas sem desafio, na principal e na zona (ADR 0013).
- Um coração em cada trecho do meio, inclusive os de rota (ADR 0013). Diretriz de desenho (não
  conferida): o coração fica "escondido", com vão, espinho ou degrau de 2 linhas nas 3 colunas
  antes dele, e fora do arco de salto (ADR 0012).
- Toda plataforma sobre vão de pelo menos 6 colunas (ADR 0017).
- Dificuldades mínimas: `mover` 2, `faller` 3, `spike-timed` 4, `spike-drop` 5, `fireball` 5,
  lava 3, voador 2, espinhoso 3, voador vertical 4 (ADRs 0013, 0014, 0017); escada de blocos
  com voador vertical sobre os degraus desde a 5 (decisão 10 do plano-mãe), nunca voador
  horizontal cruzando os vãos dela.
- Dificuldade 1 e 2: pelo menos 2 andadores e um vão ou espinho (ADR 0013), mirando nota 3 na
  fase 2: mais vãos e degraus, menos chão plano. O voador fica desligado antes do tier 3: na
  fase 2 a dificuldade vem do terreno e dos andadores.
- Travessia com mola só em trecho sem rota (ADR 0013, molas); `route-exit` sem mola.
- Rota: perfil fixo das bordas, `entryRow`/`exitRow` e ponto de saída pelo ADR 0016; túnel sem
  vão, sem plataforma, sem espinhoso, espinho no piso só `spike-timed` (passagem com espera).
- Trechos sem rota novos com `entryRow` 10 ou mais (encaixam depois do início e contam para a
  R3); nome curto em inglês, `[a-z0-9-]`, sem colidir com `levels/chunks/`.
- Cada trecho é desenhado pelo `pnpm levels:ascii`/`levels:draw` (ADR 0012) e conferido na
  prévia em PNG.

### Conta da R3 por janela

R3 (ADR 0013) exige na janela de cada tier, entre os trechos sem rota com `entryRow` ≥ 10,
**18 no tier 1 e 20 nos outros**; a meta de folga é 22 e 24. `tower` (`entryRow` 9) não conta.

| Tier (janela) | Exige | Meta | Hoje | Depois do lote 1 | Depois do lote 3 | Depois do lote 4 |
|---|---|---|---|---|---|---|
| 1 {1, 2} | 18 | 22 | 11 | 22 | 22 | 22 |
| 2 {1–3} | 20 | 24 | 16 | 27 | 28 | 28 |
| 3 {1–4} | 20 | 24 | 20 | 31 | 33 | 33 |
| 4 {2–5} | 20 | 24 | 20 | 25 | 29 | 29 |
| 5 {3–6} | 20 | 24 | 20 | 20 | 26 | 26 |
| 6 {4–7} | 20 | 24 | 19 | 19 | 25 | 25 |
| 7 {5–8} | 20 | 24 | 20 | 20 | 25 | 28 |
| 8 {6–9} | 20 | 24 | 18 | 18 | 21 | 27 |
| 9 {7–10} | 20 | 24 | 18 | 18 | 19 | 29 |
| 10 {8–10} | 20 | 24 | 14 | 14 | 14 | 24 |

Por isso a R3 entra no código **junto com o lote 4** (antes dele o build falharia nos tiers 9 e
10). A conta é necessária, não suficiente: se o build esgotar as tentativas, a mensagem diz a
janela onde falta escolha.

Composição das rotas no fim (ADR 0016, folga do 1h4c): `route-exit` alto nas dificuldades 1,
2, 4, 6, 8 e 10 e túnel nas 2, 3, 4, 6, 8 e 10 dão pelo menos 2 por janela e tipo; entradas
altas nas 1, 2, 4, 6, 7, 9 e 10 e túnel nas 2, 3, 5, 7, 8 e 10 dão 2 formas ou mais nas
janelas de 3 ou 4 dificuldades.

## Lista de trechos

Larguras sugeridas (16 a 48). "Sem rota" é trecho do meio sem tag. Os desafios são o ponto de
partida; o `game` ajusta até as conferências passarem, sem trocar o desafio principal.

### Lote 1. Meio sem rota, dificuldades 1 e 2 (11 trechos novos)

| Trecho | Tipo | Dif. | Entrada → saída | Largura | Desafio principal |
|---|---|---|---|---|---|
| `brook` | sem rota | 1 | 12 → 12 | 26 | três vãos (2, 3 e 2) com andador entre o 1º e o 2º e outro no fim; coração depois do de 3 |
| `terrace` | sem rota | 1 | 12 → 10 | 28 | três degraus de 2 linhas subindo, um andador em cada patamar, espinho fixo no topo |
| `knoll` | sem rota | 1 | 12 → 12 | 24 | morro de 3 linhas com vão de 3 na descida; 2 andadores, coração atrás do morro |
| `furrow` | sem rota | 1 | 12 → 12 | 26 | baixada até a linha 14 com espinho no fundo e um vão de 2 em cada borda; 2 andadores |
| `pebble` | sem rota | 1 | 12 → 11 | 22 | três espinhos isolados entre chãos de 2 a 3 colunas, degrau de 2 no fim; 2 andadores |
| `hedge` | sem rota | 1 | 12 → 12 | 30 | travessia com mola (paredão de 5) e descida em degraus de 2 com 2 andadores |
| `gully` | sem rota | 2 | 12 → 12 | 30 | vão de 4, degrau de 2 e vão de 3; andador em cada chão, voador sobre o do meio |
| `ramble` | sem rota | 2 | 12 → 11 | 28 | sobe e desce em degraus de 2 linhas com espinho entre eles; 3 andadores |
| `ditch` | sem rota | 2 | 13 → 12 | 26 | começa baixo; dois vãos de 4 com um espinho na ilha entre eles; 2 andadores |
| `trestle` | sem rota | 2 | 12 → 12 | 32 | `mover` de 2 sobre vão de 7, espinho antes da margem; andadores nas duas margens |
| `hollow` | sem rota | 2 | 12 → 12 | 28 | travessia com mola (paredão de 6) e vão de 3 depois; 2 andadores |

### Lote 2. Dificuldades 1 e 2 refeitas (11 trechos existentes)

Mantêm nome, dificuldade, `entryRow`/`exitRow` e a mola ou a plataforma que já têm; trocam chão
plano por vãos e degraus. Antes de editar, `pnpm levels:ascii` do trecho.

| Trecho | Dif. | O que muda |
|---|---|---|
| `meadow` | 1 | dois vãos de 3 e um degrau de 2 no lugar do campo plano |
| `hop` | 1 | vãos de 2 passam a 3 e 4, um espinho numa das ilhas |
| `stepup` | 1 | degraus de 1 linha passam a 2, um vão entre o 2º e o 3º |
| `lane` | 1 | espinhos isolados a cada 6 a 8 colunas e um 3º andador |
| `dip` | 1 | vão de 3 no fundo da baixada |
| `bluff` | 1 | mantém a travessia; vão de 3 e degrau antes dela |
| `pits` | 2 | mantém o `mover`; espinho e degrau de 2 nas margens |
| `canopy` | 2 | mantém a mola; um andador a mais e um vão de 3 (o voador só liga no tier 3) |
| `steeple` | 2 | degraus de 2 linhas e um vão de 3 no lugar do chão plano |
| `lowland` | 2 | vão de 3 antes da subida da saída |
| `ferry` | 2 | mantém o `mover` (o do E2E); degraus de 2 nas margens, sem mexer no vão |

### Lote 3. Meio sem rota, dificuldades 3 a 7, e chegada sem rota (8 trechos novos)

| Trecho | Tipo | Dif. | Entrada → saída | Largura | Desafio principal |
|---|---|---|---|---|---|
| `cinders` | sem rota | 3 | 12 → 12 | 30 | três `faller` de 1 sobre um poço de lava de 9; espinhoso antes, andador depois |
| `bellows` | sem rota | 4 | 12 → 11 | 30 | dois grupos de `spike-timed` em degraus, poça de lava entre eles; andador, voador vertical ao alcance |
| `ladder` | sem rota | 5 | 12 → 9 | 30 | escada de blocos de 1 e 2 sobre um poço, voador vertical sobre 2 degraus |
| `scorch` | sem rota | 5 | 12 → 12 | 36 | poço de lava de 3 com bola de fogo, depois três `faller` sobre vão de 8; andador |
| `quarry` | sem rota | 6 | 12 → 12 | 34 | travessia com mola sobre poço de lava, depois `spike-drop` no teto de uma passagem; espinhoso |
| `belfry` | sem rota | 6 | 12 → 12 | 38 | quatro `faller` sobre um poço de 12, `spike-timed` na margem de chegada; espinhoso e andador |
| `scaffold` | sem rota | 7 | 12 → 10 | 36 | escada de blocos sobre lava com 2 voadores verticais, poço de 3 com bola de fogo no fim |
| `finish-steps` | `finish` sem rota | chegada | 12 → 12 | 20 | degrau de 2, vão de 3 e espinho antes da bandeira; sem inimigo nem coração |

### Lote 4. Meio sem rota, dificuldades 8 a 10, e a R3 no código (10 trechos novos)

| Trecho | Tipo | Dif. | Entrada → saída | Largura | Desafio principal |
|---|---|---|---|---|---|
| `smelter` | sem rota | 8 | 12 → 12 | 40 | dois poços de lava de 3 com bolas de fogo em fases opostas, espinhoso na ilha; `spike-drop` depois |
| `rookery` | sem rota | 8 | 12 → 11 | 42 | escada de blocos com 3 voadores verticais, depois três `faller` sobre vão de 8 |
| `catwalk` | sem rota | 8 | 12 → 12 | 40 | `mover` alto entre dois degraus sobre poço, `spike-timed` nas duas margens; andador, voador |
| `cauldron` | sem rota | 9 | 12 → 10 | 44 | cinco `faller` sobre um poço de 13, poças de lava duplas depois; espinhoso |
| `bastion` | sem rota | 9 | 12 → 12 | 42 | três passagens com `spike-drop`, travessia com mola (paredão de 6); espinhoso, andador |
| `ember` | sem rota | 9 | 12 → 12 | 44 | escada de blocos sobre lava com voador vertical, poço de 3 com bola de fogo, `spike-timed` |
| `inferno` | sem rota | 10 | 12 → 12 | 46 | três poços de lava de 3 com bolas de fogo em fases 0, 1 e 2, espinhoso nas ilhas; `spike-drop` |
| `spire` | sem rota | 10 | 12 → 9 | 44 | escada de blocos de 1 subindo 6 linhas sobre poço com 3 voadores verticais; `mover` sobre vão de 7 |
| `rampart` | sem rota | 10 | 12 → 12 | 46 | quatro `faller` sobre poço, ilhas com `spike-timed`; andador, espinhoso, voador |
| `meltdown` | sem rota | 10 | 12 → 12 | 44 | travessia com mola sobre lava, poças duplas, `spike-timed` em pares; espinhoso, voador vertical |

No mesmo lote, o `game` troca a R3' pela R3 no gerador e no `scripts/variety.test.ts`, com
`GENERATOR_VERSION` 7 (ADR 0013).

### Lote 5. Entradas de rota e rotas altas (8 trechos novos)

| Trecho | Tipo e `routeKind` | Dif. | Entrada → saída | Largura | Desafio principal |
|---|---|---|---|---|---|
| `high-entry-2` | `route-entry` `high` | 2 | 12 → 12 | 24 | forma escada: 2 blocos suspensos (linhas 9 e 7) sobre um vão de 3 da principal; andador antes |
| `high-entry-6` | `route-entry` `high` | 6 | 12 → 12 | 30 | forma escada: 3 degraus de 1 bloco sobre poço de lava, voador vertical sobre 2 deles |
| `high-entry-9` | `route-entry` `high` | 9 | 12 → 12 | 32 | terceira forma, **conforme a decisão pendente 1** (móvel ou escadaria de terreno); espinhoso e voador na principal |
| `tunnel-entry-3` | `route-entry` `tunnel` | 3 | 12 → 9 | 28 | forma descida: buraco largo com degraus até o piso do túnel; buraco que mata antes, andador |
| `tunnel-entry-7` | `route-entry` `tunnel` | 7 | 12 → 9 | 34 | forma poço: três `faller` sobre um poço que mata antes do buraco do túnel; espinhoso |
| `tunnel-entry-10` | `route-entry` `tunnel` | 10 | 12 → 9 | 36 | forma descida, com `spike-drop` sobre a principal antes do buraco; andador no túnel, voador |
| `high-2b` | `route` `high` | 2 | 12 → 12 | 28 | faixa com vãos de 2 e 3; embaixo 2 andadores e um espinho sob a faixa (pulo sob teto) |
| `high-9b` | `route` `high` | 9 | 12 → 12 | 40 | faixa com 2 `faller` sobre vão de 6; embaixo `spike-drop` preso sob a faixa e espinhoso |

### Lote 6. Rotas de túnel, saídas (10 trechos novos)

| Trecho | Tipo e `routeKind` | Dif. | Entrada → saída | Largura | Desafio principal |
|---|---|---|---|---|---|
| `tunnel-3b` | `route` `tunnel` | 3 | 9 → 9 | 30 | em cima 2 espinhos, bloco de 2 e espinhoso; no túnel 2 andadores |
| `tunnel-7b` | `route` `tunnel` | 7 | 9 → 9 | 36 | no túnel `spike-timed` no piso e `spike-drop` no teto, andador; em cima espinhoso e voador |
| `tunnel-9b` | `route` `tunnel` | 9 | 9 → 9 | 40 | em cima `mover` sobre campo de espinhos de 6; no túnel 2 `spike-timed` (passagens separadas) e andador |
| `tunnel-10b` | `route` `tunnel` | 10 | 9 → 9 | 44 | no túnel 2 `spike-drop` no teto, andador e voador; em cima `mover` sobre espinhos, voador vertical |
| `high-exit-1` | `route-exit` `high` | 1 | 12 → 12 | 24 | a faixa desce em blocos até a principal; embaixo vão de 3 sob uma abertura, 2 andadores |
| `high-exit-4` | `route-exit` `high` | 4 | 12 → 11 | 28 | a faixa acaba sobre uma poça de lava; `spike-timed` sob a faixa; andador, voador vertical |
| `high-exit-8` | `route-exit` `high` | 8 | 12 → 12 | 36 | `faller` sobre vão de 6 no fim da faixa; embaixo `spike-drop` sob a faixa, espinhoso depois |
| `tunnel-exit-3` | `route-exit` `tunnel` | 3 | 9 → 12 | 28 | o túnel sobe por 3 degraus de 1 até a principal, que desce para a 12; andadores, espinho em cima |
| `tunnel-exit-4` | `route-exit` `tunnel` | 4 | 9 → 10 | 30 | `spike-timed` no piso antes da abertura do teto; espinhoso em cima |
| `tunnel-exit-8` | `route-exit` `tunnel` | 8 | 9 → 12 | 36 | `spike-drop` no teto antes da subida; depois da saída, poço de lava de 3 com bola de fogo |

### Item final. Rodada curta e registro

- `levels/README.md`: tabelas com os 47 trechos novos e os refeitos, a conta por dificuldade
  e a frase da R3 no lugar da R3'.
- E2E ajustados (`level()` dos que apontam para fases que mudaram).
- Rodada curta do dono nas fases 2, 50 e 100 pela ficha, com nota por trecho (antes da
  bifurcação, principal, alternativa). Fora do alvo volta ao conteúdo uma vez (os trechos que
  a ficha apontar).

## Interface

Nenhuma tela nova. Sem sprite novo (lava, bola de fogo, plataformas e mola já existem).

## Testes necessários

- `scripts/library.test.ts`: os trechos novos passam nas conferências de hoje (reta máxima,
  coração, tipos por trecho, vão sob plataforma, voador vertical, mola, perfil das rotas,
  dificuldades mínimas); contagens por dificuldade com os novos.
- Gerador com biblioteca sintética (ADR 0013, revisão 1h4d): `meadow` na posição 2 da fase 12
  → fora das posições 1 e 2 das fases 11 a 20; na 21, permitido; tier 1 com 11 → "18 ... found
  11 (7 missing)".
- `scripts/variety.test.ts`: sobre as 99 fases, nenhum trecho das posições 1 e 2 repetido nas
  posições 1 e 2 de outra fase do bloco.
- Conferências sobre as fases geradas: frequência (5 / 7 / 63, ADR 0017), molas (25, ADR
  0013), faixas do ADR 0016 (40 a 69; 25 ou mais).
- `levels:build` duas vezes → idêntico; `levels:check` passa; a 001 continua
  `75fcce77239d9109`; E2E que conclui as 100.

## Tarefas por agente

1. **architect:** revisão 1h4d do ADR 0013 (R3) e este plano (feito).
2. **game:** lote 1; build e testes passam; commit.
3. **game:** lote 2; idem.
4. **game:** lote 3; idem.
5. **game:** lote 4 e a R3 no gerador (`GENERATOR_VERSION` 7); idem.
6. **game:** lote 5 (o `high-entry-9` depois da decisão pendente 1); idem.
7. **game:** lote 6; faixas do ADR 0016 e frequência do ADR 0017 de volta, se saírem, pelo
   conteúdo; idem.
8. **qa:** E2E ajustados; indica as três fases das formas de entrada.
9. **qa** (com o dono): rodada curta nas fases 2, 50 e 100; **game:** `levels/README.md`.

## Riscos e alternativas descartadas

- **Mais perigo na principal e no túnel tira a faixa "menos perigo ≥ 25" do ADR 0016:**
  corrige-se movendo espinhos ou moedas nos trechos de rota, não a faixa.
- **Cascata:** cada trecho novo muda as fases seguintes pela ordem de nome; aceito até o 1h4f.
- **R3 esgota tentativas mesmo com a conta passando** (a 2ª posição encaixa na 1ª): a folga
  de 4 por janela cobre; se não, a mensagem diz a janela e o `game` acrescenta um trecho.
- **Refazer só os trechos novos, sem mexer nos 11 antigos de dificuldade 1 e 2:** descartado;
  na fase 2 metade dos candidatos seguiria com chão plano e a nota 3 dependeria do sorteio.
- **R3 no código antes do lote 4:** quebraria o build nos tiers 9 e 10 até lá.
