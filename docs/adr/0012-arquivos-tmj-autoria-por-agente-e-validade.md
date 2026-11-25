# 0012. Arquivos .tmj: autoria por agente e validade

- Status: Aceito
- Data: 2026-11-18
- Revisão: 2026-11-20, tipos de spawn do ADR 0014 e inimigo fora do arco de salto.
- Revisão: 2026-11-21, "Fase com tileset de expansão" (plano 1g3).
- Revisão: 2026-11-23, conversor ASCII versionado em "Autoria" (plano 1h).
- Revisão: 2026-11-23 (plano 1h), camada `routes` (ADR 0016) e os spawns `mover`, `faller` e
  `spike-timed` (ADR 0017).
- Revisão: 2026-11-23 (plano 1h2), arco conferido por rota onde há zona, e a camada `routes`
  na fase gerada. Antes, o arco olhava só a célula sólida mais alta da coluna: não via o vão
  da principal sob a faixa alta nem o buraco sobre o túnel.
- Revisão: 2026-11-24 (plano 1h3), spawn `spike-drop` (ADR 0017) e as propriedades de
  objeto dos spawns do ADR 0017.
- Revisão: 2026-11-25 (plano 1h4, item 1h4a), o voador vertical alcança quem anda embaixo
  dele. Na rodada de diagnóstico, o da fase 100 (coluna 27) nascia na linha 5 e descia só até
  a 8, com o chão na 13: parado embaixo, nunca pegava.
- Revisão: 2026-11-25 (plano `docs/plans/1h4b-lava-e-bola-de-fogo.md`, aprovado pelo dono):
  lava na camada `terrain` (poço e poça), spawn `fireball` e a exceção do arco para a bola de
  fogo que passa na passagem com espera (ADR 0017).
- Revisão: 2026-11-25 (plano 1h4, item 1h4b2, aceita pelo dono): arco da travessia
  com mola (ADR 0013, molas).
- Revisão: 2026-11-25 (plano `docs/plans/1h4c-rotas-variadas.md`, aprovado pelo dono): tag
  `route-exit` com `routeKind` e camada `routes`, e o `finish` sem rota de volta (ADR 0016).

## Contexto
O ADR 0005 define as camadas e as propriedades de trechos e fases manuais, mas supunha
o dono desenhando no Tiled. O usuário decidiu que um agente escreve o JSON do Tiled
(`.tmj`) direto, para a fase 1 e para os trechos do 1h. Um agente não abre o Tiled nem
vê o que desenhou: sem regra, sai um arquivo que o Phaser lê mas o Tiled não abre, com
GID fora da folha ou com tipo de spawn escrito errado. Este ADR detalha o formato que o
ADR 0005 deixou aberto (tipos de spawn, início e bandeira) e como o arquivo é conferido;
não muda nenhuma decisão dele.

## Decisão

### Autoria
- Trechos (`levels/chunks/`) e fases manuais (`levels/manual/`) são escritos por um
  agente, em JSON do Tiled. O `.tmj` é a única fonte.
- Um conversor versionado (`scripts/chunk-ascii.ts`) gera o `.tmj` a partir de um desenho
  em texto e o desenho a partir do `.tmj`; o desenho fica fora do git (`.preview/`), é
  regerado do `.tmj` antes de cada edição e a ida e volta é conferida por teste. Outro
  script que o agente usar continua descartável.
- O dono pode abrir e salvar no Tiled; o arquivo salvo pelo Tiled passa pelas mesmas
  regras (formatação e ordem das chaves não importam).
- Antes do commit, o agente confere o desenho pela prévia em PNG (`pnpm levels:preview`)
  e o arquivo pelo build de fases.

### Formato aceito (subconjunto do Tiled JSON)
- Mapa: `type: "map"`, `version` `"1.10"` ou posterior da linha 1 (o agente escreve
  `"1.10"` e `tiledversion: "1.10.2"`), `orientation: "orthogonal"`,
  `renderorder: "right-down"`, `infinite: false`, `tilewidth` e `tileheight` 18,
  `height` 15, `compressionlevel: -1`, `nextlayerid` e `nextobjectid` maiores que todo id
  usado. Largura de trecho conforme o ADR 0013; fase manual de 27 a 300 tiles.
- Camadas, nesta ordem e só estas: `terrain` e `decor` (`tilelayer`, `data` como lista
  de inteiros com `width × height` itens, sem `encoding` nem compressão) e `spawns`
  (`objectgroup`, `draworder: "topdown"`). Ids de camada e de objeto únicos.
- **Camada `routes`** (opcional, depois de `spawns`): `objectgroup` só com retângulos de
  `type: "route"` (sem `point`; `x`, `y`, `width` e `height` múltiplos de 18, dentro do
  mapa); a união é a zona da rota alternativa (ADR 0016). Só em trecho com `routeKind`; em
  fase manual ou em trecho sem `routeKind` falha o build. Na fase gerada, a camada só sai
  se houver zona. *Revisão 1h4c:* vale também para o `route-exit` (tag do ADR 0016, com
  `routeKind` e a camada `routes`, sem `start` nem `flag`); o `finish` sem `routeKind` não
  tem a camada. O arco por rota (abaixo) confere o `route-exit` e a junção dele com o trecho
  sem rota seguinte, como as demais.
- **Tileset:** um só, externo, `firstgid: 1`, `source` relativo ao arquivo apontando
  para `assets/kenney/Tiled/tileset-tiles.tsx`. GID 0 é vazio; os demais vão de 1 a
  `tilecount` do `.tsx` (180). Bits de espelhar e girar não são aceitos.
- **Spawns:** objetos ponto (`point: true`) com `type` numa lista fechada: `start`,
  `flag`, `walker`, `flyer`, `spiky`, `flyer-v`, `coin`, `heart`, `spring`, `secret`
  (espinhoso, voador vertical e item secreto: ADR 0014), e `mover`, `faller`,
  `spike-timed` e `spike-drop` (plataformas, espinho periódico e espinho que cai do teto,
  com as propriedades e a conferência do ADR 0017), e `fireball` (bola de fogo, *revisão
  1h4b*, ADR 0017). Propriedades de objeto além de
  `minTier`: `length` (int) no `mover` e no `faller`, `travel` (int) no `mover`, `phase`
  (int, opcional) no `spike-timed` e no `fireball`; na fase gerada saem como no trecho, em
  ordem de nome.
- **Bola de fogo** (*revisão 1h4b*): a célula do spawn `fireball` é livre, a de baixo é a
  superfície de um poço de lava, e as 7 células acima da superfície, na coluna, são livres
  (sem sólido, espinho nem lava). Sem `minTier`. O resto da conferência (forma do poço, chão
  de espera) está no ADR 0017.
  O ponto fica dentro do mapa; a
  célula do spawn é `floor(x / 18)`, `floor(y / 18)`. Propriedade opcional `minTier`
  (int, 1 a 10) só em `walker`, `flyer`, `spiky`, `flyer-v`, `coin`, `heart`, `spring` e
  `secret`.
- **Spawn de inimigo:** a célula de um `walker`, `spiky`, `flyer` ou `flyer-v` não é
  sólida nem espinho, e a célula abaixo de um `walker` ou `spiky` é sólida (espinho não
  conta). Vale para fases manuais e trechos.
- **Voador vertical ao alcance** (*revisão 1h4*): seja `g` a primeira linha abaixo do spawn
  de um `flyer-v`, na coluna dele, com célula sólida que não é espinho. A última célula do
  trilho (o trilho calculado do terreno, `patrolSpan`) fica na linha `g − 2` ou abaixo dela:
  a linha da cabeça de quem está em pé ali. Coluna sem `g` (vão até o fundo) → falha. O build
  confere trechos e fases manuais e falha com o arquivo, o id do spawn e a coluna. O alcance do
  voador não muda: o trecho põe o spawn mais baixo.
- **Inimigo fora do arco de salto:** um inimigo sobre o vão transforma o salto obrigatório
  em dano quase certo.
  - **Vão:** sequência de colunas sem célula sólida que não seja espinho (cair nela é
    morte). As bordas do vão são a coluna à esquerda e a à direita; a linha dos pés de uma
    borda é a linha acima da sua célula sólida mais alta.
  - **Arco do vão:** as colunas do vão, das linhas `min(pés das bordas) − folga` até
    `max(pés das bordas)`, com a folga do validador (ADR 0013, 5 linhas).
  - Nenhuma célula do trilho de um inimigo (o trilho calculado do terreno, de qualquer
    tipo) fica dentro do arco de um vão. O build confere trechos, fases manuais e fases
    geradas (pega também a junção de trechos) e falha com o arquivo, o id do spawn e a
    coluna.
  - **Por rota** (*revisão 1h2*): em trecho ou fase com zona (ADR 0016), a conferência é
    feita duas vezes, no lugar da única: (a) principal: terreno sem as células da zona e
    os inimigos com spawn fora dela; (b) zona: terreno só com as células da zona, os
    inimigos com spawn nela e só os vãos com as duas bordas. O trilho é sempre o calculado
    do terreno inteiro. Sem zona, nada muda.
  - **Exceção da bola de fogo** (*revisão 1h4b*): a `fireball` que cumpre a passagem com
    espera (ADR 0017) fica fora desta conferência; a que não cumpre faz o build falhar pela
    regra de lá. Qualquer outro inimigo continua proibido no arco, inclusive no poço com bola.
    A lava não muda a definição de vão (não é sólida).
  - **Arco da mola** (*revisão 1h4b2*): numa travessia com mola (ADR 0013), da mola
    em `(c, r)` ao pouso em `(c', r')`, o arco são as colunas de `c` a `c'`, das linhas
    `r − folga da mola` (ADR 0013, 8 linhas) até `r`, somado ao arco do vão. Nenhuma
    célula do trilho de um inimigo fica nele, e a exceção da bola de fogo não vale. Conferido
    como o arco do vão, com o arquivo, o id do spawn e a coluna.
- **Início e bandeira:** fase manual tem exatamente um `start` e um `flag`. Trecho só
  tem `start` se tiver a tag `start`, e só tem `flag` se tiver a tag `finish` (um de
  cada); os demais trechos não têm nenhum.
- Espinho é tile da camada `terrain`, reconhecido pela tabela de `src/domain/tiles.ts`
  (ADR 0008), não spawn.
- **Lava** (*revisão 1h4b*): tile da camada `terrain`, o GID 34 da paleta base (a superfície
  da água do pack base serve de marcador; o jogo e a prévia a desenham com o sprite de
  `assets/own/`, ADR 0008, e escolhem superfície ou corpo pela célula de cima). Só duas
  formas; qualquer outra (lava no ar, poça de 2 linhas, poço só com a linha 14, lava sob
  bloco) faz o build falhar com o arquivo, a coluna e a linha:
  - **poço:** coluna sem nenhuma célula sólida, lava nas linhas 13 e 14 e as demais livres;
    as bordas do vão com o chão na linha 12 ou acima;
  - **poça:** 1 linha de lava com célula sólida sem lava embaixo e célula livre em cima.
  No desenho em texto, `~` no terreno; o spawn `fireball` é `B`.
- **Propriedades:** as do ADR 0013 para trecho; fase manual não tem nenhuma (o número
  vem do nome do arquivo). Propriedade, camada, tipo de spawn ou campo desconhecido é
  erro (pega erro de digitação).

### Conferência
- O leitor do `domain` valida o `.tmj` com schema e devolve erro com arquivo, camada e
  posição (coluna e linha); o build de fases falha no primeiro arquivo inválido.
- O `.tsx` referenciado é lido pelo build (atributos do `tileset` e da `image`) e
  precisa existir em `assets/kenney/`.

### Saída do build
- A fase em `levels/generated/NNN.json` segue o ADR 0013, com o tileset embutido:
  `name`, `tilewidth`, `tileheight`, `tilecount`, `columns`, `margin`, `spacing`,
  `imagewidth`, `imageheight` e `image` relativo à pasta de saída
  (`../../assets/kenney/Tilemap/tilemap_packed.png`), para a fase gerada também abrir
  no Tiled.
- *Revisão 1h2:* na fase gerada, a camada `routes` (depois de `spawns`) leva os retângulos
  dos trechos com `x` somado ao deslocamento do trecho, sem fundir retângulos, com ids de
  N+1 a N+K na ordem dos trechos (e, dentro do trecho, do id de origem), sendo N o maior id
  de spawn, porque o Tiled exige id de objeto único no mapa inteiro; o `nextobjectid` é
  N+K+1.
- Fase manual tem as propriedades `levelNumber`, `tier`, `targetTimeSeconds`
  (ADR 0014), `source` (caminho do `.tmj` relativo a `levels/`) e `contentHash`
  (ADR 0013); sem `seed`, `generatorVersion` nem lista de trechos.
- Serialização canônica: chaves em ordem fixa, propriedades em ordem de nome, uma linha
  do mapa por linha de texto em `data`, LF e quebra de linha no fim. O `contentHash` é
  calculado sobre essa serialização sem a propriedade `contentHash`.

### Fase com tileset de expansão
Os temas de expansão (ADR 0015) trocam tiles da paleta base por tiles de outra folha, e
as expansões da Kenney (ADR 0008) não trazem `.tsx`.
- Trechos e fases manuais continuam com um tileset só, o do pack base (acima); tile de
  expansão nunca aparece num `.tmj` de origem.
- A fase de saída (gerada, ou manual depois da troca do tema) embute o tileset do pack
  base com `firstgid: 1` e, **se e só se** o tema da fase usa uma expansão, um segundo
  tileset, o da folha `_packed` daquela expansão, com `firstgid` = `tilecount` do base + 1
  (181). Nunca mais de dois; o base sempre primeiro.
- Na fase de saída, GID de 1 a 180 é do base; de 181 a `180 + tilecount` da expansão, da
  expansão; acima disso, ou tile de expansão numa fase de tema sem expansão, o build
  falha com a fase, a camada, a coluna e a linha. Bits de espelhar e girar continuam
  proibidos.
- **Sem `.tsx` para expansão:** os atributos da folha (arquivo relativo a
  `assets/kenney/`, `name`, `tilewidth` e `tileheight` 18, `margin` e `spacing` 0,
  `columns`, `tilecount`) ficam numa tabela única em `src/domain/tiles.ts`, junto da
  tabela de tiles dos temas. O build lê largura e altura do PNG copiado e falha se o
  arquivo não existir em `assets/kenney/` ou se as medidas não forem `columns × 18` por
  `ceil(tilecount / columns) × 18`.
- O segundo tileset embutido tem os mesmos campos do primeiro ("Saída do build"), com
  `image` relativo à pasta de saída
  (`../../assets/kenney/<pasta do pack>/Tilemap/<arquivo>_packed.png`); a serialização
  canônica e o `contentHash` seguem as regras acima.
- Fase de tema sem expansão sai byte a byte igual a antes desta adição.

## Casos-limite
- `.tmj` com GID 181 em `terrain` → build falha com arquivo, camada, coluna e linha.
- GID com bit de espelhar ligado → build falha.
- `data` com 1499 itens num mapa 100×15 → build falha.
- Spawn com `type: "coin "` ou `"Coin"` → build falha (tipo desconhecido).
- Fase manual sem `flag`, ou com dois `start` → build falha.
- `minTier: 11`, ou `minTier` num `start` → build falha.
- Ponto em `x: 1800` num mapa de 100 tiles (largura 1800 px) → fora do mapa, falha.
- O mesmo `.tmj` reformatado (outra indentação e ordem de chaves, como o Tiled salva)
  → mesma saída byte a byte e mesmo `contentHash`.
- `source` do tileset apontando para `tileset-characters.tsx` → build falha.
- `walker` com a célula de baixo vazia ou com espinho, ou `flyer` dentro de terreno →
  build falha com arquivo, camada, coluna e linha. `walker` sobre chão → aceito.
- `spiky` com a célula de baixo vazia, ou `flyer-v` dentro de terreno → build falha;
  `secret` com `minTier: 3` → aceito.
- `flyer-v` com chão na linha 13 (alcance de 3 células): spawn na linha 5 (trilho até a 8) →
  build falha; na 7 (até a 10) → falha; na 8 (até a 11) → aceito; na 11 (até a 12, para antes
  do chão) → aceito. Na zona da faixa alta, com o chão da faixa na linha 6: trilho até a 4 →
  aceito; até a 3 → falha. Sobre um vão até o fundo → falha.
- Voador com trilho de 6 tiles passando 2 linhas acima de um vão de 3 → build falha.
- O mesmo voador 6 linhas acima dos pés das bordas → aceito.
- Voador sobre um poço de espinhos sem chão → build falha (espinho não é chão).
- Andador no chão, logo depois da borda de pouso → aceito (fora do arco; o pouso pode ser
  perigoso, o salto não).
- Voador da principal 2 linhas acima de um buraco de 3 sobre o túnel → build falha (arco da
  principal); sem a conferência por rota, passaria.
- Voador com spawn na zona, 2 linhas acima de um vão de 3 da faixa alta com a principal
  inteira embaixo → build falha (arco da zona).
- Andador da principal sob a faixa alta, longe de vão da principal → aceito.
- Fase 21 (fazenda) → dois tilesets, o segundo com `firstgid`
  181 e a folha da fazenda; fase 31 (deserto) → só o base, arquivo igual ao de antes.
- Fase 21 com GID 293 (181 + 112) → build falha; trecho com GID 181 → falha
  como hoje (fora do base).
- Folha da expansão com 289 px de largura em vez de 288, ou ausente em
  `assets/kenney/` → build falha nomeando o arquivo.
- Lava nas linhas 13 e 14 de uma coluna sem sólido → poço aceito, e a coluna continua vão
  no arco; lava só na 14, poça de 2 linhas ou lava no ar → build falha com a coluna e a
  linha.
- Poço de 3 com `fireball` no meio e chão de espera dos dois lados (ADR 0017) → aceito no
  arco; a mesma bola sem chão de espera → build falha com o arquivo e a coluna; voador no
  arco desse poço → build falha.
- *Revisão 1h4b2:* travessia com mola em (10, 11) e pouso em (13, 6): andador com
  trilho que chega à coluna 13 na linha 6 → build falha; voador na coluna 11, linha 4 → falha
  (folga da mola); andador no topo do paredão separado do pouso por um bloco, trilho da
  coluna 15 em diante → aceito.
- `fireball` com uma célula sólida 5 linhas acima da superfície, ou sobre uma poça → build
  falha.

## Descartado
- **Dono desenhando no Tiled:** decisão do usuário.
- **Fonte em outro formato (texto ASCII, script de desenho) convertida para `.tmj`:**
  duas fontes para a mesma fase; o `.tmj` deixaria de ser editável no Tiled sem
  divergir da outra.
- **Tileset embutido no `.tmj` de origem:** o ADR 0013 pede o externo; embutir repete a
  folha em cada trecho.
- **Tiles de objeto (`gid` no objeto) nos spawns:** exigiriam o tileset de personagens
  no mapa; ponto com `type` basta e o jogo escolhe o sprite.
- **Abrir no Tiled como teste automático:** o CI não tem o Tiled; o schema do
  subconjunto e a prévia em PNG cobrem.
