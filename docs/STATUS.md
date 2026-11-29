# Status do projeto

Ponto de retomada: onde o projeto está, o que vem a seguir e o que está em aberto.
Atualize ao fim de cada item do roadmap (`docs/ROADMAP.md`) ou quando uma questão for
resolvida. Questão resolvida sai daqui e vai para um ADR ou plano. O histórico está no git.

- **Última atualização:** 2026-11-28
- **Fase:** Fase 1 (MVP).
- **Próximo passo:** item **1h4e** (ponto de controle): plano do `architect` e revisão do ADR
  0014 antes de implementar. Depois 1h4f, 1k-a e o deploy de prévia 1l-a.

## Feito

- Esqueleto: CLAUDE.md como índice, ADRs 0001 e 0002, roadmap, modelo de plano, agentes,
  hooks de área e de `.env`, `scripts/check-docs.mjs`, skills e CI mínimo.
- 0a: projeto definido. ADRs 0003 a 0011 aceitos, roadmap da Fase 1, `docs/DESIGN.md` e
  mockup aprovados, agentes ajustados (`game` no lugar de `frontend`, sem `database` e
  `backend`), licença MIT do código e créditos da Kenney no README.
- 1a: fundação técnica. Vite + TypeScript + Phaser, camadas do ADR 0004 com teste de
  fronteiras, `computeScale` (escala inteira, ADR 0009), título no DOM e cena vazia,
  tokens em `src/ui/tokens.css`, assets em `assets/kenney/` com teste de hashes (pasta do
  pack fora do git), E2E com axe e CSP, CI `stack.yml`, versões no ADR 0003,
  `docs/ROTEIRO-TESTE.md`.
- 1b: formato de trecho e fase manual (ADR 0012, autoria por agente). Leitores de `.tsx`
  e `.tmj` no `domain`, `pnpm levels:build` (determinístico) e `pnpm levels:preview`,
  fase 1 escrita por agente em `levels/manual/001.tmj`, carregada sob demanda num chunk
  próprio, com fundo em parallax e câmera percorrendo a fase; imports com `.ts` (Node
  roda os scripts sem dependência nova). Desvios do plano: `TmjMap.chunk` no lugar de
  `properties`; `readLevelInfo` no `domain` valida a fase carregada; o fundo do pack é
  opaco e cobre o céu do token (que aparece só antes de a fase carregar); a faixa de
  morros está fixa para chão na linha 12 até haver fases com outra altura (1g).
- 1c: jogador e física. Constantes, controle (`movement.ts`), comandos e alcance do pulo
  (`jumpReach`: 4,48 tiles de altura, 4,99 de vão) no `domain`; jogador com 2 quadros,
  colisão, câmera, queda e recomeço, bandeira com "Fase 1 concluída!", pausa por Esc/P e
  perda de foco, contador de fps só no dev, atalho `window.__jorgeTest` só no build `e2e`
  (`pnpm build:e2e`, `dist-e2e/`), `scripts/check-dist.ts` no fim do `pnpm build`. E2E
  mede o pulo real contra o modelo (tolerância de 0,25 tile). Desvios do plano: o teto de
  queda fica em `stepMovement` (o `maxVelocity` do Arcade limita os dois sentidos e
  cortaria o pulo); `src/domain/geometry.ts` novo (bandeira e posições); a cena chama
  `resetFlags()` a cada passo (os passos extras do quadro não reiniciam `blocked.down`); o
  personagem da folha olha de frente, o espelho quase não aparece. Rodada à mão no Edge
  (fase 1 concluída, 115 fps de média); Firefox não verificado (sem o navegador).
- 1d: perigos e coletáveis. `attempt.ts` (corações, invulnerabilidade, moedas, ordem do
  passo), espinho não sólido com empurrão e trava de controle, mola, coração e moeda,
  faixa do HUD só com os corações; efeito de morte pedido na aprovação (anjinho com as
  asas do tile 144 e auréola, sobe até sair da tela; `death.ts`), nas duas mortes.
  Reduzir efeitos vem do `prefers-reduced-motion` até o 1i/1j. Desvios no plano.
  Rodada à mão na fase 1 no Edge (concluída, 120 fps; mortes, dano, coleta e pausa
  conferidos). Corrigidos depois: o personagem olhava para o lado oposto ao andar (a folha
  olha para a esquerda) e reduzir efeitos só era lido ao abrir (agora acompanha o sistema).
- 1e: inimigos. `enemies.ts` (trilho calculado do terreno, sem corpo do Arcade; pisão,
  caixas, efeito de derrota), `attempt.ts` com pisão e contagem por tipo para o 1f,
  quique, conferência de spawn de inimigo no build; casos-limite nos ADRs 0006 e 0012.
  Fase 1 refeita com 180 tiles, um elemento por vez. Atalho de teste com `enemies()`,
  `freezeEnemies()` e `level()`; E2E do 1c e do 1d leem as células por `level()`.
  Desvios do plano: `ENEMY_SPEED` no `domain`; o teste do espinho roda dentro da página
  (era instável sob carga). Rodada à mão na fase 1 no Edge (concluída, 118 fps; pisão e
  morte em todos os inimigos).
- 1f: pontuação, HUD e fim de fase. Eventos e relógio da tentativa (`attempt.ts`),
  `score.ts` com os exemplos do ADR 0006 como teste (recorde e total como funções puras,
  sem uso até o 1i), `hud.ts` e o HUD no canvas com os dígitos do pack (ids 160–169),
  resumo da fase concluída, aviso de tentativa perdida (`role="status"`), linha da pausa
  com tempo e pontos, `targetTimeSeconds` lido da fase. Componentes "Resumo de pontos" e
  "Aviso de tentativa perdida" no DESIGN.md. Desvios do plano: o HUD é atualizado uma vez
  por quadro (`update()`) e ao pausar, não a cada passo; os dois pontos do relógio ficam
  5 px à direita do mockup (lá encostavam no dígito anterior); `createGame` recebe
  `GameTexts`; uma tolerância só (`EPSILON_MS` em `physics.ts`). O E2E confere o recomeço
  do zero contra o tempo real decorrido (sob carga o Phaser recupera vários passos num
  quadro). Corrigido depois da revisão: o resumo e a linha da pausa são a descrição da
  janela (`aria-describedby`; o foco vai ao botão e pulava a tabela), o aviso fica sempre
  na página e só troca o texto (antes aparecia já preenchido e podia não ser anunciado), a
  tabela tem `<th scope="row">`. Rodada à mão na fase 1 (todos os inimigos e moedas, 0:35:
  1.070 pontos, confere; avisos e pausa conferidos). Com o Narrador ligado as setas não
  chegavam ao jogo; o canvas passou a `role="application"` e recebe o foco quando o jogo
  assume o teclado; conferido com o Narrador.
- 1g: gerador de fases e validador. ADR 0013 substitui o 0005 (lacunas e duas
  contradições do 0005; o modelo do pulo foi corrigido na implementação: o pulo não
  atravessa teto). `prng.ts`, `curve.ts`, `generator.ts` e `reach.ts` no `domain`;
  `scripts/levels.ts` planeja as 100 fases, `levels:build` grava e `levels:check` (no CI)
  compara; 10 trechos provisórios em `levels/chunks/` (tabela em `levels/README.md`); as
  100 fases versionadas, a 1 sem mudança. `?fase=N` só no `pnpm dev`; `openLevel(n)`,
  `pits` e `width` no atalho de teste; faixa de morros pelo chão sob o início; passo da
  cena sem alocar (`ColumnIndex` e arrays reaproveitados). E2E abre e conclui as 100
  fases. Desvios do plano: `SEED_BASE` em `prng.ts` e `GENERATOR_VERSION` em `level.ts`
  (o jogo não leva o gerador); trechos escritos por um script de desenho em ASCII fora do
  repositório, conferidos pela prévia em PNG. Rodada à mão: fases 2, 10 e 50 concluídas, 70
  não (provável voador sobre o vão do trecho `ledge`; regra nova no ADR 0012), fase 100 com
  117 fps de média. Pedidos da rodada viraram ADRs 0014 (modos livre e desafio, vidas, top
  10 local) e 0015 (temas por bloco) e os itens 1g2, 1i2 e 1j2 do roadmap.
- 1g2: temas e inimigos novos. ADR 0015 revisto (um tema a cada 10 fases, 10 temas, só
  terreno, decoração e fundo mudam; fase manual também troca) e ADR 0008 (expansões CC0 da
  Kenney aceitas; packs locais em `packs/`, fora do git); item 1g3 novo. `theme.ts`
  (`themeOf`, `lookOf`, `applyTheme`, tema provisório dos 5 blocos de expansão),
  `THEME_TILES` dos 5 temas do pack base, conferência da paleta base nos trechos;
  espinhoso e voador vertical (trilho vertical, `isStompable`, `scoredAs`), spawn e
  sorteio do item secreto, `GENERATOR_VERSION` 2; 99 fases regeneradas (a 001 igual).
  Cena: céu do tema no lugar do céu da faixa, tom, chave de textura por tema; gema só com
  `?segredo=1` no `pnpm dev`; `levels:preview --sheet characters|backgrounds`. Mesmo
  sprite de inimigo nos 10 temas (o pack não tem variantes de cor). Desvios do plano: o
  topo do chão da caverna é 121–124 (141–144 têm contorno embaixo e deixavam uma linha);
  trocar a tabela do deserto muda também 61–70 (templo provisório); céu e tom da floresta
  escurecidos na aprovação. Conferido por captura de tela no `pnpm dev` (fases 1, 11, 31,
  41, 71 e 42 com a gema, 60 fps) e por E2E; cores aprovadas pelo usuário.
- 1g3: temas das expansões. Adição ao ADR 0012 (fase de tema de expansão embute a folha
  da expansão como segundo tileset, `firstgid` 181, sem `.tsx`: `EXPANSION_SHEETS` em
  `tiles.ts`, conferida contra o cabeçalho do PNG no build) e esclarecimento do ADR 0013
  (`generatorVersion` só sobe com mudança de algoritmo; fica 2). Templo = mármore e
  castelo = rocha do pack blocks; 9 arquivos das expansões em `assets/kenney/` com
  `SOURCE.md` e teste de licença por pasta. `THEME_TILES` e `THEME_LOOKS` completos
  (`Record`), saem `PROVISIONAL_THEME` e `lookOf`; `readLevelInfo` devolve `tilesets`; a
  cena carrega só a folha do tema aberto. `levels:preview --sheet farm|industrial|food|
  marble|rock` e prévia de fase com dois tilesets. Só 21–30, 51–70 e 81–100 regeneradas
  (hashes de 1, 20, 31, 50, 71 e 80 fixados em teste). Desvios do plano: doces com o bolo
  rosa (o de chocolate parecia a terra do base); fábrica com sinaleiro no lugar do barril
  (parecia sólido); doces sem pinheiro e cogumelo (pirulito e bengala ocupam 2 tiles);
  `buildLevels` com timeout de 30 s (passava de 5 s com cobertura). Conferido por
  captura no `pnpm dev` (21, 51, 61, 81, 91; 58–59 fps, sem erro) e E2E; tiles e cores
  aprovados pelo usuário (castelo mantido: o usuário não viu o espinho sumir).
- 1h: biblioteca de trechos. Conferência de inimigo no arco do vão no build (`arc.ts`,
  `patrolSpan`; trechos, fase manual e fases geradas, inclusive na junção); conversor ASCII
  versionado (`scripts/chunk-ascii.ts`, `levels:ascii` e `levels:draw`, revisão do ADR
  0012); 34 trechos do meio (6 na dificuldade 1, 4 na 2, 3 nas demais) e 3 de início,
  com `scripts/library.test.ts` (contagens, inimigos por dificuldade, sem bloco suspenso
  sobre o chão, `secret` e coração alcançáveis). A rodada 1 à mão (até a fase 31) mostrou
  rota alta curta em V, rota de baixo bloqueada (o validador aceitava se qualquer rota
  chegasse) e fases 2 e 10 sem diferença: o item foi dividido (1h2 rotas contínuas, ADR
  0016; 1h3 plataformas e espinho periódico, ADR 0017; 1h4 ajuste da curva) e a rota alta
  por trecho e a tag `alt` saíram. Depois da rodada, revisão do ADR 0013: fases maiores e
  mais densas (`8 + floor((n−1)/12)` trechos do meio, densidade 0,5 a 0,9; fase 10 com
  242 tiles e 9 inimigos), mínimo de 2 andadores e um vão ou espinho nas dificuldades 1 e
  2, um coração por trecho do meio em lugar difícil com `1 + floor((tier−1)/3)` ativos;
  `GENERATOR_VERSION` 3; a fase 1 igual. Rodada à mão: fases 2, 10 e 31 concluídas na
  primeira tentativa, diferentes entre si, nada bate a cabeça nem bloqueia.
- 1h2: rotas alternativas contínuas. Camada `routes` e `routeKind` no leitor (`tmj.ts`),
  `routes.ts` no `domain` (perfil das bordas, os cinco testes do ADR 0016 num grafo só,
  exportado de `reach.ts`, contagem de recompensa e perigo e a faixa sobre as 99 fases), arco
  por rota (`arc.ts`), sorteio do tipo e da entrada no gerador, `generatorVersion` 4; conversor
  ASCII com a grade `routes`, prévia com a zona e os `E` de entrada; 32 trechos de rota (tabela
  em `levels/README.md`), `finish.tmj` removido, 99 fases regeneradas (a 001 igual). A zona paga
  mais em 49 fases, é mais segura em 68, nenhum dos dois em 19. E2E `routes.spec.ts` (cai no
  túnel e anda nele; anda sob a faixa alta). Desvios do plano: ids dos retângulos da zona depois
  dos spawns (ADR 0012 ajustado); sem `goTo` novo (o `placePlayer` já existia); a bandeira do
  `finish-tunnel` fica no piso do túnel e quem vem por cima volta por um degrau à direita; o
  buraco do túnel conta 2 pontos de entrada (um de cada lado), então a entrada do túnel não tem
  outra; trechos desenhados por um script fora do repositório e gravados pelo `levels:draw`.
  Rodada à mão do dono: fases 2 e 11 concluídas pelas duas rotas; a placa de seta da rota alta
  passou para cima do pilar de subida (antes flutuava ao lado).
- 1h3: plataformas móveis e que caem (plano `1h3-plataformas-e-espinho-periodico.md`, parte A;
  o espinho que cai do teto entrou no plano a pedido do dono e os espinhos viraram o item
  1h3b). `moving.ts` no `domain` (posição da móvel por passo, estados da que cai, pouso e
  carona em `ride`), spawns `mover` e `faller` com `length`/`travel` e conferências no build,
  terreno do validador (trilho e plataforma que cai sólidos, sem embarcar da que cai na
  móvel; testes 4 e 5 contam a queda pelo lugar da que cai), conversor com `P`, `Q` e a seção
  `platforms`, prévia com a plataforma e o trilho tracejado; 8 trechos (6 do meio, 2 da rota
  alta; tabela em `levels/README.md`), 64 fases regeneradas, as 1 a 10 iguais (hashes fixados
  em teste); `moving()` no atalho de teste e `e2e/moving.spec.ts`. Sprites conferidos na folha
  numerada: tábua (49–51) e nuvem (154–156), as duas a partir do topo da célula. Desvios do
  plano: `fallerStep(state)` sem `landed` e `fallerLanded` separado (o pouso começa o tremor
  no mesmo passo, sem avançá-lo duas vezes); `PLATFORM_TILES` e `platformFrames` em
  `tiles.ts`. Em uso só a partir da fase 21 (nenhuma fase de 11 a 20 sorteou `ferry`;
  frequência no 1h4). Rodada à mão do dono na fase 21: a móvel levou e a que cai tremeu e
  caiu; os vãos do `crumble` (5 e 6 colunas) não se pulam sem elas (o pulo alcança 4,99
  tiles), como o trecho pede. A carona não tremeu junto à parede: o risco aceito no plano (a
  móvel empurrar o corpo para dentro da parede por um passo) fica como está.
- 1h3b: espinho que sobe e desce e espinho que cai do teto (plano
  `1h3-plataformas-e-espinho-periodico.md`, parte B). `moving.ts` com o ciclo do `spike-timed`
  (`spikeAt`, `timedSpikeBox`) e os estados, o gatilho e a caixa do `spike-drop` (`dropStep`,
  `dropTriggered`, `dropBox`, `dropOffset`); spawns `spike-timed` (com `phase`) e `spike-drop`
  com as conferências no build (`dropFloorRow`) e `timedSpikes`/`dropSpikes` no `LevelInfo`;
  validador, perfil das bordas, arco e contagem de perigo com os dois como espinho; conversor
  com `T`, `D` e a seção `phase`, prévia com o espinho virado e a coluna da queda; cena com o
  espinho recortado (a ponta treme, sem tremer com reduzir efeitos) e o do teto virado, os dois
  no contato de perigo dos fixos; `moving()` com os espinhos. 10 trechos (tabela em
  `levels/README.md`), 48 fases regeneradas (da 31 em diante; as 1 a 30 iguais), E2E dos dois
  espinhos em `e2e/moving.spec.ts`. Desvio do plano: a regra "sem bloco suspenso fora da rota"
  do `library.test.ts` isenta o telhado da passagem com `spike-drop` (o "túnel curto da
  principal" do plano), até 8 colunas de cada lado do espinho e com 2 células livres embaixo;
  o estado do `spike-drop` é um objeto por espinho alterado no lugar (sem alocar por passo). Em uso: espinho periódico a partir da fase 33, do teto a partir da 47,
  os quatro juntos a partir da 63. Rodada à mão do dono na fase 63: plataforma que cai, nuvem,
  espinho que sobe e desce e espinho do teto vistos, bandeira alcançada pela rota de baixo.
- 1h4a: regras e correções (plano `1h4-ajuste-da-curva.md`, depois da rodada de diagnóstico do
  dono). Curva com janela até `tier + 1` e densidade `0,8 + 0,2 × (n−1)/99`, `generatorVersion`
  5; pulo sob teto no validador (`ceilingJumpGap` em `physics.ts`: 2,24, 2,95 e 3,87 tiles com
  folga 2, 3 e 4, alcance 1, 1 e 2: só a folga 4, sob a faixa alta, ganha o movimento); no
  túnel, o plano B: passagem com espera do `spike-timed` no piso (`passage.ts`, ADR 0017
  revisto) e andador no túnel; conferência do voador vertical ao alcance no build (10 trechos
  com o voador baixado); reta máxima de 10 colunas (`scripts/straights.ts`, 17 trechos com
  espinho ou andador a mais), no máximo 2 tipos do ADR 0017 por trecho (`workshop` e
  `foundry` com as duas plataformas e espinhos fixos), molas em 12 trechos e frequência sobre
  as fases geradas (`scripts/frequency.test.ts`); moedas na principal de 4 túneis para a faixa
  do ADR 0016 (a zona pagava mais em 72 fases). 99 fases regeneradas, a 001 igual. E2E do pulo
  sob a faixa alta e da espera no túnel. Desvios do plano: a mola virou atalho (pilar entre dois
  degraus de 3, alcançável pulando), porque um pilar de 5 que só a mola alcança bloquearia o
  caminho; plataforma móvel em `pits`, `gaps`, `tunnel-2a` a `-2c` e `high-2` para as fases
  11 a 20 (a entrada da rota cai quase sempre no começo, assunto do 1h4c); o teste "fases 2 a 10
  iguais antes do 1h3" saiu, como o plano previa.
- 1h4b: lava e bola de fogo (plano `1h4b-lava-e-bola-de-fogo.md`). Sprites derivados em
  `assets/own/hazards.png` por `scripts/derive-assets.ts` (`pnpm assets:derive`, PNG lido e
  gravado só com `node:zlib` em `scripts/png.ts`), com `SOURCE.md` e teste de hash e de
  pixels; aparência aprovada pelo dono na captura (lava = água 33 e 73 recolorida; bola = chama
  da vela 80 dos doces, sem o pavio, com miolo amarelo). Lava no terreno (GID 34, `~` no
  desenho): poça ou poço (`lava.ts`, formas conferidas no build), bloqueia como espinho
  (`isSpike`), mata ao encostar mesmo invulnerável ("Ops! Você caiu na lava."), conta como
  perigo só na poça. Bola de fogo (`fireball`, `B`) em `moving.ts` (ciclo de 240 passos, 126 px,
  fórmula por passo) e passagem com espera em `passage.ts` (168 ≥ 3 × 49; poço de 3, bola no
  meio, 2 colunas de espera). Cena, prévia, conversor, atalho de teste; trechos `lava-pool` e
  `fire-pit`; moedas na principal de 3 túneis e 6 trechos de rota alta para a faixa do ADR 0016
  (a zona voltava a pagar mais em 71 fases). E2E da poça, do poço e da espera pela bola. Desvios
  do plano: corpo da lava do tile 73, não do 53 (borda escura); a caixa da bola é a do sprite
  (8 × 9 px), conferida no teste dos assets.
- 1h4b2: a mola vira caminho (pedido do dono na fase 34: a mola do pilar era inútil). Medida:
  com a física de hoje a mola não passa um vão plano maior que o do pulo (os dois cruzam ~5
  colunas), só sobe mais (7,27 contra 4,48 tiles); o dono escolheu a travessia com paredão.
  `springLaunch()` em `physics.ts` (subida 6 no validador, folga 8, alcance 5, 5, 4, 4, 4, 3, 3
  colunas por linha subida), lançamento no `standingMoves` só da célula da mola; os 12 trechos
  refeitos (corrida de 2, mola, buraco de 2, paredão de 5 linhas), teste da biblioteca (pouso,
  corrida, nenhum inimigo no arco, passa só com a mola) e E2E da travessia. Junto, correções do
  1h4b vistas pelo dono: poça de lava afundada no chão (era um bloco sobre ele) e espinho do
  `fire-pit` longe da aterrissagem.
- 1h4c: rotas variadas e fases que não se repetem (plano `1h4c-rotas-variadas.md`, pedido do
  dono: fases 10 e 19 quase iguais). Rota de 2 a 5 trechos, entrada depois de 2 sem rota, saída
  por `route-exit` (tag nova) ou até a bandeira, com `finish` sem rota de volta; testes 2, 3 e 4
  do ADR 0016 até a saída (`exitFrom`); o gerador planeja as fases em ordem
  (`generateLevels`) com histórico: R1 (no máximo 2 vezes o mesmo trecho por fase), R2 (nenhuma
  sequência de 3 repetida) e a R3 fraca (primeiro trecho do meio diferente no bloco);
  `generatorVersion` 6. 7 trechos novos (`high-exit-2/6/10`, `tunnel-exit-2/6/10`, `finish`);
  `scripts/variety.test.ts`; E2E da saída alta. A faixa do ADR 0016 caiu para 34 (a zona mais
  curta paga menos): saíram as moedas da principal de `high-3` a `high-8` postas no 1h4b.
- 1h4d: conteúdo pelo plano `1h4d-conteudo.md`, desenhado pelo agente `game` em
  lotes e conferido pela sessão principal. Lotes 1 a 6 feitos: 46 trechos novos (meio sem rota de
  todas as dificuldades, com lava, bola de fogo, sequências de plataformas que caem, escadas de
  pilares com voadores e travessias com mola; entradas de rota em formas novas; rotas de túnel e
  saídas) e os 11 de dificuldade 1 e 2 refeitos; decoração em todos; a R3 completa no gerador
  (`generatorVersion` 7). `high-entry-9` feito como escadaria de terreno (opção b do plano, sem
  revisão do ADR 0017); a descida é em degraus de 2 linhas e a faixa começa uma coluna depois
  dela (paredão de 4 ou degrau colado sob a faixa falham no teste 4 do ADR 0016); 10 fases
  regeneradas (71 a 99). Rodada curta do dono: fases 2, 50, 71 (com o
  `high-entry-9`) e 100 aprovadas em 2026-11-28, sem nota por trecho da ficha (o dono aprovou
  cada fase inteira). Junto, só no `pnpm dev`: `?coluna=N` começa e recomeça a tentativa no
  chão firme mais perto da coluna N, e o contador de fps mostra a coluna do jogador. A cobertura
  de ramos do `domain` tinha caído para 93,8% nos commits sem push; testes da bola de fogo no
  leitor e no `readLevelInfo` e de `platformFrames` a levaram a 95,0%, no limite do ADR 0010.

## Limites aceitos

- Hooks de caminho valem para Edit/Write, não para shell (proibição no ADR 0002).
- Scripts de teste e lint rodados pelos agentes de revisão executam código do projeto.
- Os agentes leem e editam `.env`, `.env.development` e `.env.test`: o conteúdo vai
  para o contexto do modelo e para os transcripts locais. Por isso esses arquivos não
  têm chave real; ela fica em `.env.local`, que pede confirmação (inclusive comandos que
  só citam o nome). Confirmado, o valor também vai para o contexto e os transcripts.
- Código que carrega o `.env.local` (dotenv, `--env-file`) e imprime `process.env`
  expõe o valor sem passar pelo hook.
- A pasta `kenney_pixel-platformer/` (hoje `packs/pixel-platformer/`) continua no
  histórico do git (commit inicial); é CC0, sem problema de licença.
- Escala inteira em pixel CSS: em tela com zoom de 125% ou 150% o pixel pode ficar
  irregular; se incomodar no teste à mão, vira mudança no ADR 0009.
- O HUD do canvas não é lido pelo leitor de tela (o canvas tem um rótulo fixo); tempo e
  pontos aparecem na pausa, corações e moedas não. Rever no 1j, com os menus.
- Os hooks precisam do Node instalado; sem ele, as restrições não são aplicadas.
- A confirmação de ações externas e o bloqueio de chaves olham o texto do comando: um
  comando embrulhado (`bash -c`, script) escapa, e fazer isso é contornar hook (ADR 0002).

## Questões em aberto

- Firefox não verificado no 1g, no 1g2 nem no 1g3.
- Rodada à mão do 1g2 e do 1g3 pelo roteiro (jogar uma fase de cada um dos 10 temas até a
  bandeira, pisar no espinhoso e no voador vertical, fps da fase 100) não feita:
  conferido só por captura de tela e E2E.
- O efeito de derrota com reduzir efeitos não tem E2E (só unidade e roteiro).
- Testadores da prévia (1l-a): se forem as mesmas 5 pessoas do teste da hipótese, elas
  deixam de "não conhecer o jogo" no teste final; o dono ainda não sabe.

- Confirmar: sem analytics nem rastreio de qualquer tipo (suposição do ADR 0007); a
  hipótese do MVP é medida por teste com 5 pessoas (`docs/ROADMAP.md`).
- Quem recruta e acompanha o teste com 5 pessoas depois do deploy.
- Sons: ficam para depois; quando entrarem, de qual pack CC0.
- Handoff da plataforma (`fahledu/docs/handoff/jorge.md`, lido em 2026-11-28): orçamento,
  nomes, HSTS e o método de deploy do `fahledu/0034` no ADR 0018 (aceito em 2026-11-28,
  substitui o 0011).
  No 1l-a: conferir `jorge-app` no `protected-names.json` da plataforma antes do deploy,
  criar a chave `jorge-release` no padrão do 0034 e responder com uma nota em
  `docs/handoff/` (SHA do primeiro deploy e data da conferência da chave).
