# Rotas alternativas contínuas

- Item do roadmap: 1h2
- Status: Aprovado (2026-11-23)

## Decisões pendentes

1. **Esclarecimento do ADR 0016 e revisão do ADR 0012** (feitos com este plano, a aceitar
   junto): o ADR 0016 não dizia o perfil exato das colunas de borda, se a zona cobre o chão,
   as combinações de tags, quantos valores o sorteio consome, o que é um "ponto de entrada"
   (o texto dizia "trechos", o pedido do dono diz "pontos") nem como contar recompensa e
   perigo; e não tinha casos-limite. O arco do ADR 0012 olhava só a célula sólida mais alta
   da coluna: não via o vão da principal sob a faixa alta nem o buraco sobre o túnel; passa
   a ser conferido por rota. *Suposição:* aceitos como estão.
2. **Quantos trechos novos:** o mínimo do ADR 0016 é 23 (1 `route-entry` e 2 `route` por
   janela e tipo, mais 2 chegadas), mas a rota ocupa metade ou mais da fase e, com 2 por
   janela, o trecho do tier alternaria A B A B, o "é tudo igual" da hipótese. *Suposição:*
   32 trechos (tabela em "Trechos novos"), 3 ou mais `route` por janela e tipo.
3. **Item secreto:** o sorteio do ADR 0014 não muda (um entre os `secret` ativos da fase);
   o que muda é onde o trecho o põe: em trecho de rota, sempre dentro da zona. Um gerador
   que prefere a gema da zona faria a zona pagar mais em quase toda fase, contra a faixa de
   40% a 70% (Descartado no ADR 0016). *Suposição:* assim.
4. **`finish.tmj` sem rota sai:** toda fase gerada termina num `finish` com `route`, então
   ele não seria sorteado nunca. *Suposição:* sai, no lugar entram `finish-high` e
   `finish-tunnel`.
5. **Volta andando por toda a fase:** o teste 4 do ADR 0016 vale para toda posição da
   principal depois do ponto de entrada, até a bandeira. Consequência: nos trechos de rota a
   principal é reversível (nenhuma descida de mais de 3 linhas sem subida de volta), e quem
   cai longe da entrada anda muito para voltar. *Suposição:* fica como está (é o pedido do
   dono); se a rodada à mão achar a volta longa demais, o 1h4 revê o ADR.
6. **Fases da rodada à mão:** só se sabe o tipo de cada fase depois de regenerar.
   *Suposição:* o `qa` escolhe a primeira fase de 2 a 10 (sempre `high`) e a primeira com
   `tunnel` do tier 2 ou 3, e as anota no `docs/STATUS.md`.

## Objetivo

Toda fase gerada (2 a 100) ganha uma rota alternativa opcional, por cima ou por um túnel
abaixo do chão, que começa num ou dois pontos fixos e segue sem interrupção até a bandeira.
Quem cai dela continua pela principal ou volta andando até a entrada. Às vezes a
alternativa paga mais (moedas ou a gema), às vezes é mais segura, às vezes nenhum dos dois.

## Critérios de aceitação

- Dado qualquer fase de 2 a 100, quando o jogador ignora a rota alternativa, então chega à
  bandeira pela principal, sem a cabeça bater onde precisa pular.
- Dado uma fase de 2 a 10, quando o jogador sobe no ponto de entrada, então segue por cima
  até a bandeira sem descer, e a rota alta é longa (atravessa vários trechos).
- Dado uma fase com túnel, quando o jogador cai no buraco certo, então anda pelo túnel até a
  bandeira sem precisar pular; os outros buracos perto dele matam.
- Dado que o jogador caiu da rota alta para a principal, quando anda de volta, então
  alcança o ponto de entrada de novo.
- Dado qualquer fase de 2 a 100, então não há lugar alcançável de onde a bandeira não seja
  alcançável (nenhum beco).
- Dado as 99 fases geradas, então em 40 a 69 a alternativa paga mais e em 25 ou mais ela é
  menos perigosa que a principal (ADR 0016).
- Dado uma fase de 2 a 10, então a rota é sempre alta; a partir da 11, alta ou túnel.
- Dado a fase 1, então ela é a mesma de antes, byte a byte.
- Dado o build, então as 100 fases passam no `levels:check` e o E2E abre e conclui cada uma.
- Dado a rodada à mão, então o dono joga uma fase com rota alta e uma com túnel pelas duas
  rotas até a bandeira.

## Fora de escopo

- Plataformas móveis e que caem, espinho periódico nas rotas (1h3).
- Ajuste fino das faixas de recompensa e perigo e da curva (1h4).
- Rota alternativa na fase 1 (tutorial): o ADR 0016 a exclui da fase manual. *Copiado para
  "Para depois".*
- Pista visual própria na entrada (brilho, ícone); os trechos podem usar a placa com seta
  da paleta como decoração. *Copiado para "Para depois".*
- Recorde ou resumo dizendo por qual rota o jogador foi. *Copiado para "Para depois".*
- Outros tipos de rota, mais de uma alternativa por fase (já em "Para depois", plano 1h).
- Mola como salto no validador (Descartado no ADR 0013).
- Propriedade na fase gerada com o tipo da rota (o jogo não precisa; o tipo sai da lista de
  trechos).

## ADRs aplicáveis

0016, 0013, 0012, 0014, 0015, 0010, 0004.

## Modelo de dados

- **Trecho `.tmj`:** propriedade `routeKind` (`high` | `tunnel`); tags `route-entry`,
  `route`, `finish,route`; camada opcional `routes` (ADR 0012). Nomes: `high-entry-*`,
  `high-*`, `tunnel-entry-*`, `tunnel-*`, `finish-high`, `finish-tunnel` (só convenção, para
  os testes e o E2E acharem o tipo pela lista `chunks`).
- **Fase gerada:** camada `routes` com os retângulos deslocados (ADR 0012, "Saída do
  build"); `generatorVersion` **4** (o 1h subiu para 3; este item muda o algoritmo do
  gerador, ADR 0013). Nenhuma propriedade nova. Fase manual sem mudança.
- **Save:** nada muda (o `contentHash` das fases 2 a 100 muda; nada publicado, ADR 0014).

## Contratos

- `src/domain/tmj.ts`: `ChunkProperties` ganha `routeKind: "high" | "tunnel" | null`;
  `TmjMap` ganha `routes: Rect[]` (vazio sem a camada), com erro de arquivo, camada, coluna
  e linha.
- `src/domain/routes.ts` (novo, puro):
  - `zoneMask(width, routes) → Uint8Array` (células da zona);
  - `checkRouteChunk(map) → erro[]`: perfil das colunas de borda, chão da zona dentro dela,
    túnel até a linha 14 (ADR 0016);
  - `checkRoutes({ width, terrain, start, flag, zone }) → { ok } | { ok: false, test: 1–5,
    col }`;
  - `entryPoints(...)` e `routeTally(...)` (moedas, gema, inimigos, espinhos dentro e fora,
    da primeira coluna de entrada à bandeira), usados pelos testes e pela prévia.
- `src/domain/reach.ts`: o grafo de movimentos sai para uma função exportada
  (`standingMoves`) reaproveitada por `checkReachable` e `checkRoutes`; o comportamento de
  `checkReachable` não muda (os testes atuais continuam).
- `src/domain/arc.ts`: `enemiesInArcs` recebe a zona opcional e faz as duas conferências
  do ADR 0012 quando ela existe.
- `src/domain/generator.ts`: `GeneratedLevel` ganha `routes` e `routeKind`; erros de
  composição com o tier e o tipo.
- `src/domain/level.ts`: `GENERATOR_VERSION = 4`; serializa `routes`; `readLevelInfo` aceita
  e ignora a camada.

## Regras e casos de borda

### Sorteio (ADR 0016, ordem do ADR 0013)
Por tentativa: início; tipo (`[high]` no tier 1, `[high, tunnel]` depois, um valor sempre);
posição `p = 1 + floor(v × ceil(m / 2))`; posições 1 a `p − 1` entre os trechos sem rota;
`p` entre os `route-entry` do tipo; `p + 1` a `m` entre os `route` do tipo; chegada entre os
`finish` do tipo (peso igual). Janela, pesos, encaixe, não repetir e as 20 tentativas como
no ADR 0013. Composição conferida antes do sorteio.

### Como o validador confere cada rota de ponta a ponta
Um grafo só, das posições em pé e dos movimentos do ADR 0013 (andar, sair da borda, pular);
cada posição é da zona ou da principal pela célula dos pés; a coluna da bandeira é das duas.
- **R** = alcançáveis do início (todas as posições). **B** = posições de onde a bandeira é
  alcançável (busca reversa a partir da bandeira).
- Teste 1: busca do início só por posições da principal; chega à bandeira.
- Teste 2: busca reversa da bandeira só pela zona (**BZ**); toda posição da zona em R está
  em BZ.
- Teste 3: posições de entrada = posições da principal em R com movimento para a zona;
  agrupadas por colunas vizinhas; 1 ou 2 grupos.
- Teste 4: busca reversa das posições de entrada só pela principal (**BM**); toda posição
  da principal em R à direita da primeira coluna do primeiro grupo está em BM.
- Teste 5: R ⊆ B.
- Erro: `level N: route test K fails at column C (chunk X)`, com a coluna mais à esquerda
  que falha; o trecho sai do deslocamento, como no arco de hoje.
- Também por trecho (teste da biblioteca): o `route-entry` sozinho tem 1 ou 2 grupos de
  entrada; `route` e `finish` com `route` não têm nenhum movimento da principal para a zona.

### Desenho dos trechos de rota
- `high`: obstáculo da principal (vão, espinho, degrau) só onde a faixa alta tem abertura
  acima (sem a folga, o teste 1 falha). A faixa alta tem vãos de até 3, inimigos e moedas;
  cair por um vão leva à principal. Subida: 1 ou 2 escadas no `route-entry`.
- `tunnel`: o `route-entry` sobe a principal de 12 para 9 (degrau de 3) e tem uma fileira
  de buracos, um só sobre o túnel (placa com seta opcional, decoração); depois disso a
  principal no chão 9 não tem buraco (seria outra entrada). No túnel: só andar, sem vão nem
  espinho, inimigos só andador e voador (ADR 0016).
- Chegada: as duas rotas terminam na coluna da bandeira; as 2 colunas à esquerda da
  bandeira, na linha dela, são chão plano da principal (o `goToFlag` do E2E pousa ali). No
  `finish-tunnel` o teto acaba antes da bandeira e o túnel sobe por degraus de até 3 dentro
  da zona.
- Principal reversível do ponto de entrada até a bandeira (teste 4, decisão 5).
- Corações: um por `route-entry` e `route`, na principal ou na zona, escondido como no 1h.
- Item secreto: em cerca de metade dos `route-entry` e `route`, sempre dentro da zona
  (decisão 3).
- Recompensa e perigo: o que conta é a soma da fase, então os trechos se equilibram: em
  cerca de metade a zona tem mais moedas (1 a 3), na outra metade a principal; em cerca de 4
  de cada 10 a zona tem menos inimigos mais espinhos. O teste sobre as 99 fases decide;
  fora da faixa, troca-se moeda ou inimigo de trecho, nunca o número da faixa.

### Trechos novos (32)

| Tipo | `route-entry` (dificuldade) | `route` (dificuldade) | Chegada |
|---|---|---|---|
| `high` | 4 (1, 4, 7, 10) | 12 (3 na 1; 1 em cada de 2 a 10) | `finish-high` |
| `tunnel` | 3 (2, 5, 8) | 11 (3 na 2; 1 em cada de 3 a 10) | `finish-tunnel` |

Conferência pela janela `[t − 2, t]`: todo tier tem 1 ou mais `route-entry` e 3 ou mais
`route` de cada tipo liberado (o `high` do tier 1 tem 3; o `tunnel` do tier 2 tem 3).
Largura de 24 a 48. Inimigos por dificuldade como no 1h (andador; voador a partir de 3;
espinhoso e voador vertical, ADR 0014), com `minTier` onde a janela alcança tiers baixos.

### Como são desenhados
- `pnpm levels:draw <arquivo.txt>`: o conversor ganha `routeKind` no cabeçalho e a seção
  `routes` (grade de 15 linhas, `z` zona, `.` fora). A grade vira retângulos por regra fixa
  (corridas de `z` por linha, fundidas com a linha de baixo quando iguais) e volta pelo
  `levels:ascii`; o teste de ida e volta compara o conjunto de células (o Tiled pode salvar
  outros retângulos com a mesma união).
- `pnpm levels:preview`: a zona aparece com tom translúcido e contorno, e os grupos de
  entrada com a letra `E` sobre a coluna; vale para trecho e fase gerada.
- Antes do commit de cada trecho: desenho, prévia em PNG conferida pelo agente, build.

## Interface

Nenhuma tela nova; a rota é só terreno, decoração e spawns. Nada muda no `docs/DESIGN.md`.

## Testes necessários

- **Unidade (`src/domain/routes.test.ts`, mapas pequenos em `fixtures/`):** todos os
  casos-limite do ADR 0016 de validador, perfil de borda, zona e túnel.
- **`src/domain/arc.test.ts`:** os três casos novos do ADR 0012 (buraco sobre o túnel,
  vão da faixa alta, andador sob a faixa alta aceito).
- **`src/domain/generator.test.ts`:** fase 5 só `high` com um valor consumido; posições 1 a
  4 com `m` = 8, 1 a 5 com 9, 1 a 8 com 16; sequência sem rota / entrada / `route` /
  chegada do mesmo tipo; falhas de composição do ADR 0016; retângulos deslocados.
- **`src/domain/tmj.test.ts`:** combinações de tags e `routeKind` do ADR 0016; camada
  `routes` em fase manual ou trecho sem `routeKind` falha; retângulo fora da grade falha.
- **`src/domain/level.test.ts`:** `generatorVersion` 4; camada `routes` serializada com ids
  N+1 a N+K (N = maior id de spawn) e `nextobjectid` N+K+1; `readLevelInfo` lê fase com e sem a camada.
- **`scripts/library.test.ts`:** contagens da tabela; perfis; túnel sem vão, espinho nem
  `spiky`; `secret` de trecho de rota dentro da zona; só `route-entry` com entrada (1 ou 2
  grupos); "sem bloco suspenso" isento dentro da zona; chegada com 2 colunas planas antes da
  bandeira; contagens do meio só sobre trechos sem rota.
- **`scripts/routes.test.ts` (novo):** sobre as 99 fases geradas: todas com zona; 2 a 10 só
  `high`; 11 a 100 com os dois tipos; zona paga mais em 40 a 69; menos perigo em 25 ou
  mais.
- **`scripts/chunk-ascii.test.ts`:** ida e volta com `routeKind` e zona.
- **`scripts/build-levels.test.ts`:** `001.json` igual.
- **Cobertura:** `domain` ≥ 95% (ADR 0010).
- **E2E:** as 100 fases abrem e concluem (`levels.spec.ts`); novo `routes.spec.ts`: numa fase
  `tunnel` (achada lendo `levels/generated/` no Node), pousar ao lado do buraco de entrada,
  andar para a direita, cair até os pés na linha 12 e andar 10 colunas no túnel com os
  inimigos parados; numa fase `high`, andar 5 colunas pela principal sob a faixa alta sem
  parar.
- **À mão:** decisão 6, pelas duas rotas até a bandeira, pelo `docs/ROTEIRO-TESTE.md`.

## Tarefas por agente

1. **devops:** nenhuma. O `levels:check` já roda no CI e não muda de comando; se o tempo
   do job subir muito com os testes por rota, o `game` avisa e vira tarefa.
2. **game** (formato): `src/domain/tmj.ts` (camada `routes`, `routeKind`, tags) e
   `src/domain/level.ts` (saída da camada, versão 4, `readLevelInfo`), com `tmj.test.ts` e
   `level.test.ts`.
3. **game** (ferramentas): `scripts/chunk-ascii.ts` e o teste; `scripts/level-preview.ts`
   (zona e `E`); formato do desenho no `levels/README.md`.
4. **game** (validador): `src/domain/reach.ts` (grafo exportado), `src/domain/routes.ts` e
   `src/domain/arc.ts` (por rota), com os testes de unidade e as fixtures.
5. **game** (trechos `high`): 4 `route-entry`, 12 `route` e `finish-high` em
   `levels/chunks/`, pelo conversor e pela prévia; `scripts/library.test.ts` com as regras
   novas.
6. **game** (trechos `tunnel`): 3 `route-entry`, 11 `route` e `finish-tunnel`; tirar
   `levels/chunks/finish.tmj` (decisão 4).
7. **game** (gerador e build): `src/domain/generator.ts` (classes de candidatos,
   composição, sorteio, zona deslocada) com `generator.test.ts`; `scripts/levels.ts`
   (`checkRouteChunk` ao ler a biblioteca, arco por rota, `checkRoutes` com o trecho no
   erro); `scripts/routes.test.ts`; regenerar as 100 fases e ajustar moedas e inimigos dos
   trechos até as faixas passarem; tabela de trechos no `levels/README.md`; no atalho de
   teste (`src/game/test-hooks.ts`), `goTo(col, row)` e a posição do jogador, só no build
   `e2e`.
8. **qa:** `e2e/routes.spec.ts` e o E2E inteiro verde; `docs/ROTEIRO-TESTE.md` com a rota
   alta e o túnel; escolher as fases da decisão 6 e acompanhar a rodada do dono.

Um commit ao fim do item; entre as tarefas 5 e 7 o `levels:build` pode falhar (o gerador
ainda não conhece as tags novas).

## Riscos e alternativas descartadas

- **Faixas de recompensa e perigo pela soma:** com 4 a 12 trechos de rota por fase, a soma
  tende ao lado que domina nos trechos; por isso o equilíbrio por trecho. Se não fechar,
  ajusta-se o conteúdo dos trechos, e mudar a faixa é revisão do ADR 0016 (1h4).
- **Cabeça sob a faixa alta:** andar passa; pular não (sem a folga). Inimigo da principal
  ali só se pisa com um pulo baixo; a rodada à mão confere se incomoda.
- **Teste 5 sobre os trechos do 1h:** algum trecho antigo pode ter um poço sem saída que o
  validador antigo não via; corrige-se o trecho.
- **Encaixe:** as faixas fixas fazem os trechos de rota sempre encaixarem; o risco fica na
  entrada, depois de um trecho que termina alto (`climb`, `exitRow` 9), que encaixa porque
  `12 ≥ 9 − 2`.
- **Descartados:** o mínimo de 23 trechos (decisão 2); o gerador preferir a gema da zona
  (decisão 3); manter `finish.tmj` sem uso (decisão 4); guardar o tipo da rota numa
  propriedade da fase (não há leitor).
