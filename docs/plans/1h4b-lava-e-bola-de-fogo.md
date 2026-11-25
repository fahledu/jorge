# Lava e bola de fogo

- Item do roadmap: 1h4b (plano-mãe `docs/plans/1h4-ajuste-da-curva.md`, decisões 8 e 9,
  tarefa 4)
- Status: Aprovado (2026-11-25, todas as suposições)

## Decisões pendentes

Resolvidas (2026-11-25): o dono aprovou todas as suposições abaixo. As revisões ("Revisões de
ADR propostas") foram escritas nos ADRs 0008, 0012, 0013, 0014, 0015 e 0017.

1. **Marcador da lava no `.tmj`.** O formato aceita um tileset só, o base (ADR 0012), e o
   `firstgid` 181 já é das expansões. *Suposição:* a lava é **um GID da paleta base, o da
   superfície da água** (id a conferir, abaixo): no arquivo e no Tiled aparece água, no jogo
   e na prévia é desenhada com o sprite de `assets/own/`. A cena escolhe o quadro: superfície
   se a célula de cima não é lava, corpo se é. Alternativas: um terceiro tileset (muda o
   formato, as 5 folhas de expansão e os `.tmj`); lava como retângulo de objeto (o validador e
   o arco são por célula). Consequência: a "água nadável" do "Para depois" vai precisar de
   outro GID ou de plano próprio.
2. **Números da bola de fogo** (conferidos em `physics.ts` e `moving.ts`, abaixo). *Suposição:*
   ciclo de 240 passos (4 s): escondida 168, subindo 36, descendo 36; sobe 126 px (7 tiles)
   acima da superfície da lava. O dono pode pedir mais rápida ou mais frequente; a escondida
   não cai abaixo de 147 (condição 1).
3. **Poço com bola de fogo tem 3 colunas, bola na do meio.** *Suposição:* a bola não fica na
   coluna vizinha a uma borda, porque quem espera na ponta da borda passa até 13 px dela
   (corpo de 14) e seria atingido no lugar natural de espera. Com o vão máximo do validador
   (3) e sem plataforma sobre o poço, sobra o poço de 3 com a bola no meio. Alternativa:
   aceitar a bola na coluna vizinha e contar só as colunas inteiras como chão de espera.
4. **Bola de fogo só em poço**, nunca em poça. *Suposição:* na poça o pulo por cima seria
   dano quase certo e não há arco do ADR 0012 para conferir. Em "Fora de escopo".
5. **Tipos por trecho** (pergunta 6 do pedido). *Suposição:* a bola de fogo é o **quinto
   tipo** do limite de 2 por trecho do ADR 0017 e conta na frequência de lá ("algum dos
   tipos"); a lava não conta (é terreno, como o espinho fixo). Motivo: o limite existe porque
   o dono achou demais quatro elementos juntos; a bola é um elemento periódico como o
   `spike-timed`. Alternativa: fora do limite, o que deixaria um trecho com bola, `mover` e
   `spike-timed`.
6. **Lava mata mesmo na invulnerabilidade** (como a queda). *Suposição:* sim; o aviso diz
   "Ops! Você caiu na lava." e as asas saem do lugar do jogador, não da borda da tela.
7. **Sprites** (o dono aprova por captura, decisão 8 do plano-mãe). *Suposição:* lava em dois
   quadros (superfície e corpo), sem animação; bola de fogo em um quadro, virada de cabeça
   para baixo na descida. *Aprovado na captura (2026-11-25):* rampa (150,32,24), (236,98,32),
   (255,205,70); a chama sem ampliar (detalhe abaixo).

### Ids a conferir na folha numerada

Conferidos pela sessão principal na folha numerada (`.preview/tileset-tiles.png`, 2026-11-25):

- **Água (base, `tilemap_packed.png`, 20 colunas):** superfície, com a faixa clara em cima,
  nos ids 33–35; corpo nos ids 53–55 e 73–75 (13–15 são o chapéu do cogumelo). O script usa
  o id 33 (superfície) e o **73** (corpo; o 53 tem a borda escura ondulada em cima e faria
  uma listra na lava funda); o GID da paleta é o da superfície, **34** (decisão 1).
- **Vela (doces, `pixel-platformer-food`, 16 colunas):** a chama sai da vela **80**: as 11
  linhas de cima, colunas 4 a 13; o pavio pintado da cor de dentro (e da cor do contorno na
  última linha); miolo amarelo (pixel de dentro cujos 4 vizinhos são de dentro vira a cor
  mais clara da rampa). Aprovado pelo dono na captura.

## Objetivo

O jogador encontra poços e poças de lava, que matam ao encostar, e bolas de fogo que saltam
de um poço num ritmo fixo: para passar, espera a bola descer e pula. Lava e bola têm a mesma
cara nos 10 temas, com sprites derivados do pack e aprovados pelo dono.

## Critérios de aceitação

- Dada uma fase com um poço de lava, quando o jogador cai nele, então a tentativa acaba com
  "Ops! Você caiu na lava.", mesmo com coração sobrando ou invulnerável.
- Dada uma poça de lava sobre o chão, quando o jogador anda para dentro dela, então morre;
  quando pula por cima, então segue.
- Dado um poço com bola de fogo, quando o jogador espera na borda a bola voltar para a lava e
  pula, então chega ao outro lado sem dano.
- Dado o jogador tocado pela bola de fogo (de lado, por baixo ou caindo sobre ela), então
  perde 1 coração e é empurrado, como no espinho; a bola não some nem dá pontos.
- Dado qualquer tema, então lava e bola de fogo têm a mesma aparência, aprovada pelo dono na
  captura.

## Fora de escopo

- Bola de fogo em poça rasa, ou em poço com plataforma (decisões 3 e 4). *A poça foi copiada
  para "Para depois".*
- Lava animada (ondas, brilho) e partículas da bola. *Copiado.*
- Lava que sobe ou desce durante a fase. *Copiado.*
- Inimigo de fogo que anda (já fora no plano-mãe).
- Conteúdo grande com lava (é do 1h4d); aqui só os trechos mínimos.
- Lava ou bola na fase 1 (tutorial).

## ADRs aplicáveis

0004, 0008, 0009, 0010, 0012, 0013, 0014, 0015, 0016, 0017.

## Modelo de dados

Sem save. Muda:

- `assets/own/hazards.png` (folha 18×18: superfície da lava, corpo da lava, bola de fogo) e
  `assets/own/SOURCE.md` (origem, operação, comando e SHA-256).
- Paleta base: o GID da lava (decisão 1), fora das famílias de borda e da troca de tema.
- Spawn `fireball` (letra `B`), com `phase` opcional (0 a 3), sem `minTier`.
- `generatorVersion` fica em 5: o sorteio e o encaixe não mudam; as fases que pegarem os
  trechos novos mudam por dado, com `contentHash` novo (ADR 0013).

## Contratos

- `src/domain/tiles.ts`: `LAVA_TILE` (o GID da decisão 1) e a linha dele em `SHARED_ROWS`
  (igual em todos os temas, ADR 0015); quadros de `assets/own/hazards.png`.
- `src/domain/enemies.ts`: `isLava(gid)`; `isSolid` passa a excluir a lava. Em todo lugar que
  hoje pergunta `isSpike` para bloquear (trilho de inimigo, validador, arco, passagem com
  espera, reta máxima), a lava conta como espinho. A diferença fica no contato (mata) e no
  desenho.
- `src/domain/lava.ts` (ou junto do contato de perigo): `lavaBox(cell, top, out)` (caixa de
  morte) e `touchesLava(body, cells)`; formas aceitas (`lavaShapeErrors(map)`, com o arquivo,
  a coluna e a linha).
- `src/domain/moving.ts`: `FIREBALL_STEPS = { hidden: 168, rising: 36, falling: 36 }`,
  `FIREBALL_PERIOD` 240, `FIREBALL_PHASE_STEPS` 60, `FIREBALL_RISE_PX` 126;
  `fireballAt(phase, steps, out)` → `{ state: "hidden" | "rising" | "falling", risePx, hurts }`;
  `fireballBox(cell, risePx, out)`. Mesmo padrão do `spikeAt`/`timedSpikeBox`, sem alocação
  por passo.
- `src/domain/passage.ts`: `fireballWindowHolds(hidden, jumpSteps)` e
  `fireballPassageErrors(map)` (condições 2 e 3 e a forma do poço), ao lado das do
  `spike-timed`.
- `src/game/events.ts`: `attemptLost.reason` ganha `"lava"`; `src/ui/strings.ts`: "Ops! Você
  caiu na lava.".
- Atalho de teste (build e2e): `level()` ganha `lava` (células) e `fireballs` (id, coluna,
  linha, `phase`); `moving()` ganha `fireballs: { id, state, risePx }[]`.
- `scripts/derive-assets.ts` (`pnpm assets:derive`): gera `assets/own/hazards.png`;
  `scripts/png.ts`: leitura e escrita de PNG com `node:zlib` (abaixo).

## Regras e casos de borda

### Sprites e `assets/own/`

- Hoje o projeto só lê o cabeçalho IHDR (`scripts/levels.ts`) e desenha PNG pelo canvas do
  Chromium do Playwright (`scripts/level-preview.ts`); não há codificador PNG no repositório
  nem nas dependências do ADR 0003. *Proposta:* `scripts/png.ts` com `node:zlib`
  (`inflateSync`, `deflateSync` e `crc32`, todos do Node 24): lê PNG de 8 bits sem
  entrelaçamento nos tipos de cor que as duas folhas de origem usam (o script confere o IHDR
  e falha com outro tipo) e escreve RGBA de 8 bits. Cerca de 80 linhas, sem dependência nova.
  Descartado: o canvas do Chromium para gerar (o `getImageData` pode mexer na cor por
  pré-multiplicação de alfa e gestão de cor, e a saída muda com a versão do navegador);
  pacote de PNG (dependência nova para um script).
- Derivação, determinística: recorta os tiles da água (superfície e corpo) e o retângulo da
  chama; troca cada cor opaca pela cor da rampa de lava de mesma posição na ordem de
  luminância (a mais escura → a mais escura da rampa); alfa intacto; pavio e miolo da chama
  como em "Ids a conferir"; centraliza a chama no quadro de 18×18 com o fundo transparente.
- `assets/own/SOURCE.md`: para cada arquivo, a origem (pack, arquivo, id do tile ou
  retângulo), a operação, o comando (`pnpm assets:derive`), a licença da origem (CC0) e o
  SHA-256. O crédito à Kenney (ADR 0008) cobre os derivados.
- Testes: `scripts/assets.test.ts` confere também `assets/own/` (lista igual ao disco, hash
  igual ao `SOURCE.md`); um teste novo roda a derivação em memória e compara os **pixels**
  com os do arquivo gravado (não os bytes: a compressão pode mudar com a versão do zlib, e o
  hash já pega a troca do arquivo).

### Lava no terreno

- **Formas aceitas** (o build confere trechos e fases manuais e falha com o arquivo, a coluna
  e a linha):
  - **Poço:** coluna sem nenhuma célula sólida, com lava nas linhas 13 e 14 e as demais
    livres. As bordas do vão têm o chão na linha 12 ou acima (a lava fica abaixo dos pés).
    Para o validador e para o arco continua vão (ADR 0012: "sem célula sólida que não seja
    espinho").
  - **Poça:** 1 linha de lava com célula sólida sem lava embaixo e célula livre em cima. O
    validador a trata como espinho: não é chão nem passagem, e a fila de espinhos e poças
    seguidos tem no máximo 3 (o vão do validador; 2 espinhos e 2 poças seguidos → reprova).
  - Qualquer outra lava (solta no ar, poça de 2 linhas, poço com uma linha só, lava sob
    bloco) → falha.
- **Morte:** a caixa do jogador cruza a caixa de morte de uma célula de lava (2 px para
  dentro de cada lado; do topo do líquido desenhado, `LAVA_TOP_PX`, até o fundo da célula; na
  célula de corpo, a célula inteira). `LAVA_TOP_PX` sai do sprite, no máximo 9 (a poça não
  pode ficar mais baixa que o espinho, ADR 0017); o teste do sprite confere. Mata ignorando
  corações e invulnerabilidade; conferido na mesma ordem da queda, antes do contato de perigo.
- **Desafio e perigo:** coluna com lava é desafio na reta máxima (ADR 0013, já na lista do
  plano-mãe); a poça conta 1 tile de espinho por célula no perigo da rota (ADR 0016); o poço
  não conta (vão não conta).
- **Trilhos:** andador e espinhoso viram antes da poça (como antes do espinho); o voador
  vertical para antes da lava.
- **Desde a dificuldade 3** (teste da biblioteca), sem `minTier`.

### Bola de fogo

- **Spawn `fireball`:** a célula do spawn é livre e a de baixo é a superfície de um poço de
  lava; as 7 células acima da superfície, na coluna, são livres (sem sólido, espinho ou
  lava). `phase` de 0 a 3 (0 se ausente).
- **Ciclo**, passos desde o começo da tentativa: `t = (s + 60 × phase) mod 240`.
  - `t` de 0 a 167: escondida (`risePx` 0, não fere, não aparece).
  - De 168 a 203: subindo, `i = t − 167` (1 a 36), `risePx = round(126 × (1 − (1 − i/36)²))`.
  - De 204 a 239: descendo, `j = t − 204` (0 a 35), `risePx = round(126 × (1 − (j/36)²))`.
  - Equivale a sair a 420 px/s com desaceleração de 700 px/s²; no máximo 7 px por passo.
    Pausa e efeito de morte param a contagem; recomeçar a tentativa volta ao passo 0 (ADR
    0017).
- **Caixa de dano:** largura 10 px, 4 px para dentro de cada lado da célula; topo na
  superfície menos `risePx`; altura 12 px. Na implementação, a caixa vira o retângulo opaco do
  sprite menos 1 px de cada lado, gravado como constante e conferido pelo teste do sprite. No
  pico o topo fica 126 px acima da superfície da linha 13: começo da linha 6, que é o alto do
  arco de quem pula de chão na linha 12 (pés na 11, folga 5).
- **Efeito:** fere como espinho (1 coração, empurrão para longe do centro da bola,
  invulnerabilidade, ADR 0014). Não é chão nem pisável (cair sobre ela fere, sem quique), não
  é derrotada, não dá pontos, não entra na densidade de inimigos (é ponto fixo, como o
  `spike-timed`). Escondida, não fere.
- **Desenho:** escondida, não aparece; subindo, o quadro normal; descendo, virado de cabeça
  para baixo. Com reduzir efeitos (ADR 0009), igual (não há tremor nem piscar).
- **Desde a dificuldade 5** (teste da biblioteca).

### Passagem com espera da bola de fogo (ADR 0017, ADR 0012)

Conta com as constantes atuais:

- Pulo inteiro sobre o vão: `simulateJump({ run: true }).airSteps` = **49 passos** (0,82 s).
  Com `JUMP_SPEED` 410, `GRAVITY` 1000 e o teto de queda de 360 px/s a partir do 47º passo,
  os pés voltam à altura de saída no 49º; vão percorrido 89,8 px (4,99 tiles), subida 80,7
  px (4,48 tiles).
- **Condição 1:** janela = só a parte escondida, 168 passos (2,8 s), conservadora como a do
  `spike-timed` (subindo e descendo abaixo do arco ficariam de fora). 168 ≥ 3 × 49 = 147:
  passa, com 21 passos (0,35 s) de sobra. Teste das constantes com `FIREBALL_STEPS` e
  `simulateJump`; falha com `hidden` em 146.
- **Condição 2 (chão de espera):** poço nas colunas `a` a `b`; as colunas `a − 2`, `a − 1`,
  `b + 1` e `b + 2` são posição em pé na linha dos pés da sua borda (as duas da esquerda na
  mesma linha; as duas da direita também), sem espinho, poça, `spike-timed` nem bola de fogo,
  e sem `spike-drop` em cima. Fora do alcance: a bola sobe só na sua coluna, que não é
  vizinha de borda (decisão 3).
- **Condição 3:** uma bola por poço; nenhuma `mover` ou `faller` nas colunas do poço; os
  demais inimigos continuam fora do arco (ADR 0012).
- Forma: poço com bola tem exatamente 3 colunas, a bola na do meio (decisão 3).
- **No build:** toda bola de fogo cumpre a forma e as condições 2 e 3, senão o build falha
  com o arquivo e a coluna (trecho, fase manual ou gerada; pega a junção). A bola que passou
  fica fora da conferência do arco; o validador já ignora inimigos, então nada muda nele.

### Conversor ASCII, prévia e cena

- `scripts/chunk-ascii.ts`: terreno `~` = lava (o GID da decisão 1, nas duas direções);
  spawn `B` = `fireball`; a seção `phase` passa a aceitar também `fireball`.
- `scripts/level-preview.ts`: lava com os quadros de `assets/own/hazards.png`; a bola no pico,
  com a coluna da subida tracejada (como a queda do `spike-drop`); letra `B` na legenda de
  `levels/README.md`.
- Cena: carrega `assets/own/hazards.png`; tira as células de lava do desenho da camada (a
  colisão do Arcade já as exclui, como o espinho) e põe a imagem do quadro certo; as bolas
  como sprites, avançadas no passo com o `spike-timed`; caixas de morte e de dano vindas do
  `domain`; nenhum número na cena.

### Trechos mínimos (o resto é do 1h4d)

- `lava-pool` (dificuldade 3): uma poça de 1, uma fila de 2 poças com 1 espinho (3 seguidos),
  um poço de lava de 3 sem bola; um coração, a reta máxima atendida.
- `fire-pit` (dificuldade 5): dois poços de 3 com bola de fogo no meio, `phase` 0 e 2, com 2
  colunas de chão de espera dos dois lados e entre eles; é o trecho do E2E.
- Os dois entram na biblioteca e mudam as fases que os sortearem (`levels:build`,
  `levels:check`); a tabela de `levels/README.md` ganha a linha deles.

## Interface

Nenhuma tela nova. Texto novo do aviso de tentativa perdida: "Ops! Você caiu na lava."
(`src/ui/strings.ts`). Sprites aprovados pelo dono por captura (folha de `assets/own/` e uma
fase com `fire-pit` em dois temas) antes de entrarem nos trechos.

## Testes necessários

- **Bola de fogo (unidade, `moving.test.ts`):** `phase` 0: passos 0 e 167 escondida, 0 px,
  não fere; 168 subindo, 7 px, fere; 185 subindo, 95 px; 203 com 126; 204 descendo com 126;
  239 descendo com 7; 240 = passo 0. `phase` 1 no passo 0 → escondida (`t` 60); `phase` 3 no
  passo 0 → subindo, `i` 13, 75 px. Caixa com 50 px: largura 10, topo 50 px acima da
  superfície.
- **Constantes:** 168 ≥ 3 × 49 → passa; `hidden` 146 → falha; `airSteps` medido = 49.
- **Passagem (unidade e build):** poço de 3 com bola no meio e 2 colunas de chão de cada
  lado → aceita; bola na 1ª coluna do poço → falha; poço de 2 ou 4 com bola → falha; só
  `a − 1` livre (espinho em `a − 2`) → falha com a coluna; duas bolas no mesmo poço → falha;
  `mover` sobre o poço com bola → falha; uma célula sólida 5 linhas acima da superfície na
  coluna da bola → falha; bola sobre poça → falha; bola sem `phase` → `phase` 0.
- **Lava (unidade e build):** poço com lava nas linhas 13 e 14 → aceito e continua vão no
  arco; lava só na 14 → falha; poça sobre chão → aceita; poça de 2 linhas → falha; lava no
  ar → falha; 1 poça entre chãos → validador aceita; 2 poças e 2 espinhos seguidos → rejeita;
  3 → aceita; poça na linha `r` do piso do túnel → os testes por rota falham (como o espinho
  fixo, ADR 0013); andador ao lado de uma poça vira antes dela.
- **Morte:** caixa do jogador 1 px dentro da caixa de morte → morre, com invulnerabilidade
  também; encostada sem cruzar → não; com 3 corações → morre do mesmo jeito.
- **Biblioteca:** lava abaixo da dificuldade 3 ou bola abaixo da 5 → falha; trecho com bola,
  `mover` e `spike-timed` → falha (3 tipos, decisão 5); coluna de lava conta na reta máxima.
- **Perigo (ADR 0016):** poça de 2 na zona → 2 espinhos dentro; bola na zona → 1; poço → 0.
- **Assets:** hashes de `assets/own/` iguais ao `SOURCE.md`; arquivo a mais ou a menos →
  falha; a derivação em memória dá os mesmos pixels do arquivo.
- **Conversor:** `~` e `B` ida e volta (`levels:ascii` → `levels:draw` → mesmo `.tmj`).
- **E2E** (fase com `fire-pit` e com `lava-pool`, achadas pelo `level()`): andar para a poça
  → aviso "Ops! Você caiu na lava."; pular no poço → o mesmo aviso; esperar na borda até
  `moving().fireballs[k].state` sair de `falling` para `hidden` e pular → chega do outro lado
  com 3 corações; axe sem violações no aviso.
- `pnpm levels:build` duas vezes → idêntico; `levels:check` passa; a fase 1 igual.

## Tarefas por agente

1. **architect** (feito em 2026-11-25): revisões nos ADRs 0008, 0012, 0013, 0014, 0015 e
   0017; itens no "Para depois". A sessão principal ajusta o CLAUDE.md.
2. **game:** confere os ids na folha (sessão principal: `--sheet` e `--sheet food`);
   `scripts/png.ts` e `scripts/derive-assets.ts`, `assets/own/` com `SOURCE.md`, testes dos
   assets; captura para o dono. **Para aqui até o dono aprovar a aparência.**
3. **game:** lava no `domain` (forma, morte, `isSolid`, validador, trilhos, reta máxima,
   perigo), bola de fogo em `moving.ts`, passagem em `passage.ts`, conversor, prévia, cena,
   atalho de teste; trechos `lava-pool` e `fire-pit`; `levels:build`.
4. **qa:** E2E (morrer na poça e no poço, passar o poço esperando a bola) e os testes de
   build da passagem.

## Riscos e alternativas descartadas

- **GID da água como lava:** quem abrir o trecho no Tiled vê água. Aceito: o conversor ASCII
  (`~`) e a prévia mostram lava, e os trechos são escritos por agente (ADR 0012).
- **Janela contando a subida e a descida abaixo do arco:** daria mais folga, mas a conta
  dependeria da altura das bordas; a só escondida é constante.
- **Bola com gravidade passo a passo** (como o `spike-drop`): a fórmula fechada por passo dá
  o mesmo desenho sem somar erro de ponto flutuante e é conferível em qualquer passo.
- **Lava como dano de 1 coração:** contra a decisão 8 do plano-mãe (encostar mata).
- **Ciclo mais curto** (escondida abaixo de 147): quebra a condição 1; para mais ritmo, a
  saída é `phase` diferente entre bolas vizinhas.
- **Pixels gerados pelo Chromium:** não reproduzíveis entre versões; descartado acima.

## Revisões de ADR propostas

*Aplicadas em 2026-11-25* nos ADRs 0008, 0012, 0013, 0014, 0015 e 0017 (o texto do ADR vale;
este resumo fica como registro).

### ADR 0008

- `assets/own/`: arquivos derivados gerados por script versionado em `scripts/`
  (`pnpm assets:derive`), com `SOURCE.md` (origem, operação, comando, licença da origem,
  SHA-256); o teste confere os hashes e que a derivação reproduz os pixels. Arquivos da
  Kenney continuam sem edição. Casos: hash diferente → falha; arquivo fora da lista →
  falha; derivação com pixel diferente → falha.

### ADR 0012

- **Paleta:** o GID da lava (superfície da água do pack base) na camada `terrain`, com as
  formas poço e poça; qualquer outra forma falha o build com o arquivo, a coluna e a linha.
- **Spawn `fireball`:** na lista fechada; `phase` (int, opcional, 0 a 3) também nele; sem
  `minTier`; célula livre sobre a superfície de um poço e 7 células livres acima.
- **Arco, exceção:** a bola de fogo que passa na passagem com espera (ADR 0017) fica fora da
  conferência do arco; qualquer outro inimigo continua proibido nele. Lava não muda a
  definição de vão.
- Casos: poço de 3 com bola no meio, chão de espera → aceito; mesma bola sem chão de espera
  → falha com o arquivo e a coluna; voador no arco do poço com bola → falha.

### ADR 0013

- **Modelo:** lava é como espinho (não é chão nem passagem; a queda que termina nela não dá
  posição); `isSolid` exclui a lava. A poça entra na fila de espinhos (até 3 seguidos, pelo
  vão do validador). Reta máxima: coluna com lava ou bola de fogo é desafio.
- Lava desde a dificuldade 3, bola desde a 5 (teste da biblioteca).
- Casos: 2 poças e 2 espinhos seguidos → rejeita; 3 → aceita; poça no piso do túnel →
  reprovada como o espinho fixo.

### ADR 0014

- **Morte:** "0 corações, queda num buraco **ou contato com a lava**"; a lava mata mesmo
  durante a invulnerabilidade.
- **Bola de fogo:** fere como espinho, não é pisável nem derrotada, não dá pontos, fora da
  densidade de inimigos.
- Casos: invulnerável tocando a lava → morre; caindo sobre a bola → dano, sem quique.

### ADR 0015

- Lava e bola de fogo ficam fora da troca de tema: o GID da lava na lista dos tiles iguais em
  todos os temas, ao lado do espinho e da placa.

### ADR 0017

- **Bola de fogo** (seção nova, no padrão do "Espinho que sobe e desce"): entidade em
  `moving.ts`; tabela com escondida 168, subindo 36, descendo 36 (240 passos, quarto de 60),
  subida de 126 px, a fórmula de `risePx`, caixa de 10 × 12 px (ou a do sprite); desenho
  virado na descida; desde a dificuldade 5.
- **Passagem com espera, extensão:** vale também para a bola de fogo no poço de lava, com a
  condição 1 sobre o pulo inteiro (`simulateJump({ run: true }).airSteps`, 49; 168 ≥ 147), a
  condição 2 nas duas bordas do poço e a 3 (uma bola por poço, sem plataforma). Poço com bola
  de 3 colunas e bola no meio.
- **Tipos por trecho:** cinco tipos (`mover`, `faller`, `spike-timed`, `spike-drop`,
  `fireball`), no máximo 2; a bola conta na frequência.
- **Recompensa e perigo:** a bola conta 1 tile de espinho.
- Casos: os de "Testes necessários" (ciclo, constantes, passagem).
