# Código limpo: limites no linter e refatoração do legado

- Item do roadmap: 1q-a, 1q-b, 1q-c
- Status: Aprovado (2026-12-11)

## Decisões (aceitas pelo dono em 2026-12-11)
1. **ADR 0019 aceito:** limites de tamanho e complexidade, com os números do
   `fahledu/0036` (complexidade 15, 60 linhas por função, 300 por arquivo, 4 parâmetros,
   aninhamento 3 pelo reviewer) e `--error-on-warnings`.
2. **Lugar no roadmap:** 1q-a logo depois do 1h4f (meia sessão, sem mudar
   comportamento); 1q-b e 1q-c depois do 1l-a e antes do 1i. A prévia não atrasa e o 1i2
   (vidas, que mexe na cena) já encontra a cena dividida.
3. **Regras do jogo que estão na cena** (média do empurrão, tremor do espinho periódico;
   tarefa G1) vão para o `domain` com o mesmo resultado.

## Situação atual
- **ADR e linter:** o ADR 0010 só tem cobertura e "Biome sem erro"; o `biome.json` usa o
  `recommended` (sem regra de tamanho nem complexidade); `pnpm lint` = `biome check .`, que
  não reprova aviso. A frase do CLAUDE.md "ficam no ADR de qualidade e no linter; o CI
  reprova" hoje não é verdade. Biome 2.6.9 instalado já tem as quatro regras.
- **Arquivos acima de 300 linhas** (não vazias, contagem de 2026-12-11): `game/scenes/level-scene.ts`
  1128; `domain/tmj.ts` 748, `level.ts` 505, `generator.ts` 464, `routes.ts` 399,
  `moving.ts` 371, `reach.ts` 302; `scripts/chunk-ascii.ts` 597, `level-preview.ts` 490,
  `levels.ts` 301.
- **Funções longas (estimadas pelo intervalo; o Biome dá a lista exata no 1q-a):**
  `fromAscii` ~350, `render` (preview) ~250, `buildLevelFile` ~240, `parseTmj` ~225,
  `generateLevel` ~180, `checkRoutes` ~175, `planLevels` ~175, `standingMoves` ~140,
  `LevelScene.#step` ~130, `checkRouteChunk` ~110, `LevelScene.create` ~95, `toAscii` ~95,
  `readSpawns` ~85, `activeSpawns` ~77. Padrão comum: ajudantes em arrow function dentro da
  função grande (sobem para o módulo).
- **Complexidade e aninhamento:** `generateLevel` escolhe o conjunto de candidatos com
  ternário de 3 níveis e filtra com predicado de 4 condições dentro de 2 `for`; `#step`
  junta passo, colisões, empurrão e mola.
- **Parâmetros:** `crop` (`derive-assets.ts`, 5) e o construtor de `Enemy` (5); o resto vem
  no 1q-a.
- **Regra do jogo na cena (camada invertida):** a média dos centros do que machucou, que
  decide o lado do empurrão (`#step`), e o tremor do espinho periódico (`#stepSpikes`).
  O tremor da plataforma e do espinho que cai já estão no `domain` (`fallerShake`,
  `dropOffset`).
- **Erro engolido:** `scripts/build-levels.ts` lê o arquivo antigo com `catch {}` que aceita
  qualquer erro, não só arquivo ausente; `scripts/levels.ts` (`readExpansions`) troca
  qualquer erro de leitura por "não encontrado".
- **Duplicação:** "ler se existir" (ENOENT) em `check-levels.ts`, `levels.ts` e
  `build-levels.ts` (3ª cópia); `sha256` em `levels.ts`, `derive-assets.ts`,
  `assets.test.ts` e `domain/level.test.ts`.
- **Sem problema:** `domain` não importa outras camadas (lint e teste); `ui` só importa o
  tipo do barramento de `game/events.ts` (ADR 0004); o `console` de `create-game.ts` tem
  motivo até o 1j; `storage/index.ts` vazio espera o 1i.

## Objetivo
Os limites viram regra conferida pela máquina, o legado fica listado como exceção e sai em
dois itens de refatoração, sem mudar nenhuma fase gerada nem o comportamento do jogo.

## Critérios de aceitação
- Dado um arquivo novo com função de 61 linhas, quando roda `pnpm lint`, então falha.
- Dado o CI, quando há um aviso do Biome, então reprova.
- Dado o fim do 1q-b, quando roda `pnpm levels:build`, então nenhum arquivo de
  `levels/generated/` muda, os hashes fixados no 1h4f batem e `levels:check` passa.
- Dado o fim do 1q-c, quando o dono joga o roteiro (fases 1, 10, 50 e 100), então o jogo se
  comporta como antes e a fase 100 fica em 55 fps ou mais de média.
- Dado o fim do 1q-c, então nenhuma exceção "legado" sobra no código.

## Fora de escopo
- Mudar regra do jogo, física, gerador ou conteúdo de trecho.
- Limites para `scripts/*.mjs` (`check-docs`, `check-secrets`), fora do Biome.
- Teste de unidade das cenas (descartado no ADR 0010).

## ADRs aplicáveis
0004, 0010, 0013, 0014, 0017, 0019.

## Regras e casos de borda
- **Gerador:** a ordem e a quantidade de chamadas ao PRNG não mudam; extrair `poolFor`,
  `isAllowed`, a validação da biblioteca e o registro do histórico sem reordenar sorteios.
- **Passo da cena:** zero alocação por passo, como hoje (arrays reaproveitados, sem closure
  nova no passo); os ajudantes recebem o estado por parâmetro ou objeto.
- **Ordem do passo** (inimigos, plataformas, chão, controle, mola, colisões; ADR 0014 e
  ADR 0017) fica igual: a divisão é por extração, não por reescrita.

## Testes necessários
- G1: unidade no `domain` para a média do empurrão (só espinhos; inimigo pisado fica de
  fora; espinho e inimigo juntos) e para o tremor (passo par 1, ímpar -1, reduzir efeitos 0,
  espinho erguido 0), com os valores que a cena produz hoje.
- Q: teste de `readTextIfExists` (ausente → `null`; outro erro → propaga).
- Todos: unidade, `levels:check`, E2E completo (`player`, `hazards`, `enemies`, `lava`,
  `spring`, `moving`, `routes`, `levels`) e axe.

## Tarefas por agente

### 1q-a. Limites no linter (devops, game e qa; depende do 1h4f e do ADR 0019 aceito)
1. **devops:** ligar as quatro regras no `biome.json` (testes e fixtures fora por override) e
   `--error-on-warnings` no script `lint`.
2. **game:** rodar `pnpm lint`, pôr `biome-ignore` com motivo "legado" em cada violação e
   registrar a lista exata no apêndice deste plano.
3. **qa:** conferir que um arquivo de 61 linhas de código falha e o legado passa.

### 1q-b. Domain e scripts (game; depois do 1l-a)
Tudo do agente `game`, uma tarefa por sessão; ao fim de cada uma, `levels:build` sem diff
e `levels:check`.
1. **scripts:** `readTextIfExists` e `sha256` num módulo comum de `scripts/`; corrigir os dois
   `catch` que engolem erro.
2. **domain:** `generator.ts`: validação da biblioteca, escolha da sequência e histórico em
   funções; ajudantes para o módulo.
3. **domain:** `tmj.ts`: dividir `parseTmj` e `readSpawns`; as checagens de spawn
   (`check*Spawns`) num arquivo próprio.
4. **domain:** `level.ts`: `buildLevelFile` em montagem de objetos, de camadas e de
   propriedades; `readLevelInfo` separado se o arquivo passar de 300.
5. **domain:** `routes.ts` (`checkRoutes`, `checkRouteChunk`) e `reach.ts` (`standingMoves`).
6. **domain:** `moving.ts` dividido por perigo (plataformas, espinhos, bola de fogo).
7. **scripts:** `chunk-ascii.ts` (`fromAscii` por camada), `level-preview.ts` (`render`),
   `levels.ts` (`planLevels`).

### 1q-c. Cena da fase (game e qa; depois do 1q-b, antes do 1i)
1. **G1, domain:** média do empurrão e tremor do espinho periódico para o `domain`, com teste.
2. **game:** `#step` em passos nomeados (colisões com perigos, contatos, impulso, mola).
3. **game:** criação de itens, inimigos, plataformas, espinhos, bola de fogo, bandeira e fundo
   em módulos de `src/game/` (ex.: `level-hazards.ts`, `level-background.ts`); a cena guarda
   o estado e chama.
4. **game:** `create` dividido (mapa, entidades, câmera e barramento); construtor de `Enemy`
   com objeto de opções; `crop` idem.
5. **qa:** E2E completo, roteiro à mão nas fases 1, 10, 50 e 100 com fps; remover a última
   exceção "legado".

## Riscos e alternativas descartadas
- **Mudar fase sem querer** (ordem do PRNG, ordem de spawns, serialização): pego pelo diff
  vazio do `levels:build`, pelos hashes do 1h4f e pelo `levels:check`. Por isso o 1q-b
  vem depois do 1h4f.
- **Mudar física ou colisão na cena:** sem teste de unidade da cena; a proteção é o E2E,
  o roteiro e extrair sem reescrever. Queda de fps por alocação no passo: medir.
- **Conflito com o 1k-a e o 1l-a:** por isso a refatoração grande fica para depois da
  prévia; só o 1q-a (sem mudança de comportamento) entra antes do 1k-a.
- **Descartado: refatorar só quando o item tocar o arquivo.** A cena seria mexida pelo 1i2,
  1j e 1k-b com 1.100 linhas; dividir antes custa menos.
- **Descartado: limite de arquivo maior para a cena** (ver ADR 0019).

## Apêndice: exceções "legado"
Preenchido no 1q-a com a saída do `pnpm lint`.
