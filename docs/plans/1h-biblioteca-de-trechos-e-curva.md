# Biblioteca de trechos

- Item do roadmap: 1h
- Status: Aprovado (2026-11-23; revisto depois da rodada 1 do dono, aprovado no mesmo dia)

## Decisões (decididas)

Aprovadas pelo usuário em 2026-11-23.

1. **Conversor ASCII versionado** (`scripts/chunk-ascii.ts`, `levels:ascii` e
   `levels:draw`): regra no ADR 0012, "Autoria". Feito.
2. **Rodada 1 do dono** (jogou até a fase 31), com quatro problemas:
   - pouca variedade nas fases 2 e 10;
   - rotas altas curtas e iguais;
   - a rota de baixo bloqueada pela cabeça;
   - o pedido de rotas alternativas contínuas até a bandeira (alta ou túnel), de
     plataformas móveis e que caem e do espinho que sobe e desce.

   O validador aceitava a rota baixa bloqueada porque a alta chegava. Os ADRs mudaram:
   - ADR 0016 novo: rotas contínuas;
   - ADR 0017 novo: plataformas e espinho periódico;
   - ADR 0013: a tag `alt` sai, a ordem do sorteio muda e o validador ganha os testes por
     rota;
   - ADR 0012: camada `routes` e spawns novos;
   - ADR 0014: o item secreto fica na rota alternativa;
   - ADR 0015: sprites iguais em todos os temas.
3. **Divisão do item:**
   - o 1h fica com a biblioteca transitável e a variedade;
   - 1h2: rotas contínuas;
   - 1h3: plataformas e espinho periódico;
   - 1h4: ajuste da curva e rodadas finais.

   Todos no MVP, nessa ordem (`docs/ROADMAP.md`).
4. **Destino dos 32 trechos:**
   - a parte alta e a tag `alt` saem, e fica a rota única, conferida pelo validador;
   - o item secreto que estava em cima vai para trás de espinhos ou para depois de um vão,
     ou sai;
   - a dificuldade é reavaliada.

   Eles viram os trechos sem rota do ADR 0016.
5. **Variedade no tier 1:** 6 trechos de dificuldade 1 (hoje 4), cada um com algo que os
   outros não têm, e 3 trechos de início.
6. **Inimigos por dificuldade `d`** (cada tipo aparece na janela do tier em que é liberado):
   - andador em todas as dificuldades;
   - voador com `d ≥ 2`;
   - espinhoso com `d ≥ 3`;
   - voador vertical com `d ≥ 4`.
7. **Hashes:** só a 001 fica fixada até o 1h4. `GENERATOR_VERSION` vai a 3 neste item
   (decisão 9).
8. **Commit:** arco, conversor e `library.test.ts` podem ir num commit próprio. Os trechos vão
   com as tarefas abaixo.
9. **Rodada 2 do dono** (fases 2, 10 e 31 pelo chão, aprovada em 2026-11-23): as três
   saíram diferentes, mas curtas e vazias (fase 10 em 17 s, com um inimigo). Fase maior e
   mais cheia já neste item, pela revisão de 2026-11-23 do ADR 0013: mais trechos do meio,
   densidade maior e mínimo de andadores e de obstáculo nos trechos de dificuldade 1 e 2.
   Meta suposta: fase 10 entre 40 e 60 s, mais nas altas. O 1h4 continua com o ajuste
   fino. O dono também só viu coração na fase 1: nenhum trecho tinha `heart` (nem mola).
   Entra a regra de corações do ADR 0013 (um `heart` por trecho do meio, ativos
   `1 + floor((tier − 1) / 3)`, fora dos 2 primeiros trechos), conferida pelo build.

## Objetivo

As fases saem de uma biblioteca real de trechos:
- a rota é sempre transitável;
- todos os inimigos aparecem;
- nenhum inimigo fica no arco de um salto obrigatório;
- as primeiras fases ficam mais variadas.

## Critérios de aceitação

- Dada a biblioteca, então há pelo menos 3 trechos do meio por dificuldade de 1 a 10 (6 na
  dificuldade 1 e 4 na 2) e 3 trechos de início, todos na paleta base.
- Dado um trecho com a tag `alt`, quando o build roda, então falha por tag desconhecida.
- Dada qualquer fase, quando o jogador segue pelo chão, então chega à bandeira sem a cabeça
  travar numa plataforma.
- Dadas as fases 2 a 10, então duas fases seguidas não têm os mesmos trechos do meio na
  mesma ordem.
- Dadas as fases 2, 10 e 31, quando o dono as joga, então ele as vê diferentes entre si.
- Dado um trecho ou fase com um inimigo cujo trajeto passa pelo arco de um vão, quando o
  build roda, então falha com o arquivo, o id do spawn e a coluna, inclusive na junção.
- Dadas as fases geradas a partir do tier em que cada inimigo é liberado, então andador,
  voador, espinhoso e voador vertical aparecem nelas.
- Dado o repositório, quando `pnpm levels:build` roda, então as 100 fases passam no
  validador e no `levels:check`, e o E2E conclui cada uma pelo atalho de teste.
- Dada a fase 1, então continua igual (mesmo arquivo, mesmo `contentHash`).
- Dadas as fases 2 a 100, então têm o número de trechos do meio e os inimigos ativos da
  curva do ADR 0013 (fase 10: 8 trechos do meio) e `generatorVersion` 3.
- Dada a fase 10, quando o dono a joga pelo chão, então leva entre 40 e 60 s e encontra
  vários inimigos e obstáculos (suposição, conferida à mão).
- Dadas as fases 2 a 100, então cada uma tem `1 + floor((tier − 1) / 3)` corações ativos,
  em trechos distintos e nenhum nos 2 primeiros trechos do meio (fase 10: 1; 31: 2; 100: 4).
- Dado um trecho do meio sem `heart` ou com 2, ou um trecho de início ou chegada com
  `heart`, quando o build roda, então falha com o arquivo.

## Fora de escopo

- Rotas alternativas contínuas (1h2).
- Plataformas móveis e que caem, e o espinho que sobe e desce (1h3).
- Ajuste da curva e rodadas finais (1h4).
- Mola como salto no validador: continua descartada (ADR 0013).
- Rota alternativa na fase 1 e mudanças no tutorial.
- Efeito do item secreto e modo desafio (1i2).
- Plataforma móvel vertical e outros tipos de rota: estão em "Para depois".
- Molas nos trechos: nenhum trecho tem mola (só a fase 1); sem regra neste item, e o
  validador continua sem contar a mola. O 1h4 decide se faltam.

## ADRs aplicáveis

0004, 0008, 0010, 0012, 0013, 0014, 0015.

## Modelo de dados

Sem save. Arquivos:

- `levels/chunks/*.tmj`:
  - os 32 do meio, sem a parte alta e sem `alt`;
  - mais 2 de dificuldade 1 e 2 de início;
  - `finish` sem mudança.
- `levels/generated/002.json` a `100.json`: regenerados, com `generatorVersion` 3.
  `001.json` não muda.
- `assets/kenney/`: nada novo.

## Contratos

- **`src/domain/tmj.ts`:** `alt` passa a ser tag desconhecida (erro). As tags do ADR 0016
  entram no 1h2.
- **`src/domain/generator.ts`:** sai `checkLibrary` (a composição de `alt`).
- **Sem mudança:** `src/domain/arc.ts`, `patrolSpan` e `scripts/chunk-ascii.ts`, todos
  prontos.
- **`scripts/library.test.ts`:**
  - saem a contagem de `alt` e o "`secret` em todo `alt`";
  - entram as decisões 5 e 6 e a regra das fases 2 a 10 sem duas seguidas iguais.

## Regras e casos de borda

- Arco do vão: ADR 0012. Gerador e validador: ADR 0013.
- Item secreto sem rota alternativa: depois de um vão ou atrás de espinhos (ADR 0014). Tem
  de ser alcançável da entrada do trecho pelo modelo do validador (teste da biblioteca).
- **Roteiro do trecho** (conferido na prévia e pelo `reviewer`):
  - dificuldade coerente com a dos trechos vizinhos;
  - largura de 16 a 48 tiles;
  - entrada e saída com chão;
  - nenhum inimigo no pouso de um salto obrigatório.

## Interface

Nenhuma tela nem texto novo. Muda só o conteúdo das fases geradas.

## Testes necessários

- **Mantidos:** `arc.test.ts`, `patrolSpan`, `chunk-ascii.test.ts` e a conferência do arco na
  junção.
- **`src/domain/tmj.test.ts`:** `alt` → erro de tag desconhecida.
- **`src/domain/generator.test.ts`:** saem os casos de `checkLibrary`.
- **`scripts/library.test.ts`:**
  - contagens da decisão 5 e inimigos da decisão 6;
  - `secret` em metade ou mais dos trechos do meio, sempre alcançável;
  - 2 trechos com `entryRow ≥ 12` por dificuldade;
  - fases 2 a 10 sem duas seguidas com os mesmos trechos do meio.
- **`scripts/build-levels.test.ts`:** `001.json` igual; o teste do 1g3 que fixa hashes fica
  só com a 001.
- **Cobertura:** `domain` ≥ 95%.
- **E2E:** `levels`, `themes` e `enemies` verdes.
- **À mão:** o dono joga as fases 2, 10 e 31 pelo chão até a bandeira.

## Tarefas por agente

Feitas: 1 a 6 (scripts, arco, conversor, 32 trechos).

7. **game:**
   - tirar a parte alta e a tag `alt` dos 32 trechos e mover ou tirar o item secreto
     (decisão 4);
   - tirar `alt` do `tmj.ts` e `checkLibrary` do gerador, com os testes;
   - tirar a rota alta do `levels/README.md`.
8. **game:**
   - 2 trechos de dificuldade 1 e 2 de início (decisão 5);
   - ajustar o `library.test.ts`;
   - regenerar as 100 fases.
9. **qa:**
   - E2E verdes;
   - tirar a rota alta do `docs/ROTEIRO-TESTE.md`;
   - o dono joga as fases 2, 10 e 31.
10. **game** (decisão 9, revisão de 2026-11-23 do ADR 0013):
    - `src/domain/curve.ts`: `middleChunkCount` = `8 + floor((n − 1) / 12)` e
      `enemyDensity` = `0,5 + 0,4 × (n − 1) / 99`; `curve.test.ts` com os valores novos
      (fases 10, 12, 13 e 100: 8, 8, 9, 16; densidade 0,5 e 0,9 nas pontas);
    - `src/domain/level.ts`: `GENERATOR_VERSION = 3`; ajustar os testes que fixam a versão;
    - `src/domain/generator.test.ts`: casos de densidade da fase 2 (5 → 3) e da fase 10
      (16 → 9);
    - trechos de dificuldade 1 (`bluff`, `dip`, `lane`, `meadow`, `stepup`; `hop` já tem
      2) e 2 (`pits`, `steeple`; `canopy` e `lowland` têm 1 andador e 1 voador): pelo menos
      2 andadores e um vão ou espinho na rota, fora do arco dos saltos (ADR 0012);
    - `scripts/library.test.ts`: o mínimo de andadores e de obstáculo por trecho de
      dificuldade 1 e 2;
    - corações (ADR 0013, "Corações"): um `heart` em cada um dos trechos do meio, num
      ponto da rota fora do arco dos saltos; no `src/domain/generator.ts`, o passo de
      corações depois do de inimigos e antes do item secreto, com a conferência de um
      `heart` por trecho do meio e nenhum no início e na chegada (erro com o arquivo);
      `generator.test.ts` com os casos-limite de corações do ADR 0013;
    - regenerar as 100 fases; se o encaixe esgotar as 20 tentativas em alguma fase, ajustar
      `entryRow`/`exitRow` de um trecho, não o número.
11. **qa:** E2E verdes de novo (fases mais longas: conferir os tempos limite do atalho de
    teste); o dono joga as fases 2, 10 e 31 de novo.

## Riscos e alternativas descartadas

- **Validador conservador limita a dificuldade:** mitigado combinando perigos. Afrouxar o
  validador é mudança no ADR 0013.
- **Repetição no tier 1:** 8 trechos do meio sorteados entre 6 de dificuldade 1 repetem
  trechos na fase (nunca seguidos). Aceito por ora; se o dono sentir, o 1h4 acrescenta
  trechos de dificuldade 1 em vez de baixar o número.
- **Encaixe com mais trechos:** mais posições, mais chance de esgotar as 20 tentativas; o
  build aponta a fase.
- **Mínimo de inimigos por fase no gerador:** descartado; com a densidade nova e o mínimo
  por trecho, a fase 10 já tem cerca de 9 inimigos, sem mudar o sorteio.
- **Descartados:** manter a rota alta por trecho (ADR 0016, Descartado) e o ajuste fino da
  curva agora (o conteúdo ainda muda no 1h2 e no 1h3; aqui só o tamanho e a densidade).
