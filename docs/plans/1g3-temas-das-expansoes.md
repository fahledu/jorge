# Temas das expansões

- Item do roadmap: 1g3
- Status: Aprovado

## Decisões (resolvidas em 2026-11-21)

Duas mudanças de ADR, aceitas pelo usuário e já em vigor no próprio ADR (ADR 0001):

- **A. Adição ao ADR 0012, "Fase com tileset de expansão"** (dependência do item no
  roadmap): trechos e fases manuais seguem com um tileset; a fase de saída de um tema de
  expansão embute o base (`firstgid` 1) e a folha da expansão (`firstgid` 181); a folha
  da expansão é descrita por uma tabela em `src/domain/tiles.ts`, conferida contra as
  medidas do PNG, sem `.tsx`.
- **B. Esclarecimento no ADR 0013, quando sobe o `generatorVersion`:** só com mudança de
  algoritmo; mudança só em dados (trecho, tabela de tiles ou de folhas de um tema) não
  sobe. Sem isso, a regra literal ("sobe a cada mudança que altere a saída") pede a
  versão 3, que entra nas 99 fases geradas e muda o `contentHash` de 1–20, 31–50 e
  71–80, contra o "Pronto quando". `GENERATOR_VERSION` fica em 2.

Ambiguidades, cada uma com a suposição adotada:

1. **De onde saem templo e castelo.** O ADR 0015 diz "expansão blocks" para os dois; o
   blocks tem 4 materiais, cada um numa folha própria de 9 × 9 (`Tilemap/<material>_packed.png`,
   162 × 162 px, 81 tiles): mármore (branco), areia (bege), pedra (tijolo marrom-avermelhado)
   e rocha (cinza-azulada). *Resolvido (aceito pelo usuário):* **templo = mármore** (`marble_packed.png`),
   **castelo = rocha** (`rock_packed.png`). A areia fica parecida demais com o deserto
   (31–40) e a pedra, com a terra do pack base. Areia e pedra não são copiadas.
2. **`.tsx` das expansões.** As expansões não trazem pasta `Tiled/` nem `.tsx`, e
   `assets/kenney/` só guarda cópia sem alteração do pack (ADR 0008). *Suposição*
   (adição A): nenhum `.tsx` novo; a tabela `EXPANSION_SHEETS` em `src/domain/tiles.ts`
   descreve cada folha (arquivo, `name`, `columns`, `tilecount`; 18 × 18, `margin` e
   `spacing` 0) e o build confere largura e altura lidas do cabeçalho do PNG. Os números
   saem do `Tilesheet.txt` de cada pack: farm, industrial e food 16 × 7 = 112; blocks
   9 × 9 = 81. Descartados: `.tsx` escrito à mão dentro de `assets/kenney/` (arquivo que
   não é do pack, contra o ADR 0008) e fora dela, em `levels/tilesets/` (segunda fonte
   dos mesmos números, sem leitor que precise dele: trecho nunca usa tile de expansão).
3. **Tabela de tiles dos 5 temas (ADR 0015 manda sair do plano, pela folha numerada).**
   As folhas `_packed` foram vistas inteiras, mas pequenas demais para numerar com
   segurança. *Suposição:* os papéis e as regiões abaixo; a tarefa 1 gera as folhas
   numeradas e o `game` preenche os GIDs (`181 + id local`), que o usuário aprova antes
   da tarefa 2. Linha errada se corrige na tabela, como no 1g2.

   | Papel (paleta base) | Fazenda (farm) | Fábrica (industrial) | Templo (mármore) | Doces (food) | Castelo (rocha) |
   |---|---|---|---|---|---|
   | Topo do chão (21–24) | terra com cobertura de palha, linha de cima do bloco das colunas 0–3 | chapa de metal sobre a terra, linha de cima do bloco das colunas 0–3 | linha de cima de um bloco grande 3 × 3 | bolo de chocolate com cobertura rosa, linha de cima do bloco das colunas 0–3 | linha de cima de um bloco grande 3 × 3 |
   | Terra abaixo do topo (121–124) | terra do mesmo bloco | terra do mesmo bloco | linha do meio do mesmo bloco grande | massa do mesmo bloco | linha do meio do mesmo bloco grande |
   | Plataforma de uma linha (1–4) | fardos de palha ou tábuas de cerca | viga laranja | bloco pequeno das linhas de cima | biscoito ou barra de chocolate | bloco pequeno das linhas de cima |
   | Broto (125) | broto de plantação | sai | sai | bala ou pirulito pequeno | sai |
   | Planta alta (126) | girassol ou milho | placa de perigo | sai | pirulito ou vela | sai |
   | Pinheiro (127) | planta alta da plantação | lâmpada ou poste fino | sai | bengala doce | sai |
   | Cogumelo (129) | abóbora | barril pequeno | sai | doce pequeno | sai |
   | Placa com seta (86) | 86 (base) | 86 | 86 | 86 | 86 |

   Regras da escolha: cada um dos 4 tiles de borda (sozinho, borda esquerda, meio, borda
   direita) aponta para o tile equivalente da expansão; folha sem variante de borda
   (blocos de material) repete o mesmo tile nas 4 (a troca continua tile a tile, ADR
   0015). Decoração que parece sólida (cano, caixa, cerca alta, estufa, bloco) **não**
   entra: o jogador a tomaria por plataforma (legibilidade, ADR 0015). Espinho, mola,
   moeda, coração, bandeira e gema continuam do base. Templo e castelo ficam sem
   decoração (o blocks não tem nenhuma); se ficarem pobres demais no teste à mão, a
   decoração do base que combine (placa, por exemplo) entra na tabela, sem plano novo.
4. **Céu, faixa e tom dos 5 temas (valores visuais, só no `game`).** *Suposição*, a
   aprovar pelo usuário vendo `?fase=21`, `51`, `61`, `81` e `91` no `pnpm dev`:

   | Tema | Faixa | Céu | Tom sobre a faixa |
   |---|---|---|---|
   | Fazenda | verde (árvores) | `#cfeaff` | `#e6d58a` (dourado, campo seco) |
   | Fábrica | clara 1 (árvores) | `#9aa3ad` (fumaça) | `#6e7682` |
   | Templo | laranja (palmeiras) | `#7fb6e0` (contraste com o mármore branco) | nenhum |
   | Doces | clara 2 (pinheiros) | `#ffd6ec` | `#f4a6cf` |
   | Castelo | clara 2 (pinheiros) | `#4a5a8a` (crepúsculo) | `#6a7aa8` |

   Se espinho (cinza) ou inimigo ficar pouco legível no castelo (rocha cinza-azulada) ou
   na fábrica, o céu ou o tom mudam; terreno e espinho não.
5. **Fim do tema provisório.** Com os 10 temas completos, `PROVISIONAL_THEME`, `lookOf`
   e o campo `look` do atalho de teste não têm mais uso. *Suposição:* saem, e
   `THEME_TILES` e `THEME_LOOKS` passam de `Partial<Record<Theme, …>>` a
   `Record<Theme, …>`: o tipo garante que nenhum tema fica sem tabela (antes era erro em
   tempo de execução).
6. **Carga das folhas das expansões no jogo.** *Suposição:* a cena carrega só a folha do
   tema da fase aberta (imagem, chave pelo `name` do tileset), uma vez; fica no cache do
   Phaser entre fases. A página inicial não baixa nenhuma.
7. **Quem mexe em `assets/kenney/`.** A pasta é protegida por hook e o `SOURCE.md` está
   dentro dela. *Suposição:* o usuário copia os arquivos e cola no `SOURCE.md` o texto
   que a sessão principal prepara (hashes calculados por leitura, sem escrever na pasta);
   ver "Cópia dos arquivos" abaixo.

## Objetivo

Os blocos de fazenda (21–30), fábrica (51–60), templo (61–70), doces (81–90) e castelo
(91–100) ganham a cara própria, com terreno e decoração das expansões CC0 da Kenney e céu
e tom próprios, no lugar da aparência emprestada do pack base. As demais fases não mudam
em nada.

## Critérios de aceitação

- Dado `pnpm dev`, quando abre `?fase=21`, `51`, `61`, `81` e `91`, então vê fazenda,
  fábrica, templo, doces e castelo, cada um com o seu terreno, decoração, céu e tom, e
  com jogador, inimigos, espinhos, moedas e bandeira legíveis.
- Dado o repositório depois da regeneração, então só os arquivos das fases 21–30, 51–70
  e 81–100 mudaram; 1–20, 31–50 e 71–80 têm os mesmos bytes e o mesmo `contentHash`.
- Dada uma mudança só na tabela de tiles do deserto, quando o build roda, então só mudam
  as fases 31 a 40 (o templo não empresta mais o deserto).
- Dada uma mudança só na tabela da fazenda, então só mudam as fases 21 a 30.
- Dado o espinho da fase 95 (castelo), então é o mesmo sprite do espinho da fase 5;
  o mesmo para moeda, mola, coração e bandeira.
- Dado um mesmo trecho numa fase do campo e numa da fábrica, então a geometria é a
  mesma, os tiles são outros e as duas passam no validador com o mesmo resultado.
- Dada a fase 21, então o arquivo embute dois tilesets, o do pack base e o da fazenda,
  e abre no Tiled; dada a fase 31, um só, como antes.
- Dado um trecho com um tile de expansão (GID 181 ou mais), quando o build roda, então
  falha com o arquivo, a camada, a coluna e a linha.
- Dada a folha da fazenda ausente em `assets/kenney/`, ou com medidas diferentes das da
  tabela, quando o build roda, então falha nomeando o arquivo.
- Dado `assets/kenney/`, então cada arquivo novo está no `SOURCE.md` com o SHA-256 certo
  e cada pasta de expansão tem o seu `License.txt`; um arquivo alterado ou um
  `License.txt` faltando faz o teste falhar.
- Dado o jogo aberto na fase 1, então a página não baixou nenhuma folha de expansão;
  aberta a 21 e depois a 31 e a 21 de novo, nenhum erro no console nem violação de CSP.
- Dado o repositório, quando `pnpm levels:build` roda duas vezes, então as 100 fases
  saem iguais, passam no `levels:check`, e o E2E conclui cada uma pelo atalho de teste.

## Fora de escopo

- Cenário grande das expansões (estufa, canos, máquinas, mesa de doces) como fundo ou
  objeto da fase: o fundo segue sendo a faixa do pack base (ADR 0015).
- Tiles com papel no jogo vindos das expansões (espinho de outra cor, caixa, cano
  sólido): o ADR 0015 fixa esses sprites.
- Materiais areia e pedra do blocks (sem tema que os use).
- Variante de cor dos inimigos por tema (o pack não tem; decisão 2 do plano 1g2).
- Tela de créditos (item próprio do roadmap; o texto do ADR 0008 já cobre as expansões).
- Morros acompanhando o chão e apresentação dos inimigos novos (já em "Para depois").
- Prévia em PNG com o fundo do tema.

Copiado para "Para depois" do `docs/ROADMAP.md`: o cenário grande das expansões.

## ADRs aplicáveis

0004, 0008, 0010, 0012, 0013, 0015.

## Cópia dos arquivos (usuário e sessão principal)

**O usuário copia** de `packs/` para `assets/kenney/`, mantendo a estrutura do pack, sem
alterar nada (9 arquivos: 4 licenças e 5 folhas):

| De `packs/` | Para `assets/kenney/` |
|---|---|
| `pixel-platformer-farm/License.txt` | `pixel-platformer-farm/License.txt` |
| `pixel-platformer-farm/Tilemap/tilemap_packed.png` | `pixel-platformer-farm/Tilemap/tilemap_packed.png` |
| `pixel-platformer-industrial/License.txt` | `pixel-platformer-industrial/License.txt` |
| `pixel-platformer-industrial/Tilemap/tilemap_packed.png` | `pixel-platformer-industrial/Tilemap/tilemap_packed.png` |
| `pixel-platformer-food/License.txt` | `pixel-platformer-food/License.txt` |
| `pixel-platformer-food/Tilemap/tilemap_packed.png` | `pixel-platformer-food/Tilemap/tilemap_packed.png` |
| `pixel-platformer-blocks/License.txt` | `pixel-platformer-blocks/License.txt` |
| `pixel-platformer-blocks/Tilemap/marble_packed.png` | `pixel-platformer-blocks/Tilemap/marble_packed.png` |
| `pixel-platformer-blocks/Tilemap/rock_packed.png` | `pixel-platformer-blocks/Tilemap/rock_packed.png` |

Nada de `Tiles/`, `Construct 3/`, `Tilesheet.txt` nem
das folhas com espaçamento (`tilemap.png`, `marble.png`...).

**A sessão principal** calcula o SHA-256 de cada arquivo copiado (só leitura) e entrega
ao usuário o texto pronto das 4 seções novas do `SOURCE.md`, uma por pack (ADR 0008):
nome e versão do `License.txt` (Pixel Platformer: Farm Expansion 1.0, Industrial
Expansion 1.0, Food Expansion 1.0, Pixel Platformer Blocks 1.0), URL de origem (o
usuário confere a página da Kenney), data da cópia e a tabela `| Arquivo | SHA-256 |`
com o caminho **relativo a `assets/kenney/`** (ex.: `pixel-platformer-farm/Tilemap/tilemap_packed.png`),
que é o que `scripts/assets.test.ts` compara. **O usuário cola** o texto no `SOURCE.md`
e confere que `pnpm exec vitest run scripts/assets.test.ts` passa. Cópia e `SOURCE.md`
vão num commit só (`chore:`), antes da tarefa 2; com isso a `main` continua verde (os
arquivos não são usados até a tarefa 4).

## Modelo de dados

Sem save. Arquivos:

- `assets/kenney/pixel-platformer-{farm,industrial,food,blocks}/`: os arquivos acima.
- `levels/generated/021.json` a `030.json`, `051.json` a `070.json`, `081.json` a
  `100.json`: regenerados (tiles da expansão, segundo tileset). `generatorVersion`
  continua 2 (decisão B). Os outros 50 arquivos não mudam.
- `levels/chunks/` e `levels/manual/`: não mudam.

## Contratos

- **`src/domain/tiles.ts`:** `EXPANSION_SHEETS: Partial<Record<Theme, ExpansionSheet>>`
  com `farm`, `factory`, `temple`, `candy`, `castle` → `{ name, image, columns,
  tilecount }` (`image` relativo a `assets/kenney/`, ex.
  `pixel-platformer-blocks/Tilemap/marble_packed.png`; `name` único, ex.
  `farm`, `industrial`, `food`, `marble`, `rock`); `BASE_TILECOUNT = 180` e
  `expansionGid(localId)` = 181 + id local; `THEME_TILES: Record<Theme, …>` com os 10
  (decisão 3). `isSolid` e `isSpike` não mudam (GID de expansão é sólido).
- **`src/domain/theme.ts`:** sai `PROVISIONAL_THEME` e `lookOf` (decisão 5); `applyTheme`
  usa a tabela do próprio tema; o parâmetro opcional da tabela continua (teste).
- **`src/domain/level.ts`:** `LevelFileInput` ganha `expansion?: { sheet: ExpansionSheet;
  imagePath: string; imagewidth: number; imageheight: number }`; com ela, segundo
  tileset embutido depois do base, `firstgid` 181 (adição A); confere que nenhum GID
  passa de `180 + tilecount` e que fase sem expansão não tem GID acima de 180 (erro com
  camada, coluna e linha). `readLevelInfo`: `tilesets` com 1 ou 2 itens;
  `tilesetName` vira `tilesets: { name: string; firstgid: number }[]`; o segundo, se
  houver, tem de ser o `name` da `EXPANSION_SHEETS` do tema da fase (senão, erro).
- **`scripts/levels.ts`:** para cada tema com `EXPANSION_SHEETS`, lê largura e altura do
  PNG em `assets/kenney/<image>` (cabeçalho IHDR, sem dependência nova), confere contra
  `columns` e `tilecount` (falha nomeando o arquivo) e passa `expansion` às fases do tema,
  manual ou gerada, com `imagePath` relativo a `levels/generated/`.
- **`scripts/level-preview.ts`:** `--sheet farm | industrial | food | marble | rock`
  (folha numerada `id local/GID`, GID a partir de 181); prévia de `NNN.json` com dois
  tilesets desenha o GID acima de 180 da folha da expansão.
- **`src/game/themes.ts`:** `THEME_LOOKS: Record<Theme, ThemeLook>` com os 10 (decisão
  4); `themeLook` sem `lookOf`; `EXPANSION_TEXTURES: Record<string, string>` (`name` do
  tileset → URL importada pelo Vite das 5 folhas).
- **`src/game/scenes/level-scene.ts`:** carrega a folha da expansão do tema se ainda não
  estiver no cache (decisão 6); `addTilesetImage` para cada tileset de `info.tilesets`;
  `createLayer` com a lista de tilesets; colisão por exclusão como hoje.
- **`src/game/test-hooks.ts`:** `level()` sem `look`, com `tilesets` (nomes).

## Regras e casos de borda

- Formato do segundo tileset: adição A ao ADR 0012. Temas e troca: ADR 0015. Cópia e
  hashes: ADR 0008. Versão do gerador: ADR 0013 (com o esclarecimento B).
- As bordas na junção continuam refeitas na paleta base antes da troca (`EDGE_FAMILIES`
  só com o campo); a troca as leva ao tile equivalente da expansão.
- Muitos-para-um é permitido (as 4 bordas de um material sem variante viram o mesmo
  tile); o teste de que `isSolid` e `isSpike` não mudam continua para os 10 temas.
- Terreno nunca sai; decoração sem equivalente sai (0).
- O segundo tileset entra pelo tema, não pelo uso: fase de expansão sempre o embute
  (toda fase tem terreno, então sempre usa a folha).
- Fase manual de um tier de expansão (não existe hoje; fixture) sai com dois tilesets.
- Tema sem tabela é erro de tipo (decisão 5), não mais erro em execução.
- Fase de outra versão aberta numa aba antiga (ADR 0011): `readLevelInfo` aceita 1 ou 2
  tilesets; o nome errado no segundo falha com mensagem, sem tela quebrada silenciosa.

## Interface

Nenhuma tela nem texto novo em `strings.ts`. Muda o canvas das fases 21–30, 51–70 e
81–100: terreno, decoração, céu e tom. HUD e menus não mudam. Sem token novo no
`docs/DESIGN.md` (céu e tom moram em `src/game/themes.ts`, ADR 0015).

## Testes necessários

- **`src/domain/theme.test.ts`:** `applyTheme` nos 10 temas; para cada GID da paleta base
  e cada tema, `isSolid` e `isSpike` iguais antes e depois; espinho (69), placa (86)
  iguais em todos; fazenda troca 21 por um GID ≥ 181; decoração sem equivalente sai.
- **`src/domain/level.test.ts`:** fase 21 com `expansion` → `tilesets` com 2 itens,
  `firstgid` 1 e 181, `image` da fazenda; fase 31 → 1 item, saída igual à de antes (mesmo
  `contentHash` de um fixture fixo); GID 293 numa fase da fazenda (112 tiles) → erro com
  camada, coluna e linha; GID 181 numa fase do deserto → erro; `readLevelInfo` com 2
  tilesets → `tilesets` com os dois nomes; com o segundo nome trocado → erro; com 3 → erro.
- **`src/domain/tmj.test.ts`:** trecho com GID 181 → erro de faixa (como hoje).
- **`src/domain/generator.test.ts`:** tabela do deserto trocada no parâmetro → das 100
  fases com a biblioteca de fixture, só 31 a 40 diferem; tabela da fazenda trocada → só
  21 a 30; o mesmo trecho no campo e na fábrica → mesma máscara de sólidos, mesmo
  `checkReachable`.
- **`scripts/build-levels.test.ts`:** fases 1, 20, 31, 50, 71 e 80 com o mesmo
  `contentHash` de antes da regeneração (valores anotados no teste); nas 21, 51, 61, 81 e 91, algum GID ≥ 181 em `terrain` e nenhum
  21–24; o espinho (69) nas fases 5 e 95 com o mesmo GID; folha de fixture com largura
  289 → erro nomeando o arquivo; folha ausente → erro.
- **`scripts/assets.test.ts`** (caso-limite do ADR 0008): cada pasta `pixel-platformer-*`
  de `assets/kenney/` tem `License.txt` listado no `SOURCE.md`; cada `image` de
  `EXPANSION_SHEETS` está no `SOURCE.md`.
- **`src/game/themes.test.ts`:** os 10 temas têm `THEME_LOOKS`; cada `name` de
  `EXPANSION_SHEETS` tem textura em `EXPANSION_TEXTURES`.
- Cobertura do `domain` ≥ 95% (ADR 0010).
- **E2E `e2e/themes.spec.ts`** (build `e2e`): `openLevel` 21, 51, 61, 81 e 91 →
  `level().theme` e `level().tilesets` com o base e a expansão do tema; 1, 11, 31, 41,
  71 → só o base; abrir 1 (nenhuma requisição de folha de expansão), 21, 31 e 21 de
  novo → sem `console.error`, `pageerror` nem violação de CSP; `look` sai do teste.
- **E2E `e2e/levels.spec.ts`:** continua concluindo as 100.
- **À mão (`docs/ROTEIRO-TESTE.md`):** `?fase=21`, `51`, `61`, `81` e `91`: terreno sem
  borda errada nas junções, decoração que não parece plataforma, jogador, espinho, moeda,
  inimigo e bandeira legíveis (castelo e fábrica em especial); uma fase de cada tema
  jogada até a bandeira; fps da fase 100 (meta do ADR 0010).

## Tarefas por agente

0. **Usuário** (antes de tudo): decisões A, B e 1 aceitas (2026-11-21); copia os 9
   arquivos; cola no `SOURCE.md` o texto que a sessão principal preparou com os hashes;
   commit `chore:` com a cópia.

Sem tarefa de `devops`: nenhuma dependência nova (o cabeçalho do PNG é lido à mão),
nenhum passo novo no CI (`levels:check` e o teste de hashes já rodam), CSP igual (folhas
servidas pelo próprio jogo).

1. **game** — folhas numeradas `--sheet farm | industrial | food | marble | rock` no
   `level-preview.ts` (lendo de `assets/kenney/`); proposta dos GIDs da tabela da decisão
   3 para os 5 temas, para o usuário aprovar.
2. **game** — domínio: `EXPANSION_SHEETS`, `expansionGid`, `THEME_TILES` com os 10
   (`Record`); saem `PROVISIONAL_THEME` e `lookOf`; segundo tileset e conferência de
   faixa no `level.ts`; `readLevelInfo` com `tilesets`; leitura e conferência do PNG no
   `scripts/levels.ts`; testes de unidade e do build. Depende da adição A aceita.
3. **game** — regenerar as fases; conferir que o diff só toca 21–30, 51–70 e 81–100
   (`git diff --stat`); prévia em PNG de uma fase de cada tema novo (junções e
   decoração); prévia de `.json` com dois tilesets; `levels/README.md`: a tabela dos
   temas mora em `tiles.ts` e as folhas das expansões em `EXPANSION_SHEETS`.
4. **game** — cena: `THEME_LOOKS` dos 5 (decisão 4), `EXPANSION_TEXTURES`, carga da folha
   do tema, vários tilesets na camada, atalho de teste com `tilesets`; mostrar ao usuário
   21, 51, 61, 81 e 91 no `pnpm dev` para aprovar céu, tom e legibilidade.
5. **qa** — `scripts/assets.test.ts` (licença por pasta e folhas listadas),
   `e2e/themes.spec.ts` sem `look` e com os tilesets, E2E existentes verdes com as fases
   regeneradas; rodada à mão do roteiro.
6. **docs** (sessão principal) — `docs/ROTEIRO-TESTE.md` com os 5 temas novos no lugar
   do provisório; `docs/STATUS.md`.

Fora de `docs/`, para a sessão principal: nada no `CLAUDE.md` (a linha 5 do resumo já
fala de "um tema a cada 10 fases"); nada nos agentes nem no `.claude/hooks/config.json`.
A e B aceitas: marcadores "Proposto" já retirados dos ADRs 0012 e 0013.

## Riscos e alternativas descartadas

- **GIDs errados na tabela** (folha pequena, regiões supostas): pegos na folha numerada
  (tarefa 1) e na prévia antes de regenerar (tarefa 3).
- **Legibilidade** de espinho cinza na rocha do castelo e na fábrica: conferida à mão;
  corrige-se pelo céu ou tom (decisão 4), nunca recolorindo o espinho (ADR 0015).
- **Blocos sem variante de borda** podem deixar a junção com cara de remendo: aceitável
  (blocos se emendam por natureza); se incomodar, a tabela usa as bordas do bloco grande
  3 × 3.
- **Fase de aba antiga** com um tileset só abrindo depois do deploy: `readLevelInfo`
  aceita 1 ou 2; a fase vem do mesmo build que a cena.
- **Diff grande** (50 arquivos): esperado; os outros 50 iguais, conferidos pelo teste do
  build e pelo `git diff --stat`.
- Descartados: juntar as folhas numa só no build (imagem derivada em `assets/own/`, passo
  de build a mais, e a fase deixaria de apontar para o arquivo do pack); `.tsx` escrito à
  mão (decisão 2); subir `generatorVersion` (decisão B); carregar as 5 folhas no
  `preload` de toda fase (baixa o que a fase não usa); areia do blocks no templo (igual
  ao deserto).
