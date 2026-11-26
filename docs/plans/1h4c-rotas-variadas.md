# Rotas variadas e fases que não se repetem

- Item do roadmap: 1h4c (plano-mãe: `docs/plans/1h4-ajuste-da-curva.md`, decisão 11 e
  tarefas 7 e 8)
- Status: Aprovado (2026-11-25). O dono aprovou as suposições recomendadas, com R3' já no
  1h4c e R3 completa no 1h4d. Revisões escritas nos ADRs 0013, 0016 e 0012 (aceitas).
  Implementado no 1h4c; o **1h4d está em andamento** (2026-11-25): a R3 completa foi escrita
  no ADR 0013 (revisão 1h4d, aceita) e a folga da tabela "Trechos necessários" está
  especificada em `docs/plans/1h4d-conteudo.md`.

## Por que este plano

A decisão 11 do plano-mãe (rota com saída, posição e comprimento sorteados) foi aprovada pelo
dono, com a rota podendo voltar à principal. Depois disso o dono viu as fases 10 e 19 quase
iguais e pediu (aprovado, "ok"): **a estrutura de uma fase não pode se repetir em outra**.

Diagnóstico da sessão principal sobre o gerador atual (`generatorVersion` 5):

- a entrada da rota cai quase sempre na 1ª ou 2ª posição do meio (`1 + floor(v × ceil(m/2))`,
  ADR 0016) e a rota vai sempre até a bandeira: cerca de 6 de 8 trechos são de rota;
- nas fases 2 a 20 a rota alta sorteia só entre `high-1a`, `high-1b`, `high-1c` e `high-2` (o
  túnel entre `tunnel-2a`, `-2b`, `-2c` e `tunnel-3`): o mesmo trecho 3 ou 4 vezes por fase e
  as mesmas sequências entre fases. Fase 10: `start-dip meadow canopy dip high-entry-1 high-1a
  high-2 high-1c high-1b finish-high`; fase 19: `start-dip canopy hop high-entry-1 high-2
  high-1c high-2 high-1c high-1b high-1c finish-high` (as duas têm `high-2 high-1c high-1b`);
  fase 13: `tunnel-2a tunnel-2b` quatro vezes.

As fases 10 e 19 são de blocos diferentes (tier 1 e 2). Quem as separa são a rota mais curta
(decisão 11) e as regras R1 e R2 abaixo (ADR 0013, proposta); a R3 vale dentro do bloco.

## Decisões pendentes

**Resolvidas (2026-11-25):** o dono aprovou as suposições abaixo, com a alternativa R3' no
1h4c e a R3 completa ligada no 1h4d (por revisão do ADR 0013 no começo dele). As regras estão
agora nos ADRs 0013, 0016 e 0012; o texto abaixo fica como registro do porquê.

1. **Regras de não repetição** (revisão do ADR 0013). *Suposição* (números para o dono
   aprovar):
   - **R1:** o mesmo trecho do meio no máximo **2 vezes** por fase (`route-entry`, `route` e
     `route-exit` contam; início e chegada aparecem uma vez só). Continua valendo "não duas
     vezes seguidas".
   - **R2:** nenhuma sequência de **3 trechos do meio seguidos** (na ordem) repetida entre duas
     fases geradas. *Suposição a mais:* nem duas vezes na mesma fase (custa nada: com R1 só
     aconteceria com os três trechos repetidos).
   - **R3:** os 2 primeiros trechos do meio de cada fase **diferentes dos 2 primeiros de todas
     as outras fases do mesmo bloco de 10** (leitura literal: nenhum trecho das posições 1 e 2
     de uma fase aparece nas posições 1 e 2 de outra fase do bloco). Como as posições 1 e 2
     ficam sempre fora da rota (decisão 2 abaixo), a regra pesa só nos trechos do meio sem rota.
   - R3 pede 18 trechos distintos na janela do tier 1 (fases 2 a 10) e 20 nos demais; hoje há
     11 no tier 1 e 14 a 20 nos outros (conta em "Trechos necessários"). Por isso:
     - *Suposição:* R1 e R2 entram no 1h4c; **R3 entra no 1h4d**, junto com o conteúdo, por
       revisão do ADR 0013 escrita no começo dele (os trechos são escritos uma vez só e a
       `main` não fica com o build quebrado).
     - *Alternativa mais barata (R3'):* a 1ª posição do meio diferente em todas as fases do
       bloco e o par (1ª, 2ª) também; cabe no conteúdo de hoje e entra já no 1h4c. Garante
       começos diferentes, mas a 2ª posição pode repetir no bloco.
   - Fase 1 (manual) fica fora das três: não é gerada e continua igual.

2. **Comprimento e posição da rota** (revisão do ADR 0016, detalhe da decisão 11).
   *Suposição:* com `m` trechos do meio, numerados de 1 a `m`:
   - comprimento `L = 2 + floor(v × 4)` (2 a 5, peso igual), contando `route-entry`, `route`s
     e `route-exit`;
   - entrada `p = 3 + floor(v × (m − L − 1))`, de 3 a `m − L + 1`: pelo menos 2 trechos sem
     rota antes;
   - se `p + L − 1 < m`, o último da rota é um `route-exit` e sobra pelo menos 1 trecho sem rota
     depois; a chegada é um `finish` **sem** rota;
   - se `p + L − 1 = m`, a rota vai até a bandeira: sem `route-exit`, os `L − 1` seguintes à
     entrada são `route` e a chegada é `finish` com `route`, como hoje;
   - `L = 2` com saída é `route-entry` e `route-exit` seguidos, sem `route` no meio.
   - A rota chega à bandeira em cerca de 1 fase em 3 com `m` = 8 (média de `1/(m − L − 1)`
     sobre `L`) e em menos de 1 em 10 com `m` = 16; nas outras volta à principal.

3. **Saída da rota** (revisão dos ADRs 0016 e 0012). *Suposição:*
   - `route-exit` com `routeKind`, borda esquerda com o perfil fixo do tipo (ADR 0016) e borda
     direita livre (`exitRow` da principal), um coração (trecho do meio).
   - **Ponto de saída:** grupo de colunas do `route-exit` com movimento da zona para a
     principal.
   - No `route-exit` a principal **pode** voltar à zona (ao contrário do `route`): a saída do
     túnel sobe para a principal, e quem está na principal ao lado sempre pode cair de volta.
     Essa volta não conta como ponto de entrada (o teste 3 conta só os do `route-entry`).
   - Testes por rota: o 2 passa a "de toda posição da zona alcançável, o ponto de saída (ou a
     bandeira) é alcançável sem sair da zona"; o 4 vale para as posições da principal entre o
     primeiro ponto de entrada e o ponto de saída; os testes 1, 3 e 5 não mudam. Recompensa e
     perigo contados da primeira coluna do primeiro ponto de entrada até a última coluna da
     zona (ou a da bandeira); a faixa (40 a 69, 25 ou mais) não muda.
   - Volta o **`finish` sem rota** (o `finish.tmj` saiu no 1h2): pelo menos 1 na biblioteca.

4. **Folga de conteúdo como meta, não regra.** *Suposição:* o ADR 0016 pede só o mínimo para o
   build passar (1 `route-exit` por tipo em cada janela, 1 `finish` sem rota); a folga da tabela
   abaixo é meta do 1h4d neste plano. Alternativa: subir a composição mínima no ADR (2
   `route-entry`, 5 `route`, 2 `route-exit` por janela e tipo); fica mais rígida para quem
   mexer na biblioteca depois.

## Objetivo

O dono joga fases em que a rota alternativa começa em lugares diferentes, tem comprimentos
diferentes e quase sempre volta à principal antes da bandeira; nenhuma fase repete o mesmo
trecho mais de 2 vezes nem a sequência de trechos de outra; com o 1h4d, as fases de um bloco
começam diferentes.

## Critérios de aceitação

- Dadas as fases 10 e 19 regeneradas, quando o dono as joga, então não reconhece a mesma
  sequência de trechos nas duas.
- Dada qualquer fase gerada, quando o dono anda por ela, então não passa pelo mesmo trecho mais
  de 2 vezes.
- Dadas três fases de blocos diferentes indicadas pelo `qa`, quando o dono as joga, então a rota
  alternativa começa depois de pelo menos 2 trechos sem rota, em lugares diferentes da fase, e
  volta à principal antes da bandeira em pelo menos uma.
- Dada uma fase com saída indicada pelo `qa`, quando o dono vai pela rota até a saída, então
  continua pela principal até a bandeira; quando cai da rota antes da saída, então continua por
  baixo ou volta andando à entrada.
- (1h4d, com R3) Dadas as fases de um bloco, quando o dono joga o começo de cada uma, então
  nenhuma começa pelos mesmos trechos que outra.
- Dadas as 100 fases regeneradas, quando o CI roda o `levels:check`, então passa, e a fase 1
  continua igual.

## Fora de escopo

- Medida de semelhança entre fases inteiras (proporção de trechos em comum entre duas fases de
  blocos diferentes), além de R1 a R3. *Copiado para "Para depois".*
- Não repetir trechos entre fases vizinhas (fase `n` e `n + 1`) além do que R2 já cobre.
- Duas rotas na mesma fase (já no "Para depois").
- Gerador que escolhe trechos para cumprir a frequência do ADR 0017, as molas ou a faixa do ADR
  0016: continua conferência sobre a saída, corrigida no conteúdo.
- O conteúdo novo além do mínimo (é do 1h4d).

## ADRs aplicáveis

0013, 0016, 0012, 0017, 0004, 0010.

## Como o gerador garante as regras (determinístico)

*Suposição:* **filtro de candidatos com o histórico das fases já planejadas**, o mesmo padrão
de hoje ("candidatos que encaixam e não repetem o anterior", ADR 0013).

- O build planeja as fases geradas **em ordem, de 2 a 100**, numa passada só. O histórico é
  dado puro, passado de uma fase para a seguinte: as triplas de trechos do meio já usadas
  (R2) e os trechos das posições 1 e 2 das fases do bloco já planejadas (R3).
- Em cada posição, os candidatos são os da janela e do tipo que encaixam, não repetem o
  anterior **e** passam por R1 (menos de 2 usos nesta fase), R2 (a tripla com as 2 posições
  anteriores não está no histórico nem nesta fase) e R3 (posições 1 e 2). O sorteio usa o
  mesmo PRNG da fase, um valor por posição, como hoje: filtrar não muda quantos valores são
  consumidos.
- Posição sem candidato recomeça a fase continuando a mesma sequência, até 20 vezes (ADR
  0013); a nova tentativa sorteia de novo tipo, comprimento e posição.
- Ordem do sorteio nova (ADR 0013): início, tipo da rota, **comprimento**, posição da entrada,
  trechos do meio um a um, chegada (`finish` do tipo se a rota vai até o fim, sem rota se não),
  inimigos, corações, item secreto.
- O validador e as conferências de hoje rodam depois, como hoje; fase que falha não é sorteada
  de novo.
- Fase 1: manual, fora do histórico; o `contentHash` dela (`75fcce77239d9109`) não muda.
- `levels:check` refaz a mesma passada e compara: continua determinístico. Consequência
  aceita: mudar a lista de uma fase pode mudar as seguintes (já acontece ao entrar um trecho
  novo na biblioteca, pela ordem de nome).
- **Biblioteca curta** (antes de sortear, por tier e tipo): o build falha dizendo o que falta,
  por exemplo `tier 1: the first two middle positions need 18 distinct middle chunks with
  difficulty 1 to 2 that fit after a start chunk; found 11 (7 missing)` ou `tier 3: the tunnel
  route needs 1 route-exit with difficulty 1 to 4; found 0 (1 missing)`. R2 não tem conta
  estática: se esgotar as 20 tentativas, o erro diz a fase, o tier, a posição, o tipo e quantos
  candidatos cada regra tirou (`5 candidates: 2 used twice in this level, 3 repeat a sequence
  of an earlier level`), com a janela de dificuldade onde faltam trechos.
- *Descartado:* rejeitar a fase inteira e tentar com uma semente derivada (`jorge:n:k`): gasta
  tentativas, muda o significado da propriedade `seed` e o erro não diz o que falta.

## Trechos necessários

Contagens de hoje pelo `levels/README.md`. Janela do tier `t` (ADR 0013): `t1` {1, 2}, `t2`
{1–3}, `t3` {1–4}, ..., `t9` {7–10}, `t10` {8–10}. O túnel começa no tier 2.

| Tipo | Hoje por dificuldade (1 a 10) | Mínimo no 1h4c | Folga (meta do 1h4d) |
|---|---|---|---|
| Meio sem rota | 6, 5, 5, 4, 6, 5, 4, 5, 5, 5 (50) | 0 (com R3 no 1h4d ou R3') | R3: +28 (dif. 1: 6, 2: 5, 3: 1, 4: 1, 5: 2, 6: 2, 7: 1, 8: 3, 9: 3, 10: 4); R3': +1 (dif. 1 ou 2) |
| `route-entry` alta | 1, 4, 7, 10 | 0 | +3 (dif. 2, 6, 9) |
| `route-entry` túnel | 2, 5, 8 | 0 | +3 (dif. 3, 7, 10) |
| `route` alta | 3, 1, 1, 2, 1, 2, 2, 1, 1, 2 (16) | 0 | +2 (dif. 2, 9) |
| `route` túnel | 3 na 2, 1 nas 3 a 10 (11) | 0 | +4 (dif. 3, 7, 9, 10) |
| `route-exit` alta | nenhum | 3 (dif. 2, 6, 10) | +3 (dif. 1, 4, 8) |
| `route-exit` túnel | nenhum | 3 (dif. 2, 6, 10) | +3 (dif. 3, 4, 8) |
| `finish` sem rota | nenhum | 1 (`entryRow` 12) | +1 |

Total: **7 trechos no 1h4c**; no 1h4d, 20 com R3' ou 47 com R3 (os 28 sem rota incluem os 14
sem os quais R3 nem passa: 7 de dificuldade 1 ou 2, 6 de 8 a 10, 1 de 4 a 7).

A conta:

- **`route-exit` mínimo:** cada dificuldade `d` está nas janelas dos tiers `d − 1` a `d + 2`;
  2, 6 e 10 cobrem os tiers 1–4, 5–8 e 9–10 (o túnel, 2–10, precisa de 3: uma dificuldade
  cobre no máximo 4 tiers). A folga dá 2 por janela.
- **R1:** a rota mais longa tem 4 `route` (L = 5 até a bandeira) e a parte sem rota no máximo
  `m − 2` = 14 trechos; bastam 2 `route` por janela e tipo (já é a composição do ADR 0016) e 7
  sem rota (a menor janela tem 11). Passa com o conteúdo de hoje.
- **R2:** a tripla que mais se repete é `(route-entry, route, route)` (aparece com L ≥ 4 ou com
  L = 3 até a bandeira, cerca de 56% das rotas). Combinações por janela: `e × r × (r − 1)`.
  Hoje, alta no tier 1: 1 × 4 × 3 = 12 para cerca de 8 usos (9 fases do tier 1 e parte do 2);
  túnel no tier 10: 1 × 3 × 2 = 6 para cerca de 3. Deve passar, apertado (muitas novas
  tentativas). Com a folga (`e` ≥ 2, `r` ≥ 5): ≥ 40 combinações por janela, 5 vezes os usos;
  e com 5 `route` a rota de 4 `route` sai sem repetir nenhum. Estimativa: a conta certa é a do
  build, que diz o que falta.
- **R3:** precisa de `2 × fases do bloco` trechos sem rota distintos na janela que encaixam
  depois do início (18 no tier 1, 20 nos outros; `tower`, com `entryRow` 9, não encaixa na
  posição 1). Hoje: 11, 16, 20, 20, 20, 19, 20, 18, 18, 14 → faltam 7, 4, 0, 0, 0, 1, 0, 2, 2,
  6. A folga pede 4 a mais por janela (22 no tier 1, 24 nos outros), para a última fase do
  bloco ter escolha; os +28 da tabela cumprem as 10 janelas. R3' pede 9 ou 10 (mais 3 de
  folga): só o tier 1 fica 1 abaixo.
- **Entradas:** a folga (2 por janela e tipo) soma 13 entradas; dá as 3 formas por tipo da
  decisão 11 do plano-mãe se as novas usarem as formas novas.

## Interação com o que já existe

- **Elementos que se mexem (ADR 0017):** a frequência (5 de 11–20 com `mover`, 7 de 21–30, 63
  de 70 em 31–100) continua conferida sobre a saída. A rota cai de ~6 para 3,5 trechos em
  média, então há mais trechos sem rota por fase; `tunnel-2a` a `-2c` e `high-2` (que levam a
  móvel às fases 11–20) aparecem menos e R1 os limita a 2. Se a de 11–20 cair abaixo de 5, o
  conteúdo corrige (uma móvel em outro trecho da janela do tier 2), não o gerador. No máximo 2
  tipos por trecho vale nos trechos novos.
- **Molas (ADR 0013, ≥ 25 de 99):** só em trecho sem rota; com mais trechos sem rota por fase,
  a contagem tende a subir. `route-exit` não leva travessia com mola.
- **Faixas do ADR 0016 (paga mais 40–69, menos perigo ≥ 25):** a zona fica mais curta e a conta
  passa a ir só até a saída; os dois lados encolhem juntos, mas o resultado não é previsível. O
  1h4c mede e, se sair da faixa, move moedas nos trechos de rota, como o 1h4a e o 1h4b fizeram.
- **Reta máxima (10 colunas):** vale no `route-exit` (principal e zona separadas) e no `finish`
  sem rota; o trecho de início continua isento.
- **Pulo sob teto e passagem com espera:** a principal sob a faixa no `route-exit` alto tem
  folga 4 (pulo sob teto vale); a saída do túnel tem folga 2 (espinho fixo no piso reprovado,
  `spike-timed` pela passagem com espera desde a dificuldade 4).
- **Corações (ADR 0013):** `route-exit` tem um; o `finish` sem rota, nenhum. As posições 1 e 2
  continuam sem coração ativo.
- **Arco por rota (ADR 0012):** a junção `route-exit` → trecho sem rota passa pela conferência
  das fases geradas como as outras.
- **Ponto de controle (1h4e):** a posição `ceil(m / 2) + 1` pode cair dentro da rota; o plano
  do 1h4e escolhe o trecho sem rota mais perto.

## Revisões de ADR propostas

Escritas nos ADRs só depois da aprovação deste plano.

### ADR 0013

- **Ordem do sorteio:** entra o comprimento da rota, depois do tipo e antes da posição; a
  chegada é sorteada entre os `finish` do tipo ou entre os sem rota (decisão 2).
- **Planejamento em ordem com histórico** e **não repetição R1 e R2** (e R3 ou R3', conforme a
  decisão 1), como filtro de candidatos; mensagens de biblioteca curta e de tentativas
  esgotadas.
- Sai do "Descartado" nada; entra no "Descartado" a rejeição com semente derivada.
- `generatorVersion` **6**.
- Casos-limite:
  - R1: fase cuja posição 7 só teria `high-1c` e ele já aparece 2 vezes → o candidato sai; sem
    outro, nova tentativa.
  - R2: a fase 10 usou `high-2 high-1c high-1b`; na fase 19, depois de `high-2 high-1c`, o
    `high-1b` sai dos candidatos.
  - R3 (1h4d): a fase 12 tem `meadow` na posição 2 → nenhuma outra fase de 11 a 20 o tem nas
    posições 1 ou 2; a fase 21 pode.
  - Biblioteca do tier 1 com 11 trechos sem rota e R3 ativo → o build falha com "18 ... found
    11 (7 missing)".
  - `levels:build` duas vezes → idêntico; a fase 001 continua `75fcce77239d9109`.

### ADR 0016

- Rota de 2 a 5 trechos do meio, com `route-exit` ou até a bandeira (fórmulas da decisão 2).
  Casos: `m` = 8, L = 5 → entrada 3 ou 4; entrada 4 → 4 `route-entry`, 5 a 8 `route`, `finish`
  com rota; entrada 3 → 3 `route-entry`, 4 a 6 `route`, 7 `route-exit`, 8 sem rota, `finish`
  sem rota. `m` = 8, L = 2 → entrada 3 a 7; 7 → `route-entry`, `route`, `finish` com rota; 3 →
  `route-entry`, `route-exit`, 5 a 8 sem rota. `m` = 16, L = 3 → entrada 3 a 14; 13 →
  `route-entry`, `route`, `route-exit`, 16 sem rota.
- Tag `route-exit` (combinação aceita sozinha; com `start`, `finish`, `route` ou `route-entry`
  → o build falha com o arquivo), perfil fixo só na borda esquerda, ponto de saída, volta à zona
  permitida no `route-exit` e fora da conta do teste 3 (decisão 3).
- Testes 2 e 4 até a saída; recompensa e perigo até a saída. Casos: zona do `route-exit` alto
  sem descida para a principal → teste 2 falha; principal entre a entrada e a saída com descida
  de 4 sem volta → teste 4 falha; depois da saída, a mesma descida → aceita (teste 5 cobre).
- Composição: para cada tier e tipo liberado, pelo menos 1 `route-exit` na janela; pelo menos
  1 `finish` sem rota. Casos: janela do tier 6 sem `route-exit` túnel → o build falha com o
  tier e o tipo.
- O "toda fase gerada tem uma rota" e a faixa continuam; o "segue contínua até a bandeira"
  passa a "até o ponto de saída ou a bandeira".

### ADR 0012

- Tag `route-exit` com `routeKind` no formato; `finish` sem `routeKind` volta a ser trecho
  aceito; perfil das bordas pela regra do ADR 0016.

### ADR 0017, 0014

Sem mudança.

## Modelo de dados

Sem save. Muda a saída do build: as 99 fases geradas com `chunks` e `contentHash` novos,
`generatorVersion` 6; a 001 igual. O `LevelInfo` não muda (a zona continua na camada `routes`).

## Contratos

- `src/domain/generator.ts`: planejamento das 99 fases numa função pura (algo como
  `planLevels(library, themeTable)`), ou `generateLevel` recebendo o histórico; quem pede uma
  fase só (testes) planeja até ela. O `domain` continua puro (ADR 0004).
- `src/domain/routes.ts`: ponto de saída e os testes 2 e 4 até ele; contagem de recompensa e
  perigo até a saída.
- `scripts/library.test.ts`: `route-exit` (perfil, coração, reta máxima) e `finish` sem rota.

## Testes necessários

- Gerador com biblioteca sintética: cada regra (R1, R2, R3 ou R3') com um caso que obriga o
  filtro; tentativas esgotadas com a mensagem; biblioteca curta com a conta de "missing";
  fórmulas de `L` e `p` nos casos do ADR 0016 (`v` = 0 e `v` próximo de 1).
- Sobre as 99 fases geradas: nenhum trecho mais de 2 vezes por fase; nenhuma tripla repetida;
  entrada na posição 3 ou depois; pelo menos 1 trecho sem rota depois de cada `route-exit`;
  (1h4d) R3 por bloco.
- `routes.ts`: casos dos testes 2 e 4 com saída (ADR 0016 acima); volta à zona no `route-exit`
  fora da conta do teste 3.
- Conferências que já existem continuam: frequência (5 / 7 / 63), molas (25), faixas do ADR
  0016, arco nas junções.
- `levels:build` duas vezes → idêntico; `levels:check` passa; E2E que conclui as 100; a 001 com
  o hash de hoje. E2E `e2e/routes.spec.ts` e `e2e/moving.spec.ts` apontam por `level()` para
  fases que ainda têm o que testam.
- E2E novo: numa fase com saída alta, andar pela faixa até a saída e seguir pela principal até
  a bandeira.

## Tarefas por agente

1. **architect** (depois da aprovação): revisões dos ADRs 0013, 0016 e 0012 acima.
2. **game:** `L`, `p` e chegada sem rota no gerador; planejamento em ordem com histórico, R1 e
   R2 (e R3' se o dono escolher) com as mensagens; ponto de saída e testes 2 e 4 em
   `routes.ts`; `GENERATOR_VERSION` 6; 6 `route-exit` e 1 `finish` sem rota pelo
   `levels:ascii`/`levels:draw`; tabela do `levels/README.md`; faixas do ADR 0016 de volta se
   saírem.
3. **qa:** testes sobre as fases geradas, E2E da saída, `level()` dos E2E que mudaram; indica
   as 3 fases do critério de aceitação.
4. No 1h4d (em andamento, `docs/plans/1h4d-conteudo.md`): a folga da tabela e, com R3, a
   revisão do ADR 0013 que a liga (escrita em 2026-11-25).

## Riscos e alternativas descartadas

- **Mínimo apertado para R2:** pode exigir muitas novas tentativas no tier 1 (alta) e no 10
  (túnel). Se esgotar, o build diz onde falta e o `game` adianta 1 ou 2 `route` do 1h4d.
- **Cascata:** uma mudança no plano de uma fase muda as seguintes. Aceito: as fases ainda não
  foram publicadas e os hashes só são fixados no 1h4f.
- **Rejeição com semente derivada:** descartada (acima).
- **Só sortear a entrada mais adiante** (alternativa da decisão 11): a rota continuaria até a
  bandeira e ocupando metade da fase; não resolve o pedido novo.
- **R3 já no 1h4c com o conteúdo mínimo dela (14 trechos sem rota):** possível, mas os trechos
  seriam escritos antes das regras de conteúdo do 1h4d e talvez refeitos.
