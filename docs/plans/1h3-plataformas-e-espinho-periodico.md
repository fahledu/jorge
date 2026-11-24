# Plataformas móveis e que caem, espinho que sobe e desce, espinho que cai do teto

- Item do roadmap: 1h3 (parte A, plataformas) e 1h3b (parte B, espinhos)
- Status: Aprovado (2026-11-24)

## Decisões pendentes

Nenhuma: o usuário aprovou as suposições abaixo sem mudança (2026-11-24) e escolheu a
divisão em dois itens (decisão 10). Os números, os sprites, os esclarecimentos, o
`spike-drop` e os casos-limite estão no ADR 0017 (revisão de 2026-11-24); os tipos de spawn
na lista do ADR 0012. Os sprites ainda são conferidos na folha numerada na tarefa 5; se o
desenho pedir outro tile, a troca volta ao ADR 0017.

1. **Sprites** (ADR 0017, "Sprites"): *suposição:* `mover` com a tábua (GIDs 49, 50, 51:
   ponta esquerda, meio, ponta direita; com 2 tiles, só as pontas) e `faller` com a nuvem
   (GIDs 154, 155, 156, no mesmo esquema), a aprovar pelo usuário na folha numerada
   (`pnpm levels:preview --sheet`). O topo da plataforma é o topo da célula; se o desenho da
   tábua começar mais abaixo, o deslocamento em px entra como constante.
2. **Números** (constantes do `domain`, em passos de `STEP_MS`, 60 por segundo). *Suposição:*

   | Constante | Valor |
   |---|---|
   | Velocidade do `mover` | 40 px/s (a do andador) |
   | Parada do `mover` em cada ponta | 30 passos (0,5 s) |
   | Espera do `faller` depois de pisado | 30 passos (0,5 s) |
   | Volta do `faller`, contada do começo da queda | 180 passos (3 s) |
   | Queda do `faller` (só visual) | 300 px/s, até sair do mapa |
   | Ciclo do `spike-timed`: levantado, descendo, abaixado, subindo | 90, 12, 72 e 6 passos (1,5 s; 0,2 s; 1,2 s; 0,1 s): período de 180 passos (3 s) |
   | Quarto do período (`phase`) | 45 passos |
   | Aviso antes de subir: os últimos passos do abaixado | 24 passos (0,4 s) |
   | Altura do espinho visível | 9 px (a da caixa do espinho fixo); a ponta do aviso, 2 px |
   | Aviso do `spike-drop` (treme preso) | 30 passos (0,5 s) |
   | Queda do `spike-drop` | a gravidade do jogador (1000 px/s², teto de 360 px/s), parte de 0 |
   | Volta do `spike-drop` ao teto, contada de quando some | 180 passos (3 s) |

   O `mover` começa parado na ponta esquerda (a do spawn) e vai para a direita; o período é
   `2 × (travel × 18 / 40 s) + 2 × 0,5 s`. Descendo e subindo, a altura visível muda em px
   inteiros, linear no número de passos.
3. **A ponta do aviso não fere.** O ADR diz que a caixa de dano acompanha a altura visível;
   com 2 px de ponta, quem está parado na célula se feriria no aviso, que deixa de ser aviso.
   *Suposição:* o espinho fere só com a altura visível acima da ponta (mais de 2 px).
4. **Pouso e carona** (o ADR diz o quê, não como). *Suposição:*
   - Pousa quem desce ou está parado (`vy ≥ 0`), tinha os pés no topo ou acima dele no passo
     anterior, tem agora os pés no topo ou abaixo dele, e a caixa do corpo cruza a da
     plataforma em 1 px ou mais na horizontal. O `domain` põe os pés no topo e zera `vy`;
     o jogador fica no chão para o `stepMovement`. Andar de um chão na mesma linha para a
     plataforma também é pouso.
   - Carona: o `mover` desloca o jogador o mesmo que se deslocou no passo. Ao sair dele
     (pulo ou borda), o jogador não herda a velocidade: o pulo de cima do `mover` é o pulo
     parado, como no validador.
   - Com o jogador em pé no terreno (`blocked.down`) e encostado numa plataforma ao mesmo
     tempo, o terreno vence: não há carona; o pouso no `faller` ainda dispara a espera.
   - `faller` caindo não é chão: quem estava em cima cai pela gravidade dele.
   - O `faller` volta ao lugar mesmo com o jogador ali: não empurra nem pousa até ele vir
     de cima de novo.
5. **"Os testes de volta e de beco tratam o `faller` como ausente"** (ADR 0017): lido ao pé
   da letra (grafo sem o `faller` nos testes 4 e 5), todo `faller` necessário reprova a fase
   no teste 5, contra "conta como sólido para atravessar". *Suposição:* nos testes 4 e 5 o
   conjunto das posições alcançáveis (R) inclui também as que se alcançam caindo pelo lugar
   de um `faller` (como se tivesse caído), e a busca até a bandeira ou até a entrada usa o
   `faller` presente (ele volta em 3 s). Pega o `faller` sobre um poço fechado sem reprovar
   o `faller` sobre um vão que mata.
6. **Arco de salto (ADR 0012):** *suposição:* `mover` e `faller` não tapam o vão na
   conferência do arco (o vão atravessado de plataforma continua vão), então nenhum inimigo
   fica no arco sobre ele; `spike-timed` conta como inimigo de trilho de uma célula (ADR
   0017); `spike-drop` conta como inimigo cujo trilho é a coluna da queda (da célula dele
   até a de cima do chão). Como os dois ficam sempre sobre chão, nunca caem nas colunas de
   um vão: a regra só confirma. Sem regra nova no ADR 0012.
7. **Recompensa e perigo (ADR 0016):** *suposição:* `spike-timed` e `spike-drop` contam
   cada um como um tile de espinho na contagem de perigo; plataformas não contam. As faixas
   não mudam.
8. **`GENERATOR_VERSION`:** a saída só muda por dados (trechos novos); o algoritmo do
   sorteio não muda, e os spawns novos só aparecem nas fases que usam os trechos novos.
   *Suposição:* fica 4 (esclarecimento de 2026-11-21 do ADR 0013). Como nenhum trecho novo
   tem dificuldade 1, as fases 1 a 10 ficam iguais byte a byte; as 11 a 100 podem mudar.
9. **Onde aparecem:** *suposição:* `mover` desde a dificuldade 2 (fase 11), `faller` desde
   a 3 (fase 21), `spike-timed` desde a 4 (fase 31), `spike-drop` desde a 5 (fase 41);
   nenhum dos quatro no túnel (sem vão nem espinho no túnel, ADR 0016; plataforma lá não
   teria uso); na rota alta, só em trechos `route`. Fase 1 (tutorial) sem mudança.
10. **Divisão (escolhida pelo usuário):** com o `spike-drop`, são quatro elementos e 18
    trechos. Um plano, dois itens do roadmap, cada um completo, com as fases regeneradas e
    o seu commit: **1h3** = parte A, plataformas (`mover`, `faller`; tarefas e critérios
    sem marca); **1h3b** = parte B, espinhos (`spike-timed`, `spike-drop`; marcados com
    **1h3b**), depois do 1h3. Os dois espinhos dividem código (caixa, recorte, perigo no
    validador) e não mexem no pouso.
11. **Espinho que cai do teto (`spike-drop`)**, pedido do usuário. *Suposições:*
    - **Onde:** preso na face de baixo de um bloco sólido sobre uma passagem. Conferido no
      build: a célula do spawn é livre; a de cima é sólida e não é espinho; abaixo, na
      mesma coluna, de 2 a 8 células livres seguidas e então uma célula sólida que não é
      espinho (o chão da passagem). Coluna sem chão (vão) ou com espinho no fim falha.
    - **Gatilho:** a caixa do jogador cruza na horizontal as colunas `c − 1` a `c + 1` (`c`
      a do espinho) e está abaixo da célula do espinho e acima do chão da coluna. Quem
      passa por cima do bloco não dispara.
    - **Aviso:** treme preso por 0,5 s (com reduzir efeitos, sem tremer: desce 2 px e para,
      ADR 0009). Depois descola e cai com a gravidade do jogador.
    - **Fere:** preso ou caindo, como o espinho fixo (1 coração e empurrão, invulnerabilidade
      do ADR 0014). Caixa: a do espinho fixo virada para baixo (9 px no alto da célula, 2 px
      para dentro de cada lado), acompanhando a queda.
    - **Ao bater no chão:** some (sem dano depois; com reduzir efeitos, some sem efeito) e
      volta preso ao teto 3 s depois, armado de novo. Ao recomeçar a tentativa, todos
      voltam presos.
    - **Validador:** a célula do espinho é espinho (não é passagem: o pulo que precisa
      atravessá-la é recusado); a queda não entra no alcance. Justificativa: o gatilho pega
      a coluna vizinha, então quem chega para, deixa cair e passa; esperar sempre resolve,
      e o modelo continua sem tempo, como no `spike-timed` (Descartado no ADR 0017).
    - **Sprite:** o espinho do pack base (GID 69) virado de cabeça para baixo pela cena (o
      `.tmj` não usa bit de virar, ADR 0012; o spawn é ponto), a aprovar na folha numerada
      com os da decisão 1. Mesmo em todos os temas (ADR 0015), nenhum arquivo novo (ADR
      0008).

## Objetivo

A partir da fase 11 aparecem plataformas que vão e voltam, levando o jogador por vãos que o
pulo não alcança; a partir da 21, plataformas que caem pouco depois de pisadas e voltam; a
partir da 31, espinhos que sobem e descem num ritmo fixo, com aviso antes de subir; a partir
da 41, espinhos presos no teto de uma passagem que tremem e caem quando o jogador chega
perto. As fases continuam alcançáveis sem depender do ritmo nem da queda dos espinhos.

## Critérios de aceitação

Sem marca: 1h3. Com **(1h3b)**: só no 1h3b. Os gerais valem nos dois.

- Dado um vão de 6 colunas com uma plataforma móvel, quando o jogador espera na borda, sobe
  nela e fica parado, então ela o leva até o outro lado sem ele cair.
- Dado o jogador embaixo de uma plataforma (móvel ou que cai), quando pula através dela,
  então passa por baixo e pelo lado sem bater, e pousa em cima ao descer.
- Dado o jogador em cima da plataforma móvel, quando ela chega à ponta e volta, então ele
  vai junto sem escorregar; quando pula dela, então o pulo é o mesmo que do chão.
- Dado uma plataforma que cai, quando o jogador pousa nela, então ela treme por meio segundo
  (com reduzir efeitos, sem tremer), cai e ele cai junto se ficar; 3 s depois ela está de
  volta no lugar.
- Dado uma tentativa recomeçada (queda ou morte), então todas as plataformas (e, no 1h3b,
  os espinhos) voltam ao começo do ciclo, e o ciclo é o mesmo de toda tentativa.
- **(1h3b)** Dado um espinho periódico levantado, quando o jogador encosta, então perde um
  coração e é empurrado, como no espinho fixo; abaixado, passa por cima dele sem dano.
- **(1h3b)** Dado um espinho periódico abaixado, quando faltam 0,4 s para subir, então
  aparece a ponta (com reduzir efeitos, sem tremer), e a ponta não fere.
- **(1h3b)** Dado um espinho no teto de uma passagem, quando o jogador chega à coluna
  vizinha, então ele treme por meio segundo (com reduzir efeitos, desce um pouco sem
  tremer) e cai; quem esperou ali passa por baixo sem dano depois que ele some no chão.
- **(1h3b)** Dado o jogador embaixo do espinho que cai, quando ele o atinge, então perde um
  coração e é empurrado; o espinho some ao bater no chão e volta ao teto 3 s depois.
- **(1h3b)** Dado o jogador andando por cima do bloco do espinho, então ele não cai.
- **(1h3b)** Dado qualquer fase de 2 a 100, então a bandeira é alcançável pulando por cima
  de todo espinho periódico (o validador nunca conta com ele abaixado) e sem depender da
  queda de nenhum espinho do teto.
- Dado as fases 1 a 10, então são as mesmas de antes, byte a byte (nos dois itens).
- Dado o build, então as 100 fases passam no `levels:check`, nas faixas de recompensa e
  perigo do ADR 0016 e no E2E; os casos-limite do item passam (unidade) (nos dois itens).
- Dado a rodada à mão do 1h3, então o dono joga uma fase com as duas plataformas até a
  bandeira; **(1h3b)** na do 1h3b, uma fase com os quatro elementos.

## Fora de escopo

- Plataforma móvel vertical (já em "Para depois", plano 1h) e `mover` para a esquerda ou
  com `phase`.
- Inimigo andando sobre plataforma; plataforma que esmaga ou é sólida por baixo. *Inimigo
  sobre plataforma copiado para "Para depois".*
- Herdar a velocidade da plataforma no pulo (decisão 4).
- Validador com tempo, espinho periódico como passagem (Descartado no ADR 0017).
- Espinho periódico no teto ou na parede; espinho que cai sem gatilho, em fileira que cai em
  cascata, ou que fica no chão depois de cair.
- Plataformas e espinho periódico apresentados no tutorial (fase 1). *Copiado para "Para
  depois".*
- Plataforma ou espinho periódico no túnel (decisão 9).
- Sons; ajuste da frequência dos elementos e da curva (1h4).

## ADRs aplicáveis

0017, 0016, 0013, 0012, 0014, 0015, 0008, 0009, 0010, 0004.

## Modelo de dados

- **Trecho `.tmj`:** spawns `mover` (propriedades `length` int 2 a 3 e `travel` int 2 a 6,
  obrigatórias), `faller` (`length` 1 a 3, obrigatória) e `spike-timed` (`phase` int 0 a 3,
  opcional, 0 se ausente) e `spike-drop` (sem propriedade, decisão 11); sem `minTier` (ADR
  0012). O tipo `spike-drop` entra na lista fechada do ADR 0012, que remete ao ADR 0017. O ponto fica na célula da esquerda da
  plataforma, na ponta esquerda do percurso.
- **Fase gerada:** os quatro spawns sempre ativos, com as propriedades em ordem de nome (como
  hoje nos demais campos). `generatorVersion` fica 4 (decisão 8).
- **Save:** nada muda (o `contentHash` das fases que mudam muda; nada publicado, ADR 0014).

## Contratos

- `src/domain/moving.ts` (novo, puro, ADR 0017):
  - `moverX(spawn, steps)`: posição da esquerda em px no passo `steps` da tentativa;
  - `fallerStep(state, landed) → state` (`idle`, `shaking`, `falling`, `gone`, com passos
    restantes) e `fallerSolid(state)`;
  - `spikeAt(phase, steps) → { state, visiblePx, hurts }` e `timedSpikeBox(cell, visiblePx)`;
  - `dropStep(state, triggered) → state` (`armed`, `shaking`, `falling` com `y` e `vy`,
    `gone`, com passos restantes), `dropTriggered(spawn, floorRow, body)` e
    `dropBox(state)` (nula em `gone`);
  - `ride({ prevBottom, body, vy, onTerrain }, platforms) → { landedOn, feetY, carryDx } |
    null` (decisão 4).
- `src/domain/tmj.ts`: `SPAWN_TYPES` com os quatro; propriedades por tipo, faixas e
  conferências de células (abaixo), com arquivo, camada, coluna e linha.
- `src/domain/level.ts`: serializa as propriedades; `LevelInfo` ganha `movers`, `fallers`,
  `timedSpikes` e `dropSpikes` (com a linha do chão de cada um).
- `src/domain/reach.ts`: `validatorTerrain(map)` (trilho do `mover` e células do `faller`
  como sólidas, `spike-timed` e `spike-drop` como espinho, com o tipo de cada célula) e `standingMoves` com
  o corte "do `faller` não se embarca no `mover`"; `checkReachable` usa os dois.
- `src/domain/routes.ts`: `checkRoutes` e `checkRouteChunk` sobre o terreno do validador;
  R dos testes 4 e 5 com o `faller` ausente (decisão 5); `routeTally` conta `spike-timed`
  e `spike-drop` como espinho (decisão 7).
- `src/domain/arc.ts`: terreno sem plataformas; `spike-timed` como inimigo de uma célula e
  `spike-drop` como inimigo com a coluna da queda de trilho (decisão 6).
- `src/game/test-hooks.ts` (só no build `e2e`): `moving()` com a posição de cada plataforma,
  o estado de cada `faller` e de cada espinho, e se o jogador está numa plataforma.

## Regras e casos de borda

### Conferências no build (`tmj.ts`)
- `mover`: as células do trilho (linha do spawn, colunas do spawn até `spawn + length +
  travel − 1`) e as 2 linhas acima não são sólidas nem espinho e ficam dentro do mapa.
- `faller`: as `length` células não são sólidas nem espinho e ficam dentro do mapa.
- `spike-timed`: a célula é livre; a de baixo é sólida e não é espinho.
- `spike-drop` (decisão 11): a célula é livre; a de cima é sólida e não é espinho; abaixo,
  de 2 a 8 células livres e então chão sólido que não é espinho.
- Células de dois desses spawns não se sobrepõem.
- Propriedade fora da faixa, faltando, ou num tipo que não a aceita → erro.

### Ordem no passo da cena
Começo do passo: inimigos andam (ADR 0014) e plataformas e espinhos avançam um passo
(o gatilho do `spike-drop` usa a caixa do jogador do fim do passo anterior); depois o pouso
e a carona (`ride`) decidem o chão do `stepMovement`; o espinho periódico e o que cai
entram no contato de perigo junto com os fixos; o resto da ordem do ADR 0014 não muda.
Pausa e efeito de morte param a contagem, como nos inimigos.

### Validador
- Modelo do ADR 0017 sobre o terreno do validador: um percurso só, sem tempo.
- Testes 1 a 3 do ADR 0016 e o `checkReachable` com o `faller` sólido; testes 4 e 5 pela
  decisão 5.
- Conferências do ADR 0016 (perfil das bordas, chão da zona) sobre o terreno do validador:
  trilho na coluna de borda reprova o perfil; posição em pé sobre o trilho na zona exige o
  trilho na zona.

### Trechos novos (18)

| Elemento | Meio sem rota (dificuldade) | `route` `high` (dificuldade) | Item |
|---|---|---|---|
| `mover` | 3 (2, 5, 8) | 1 (4) | 1h3 |
| `faller` | 3 (3, 6, 9) | 1 (7) | 1h3 |
| `spike-timed` | 3 (4, 7, 10) | 1 (10) | 1h3b |
| `spike-drop` | 3 (5, 8, 10) | 1 (6), na principal sob a faixa alta | 1h3b |
| os quatro juntos | 2 (6, 9) | — | 1h3b |

- Para a rodada do 1h3: pelo menos um dos trechos do `faller` tem também um `mover`, para
  existir uma fase com as duas plataformas antes do 1h3b.

- `spike-drop` fica sob teto de passagem: bloco sólido no alto, como a faixa alta (chão na
  linha 6, espinho na 7, passagem até o chão 12) ou um túnel curto da principal; nunca nas
  colunas de borda de um trecho de rota (o perfil do ADR 0016 reprova).

- Pelo menos um trecho com `mover` sobre um vão de 6 colunas ou mais (o do E2E; o pulo real
  alcança 4,99 tiles).
- Regras de sempre: um coração por trecho do meio, mínimos das dificuldades 1 e 2 (ADR
  0013), inimigos por dificuldade, perfil e faixas da rota alta (ADR 0016).
- Desenho pelo conversor (`levels:draw`), prévia em PNG conferida e build antes do commit.

## Interface

Nenhuma tela nova; nada muda no `docs/DESIGN.md`. Sprites da folha base já copiada, mesmos
em todos os temas (ADR 0015, ADR 0008); o `spike-drop` é o espinho virado pela cena.
Reduzir efeitos (ADR 0009): `faller`, ponta do espinho periódico e aviso do `spike-drop`
sem tremer; o `spike-drop` some no chão sem efeito.

## Testes necessários

- **Unidade (`src/domain/moving.test.ts`):**
  - `mover` `length` 2, `travel` 3 (54 px): passos 0 a 30 na ponta esquerda; na direita no
    passo 111 (30 + 81); parado até 141; de volta à esquerda no 222; período 222.
  - Pouso: pés 3 px acima do topo no passo anterior e 3 px abaixo agora, cruzando 1 px →
    pousa com os pés no topo e `vy` 0; cruzando 0 px (encostado de lado) → não pousa.
  - Por baixo: subindo através da plataforma → não pousa; pulo que leva os pés 4 px acima do
    topo → pousa na descida; pulo que para com os pés 2 px abaixo do topo → cai através.
  - Carona: o deslocamento do jogador no passo é o do `mover`, também na volta; com
    `onTerrain` → sem carona.
  - `faller`: pousou no passo k → sólido até k + 29, cai em k + 30, de volta em k + 210;
    pousar de novo recomeça; voltou com o jogador dentro → sem pouso nem empurrão; andar de
    um chão na mesma linha para ele → pouso.
  - `spike-timed` `phase` 0: passos 0 a 89 fere; 90 a 101 fere enquanto a altura passa de
    2 px; 102 a 173 não fere; ponta de 2 px de 150 a 173, sem ferir; 174 a 179 fere acima de
    2 px; 180 = 0. `phase` 2 → no passo 0 começa a descer; `phase` 3 → no passo 0 abaixado.
  - Caixa levantada igual à do espinho fixo (`spikeBox`); com 5 px visíveis, topo 5 px acima
    do fundo da célula.
  - `spike-drop` na linha 7, chão na 12 (4 células livres, 81 px do fundo da caixa ao
    chão): disparado no passo k → treme de k a k + 29, cai a partir de k + 30 (velocidade
    `n × 1000/60` px/s no passo `n` da queda, teto de 360 a partir do 22º), bate no chão em
    k + 54 (82,2 px percorridos), some, volta armado em k + 234.
  - Gatilho: caixa do jogador entrando na coluna `c − 1` (abaixo do espinho) → dispara; só
    na `c − 2` → não; em pé em cima do bloco, na coluna `c` → não; disparado em `shaking`
    ou `falling` → nada muda.
  - Dano: preso (pulo que encosta) → fere; caindo sobre o jogador → fere; em `gone` e com o
    jogador na coluna → não fere; durante a invulnerabilidade → não fere (ADR 0014).
  - Jogador parado na `c − 1` (corpo de 14 px no centro da coluna) → dispara e não é
    atingido.
- **`src/domain/tmj.test.ts`:** `length` 1 ou 4 no `mover`, `travel` 1 ou 7, `length` 0 ou
  4 no `faller`, `phase` 4 ou −1, `minTier` num `mover`, `travel` num `faller` → falha; trilho
  passando por um sólido ou espinho no fim do percurso, sólido 2 linhas acima do trilho →
  falha; sólido 3 linhas acima → aceito; `spike-timed` dentro de terreno ou sobre espinho ou
  vazio → falha; dois spawns sobrepostos → falha; `spike-drop` com a célula de cima vazia
  ou com espinho → falha; com 1 célula livre embaixo → falha, 2 → aceito, 8 → aceito, 9 →
  falha; coluna sem chão (vão) ou terminando em espinho → falha.
- **`src/domain/reach.test.ts` e `routes.test.ts`:** vão de 6 com `mover` `length` 3 e
  `travel` 3 cobrindo o vão → aceita; sem o `mover` → rejeita; trilho que deixa 4 colunas
  até a borda → rejeita, 3 → aceita; caminho que só passa de um `faller` para um `mover` →
  rejeita, do chão para o `mover` → aceita; `faller` sobre um poço fechado por paredes de 4
  → teste 5 falha; `faller` necessário sobre um vão que mata → aceita; 4 `spike-timed`
  seguidos sem chão livre → rejeita, 3 → aceita; trilho na coluna de borda de um `route`
  `high` → perfil falha; passagem com `spike-drop` no teto, andando por baixo → aceita;
  pulo que precisa atravessar a célula do `spike-drop` → rejeita; `spike-drop` na coluna de
  borda de um `route` `high` → perfil falha.
- **`src/domain/arc.test.ts`:** voador 2 linhas acima de um vão de 6 atravessado por um
  `mover` → falha; `spike-timed` no chão ao lado de um vão → aceito; `spike-drop` sobre a
  borda de pouso de um vão → aceito (a coluna da queda tem chão, fora do arco).
- **`scripts/routes.test.ts`** e contagem: `spike-drop` na zona conta 1 espinho dentro.
- **`src/domain/level.test.ts`:** propriedades serializadas em ordem de nome; `readLevelInfo`
  lê os quatro, com `phase` 0 quando ausente e a linha do chão do `spike-drop`.
- **`scripts/library.test.ts`:** a tabela de trechos novos; dificuldade mínima de cada
  elemento (decisão 9); nenhum no túnel; pelo menos um `mover` sobre vão de 6 ou mais.
- **`scripts/chunk-ascii.test.ts`:** ida e volta com os quatro spawns e as propriedades.
- **`scripts/routes.test.ts`:** as faixas do ADR 0016 continuam passando.
- **`scripts/build-levels.test.ts`:** fases 1 a 10 iguais (hashes fixados); os hashes
  fixados no 1g3 que mudarem são atualizados.
- **Cobertura:** `domain` ≥ 95% (ADR 0010).
- **E2E (`e2e/moving.spec.ts`):** numa fase achada lendo `levels/generated/` no Node (o
  trecho do vão de 6): pousar na borda esquerda, esperar o `mover` pelo `moving()`, andar
  para ele, ficar parado até a ponta direita, andar para a borda direita, conferir os pés
  nela e nenhuma tentativa perdida; num `faller`, pousar e conferir a queda do jogador e a
  volta da plataforma; num `spike-timed`, ficar na célula levantado (perde coração) e
  abaixado (não perde) (1h3b); num `spike-drop` (1h3b): parar na coluna `c − 1`, esperar pelo
  `moving()` que ele some, passar por baixo sem perder coração; em outra tentativa, parar
  na coluna `c` e perder um coração. Inimigos parados. As 100 fases abrem e concluem
  (`levels.spec.ts`).
- **À mão:** pelo `docs/ROTEIRO-TESTE.md`, a fase escolhida pelo `qa`: no 1h3, com as duas
  plataformas; no 1h3b, com os quatro elementos.
- Os casos de espinho acima (`spike-timed`, `spike-drop`, espinhos no arco e na contagem)
  são do 1h3b; os demais, do 1h3.

## Tarefas por agente

Tarefas e partes sem marca são do **1h3** (plataformas); as marcadas com **1h3b**, do item
1h3b (espinhos), depois do 1h3 (decisão 10). Cada item regenera as fases, fecha com o E2E
verde e tem o seu commit.

0. **architect** (feito em 2026-11-24): números, sprites, decisões 3 a 7 e 11 e
   casos-limite dos quatro elementos no ADR 0017; `spike-drop` na lista de spawns do ADR
   0012.
1. **game** (domínio): `src/domain/moving.ts` e `moving.test.ts` (`mover`, `faller`, pouso e
   carona; **1h3b:** ciclo e caixa do espinho periódico, estados, gatilho e caixa do
   `spike-drop`).
2. **game** (formato): `tmj.ts` (spawns, propriedades, conferências) e `level.ts`
   (serialização, `LevelInfo`), com os testes; **1h3b:** os dois espinhos.
3. **game** (validador): `reach.ts` (terreno do validador, corte `faller` → `mover`),
   `routes.ts` (decisões 5 e 7), `arc.ts` (decisão 6), com fixtures e testes; **1h3b:** os dois
   espinhos como espinho, no arco e na contagem.
4. **game** (ferramentas): glifos e propriedades no `scripts/chunk-ascii.ts` e no teste;
   prévia com as plataformas e o trilho (`scripts/level-preview.ts`); formato do desenho e
   letras da prévia no `levels/README.md`; **1h3b:** glifo e letra dos dois espinhos (o
   `spike-drop` com a coluna da queda marcada na prévia).
5. **game** (cena): desenho das plataformas, a ordem do passo, pouso e carona aplicados ao
   corpo, tremor e reduzir efeitos, `moving()` no atalho de teste; **1h3b:** espinho periódico
   recortado, `spike-drop` virado (tremor, queda, sumir, volta).
6. **game** (trechos e build): os trechos do item (tabela), `scripts/library.test.ts`,
   regenerar as fases, ajustar moedas e inimigos até as faixas do ADR 0016 passarem, hashes
   no `build-levels.test.ts`, tabela no `levels/README.md`; **1h3b:** os trechos de espinho e os
   "quatro juntos".
7. **qa:** `e2e/moving.spec.ts` (plataformas) e o E2E inteiro verde; `docs/ROTEIRO-TESTE.md`
   com as duas plataformas; escolher a fase com as duas, anotá-la no `docs/STATUS.md` e
   acompanhar a rodada do dono. **1h3b:** casos dos espinhos no `moving.spec.ts`, roteiro
   com os quatro elementos, fase com os quatro (um dos trechos "os quatro juntos") e a
   rodada do dono.

Um commit por item: 1h3 e depois 1h3b (decisão 10).

## Riscos e alternativas descartadas

- **Pouso fora do Arcade:** o `domain` acerta a posição do corpo depois do passo do Arcade;
  a carona pode empurrar o jogador contra uma parede além da ponta do trilho, e o Arcade o
  separa no passo seguinte (desliza na plataforma). Se tremer na tela, a carona passa a ir
  pela velocidade do corpo, sem mudar a regra.
- **Arco sem plataformas (decisão 6):** pode reprovar trechos que parecem justos (voador
  alto sobre o `mover`); o trecho muda, não a regra.
- **Faixas do ADR 0016:** os trechos `route` novos mexem na soma; corrige-se o conteúdo dos
  trechos, nunca a faixa (1h4).
- **`spike-drop` fácil demais:** quem corre passa antes de ele cair (0,5 s de aviso mais
  cerca de 0,4 s de queda); o perigo é para quem para ou pula embaixo. A rodada do 1h4 diz
  se o aviso encurta ou o gatilho alarga, mudando o ADR 0017.
- **`spike-drop` no validador como perigo na passagem** (a coluna embaixo vira espinho até
  ele cair): fecharia toda passagem com ele, ou exigiria tempo no modelo; descartado pela
  decisão 11.
- **`spike-drop` que fica no chão depois de cair:** viraria espinho fixo novo no meio da
  passagem e mudaria o alcance durante a tentativa; descartado.
- **Descartados:** `faller` ausente no grafo inteiro dos testes 4 e 5 (reprova todo `faller`
  necessário, decisão 5); ponta do aviso ferindo (decisão 3); subir o `generatorVersion`
  (nada no algoritmo muda, decisão 8); herdar a velocidade no pulo (o validador teria de
  modelar o pulo levado).
