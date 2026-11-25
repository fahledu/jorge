# 0017. Plataformas que se mexem

- Status: Aceito
- Data: 2026-11-23
- Revisão: 2026-11-24 (plano 1h3, aprovado pelo usuário): números, sprites, pouso e carona,
  leitura dos testes 4 e 5 com o `faller`, arco, contagem de perigo, ponta do aviso que não
  fere, casos-limite; e, pedido durante o plano, o espinho que cai do teto (`spike-drop`).
  Implementação dividida: plataformas no 1h3, espinhos no 1h3b.
- Revisão: 2026-11-25 (plano 1h4, item 1h4a): frequência pela fase e no máximo 2 tipos por
  trecho (pedido do dono na fase 63: os quatro vinham juntos, num trecho só, e nenhuma fase de
  11 a 20 tinha plataforma); espinhos no túnel (pedido do dono, com o ADR 0016).
- Revisão: 2026-11-25 (plano 1h4, item 1h4a, plano B da decisão 6, aprovado pelo dono): a
  medida do pulo sob teto (ADR 0013) não ganha o espinho no piso do túnel; entra a
  **passagem com espera**, só para o `spike-timed` no piso do túnel. A bola de fogo (1h4b)
  reaproveita a regra depois, por outra revisão.
- Revisão: 2026-11-25 (plano `docs/plans/1h4b-lava-e-bola-de-fogo.md`, aprovado pelo dono):
  lava (caixa de morte), bola de fogo (`fireball`), passagem com espera estendida ao poço de
  lava com bola, cinco tipos no limite por trecho.
- Revisão: 2026-11-25 (item 1h4b2, pedido do dono depois de jogar a fase 10: o `mover` numa
  abertura de 4 colunas da faixa alta não era necessário, o pulo passava): toda plataforma
  fica sobre um vão de pelo menos 6 colunas ("Vão sob a plataforma").

## Contexto
O dono pediu uma plataforma móvel, em que o vão só se atravessa com ela perto, e uma
plataforma que cai pouco depois de pisada. A colisão do jogador não pode ganhar regra nova
que dependa do Arcade (ADR 0014, "pontuação conferível"), e o validador conservador (ADR
0013) não modela nada que se mexe. Implementação nos itens 1h3 (plataformas) e 1h3b
(espinhos), plano `docs/plans/1h3-plataformas-e-espinho-periodico.md`.

## Decisão
- **Entidade no `domain`** (`src/domain/moving.ts`):
  - A posição é calculada por passo fixo, sem Arcade.
  - Só se pousa por cima: a plataforma é atravessável por baixo e pelos lados, então nunca
    esmaga.
  - Quem está em cima é levado junto.
  - Pouso, carona e queda são decididos no `domain`, como o pisão.
  - Tudo conta passos desde o começo da tentativa; ao recomeçar a tentativa, plataformas e
    espinhos voltam ao estado inicial. Pausa e efeito de morte param a contagem.
- **Pouso e carona** (*revisão 1h3*):
  - Pousa quem desce ou está parado (`vy ≥ 0`), tinha os pés no topo da plataforma ou acima
    dele no passo anterior, tem agora os pés no topo ou abaixo, e cruza a plataforma em 1 px
    ou mais na horizontal. Os pés vão para o topo, `vy` vai a 0 e o jogador fica no chão
    para o `stepMovement`. Andar de um chão na mesma linha para a plataforma é pouso.
  - Carona: o `mover` desloca o jogador o mesmo que ele se deslocou no passo. Ao sair dele,
    o jogador não herda a velocidade (o pulo de cima é o pulo parado, como no validador).
  - Em pé no terreno e encostado numa plataforma ao mesmo tempo: o terreno vence, sem
    carona; o pouso no `faller` ainda dispara a espera.
  - `faller` caindo não é chão. O `faller` que volta com o jogador no lugar não empurra nem
    pousa até ele vir de cima de novo.
  - Ordem no passo: inimigos andam, plataformas e espinhos avançam (ADR 0014); depois pouso
    e carona decidem o chão; os espinhos daqui entram no contato de perigo com os fixos.
- **Spawns novos** (formato no ADR 0012; sem `minTier`; o ponto fica na célula da esquerda):
  - `mover`: vai e volta na horizontal; largura `length` de 2 a 3 tiles; percurso `travel`
    de 2 a 6 células para a direita. Começa parado na ponta esquerda.
  - `faller`: largura `length` de 1 a 3 tiles; cai um tempo fixo depois de pisada e volta
    ao lugar alguns segundos depois e ao recomeçar a tentativa.
  - O trilho do `mover` (colunas do spawn a `spawn + length + travel − 1`) não passa por
    sólido nem espinho e tem 2 linhas livres acima; as células do `faller` não são sólidas
    nem espinho; células de dois spawns daqui não se sobrepõem. O build confere, com o
    arquivo, a coluna e a linha.
- **Números** (*revisão 1h3*; constantes do `domain`, passos de `STEP_MS`, 60 por segundo):

  | Constante | Valor |
  |---|---|
  | Velocidade do `mover` | 40 px/s |
  | Parada do `mover` em cada ponta | 30 passos (0,5 s) |
  | Espera do `faller` depois de pisado | 30 passos (0,5 s) |
  | Volta do `faller`, contada do começo da queda | 180 passos (3 s) |
  | Queda do `faller` (só visual) | 300 px/s, até sair do mapa |
  | Ciclo do `spike-timed`: levantado, descendo, abaixado, subindo | 90, 12, 72 e 6 passos: período de 180 (3 s) |
  | Quarto do período (`phase`) | 45 passos |
  | Aviso do `spike-timed`: os últimos passos do abaixado | 24 passos (0,4 s) |
  | Altura visível do espinho | 9 px; a ponta do aviso, 2 px |
  | Aviso do `spike-drop` (treme preso) | 30 passos (0,5 s) |
  | Queda do `spike-drop` | gravidade do jogador (1000 px/s², teto de 360 px/s), parte de 0 |
  | Volta do `spike-drop`, contada de quando some | 180 passos (3 s) |

  Período do `mover`: `2 × (travel × 18 / 40) s + 2 × 0,5 s`. Descendo e subindo, a altura
  visível do `spike-timed` muda em px inteiros, linear nos passos.
- **Validador:**
  - O validador usa um terreno próprio: trilho do `mover` e células do `faller` como
    sólidas; `spike-timed` e `spike-drop` como espinho. As conferências do ADR 0016 (perfil
    das bordas, chão da zona) usam o mesmo terreno.
  - `mover`:
    - Cada coluna do trilho é uma posição em pé, e todas se ligam entre si (carona).
    - Subir e descer dele seguem as regras do pulo, como se a célula da plataforma fosse
      sólida.
    - O modelo vale porque o movimento é periódico e o jogador pode esperar no chão até a
      plataforma chegar.
  - `faller`:
    - Conta como sólido para atravessar, mas não serve de espera: dele não se embarca num
      `mover`.
    - Os testes de volta e de beco do ADR 0016 o tratam como ausente, *no sentido de*
      (*revisão 1h3*): nos testes 4 e 5, as posições alcançáveis incluem também as que se
      alcançam caindo pelo lugar de um `faller`; a busca até a bandeira ou até a entrada o
      usa presente (ele volta). Assim o `faller` sobre um poço fechado reprova, e o `faller`
      necessário sobre um vão que mata, não.
- **Arco de salto (ADR 0012)** (*revisão 1h3*): `mover` e `faller` não tapam o vão na
  conferência do arco (o vão continua vão). `spike-timed` conta como inimigo de trilho de
  uma célula; `spike-drop`, como inimigo cujo trilho é a coluna da queda. Como os dois
  ficam sempre sobre chão, nunca caem nas colunas de um vão: a regra só confirma.
- **Recompensa e perigo (ADR 0016)** (*revisão 1h3*): `spike-timed` e `spike-drop` contam
  cada um como um tile de espinho; plataformas não contam. *Revisão 1h4b:* a `fireball`
  conta 1 tile de espinho; cada célula de poça de lava conta 1; o poço de lava não conta
  (é vão).
- **Onde aparecem** (*revisão 1h3*, conferido pelo teste da biblioteca): `mover` desde a
  dificuldade 2, `faller` desde a 3, `spike-timed` desde a 4, `spike-drop` desde a 5;
  na rota alta, só em trechos `route`. Fase manual sem eles no MVP. *Revisão 1h4:* era
  "nenhum no túnel"; agora `spike-timed` e `spike-drop` podem ficar na zona do túnel e na
  principal sobre ele, se o validador passar (ADR 0016, "Túnel"); `mover` e `faller`
  continuam fora do túnel.
- **Tipos por trecho** (*revisão 1h4*, conferido pelo teste da biblioteca): no máximo 2 dos
  quatro tipos (`mover`, `faller`, `spike-timed`, `spike-drop`) por trecho, sem distância
  mínima entre eles (obstáculos combinados são desejados; o espalhamento vem da frequência).
  *Revisão 1h4b:* são cinco tipos, com a `fireball`; continua no máximo 2. A lava não conta
  (é terreno, como o espinho fixo). Na frequência abaixo, "algum dos quatro" e "elementos"
  incluem a `fireball`.
- **Frequência** (*revisão 1h4*, conferida sobre as fases geradas, como as faixas do ADR
  0016, com o número achado na mensagem de erro):
  - fases 11 a 20: pelo menos 5 com `mover` ativo;
  - fases 21 a 30: pelo menos 7 com algum dos quatro;
  - fases 31 a 100: pelo menos 63 das 70 com elementos em 2 trechos ou mais, sendo pelo menos
    um na segunda metade dos trechos do meio.
  90% e não 100% porque a frequência sai do sorteio dos trechos, não de uma regra do gerador.
- **Vão sob a plataforma** (*revisão 1h4b2*, conferido pelo teste da biblioteca,
  `scripts/library.test.ts`): todo `mover` e todo `faller` fica sobre um vão de **pelo menos
  6 colunas**. O vão é o maior de dois:
  - (a) a corrida de células não sólidas na linha do trilho que contém o trilho, com célula
    sólida nas duas pontas dentro do trecho;
  - (b) a corrida de colunas sem onde ficar em pé embaixo do trilho (a primeira célula não
    vazia abaixo do trilho é espinho, ou não há nenhuma), também limitada dos dois lados
    dentro do trecho.

  Por que 6: o pulo real vai 4,99 tiles e o corpo (14 px) pode sair da borda e pousar com só
  um pedaço sobre o chão, então 5 colunas ainda se pulam no limite (no 1h3 o dono já tinha
  visto que 5 e 6 não se pulam sem a plataforma no `crumble`). Plataforma solta no ar sobre
  chão que se alcança pulando não é aceita: a plataforma tem de ser a travessia, não enfeite.
- **Sprites:**
  - O mesmo sprite em todos os temas, porque têm papel no jogo (ADR 0015).
  - Vêm da `tilemap_packed.png` já copiada, sem arquivo novo (ADR 0008).
  - `mover` com a tábua (GIDs 49, 50, 51: ponta esquerda, meio, ponta direita; com 2 tiles,
    só as pontas) e `faller` com a nuvem (GIDs 154, 155, 156, no mesmo esquema). O topo da
    plataforma é o topo da célula; se o desenho começar mais abaixo, o deslocamento é uma
    constante. Conferidos na folha numerada na implementação; tile diferente volta aqui.
  - O `faller` treme na espera; com reduzir efeitos (ADR 0009), não treme.

### Espinho que sobe e desce
Pedido depois do esboço: um perigo periódico.
- **No `domain`, na mesma linha das plataformas:** mesmo módulo (`src/domain/moving.ts`),
  passo fixo, sem Arcade.
  - O ciclo (levantado, descendo, abaixado, subindo) conta passos desde o começo da
    tentativa, não a partir de quando o jogador chega. Assim é determinístico e conferível
    (ADR 0014).
  - Levantado, fere como o espinho fixo (dano e empurrão, ADR 0014). A caixa de dano
    acompanha a altura visível (levantado, a do espinho fixo). Abaixado, não fere nem é
    chão: é passagem.
  - *Revisão 1h3:* fere só com a altura visível acima da ponta do aviso (mais de 2 px); a
    ponta sozinha não fere, senão quem está parado na célula se feriria no aviso.
- **Spawn `spike-timed`** (formato no ADR 0012):
  - A célula do spawn é livre, e a de baixo é sólida e não é espinho.
  - Propriedade opcional `phase`, de 0 a 3 (0 se ausente), desloca o ciclo em quartos do
    período: no passo `s`, a posição no ciclo é `(s + 45 × phase) mod 180`.
- **Validador:** trata o espinho como espinho fixo, sempre levantado: não é chão nem
  passagem, e o jogador tem de pular por cima. Esperar que ele abaixe é atalho do jogador,
  nunca exigência. Por isso nenhuma fase depende do tempo dele. *Revisão 1h4 (plano B):*
  exceto o `spike-timed` no piso da zona do túnel, que segue a passagem com espera (abaixo).

### Passagem com espera
*Revisão 1h4*, plano B da decisão 6 do plano `docs/plans/1h4-ajuste-da-curva.md`. No túnel o
pulo sob teto vai 2,24 tiles com a folga de 2 linhas (`ceilingJumpGap(2)`, `physics.ts`), e o
alcance do validador fica em 1 (ADR 0013): não passa por cima de um espinho. Um elemento
periódico que ocupa a passagem só parte do ciclo passa a ser atravessado **esperando**, e o
validador continua sem tempo: o tempo vira uma conta sobre constantes, conferida por teste, e
a posição, conferida no build. Vale para o `spike-timed` no piso da zona do túnel (o spawn
na zona do túnel, a célula de baixo no piso dele) e, desde a *revisão 1h4b*, para a bola de
fogo no poço de lava (condições próprias em "Bola de fogo", abaixo).
- **As três condições:**
  1. **Janela ≥ 3 × travessia.** Janela livre: passos seguidos com `hurts` falso. Pelo
     `spikeAt`, são 4 no fim do descendo (altura de 2 px ou menos), os 72 do abaixado e 0 do
     subindo (já no 1º passo a altura é 3 px): 76. A regra usa só o abaixado,
     `TIMED_SPIKE_STEPS.lowered` = 72 passos (1,2 s), conservador. Travessia: andar 2 tiles
     (36 px) a `RUN_SPEED` (110 px/s), `ceil(36 × 60 / 110)` = 20 passos (0,33 s); é mais do
     que sair da caixa de dano (14 px da caixa do espinho + 14 px do corpo = 28 px, 16
     passos). Conta: 72 ≥ 3 × 20 = 60, passa. Um teste das constantes no `domain` faz a conta
     com `TIMED_SPIKE_STEPS`, `TILE_SIZE`, `PHYSICS_FPS` e `RUN_SPEED` e falha se alguém
     mudar o ciclo ou a corrida sem rever esta regra. Folga 3×: o jogador chega em qualquer
     ponto do ciclo, pode errar o primeiro instante e precisa de margem para reagir à ponta
     do aviso.
  2. **Chão de espera.** Pelo menos 2 colunas de cada lado do espinho (`c − 2`, `c − 1`,
     `c + 1` e `c + 2`) são posição em pé no piso do túnel, na mesma linha, sem espinho de
     nenhum tipo no piso nem `spike-drop` no teto. De cada lado porque o jogador pode vir
     pela volta. Fora do alcance dele: a caixa de dano do `spike-timed` fica dentro da
     célula dele (2 px para dentro de cada lado), então a coluna vizinha já está fora.
     Inimigo nessas colunas não reprova (andador no túnel é desafio, ADR 0016).
  3. **Um elemento periódico por passagem.** No máximo 1 `spike-timed` seguido no piso; dois
     `spike-timed` no túnel têm pelo menos 2 colunas de chão livre entre eles (segue da
     condição 2, e o build confere as duas com a mesma mensagem). Assim a espera nunca
     depende da fase de dois ciclos ao mesmo tempo.
- **No build:** todo `spike-timed` no piso da zona do túnel tem de cumprir as condições 2 e
  3; se não cumprir, o build falha com o arquivo (trecho, fase manual ou gerada, pega também
  a junção de trechos) e a coluna. A condição 1 é o teste das constantes.
- **No validador:** o `spike-timed` no piso da zona do túnel que passou no build é tratado
  como ausente (célula livre, a coluna vira posição em pé). Fora do piso da zona do túnel
  continua espinho fixo, sempre levantado. O espinho fixo no piso do túnel continua
  reprovado pela medida (ADR 0013).
- **Sem mudança:** conta 1 tile de espinho no perigo (ADR 0016) e é desafio na reta máxima
  (ADR 0013); no arco (ADR 0012) continua inimigo de trilho de uma célula, e o túnel não tem
  vão; a dificuldade mínima continua a 4.
- **Sprite:**
  - É o mesmo espinho do pack base (id 68, GID 69), para o jogador reconhecer o perigo
    (ADR 0015).
  - Sobe e desce recortado na altura da célula. Antes de subir, aparece só a ponta por um
    instante; com reduzir efeitos (ADR 0009), a ponta aparece sem tremer.
  - Nenhum arquivo novo (ADR 0008).

### Espinho que cai do teto
*Revisão 1h3*, pedido do usuário durante o plano: um espinho preso no teto de uma passagem.
- **Spawn `spike-drop`** (formato no ADR 0012, sem propriedade): preso na face de baixo de
  um bloco sólido sobre uma passagem. A célula do spawn é livre; a de cima é sólida e não é
  espinho; abaixo, na mesma coluna, de 2 a 8 células livres seguidas e então uma célula
  sólida que não é espinho (o chão da passagem). O build confere; coluna sem chão ou
  terminando em espinho falha.
- **No `domain`** (`src/domain/moving.ts`), passo fixo, sem Arcade; estados armado,
  tremendo, caindo e sumido.
  - **Gatilho:** a caixa do jogador cruza na horizontal as colunas `c − 1` a `c + 1` (`c` a
    do espinho) e está abaixo da célula do espinho e acima do chão da coluna, com a caixa do
    fim do passo anterior. Quem passa por cima do bloco não dispara. Fora do estado armado,
    o gatilho não muda nada.
  - **Aviso:** treme preso; com reduzir efeitos (ADR 0009), desce 2 px e para, sem tremer.
    Depois cai com a gravidade do jogador.
  - **Fere** preso e caindo, como o espinho fixo (dano, empurrão e invulnerabilidade, ADR
    0014). Caixa: a do espinho fixo virada para baixo (9 px no alto da célula, 2 px para
    dentro de cada lado), acompanhando a queda.
  - **Ao bater no chão,** some (sem dano depois; com reduzir efeitos, sem efeito) e volta
    armado ao teto depois do tempo da tabela. Ao recomeçar a tentativa, todos voltam
    armados.
- **Validador:** a célula do espinho é espinho (o pulo que precisa atravessá-la é recusado);
  a queda não entra no alcance. O gatilho pega a coluna vizinha, então quem chega para,
  deixa cair e passa: esperar sempre resolve, e o modelo continua sem tempo.
- **Sprite:** o espinho do pack base (GID 69) virado de cabeça para baixo pela cena (o
  spawn é ponto; o `.tmj` continua sem bit de virar, ADR 0012). Mesmo em todos os temas,
  nenhum arquivo novo.

### Lava
*Revisão 1h4b*, plano `docs/plans/1h4b-lava-e-bola-de-fogo.md`. Formas no ADR 0012, modelo
do validador no ADR 0013, morte no ADR 0014. Aqui, o contato:
- **Caixa de morte** de uma célula de lava: 2 px para dentro de cada lado; na superfície (sem
  lava em cima), do topo do líquido desenhado (`LAVA_TOP_PX`, medido no sprite, no máximo 9
  px abaixo do topo da célula, para a poça não ficar mais baixa que o espinho) até o fundo;
  no corpo, a célula inteira. O teste do sprite confere `LAVA_TOP_PX`.
- Morre quem cruza a caixa em 1 px ou mais; só encostar não mata.
- Na lógica do `domain`, a lava é tratada como espinho onde hoje se pergunta pelo espinho para
  bloquear (trilho de inimigo, validador, arco, passagem com espera): o andador e o espinhoso
  viram antes da poça, o voador vertical para antes da lava. A cena não a põe na colisão do
  Arcade.
- **Sprite:** quadros de superfície e de corpo em `assets/own/hazards.png` (ADR 0008),
  derivados da água do pack base (id 33 na superfície, id 73 no corpo: o 53 tem a borda escura
  ondulada em cima e faria uma listra na lava funda), recoloridos com a rampa (150,32,24),
  (236,98,32), (255,205,70); sem animação. A cena escolhe a
  superfície se a célula de cima não é lava.

### Bola de fogo
*Revisão 1h4b*: salta de um poço de lava em linha reta, sobe e volta, num ciclo fixo.
- **No `domain`** (`src/domain/moving.ts`), no padrão do `spike-timed`: passo fixo, sem
  Arcade, ciclo contado desde o começo da tentativa; pausa e efeito de morte param a
  contagem; recomeçar volta ao passo 0.
- **Spawn `fireball`** (formato e posição no ADR 0012), com `phase` opcional de 0 a 3 (0 se
  ausente): no passo `s`, `t = (s + 60 × phase) mod 240`.
- **Números:**

  | Constante | Valor |
  |---|---|
  | Ciclo: escondida, subindo, descendo | 168, 36 e 36 passos: período de 240 (4 s) |
  | Quarto do período (`phase`) | 60 passos |
  | Subida máxima (`risePx`) | 126 px (7 tiles) acima da superfície da lava |
  | Caixa de dano | 10 × 12 px, 4 px para dentro de cada lado da célula, topo na superfície menos `risePx` |

  - Escondida (`t` de 0 a 167): `risePx` 0, não aparece, não fere.
  - Subindo (`t` de 168 a 203): `i = t − 167`, `risePx = round(126 × (1 − (1 − i/36)²))`.
  - Descendo (`t` de 204 a 239): `j = t − 204`, `risePx = round(126 × (1 − (j/36)²))`.
  - Equivale a sair a 420 px/s, com desaceleração de 700 px/s²; no máximo 7 px por passo. No
    pico, o topo da caixa fica no começo da linha 6, o alto do arco de quem pula do chão na
    linha 12.
  - Na implementação, a caixa pode virar o retângulo opaco do sprite menos 1 px de cada lado,
    gravado como constante e conferido pelo teste do sprite; caixa diferente volta aqui.
- **Efeito:** fora de escondida, fere pelas regras do ADR 0014 (como o espinho; não é pisável
  nem derrotada). Entra no contato de perigo com os espinhos, na ordem do passo acima.
- **Passagem com espera da bola** (as três condições, adaptadas ao vão):
  1. **Janela ≥ 3 × travessia.** Janela: só a parte escondida, 168 passos (conservador, como
     o abaixado do `spike-timed`). Travessia: o pulo inteiro sobre o vão,
     `simulateJump({ run: true }).airSteps`, 49 passos (0,82 s) com as constantes de hoje.
     Conta: 168 ≥ 3 × 49 = 147, sobra de 21. Um teste das constantes faz a conta e falha se
     alguém mudar o ciclo ou o pulo sem rever esta regra.
  2. **Chão de espera.** Poço nas colunas `a` a `b`: `a − 2` e `a − 1` são posição em pé na
     mesma linha, e `b + 1` e `b + 2` também, sem espinho, lava, `spike-timed` nem
     `fireball`, e sem `spike-drop` em cima. Fora do alcance: a bola sobe só na sua coluna, que
     não é vizinha de borda (forma, abaixo).
  3. **Uma bola por poço**, sem `mover` nem `faller` nas colunas do poço.
  - **Forma:** o poço com bola tem exatamente 3 colunas (o vão do validador, ADR 0013), com a
    bola na do meio. Na coluna vizinha à borda, quem espera na ponta passa até 13 px para
    dentro dela e seria atingido.
  - **No build:** toda `fireball` cumpre a forma e as condições 2 e 3, senão o build falha
    com o arquivo e a coluna (trecho, fase manual ou gerada; pega a junção). A que passa
    fica fora da conferência do arco (ADR 0012). O validador já ignora inimigos: nada muda
    nele.
- **Só em poço**, nunca em poça. Dificuldade mínima no ADR 0013; fase manual sem bola no MVP.
- **Sprite:** em `assets/own/hazards.png` (ADR 0008), a chama da vela da expansão de doces
  (id local 80; as 11 linhas de cima, colunas 4 a 13, aprovado pelo dono na captura)
  recortada e recolorida com a rampa da lava: o pavio pintado da cor de dentro (e da cor do
  contorno na última linha) e um miolo amarelo (pixel de dentro cujos 4 vizinhos são de
  dentro vira a cor mais clara da rampa).
  Escondida, não aparece; subindo, normal; descendo, virada de cabeça para baixo. Com reduzir
  efeitos (ADR 0009), igual.

## Casos-limite
Plataformas (1h3):
- `mover` com `length` 1 ou 4, `travel` 1 ou 7, `minTier`; `faller` com `length` 0 ou 4 ou
  com `travel` → build falha.
- Trilho do `mover` passando por sólido ou espinho no fim do percurso, ou sólido 2 linhas
  acima do trilho → falha; sólido 3 linhas acima → aceito. Dois spawns daqui sobrepostos →
  falha.
- `mover` `length` 2, `travel` 3 (54 px): na ponta esquerda dos passos 0 a 30; na direita no
  passo 111; parado até 141; de volta à esquerda no 222 (período 222).
- Pés 3 px acima do topo no passo anterior e 3 px abaixo agora, cruzando 1 px → pousa, pés
  no topo, `vy` 0; cruzando 0 px (encostado de lado) → não pousa.
- Subindo através da plataforma → não pousa; pulo que leva os pés 4 px acima do topo →
  pousa na descida; pulo que para com os pés 2 px abaixo do topo → cai através.
- Na carona, o deslocamento do jogador é o do `mover`, também na volta; em pé no terreno ao
  mesmo tempo → sem carona.
- `faller` pisado no passo k → sólido até k + 29, cai em k + 30, de volta em k + 210; pisar
  de novo recomeça; de volta com o jogador dentro → sem pouso nem empurrão.
- Vão de 6 coberto por um `mover` `length` 3, `travel` 3 → aceita; sem o `mover` → rejeita;
  trilho que deixa 4 colunas até a borda → rejeita, 3 → aceita.
- Caminho que só passa de um `faller` para um `mover` → rejeita; do chão para o `mover` →
  aceita.
- `faller` sobre um poço fechado por paredes de 4 → teste 5 do ADR 0016 falha; `faller`
  necessário sobre um vão que mata → aceita.
- Trilho na coluna de borda de um `route` `high` → perfil do ADR 0016 falha.
- Voador 2 linhas acima de um vão de 6 atravessado por um `mover` → build falha (arco).

Espinhos (1h3b):
- `spike-timed` com `phase` 4 ou −1, dentro de terreno, ou sobre espinho ou vazio → falha.
- `spike-timed` `phase` 0: passos 0 a 89 fere; 90 a 101 fere enquanto a altura passa de 2
  px; 102 a 173 não fere, com a ponta de 2 px de 150 a 173; 174 a 179 fere acima de 2 px;
  180 é o passo 0. `phase` 2 → no passo 0 começa a descer; `phase` 3 → no passo 0 abaixado.
- Com 5 px visíveis, o topo da caixa fica 5 px acima do fundo da célula.
- 4 `spike-timed` seguidos sem chão livre → rejeita; 3 → aceita. No chão ao lado de um vão →
  aceito no arco.
- `spike-drop` com a célula de cima vazia ou com espinho → falha; com 1 célula livre embaixo
  → falha, 2 ou 8 → aceito, 9 → falha; coluna sem chão ou terminando em espinho → falha;
  na coluna de borda de um `route` `high` → perfil falha.
- `spike-drop` na linha 7 com chão na 12 (81 px do fundo da caixa ao chão): disparado no
  passo k → treme de k a k + 29, cai a partir de k + 30 (teto de 360 px/s a partir do 22º
  passo da queda), bate no chão em k + 54, some, volta armado em k + 234.
- Gatilho com a caixa entrando na coluna `c − 1` abaixo do espinho → dispara; só na `c − 2`
  → não; em pé em cima do bloco → não. Jogador parado no centro da `c − 1` → dispara e não
  é atingido.
- `spike-drop` preso tocado por um pulo → fere; caindo sobre o jogador → fere; sumido →
  não fere; durante a invulnerabilidade → não fere.
- Passagem com `spike-drop` no teto, andando por baixo → aceita; pulo que precisa atravessar
  a célula dele → rejeita. Sobre a borda de pouso de um vão → aceito no arco.
- `spike-timed` ou `spike-drop` na zona → conta 1 espinho dentro.

Onde e quantas vezes (1h4):
- Trecho com `mover` e `spike-timed` → aceito; com `mover`, `faller` e `spike-timed` → o
  teste da biblioteca falha com o arquivo.
- `spike-timed` na zona do túnel → aceito (se o validador passar); `mover` ou `faller` na
  zona do túnel → falha.

Passagem com espera (1h4, plano B):
- `spike-timed` no piso do túnel na coluna `c`, com `c − 2`, `c − 1`, `c + 1` e `c + 2`
  livres → aceito, e o validador atravessa a coluna `c` andando.
- Só 1 coluna livre de um dos lados (`c + 2` com espinho fixo, com `spike-timed` ou com a
  parede do túnel) → o build falha com o arquivo e a coluna `c`.
- Dois `spike-timed` seguidos no piso (`c` e `c + 1`) → falha; nas colunas `c` e `c + 3`
  (2 livres entre eles) → aceito.
- `spike-timed` fora da zona do túnel (na principal, ou na principal sobre o túnel) → o
  validador continua a tratá-lo como espinho fixo; com 1 espinho entre chãos → aceito pelo
  pulo comum, como antes.
- Espinho fixo no piso do túnel, com chão dos dois lados → os testes por rota falham (o
  pulo sob teto com folga 2 alcança 1, ADR 0013).
- Teste das constantes: `TIMED_SPIKE_STEPS.lowered` 72 ≥ 3 × 20 → passa; com o abaixado em
  59, ou com `RUN_SPEED` em 80 (travessia de 27 passos, 81 > 72) → falha.
- 4 fases de 11 a 20 com `mover` → falha; 5 → passa. 6 de 21 a 30 → falha; 7 → passa. 62 de
  70 em 31–100 → falha; 63 → passa. Fase com elementos em 2 trechos, os dois na primeira
  metade → não conta.

Vão sob a plataforma (1h4b2):
- `mover` num vão de 6 com chão nas duas pontas → aceito; num vão de 5 → o teste da
  biblioteca falha.
- `faller` (nuvem) sobre um campo de 11 espinhos → aceito.
- Plataforma sobre chão firme (alcançável pulando) → falha.

Lava e bola de fogo (1h4b):
- `fireball` `phase` 0: passos 0 e 167 escondida, 0 px, não fere; 168 subindo, 7 px, fere;
  185 com 95 px; 203 com 126; 204 descendo com 126; 239 com 7; 240 = passo 0. `phase` 1 no
  passo 0 → escondida (`t` 60); `phase` 3 no passo 0 → subindo, `i` 13, 75 px.
- Caixa com `risePx` 50 → largura 10, topo 50 px acima da superfície.
- Teste das constantes: 168 ≥ 3 × 49 → passa; escondida em 146 → falha.
- Poço de 3 com bola no meio e 2 colunas de chão de cada lado → aceito; bola na 1ª coluna
  do poço → falha; poço de 2 ou 4 com bola → falha; espinho em `a − 2` → falha com a coluna
  da bola; duas bolas no mesmo poço → falha; `mover` sobre o poço com bola → falha.
- Trecho com `fireball`, `mover` e `spike-timed` → o teste da biblioteca falha (3 tipos).
- Caixa do jogador cruzando 1 px a caixa de morte da lava → morre; só encostada → não.
- Poça de 2 na zona → 2 espinhos dentro; `fireball` na zona → 1; poço → 0.

## Descartado
- **Espinho periódico como passagem no validador** (esperar que abaixe): exigiria tempo no
  modelo, e uma fase poderia depender de uma janela curta. *Revisão 1h4:* continua
  descartado sem as três condições da passagem com espera; com elas (só no piso do túnel), a
  janela é longa por regra e o modelo continua sem tempo.
- **Plataforma num vão de 4 ou 5 colunas** (*revisão 1h4b2*): o pulo passa sem ela, então
  não é necessária; também a plataforma solta no ar sobre chão (as três dos `tunnel-2a/2b/2c`
  saíram).
- **Plataforma com corpo do Arcade:** seria regra de jogo fora do `domain` (ADR 0014).
- **Validador com tempo** (simular a plataforma passo a passo): é caro; o modelo de
  posições do trilho basta.
- **`faller` ausente do grafo inteiro nos testes 4 e 5:** reprovaria todo `faller`
  necessário, contra "conta como sólido para atravessar".
- **Ponta do aviso ferindo:** o aviso deixaria de ser aviso para quem está na célula.
- **Herdar a velocidade do `mover` no pulo:** o validador teria de modelar o pulo levado.
- **`spike-drop` como perigo na passagem no validador** (a coluna embaixo como espinho até
  ele cair): fecharia toda passagem com ele, ou exigiria tempo no modelo.
- **`spike-drop` que fica no chão depois de cair:** viraria espinho fixo novo no meio da
  passagem e mudaria o alcance durante a tentativa.
