# 0013. Fases: gerador, curva e validador (substitui o 0005)

- Status: Aceito
- Data: 2026-11-20
- Correção: 2026-11-20, o pulo confere as linhas `r − folga` até `r − 1` em todas as
  colunas (antes ia até `min(r, r') − 1` e deixava atravessar um teto ao subir); sem
  mudar números.
- Revisão: 2026-11-20, caminhos alternativos (tag `alt`, rota alta) e o sorteio do item
  secreto do ADR 0014 no fim da ordem do sorteio.
- Esclarecimento: 2026-11-21 (plano 1g3), quando sobe o `generatorVersion`.
- Revisão: 2026-11-23 (plano 1h), a rota alta por trecho (tag `alt`) é substituída pelas
  rotas contínuas do ADR 0016: muda a ordem do sorteio, e o validador ganha os testes por
  rota. A tag `alt` sai no 1h; o resto entra no 1h2.
- Revisão: 2026-11-23 (plano 1h, depois do teste do dono nas fases 2, 10 e 31: a fase 10
  levou 17 s, com um inimigo só), números da curva, suposição a conferir à mão no 1h4:
  - trechos do meio: era `3 + floor((n − 1) / 15)` (3 na fase 10, 9 na 100), passa a
    `8 + floor((n − 1) / 12)` (8 na fase 10, 16 na 100);
  - densidade de inimigos: era `0,3 + 0,6 × (n − 1) / 99` (0,36 na fase 10), passa a
    `0,5 + 0,4 × (n − 1) / 99` (0,54 na fase 10, 0,9 na 100);
  - novo: trecho do meio de dificuldade 1 ou 2 tem pelo menos 2 andadores e um obstáculo
    que pede pulo (vão ou espinho); antes não havia mínimo (5 dos 6 de dificuldade 1 tinham
    1 andador).
  - novo: corações. Antes ficavam ativos todos os dos trechos, e nenhum trecho tinha
    (só a fase 1 manual); agora todo trecho do meio tem exatamente um spawn `heart`, e o
    gerador ativa `1 + floor((tier − 1) / 3)` deles (1 nos tiers 1 a 3, 4 no 10), longe do
    início. Novo passo na ordem do sorteio.
  Janela, pesos e ausência de alívio não mudam. Muda a saída: `generatorVersion` vai a 3.
- Revisão: 2026-11-25 (plano 1h4, item 1h4a, depois da rodada de diagnóstico do dono: a
  principal sob a rota e o túnel ficaram com nota 1 a 2, quase vazios, e 2, 10 e 31 fáceis
  demais):
  - janela: era `[max(1, tier − 2), tier]`, passa a ir até `min(10, tier + 1)`, com peso 1
    para `tier + 1`;
  - densidade: era `0,5 + 0,4 × (n − 1) / 99`, passa a `0,8 + 0,2 × (n − 1) / 99` (o fps da
    fase 100 foi medido: 120);
  - novo: reta máxima de 10 colunas sem desafio por trecho;
  - novo: molas nas fases geradas (pilar e frequência);
  - novo: pulo sob teto no validador.
  Muda a saída: `generatorVersion` vai a 5 (o 1h2 já subiu para 4).
- Revisão: 2026-11-25 (1h4a, depois da medida): números do pulo sob teto; a folga 2 do túnel
  não ganha o movimento, e entra o plano B (ADR 0017, "Passagem com espera").
- Revisão: 2026-11-25 (plano `docs/plans/1h4b-lava-e-bola-de-fogo.md`, aprovado pelo dono):
  lava no modelo do validador, na reta máxima e nas dificuldades mínimas; a bola de fogo
  (ADR 0017) na reta máxima. O `generatorVersion` não muda (só dados novos).
- Revisão: 2026-11-25 (plano 1h4, item 1h4b2, aceita pelo dono; pedido dele depois de jogar
  a fase 34: "essa mola não tem utilidade"). A mola passa a ser caminho: travessia com mola
  (vão de 2 com paredão de 5 ou 6 linhas) nos trechos e o movimento de lançamento no
  validador, com os números medidos por `springLaunch()`. Com a física de hoje a mola não atravessa um vão plano maior que o do pulo
  comum (ver "Descartado"); o que só ela vence é a altura. O `generatorVersion` não muda (o
  validador não altera a saída; os trechos são dados).
- Revisão: 2026-11-25 (plano `docs/plans/1h4c-rotas-variadas.md`, aprovado pelo dono; ele viu
  as fases 10 e 19 quase iguais e pediu que a estrutura de uma fase não se repita em outra):
  - ordem do sorteio com o comprimento da rota (ADR 0016) e a chegada sem rota;
  - novo: as fases geradas são planejadas em ordem, com o histórico das anteriores;
  - novo: não repetição (no máximo 2 vezes o mesmo trecho por fase; nenhuma sequência de 3
    trechos do meio repetida; começo diferente no bloco).
  A regra dos 2 primeiros trechos totalmente distintos no bloco entra no 1h4d, com o conteúdo
  que ela pede. Muda a saída: `generatorVersion` vai a 6.
- Revisão: 2026-11-25 (item 1h4d, plano `docs/plans/1h4d-conteudo.md`; pedido do dono aprovado
  no plano `docs/plans/1h4c-rotas-variadas.md`): a **R3 completa** substitui a R3' (nenhum
  trecho das posições 1 e 2 de uma fase aparece nas posições 1 e 2 de outra fase do mesmo
  bloco); a conta da biblioteca curta passa de 9 e 10 para 18 e 20. Muda a saída:
  `generatorVersion` vai a 7.

## Contexto
O ADR 0005 decidiu gerar as 100 fases no build a partir de trechos do Tiled, com semente
fixa, curva por grupos de 10 e um validador de alcance. Ao planejar o gerador (plano 1g)
apareceram lacunas que mudam a saída e que os trechos do 1h precisam respeitar: hash da
semente, pesos do sorteio, trechos de início e de chegada, nova tentativa, arredondamento
da densidade, bordas na junção, o modelo exato do validador e as propriedades da fase
gerada. Apareceram também duas contradições: "a primeira fase do bloco seguinte alivia"
não sai de nenhum número do ADR (a janela sobe com o tier e o peso maior é o do tier), e
"não repetir o trecho seguido" faz falhar toda janela com um só trecho (inclusive o caso
"o tier 10 sorteia 8" com um trecho só de dificuldade 8). Como já há código, o 0005 não é
editado: este ADR o substitui por inteiro. O que não está marcado como novo repete o 0005.

## Decisão

### Gerar no build, versionar a saída
- As 100 fases são geradas por `pnpm levels:build` (script Node que roda o `src/domain`)
  e gravadas em `levels/generated/NNN.json` (001 a 100), **versionadas no git**. O jogo
  só lê esses arquivos (ADR 0004).
- `pnpm levels:check` (no CI) gera de novo em memória e falha se o resultado diferir dos
  arquivos versionados (arquivo diferente, faltando ou sobrando), ou se alguma fase falhar
  no validador. Mudança de trecho, de curva ou do gerador aparece no diff das fases.
- Cada fase é carregada sob demanda (import dinâmico com hash no nome pelo Vite): a
  página inicial não baixa as 100.

### Formato
- **Trecho** (`levels/chunks/<nome>.tmj`, JSON do Tiled, tileset externo
  `assets/kenney/Tiled/tileset-tiles.tsx`; subconjunto e conferência no ADR 0012): camada
  `terrain` (colide), `decor` (não colide), `spawns` (pontos de inimigo, moeda, coração,
  mola, com `minTier` opcional). Propriedades do mapa: `difficulty` (1 a 10), `entryRow` e
  `exitRow` (linha do chão na primeira e na última coluna), `tags` (opcional). Altura 15,
  largura de 16 a 48 tiles. *Novo:* nome do arquivo só com `[a-z0-9-]`, terminado em
  `.tmj` (o nome entra na lista de trechos da fase); outro nome falha o build.
- **Tags** (*novo*): `start` marca trecho de início (tem o `start`), `finish` trecho de
  chegada (tem o `flag`); trecho com as duas falha o build. Trecho sem nenhuma das duas é
  trecho do meio.
- **Fase gerada:** JSON no formato Tiled com tileset embutido (ADR 0012, "Saída do
  build"), com as propriedades, em ordem de nome: `chunks` (string, nomes dos trechos em
  ordem, separados por vírgula), `contentHash`, `generatorVersion` (int), `levelNumber`,
  `seed` (int), `targetTimeSeconds` (ADR 0014), `tier`. `contentHash` = 16 primeiros
  caracteres hex do SHA-256 da serialização canônica sem o próprio `contentHash`. O save
  grava esse valor em cada recorde (ADR 0007).
- *Novo:* na fase gerada, os spawns desligados não são gravados; os ativos levam `x`
  somado ao deslocamento do trecho, ids de 1 a N na ordem dos trechos (e, dentro do
  trecho, na ordem do id de origem), sem `minTier`.
- **Fase manual** (`levels/manual/NNN.tmj`): substitui a gerada daquele número, passa pelo
  mesmo build e pelo validador. No MVP só a fase 1 (tutorial) é manual.

### Gerador
- **Semente** (*novo no detalhe*): `seed(n)` = FNV-1a de 32 bits do texto ASCII
  `` `${SEED_BASE}:${n}` ``, com `SEED_BASE = "jorge"`. **PRNG:** mulberry32 sobre essa
  semente, valores em [0, 1). Nada de `Math.random` (ADR 0004).
- **Ordem do sorteio** (*novo*): uma sequência por fase, consumida nesta ordem: trecho de
  início, tipo da rota alternativa, comprimento da rota (*revisão 1h4c*) e posição do trecho
  de entrada (ADR 0016), trechos do meio um a um, trecho de chegada (entre os `finish` do tipo
  se a rota vai até a bandeira, entre os `finish` sem rota se não; ADR 0016), escolha dos
  inimigos ativos, escolha dos corações ativos e, por fim, a do item secreto (ADR 0014). Cada
  sorteio de trecho consome um valor, mesmo com um candidato só. Os candidatos ficam em
  ordem de nome do arquivo.
- **Curva:** `tier(n) = ceil(n / 10)` (1 a 10).
  - Trechos do meio com `difficulty` em `[max(1, tier − 2), min(10, tier + 1)]`
    (*revisão 1h4*). Peso 3 para `difficulty = tier`, 2 para `tier − 1`, 1 para `tier − 2` e
    1 para `tier + 1`; sorteio pela soma acumulada dos pesos dos candidatos. Espiar um tier
    acima traz cada elemento um bloco antes, sem mudar as dificuldades mínimas (ADR 0017).
  - Número de trechos do meio: `8 + floor((n − 1) / 12)` (8 nas fases 2 a 12, 16 na fase
    100), mais o de início e o de chegada. Com a largura média dos trechos (cerca de 25
    tiles na dificuldade 1 e 42 na 8 a 10) e a corrida de cerca de 6 tiles/s
    (`physics.ts`), a fase 10 tem cerca de 230 tiles (perto de 40 s só correndo) e a 100
    cerca de 700. O `targetTimeSeconds` segue a largura (ADR 0014), sem mudança.
  - Densidade de inimigos: `0,8 + 0,2 × (n − 1) / 99` (*revisão 1h4*; 0,80 na fase 2, 0,90
    na 50, 1,0 na 100).
  - Trecho do meio de dificuldade 1 ou 2: pelo menos 2 spawns de andador e um obstáculo
    que pede pulo (vão ou espinho) na rota; conferido pelo teste da biblioteca.
  - **Reta máxima** (*revisão 1h4*): em todo trecho do meio, de rota e de chegada, nenhuma
    sequência de mais de 10 colunas seguidas sem desafio, contada separadamente na principal
    (fora da zona) e na zona da rota (ADR 0016). Coluna com desafio: vão, espinho (fixo ou
    que se mexe, ADR 0017), lava (poço ou poça, *revisão 1h4b*), bola de fogo (ADR 0017),
    plataforma (`mover` ou `faller`), degrau de 2 linhas ou mais (para
    cima ou para baixo, entre a coluna e a seguinte), ou célula do trilho de um inimigo do
    trecho (conta mesmo que a densidade o desligue: a conta é do trecho, determinística).
    O trecho de início fica isento. Por quê 10: cerca de 1,6 s correndo (`physics.ts`).
    Conferido pelo teste da biblioteca, com o arquivo, a rota e a primeira coluna da reta.
  - **Molas** (*revisão 1h4b2*; substitui o pilar com moedas do 1h4): todo `spring`
    de trecho do meio é uma **travessia com mola**, conferida pelo teste da biblioteca, com o
    arquivo e a coluna:
    - trecho do meio sem rota (sem `routeKind`, ADR 0016); a mola sem `minTier`;
    - a mola na célula dos pés `(c, r)`, sobre terreno sólido (nem plataforma do ADR 0017, nem
      espinho, nem lava), na borda de um vão (ADR 0012) que começa em `c + 1` (ou em `c − 1`,
      espelhado); o vão pode ser poço sem fundo ou de lava, sem bola de fogo;
    - do lado oposto ao vão, as 2 colunas antes da mola são posições em pé na linha `r`, sem
      espinho, lava nem mola: o jogador chega andando e é lançado no ponto medido (abaixo);
    - do outro lado, o pouso `(c', r')` em pé com subida `k = r − r'` de
      `floor(jumpReach().heightTiles) + 1` (5; o pulo real sobe 4,48) até a subida da mola do
      validador (6), e `3 ≤ |c' − c| ≤ colunasMola(k)` (vão de pelo menos 2 colunas). Subida
      `k` com `colunasMola(k) < 3` não dá travessia;
    - o trecho passa no validador com o lançamento da mola e não passa sem ele.
    Pelo menos 25 das 99 fases geradas têm uma mola ativa (conferido sobre as fases geradas).
    A fase 1 (manual) fica como está, com a mola opcional dela.
  - Andador liberado desde o tier 1, voador desde o 3 (espinhoso e voador vertical:
    ADR 0014).
  - *Revisão 1h4b:* lava (ADR 0012) só em trecho de dificuldade 3 ou mais; bola de fogo
    (ADR 0017) só de 5 ou mais. Sem `minTier`; conferido pelo teste da biblioteca, com o
    arquivo.
  - *Muda o 0005:* dentro do bloco a dificuldade sobe pela densidade (contínua) e pelo
    número de trechos; não há alívio no começo do bloco seguinte. O ajuste fino da curva
    é do item 1h, pelo teste à mão, e muda este ADR.
- **Início e chegada** (*novo*): sorteados com peso igual entre os trechos da tag, sem
  janela de dificuldade; a chegada precisa encaixar no último trecho do meio.
- **Encaixe:** trecho seguinte só se `entryRow ≥ exitRow anterior − 2` (sobe no máximo 2
  linhas, desce qualquer valor). Um mesmo trecho não aparece duas vezes seguidas.
  *Novo:* os candidatos de cada posição são os da janela que encaixam e não repetem o
  anterior; posição sem candidato recomeça a fase inteira, continuando a mesma sequência,
  até 20 vezes; esgotado, o build falha com a fase, o tier, a posição e o `exitRow`.
  Janela sem nenhum trecho (antes do encaixe) falha na hora, com a fase e o tier.
  Consequência: cada janela precisa de pelo menos 2 trechos do meio distintos.
- **Não repetição** (*revisão 1h4c*). "Trecho do meio" aqui inclui os de rota
  (`route-entry`, `route`, `route-exit`, ADR 0016); início e chegada ficam fora. Só fases
  geradas; a fase 1 (manual) fica fora do histórico e não muda.
  - **R1:** o mesmo trecho no máximo 2 vezes por fase.
  - **R2:** nenhuma sequência de 3 trechos do meio seguidos (na ordem) aparece duas vezes,
    nem entre duas fases geradas nem dentro da mesma fase.
  - **R3** (começo diferente no bloco de 10; *revisão 1h4d*, substitui a R3' do 1h4c):
    nenhum trecho das posições 1 e 2 do meio de uma fase gerada aparece na posição 1 nem na
    2 de outra fase gerada do mesmo bloco. Como a entrada da rota fica na posição 3 ou
    depois (ADR 0016), a regra pesa só nos trechos sem rota. Contém a R3' (1ª posição
    diferente e par diferente), que sai.
  - **Como o gerador garante:** o build planeja as fases geradas em ordem, de 2 a 100, numa
    passada só; o histórico (sequências de 3 já usadas e trechos das posições 1 e 2 das
    fases do bloco já planejadas) é dado puro passado de uma fase à seguinte e esvaziado,
    na parte da R3, no começo de cada bloco. Em cada posição, os candidatos são os do encaixe
    acima que também passam por R1, R2 e R3. Filtrar não muda quantos valores o sorteio
    consome. Posição sem candidato recomeça a fase como no encaixe (até 20 vezes, sorteando
    de novo tipo, comprimento e posição da rota). `levels:check` refaz a mesma passada.
    Consequência aceita: mudar o plano de uma fase pode mudar as seguintes.
  - **Biblioteca curta:** antes de sortear, para cada tier, se a janela não tem trechos sem
    rota que encaixam depois de um início em número igual a 2 × fases geradas do bloco (18
    no tier 1, 20 nos outros; *revisão 1h4d*, era 9 e 10), o build falha com o tier, a
    janela e quantos faltam, por exemplo `tier 1: the first two middle positions need 18
    distinct middle chunks with difficulty 1 to 2 that fit after a start chunk; found 11
    (7 missing)`. A conta é necessária, não suficiente (a 2ª posição encaixa na 1ª, não no
    início): o que faltar além dela aparece como tentativas esgotadas. Tentativas esgotadas
    por R1 a R3 falham com a fase, o tier, a posição, o tipo da rota, quantos candidatos
    cada regra tirou e a janela de dificuldade.
- **Bordas na junção** (*novo*): nas duas colunas de cada junção, os tiles das famílias de
  borda da tabela de `src/domain/tiles.ts` (grama do topo, terra, plataforma; a paleta está
  em `levels/README.md`) são trocados pela variante que a vizinhança na mesma linha pede:
  vazio dos dois lados → sozinho; só à esquerda → borda esquerda; só à direita → borda
  direita; nenhum → meio. Tile de fora das famílias fica como está.
- **Spawns** (*novo no detalhe*): spawn com `minTier` acima do tier fica desligado;
  voador antes do tier 3 também. Moedas e molas restantes ficam todas ativas.
- **Corações** (*novo*, revisão de 2026-11-23): todo trecho do meio tem exatamente um
  spawn `heart`; trecho de início ou de chegada não tem nenhum (fora disso, o build falha
  com o arquivo). Candidatos: os corações dos trechos do meio da posição 3 em diante (os
  2 primeiros ficam desligados), na ordem da fase. Ficam ativos `1 + floor((tier − 1) / 3)`,
  escolhidos por Fisher–Yates parcial com o PRNG, um por trecho. Com 8 trechos do meio ou
  mais sempre há candidatos bastantes. O efeito do coração é do ADR 0014.
  Dos inimigos restantes da fase (E), ficam ativos `round(densidade × E)` (meio para
  cima), escolhidos por Fisher–Yates parcial com o PRNG sobre a lista na ordem da fase.
- `generatorVersion` começa em 1 e sobe a cada mudança que altere a saída; o save não
  depende dela (usa o `contentHash`, ADR 0007).
  - "Mudança que altere a saída" é
    mudança no algoritmo do gerador ou do build. Mudança só em dados (um trecho, a
    tabela de tiles ou de folhas de um tema, ADR 0015) não sobe a versão: só mudam as
    fases que usam o dado, com `contentHash` novo.

### Validador de alcançabilidade
- Toda fase (gerada ou manual) passa por um validador no `domain`; fase em que a bandeira
  não é alcançável do início falha o build, com a fase, os trechos e a coluna mais à
  direita alcançada. Fase gerada que falha não é sorteada de novo.
- **Limites** derivados de `physics.ts` (ADR 0004), abaixo do alcance real: subida
  `floor(jumpReach().heightTiles) − 1` = 3 linhas; vão `floor(jumpReach().gapTiles) − 1` =
  3 tiles; *novo:* folga acima da cabeça `ceil(heightTiles + altura do corpo / 18) − 1` =
  5 linhas acima da linha dos pés.
- *Revisão 1h4b2:* **limites da mola**, de `springLaunch()` em `physics.ts`, que simula
  como `simulateJump`: lançamento por `springBounce(RUN_SPEED)` (sem corte, sem pulo no ar),
  correndo, a partir do ponto em que o corpo, chegando andando, toca a `springBox` (borda
  esquerda do corpo `PLAYER_BODY.width − 1` = 13 px antes da célula da mola; o pior caso, que
  dá menos alcance). Devolve `heightTiles` (a mesma subida de `springRise`) e
  `reachTiles[k]`, para `k` de 0 a `floor(heightTiles)`: quanto a borda direita do corpo
  passou da borda direita da célula da mola, em tiles, no passo em que os pés descem até `k`
  tiles acima do chão da mola. Limites: subida da mola `floor(heightTiles) − 1`; folga da mola
  `ceil(heightTiles + altura do corpo / 18) − 1` linhas acima da linha dos pés;
  `colunasMola(k) = floor(reachTiles[k])` (pouso em `c'` com `|c' − c| ≤ colunasMola(k)`, ou
  seja, até `colunasMola(k) − 1` colunas vazias, a mesma margem de `floor − 1` dos outros
  limites). *Medido no 1h4b2:* `heightTiles` 7,27, subida 6, folga 8; `reachTiles` 5,47,
  5,17, 4,86, 4,56, 4,25, 3,84, 3,44 e 2,72 para `k` = 0 a 7; `colunasMola` 5, 5, 4, 4, 4, 3
  e 3 para `k` = 0 a 6.
- **Modelo** (*novo*): célula sólida = tile que não é espinho; espinho não é chão nem
  passagem; esquerda, direita e cima do mapa são parede (como os limites do mundo); abaixo
  do mapa é queda. Posição em pé `(c, r)`: `(c, r)` e `(c, r − 1)` livres (nem sólidas
  nem espinho) e `(c, r + 1)` sólida. *Revisão 1h4b:* lava (ADR 0012) é como espinho: não é
  sólida, nem chão, nem passagem, e a queda que termina nela não dá posição; a poça entra na
  fila de espinhos (no máximo 3 seguidos, pelo vão), e a poça no piso do túnel fica reprovada
  como o espinho fixo. Movimentos a partir de `(c, r)`:
  - andar para `(c ± 1, r)` em pé;
  - sair da borda: `(c ± 1, r)` e `(c ± 1, r − 1)` livres sem chão → cai reto na coluna
    até a primeira posição em pé; espinho no caminho ou fim do mapa → nada;
  - pular para `(c', r')` em pé com `|c' − c| ≤ vão + 1` e `r − r' ≤ subida` (descer,
    qualquer valor), se estão livres as células das colunas de `c` a `c'`, das linhas
    `r − folga` até `r − 1`, e as da coluna `c'` da linha `r − folga` até `r'`;
  - *revisão 1h4:* **pulo sob teto**, onde o pulo comum não cabe: para `(c', r)` na mesma
    linha, se para uma folga `f` de 2 a 4 linhas estão livres as linhas `r − f` até `r − 1`
    de todas as colunas de `c` a `c'`, a linha `r − f − 1` de alguma delas é sólida, e entre
    `c` e `c'` a linha `r` tem no máximo 1 tile de espinho, com chão em pé (sem espinho) na
    coluna logo antes e logo depois dele. `|c' − c|` vai até `alcanceSobTeto(f)`:
    `floor` do vão medido por uma função de `physics.ts` que simula o pulo com teto a `f`
    linhas acima dos pés (como `jumpReach`), menos 1, como os outros limites. Se a medida não
    passar de 1 tile de espinho com chão dos dois lados, a folga `f` não ganha o movimento.
    *Medido no 1h4a* (`ceilingJumpGap`, corpo de 20 px): 2,24 tiles com `f` = 2, 2,95 com 3
    e 3,87 com 4; alcance 1, 1 e 2. Só a folga 4 (sob a faixa alta) ganha o pulo sob teto.
    No túnel (`f` = 2) vale o plano B: o `spike-timed` no piso pela passagem com espera (ADR
    0017); o espinho fixo no piso do túnel continua reprovado.
  - *revisão 1h4b2:* **lançamento da mola**, só de `(c, r)` com um `spring` ativo
    na célula dos pés: para `(c', r')` em pé com `1 ≤ |c' − c| ≤ colunasMola(max(0, r − r'))`
    e `r − r' ≤` subida da mola (descer, qualquer valor), se estão livres as células das
    colunas de `c` a `c'` das linhas `r − folga da mola` até `r − 1`, e as da coluna `c'` da
    linha `r − folga da mola` até `r'`. Os outros movimentos da célula da mola continuam.
    Entram só as molas ativas da fase (na de trecho, todas); vale em todo uso do grafo de
    movimentos, inclusive nos testes por rota do ADR 0016.
- Início: da célula do `start`, cai reto até a primeira posição em pé. Bandeira alcançada:
  posição em pé na coluna do `flag`, na linha dele ou uma acima.
- Inimigos ignorados (podem ser pisados ou evitados). Molas: só pelo lançamento acima
  (*revisão 1h4b2*; antes, ignoradas).
- Fase gerada passa também pelos testes por rota do ADR 0016; plataformas e espinho
  periódico seguem o modelo do ADR 0017.

### Rotas alternativas
Rotas alternativas contínuas (tipos, zona, trechos, sorteio, composição e testes por
rota): ADR 0016. A tag `alt` (rota alta dentro de um trecho) não existe mais: tag fora de
`start`, `finish` e as do ADR 0016 faz o build falhar.

## Casos-limite
- Rodar `levels:build` duas vezes → arquivos idênticos byte a byte, mesmos `contentHash`.
- Trocar um tile (ou um spawn) de um trecho → só mudam as fases cujo `chunks` o contém.
- Fase 1 → tutorial manual; fase 10 → tier 1, 8 trechos do meio; fase 12 → 8; fase 13
  → 9; fase 11 → tier 2; fase 100 → tier 10, 16 trechos do meio, densidade 0,9.
- Tier 1 → janela {1, 2}, pesos 3 e 1; tier 9 → {7, 8, 9, 10}, pesos 1, 2, 3, 1; tier 10 →
  {8, 9, 10}, pesos 1, 2, 3.
- Fase 10 com 16 andadores elegíveis (densidade 0,818…) → 13 ativos.
- Vão de 4 tiles entre dois chãos na mesma altura → rejeita; vão de 3 → aceita.
- Degrau de 3 para cima → aceita; de 4 → rejeita. Degrau de 3 com vão de 3 → aceita.
- Chão na linha 12 (pés na 11), vão de 3 com teto sólido na linha 6 → rejeita; teto na
  linha 5 → aceita.
- Laje sólida duas linhas acima dos pés, sem outra saída → o pulo não a atravessa; rejeita.
- Um espinho no chão entre dois trechos de chão → aceita (pulo por cima); 4 espinhos
  seguidos sem chão livre → rejeita; 3 → aceita.
- *Revisão 1h4b:* 1 poça de lava entre chãos → aceita; 2 poças e 2 espinhos seguidos →
  rejeita; 2 e 1 → aceita. Poça no piso do túnel → os testes por rota falham. Lava num
  trecho de dificuldade 2, ou bola de fogo num de 4 → o teste da biblioteca falha. Coluna
  com lava conta como desafio na reta máxima.
- Bandeira numa plataforma alcançável só pela mola → aceita se o lançamento a alcança
  (*revisão 1h4b2*; antes, rejeita); sem o spawn `spring` → rejeita.
- *Revisão 1h4b2, com os números medidos:* chão na
  linha 12, mola em (10, 11), colunas 11 e 12 vazias até o fundo, paredão na coluna 13 com
  topo sólido na linha 7 (pés na 6, `k` = 5), linhas 3 a 10 livres nas colunas 10 a 12 →
  aceita; sem a mola → rejeita; a mesma mola com `minTier` acima do tier (desligada) → o
  build falha. Paredão na 14 (vão de 3) → rejeita. Topo na linha 6 (`k` = 6) na coluna 13 →
  aceita; na linha 5 (`k` = 7) → rejeita. Bloco sólido na linha 3 da coluna 11 → rejeita
  (folga 8); na linha 2 → aceita. Na mesma linha, pouso na coluna 15 (4 vazias) → aceita; na
  16 (5 vazias) → rejeita. Lava no fundo do vão em vez de poço sem fundo → o mesmo resultado.
- *Revisão 1h4b2, teste da biblioteca:* pouso 4 linhas acima da mola → falha (o
  pulo comum sobe 4,48); só 1 coluna em pé antes da mola, ou espinho nela → falha; mola sobre
  `mover` ou `faller`, ou não na borda do vão → falha; mola com `minTier`, ou em trecho de
  rota → falha; trecho que passa no validador sem o lançamento → falha; bola de fogo no poço
  da travessia → falha.
- `start` sobre um vão aberto até o fundo → rejeita.
- Biblioteca sem trecho de dificuldade 9 ou 10 e com dois de 8 → o tier 10 sorteia só os
  de 8, alternando; com um só de 8 → o build falha no segundo trecho do meio, com a fase,
  o tier e a posição; sem nenhum trecho de 8 a 10 → falha com a fase e o tier.
- `exitRow` 12 seguido de `entryRow` 9 → recusado; `entryRow` 10 ou 14 → aceito.
- Trecho com as tags `start` e `finish` → build falha. Biblioteca sem trecho `finish` →
  build falha na fase 2.
- Fase 2 com 5 andadores elegíveis (densidade 0,802…) → 4 ativos; fase 100 com 10 (1,0) → 10.
- Reta de 10 colunas sem desafio na principal → aceita; de 11 → o teste da biblioteca falha
  com o arquivo e a coluna; de 11 na zona do túnel → falha; trecho de início com 15 → aceita.
  Degrau de 1 linha não interrompe a reta; de 2 interrompe.
- 24 fases com mola → falha; 25 → passa. (Os casos do pilar de mola saem com a revisão
  1h4b2.)
- Pulo sob teto, pés na linha 12 e teto sólido na 9 (`f` = 2), 1 espinho fixo com chão dos
  dois lados → rejeita (`alcanceSobTeto(2)` = 1); com `f` = 3 → rejeita (1). Sob a faixa
  alta (`f` = 4), 1 espinho com chão dos dois lados → aceita (2); 2 espinhos seguidos →
  rejeita; espinho na linha `r − 1` → rejeita (a cabeça passa por ele). `spike-timed` no
  piso do túnel: ADR 0017, "Passagem com espera".
- Trecho do meio de dificuldade 1 com 1 andador, ou sem vão nem espinho → o teste da
  biblioteca falha com o arquivo.
- Fase 10 (tier 1, 8 trechos do meio) → 1 coração ativo, entre os trechos 3 a 8; fase 31
  (tier 4) → 2; fase 100 → 4, em trechos distintos. Nenhum coração nos 2 primeiros trechos
  do meio.
- Trecho do meio sem `heart`, ou com 2 → build falha com o arquivo; `heart` no trecho de
  início → build falha.
- Voador na fase 20 (tier 2) → desligado; na 21 → elegível. Moeda com `minTier` 4 na
  fase 30 → desligada; na 31 → ativa.
- Fase manual `levels/manual/007.tmj` com bandeira inalcançável → build falha.
- Arquivo de fase gerada editado à mão (um byte) → `levels:check` falha nomeando o arquivo.
- Trecho com a tag `alt` (ou `Alt`) → build falha (tag desconhecida).
- *Revisão 1h4c, não repetição:*
  - posição 7 em que o único candidato é `high-1c` e ele já apareceu 2 vezes na fase → sai
    dos candidatos; sem outro, nova tentativa;
  - a fase 10 usou `high-2 high-1c high-1b`; na fase 19, depois de `high-2 high-1c`, o
    `high-1b` sai dos candidatos; o mesmo vale para a repetição dentro da fase;
  - *Revisão 1h4d (R3):* a fase 12 tem `meadow` na posição 2 → nenhuma outra fase de 11 a
    20 o tem na posição 1 nem na 2; a fase 21 pode; `meadow` na posição 5 da fase 14 →
    aceito (R3 só olha as posições 1 e 2; R1 e R2 continuam valendo);
  - *Revisão 1h4d:* janela do tier 1 com 11 trechos sem rota que encaixam depois do início
    → o build falha com "18 ... found 11 (7 missing)"; janela do tier 10 com 20 → passa a
    conta;
  - 20 tentativas esgotadas → erro com a fase, a posição e a contagem por regra;
  - fase 1 → fora do histórico, `contentHash` `75fcce77239d9109`.

## Descartado
- **Gerar em tempo de execução com semente fixa:** a fase muda sem aparecer no diff; o
  bundle leva o gerador e os trechos; não dá para revisar nem abrir a fase no Tiled.
- **100 fases feitas à mão:** custo fora do MVP; fica o mecanismo de fase manual.
- **Geração procedural sem trechos:** difícil garantir fases bonitas e justas.
- **Bot que joga a fase como validador:** caro e frágil; o validador conservador e o
  teste à mão em fases de amostra bastam no MVP.
- **Rampa de pesos dentro do bloco (alívio no começo):** para aliviar, o tier teria de
  perder o peso maior no começo do bloco, contra a regra da janela; o 1h decide pelo
  teste à mão se precisa.
- **Permitir o mesmo trecho seguido quando a janela só tem um:** fase repetida é o que a
  hipótese do MVP quer evitar; melhor exigir 2 por janela.
- **Sortear de novo a fase que falha no validador:** esconderia um trecho ruim.
- **Fase que repete trecho rejeitada inteira e sorteada com semente derivada** (revisão
  1h4c): gasta tentativas, muda o sentido da propriedade `seed` e o erro não diz o que falta;
  o filtro de candidatos com histórico, no padrão do encaixe, resolve.
- **Mola ignorada pelo validador, só como atalho a um pilar com moedas** (revisão 1h4):
  na fase 34 o dono passou de um chão ao outro sem ela; a mola sem utilidade. Substituída
  pela travessia com mola (revisão 1h4b2).
- **Vão plano que só a mola atravessa** (o pedido literal do dono): a mola lança 13 px antes
  da célula dela, e o corpo vai até cerca de 6,47 tiles da borda esquerda da célula (5
  colunas vazias se a mola estiver na borda); o pulo comum, saindo da beira do chão, cobre
  4,99 tiles mais a largura do corpo (5 colunas vazias, 6 com o coyote). Na mesma altura a
  mola não vence o pulo; só a subida (7,27 contra 4,48) a separa.
- **Impulso horizontal da mola** (mais `vx` no ar depois de lançar, para o vão plano longo):
  muda a física da mola (ADR 0014, "Mola: pulo alto"), o pouso de toda mola e o E2E da fase
  1; só se o dono preferir o vão plano à travessia com paredão.
- **Rota alta dentro de um trecho** (tag `alt`, revisão de 2026-11-20): curta, sempre
  igual, e o validador aceitava a rota baixa bloqueada; substituída pelo ADR 0016.
