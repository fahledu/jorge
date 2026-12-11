# 0019. Limites de tamanho e complexidade do código (complementa o 0010)

- Status: Aceito
- Data: 2026-12-11

## Contexto
As convenções pedem função curta, de uma responsabilidade, e dizem que os limites
numéricos ficam "no ADR de qualidade e no linter; o CI reprova". O ADR 0010 fixa só a
cobertura e "Biome sem erro"; o `biome.json` usa o `recommended`, que não mede tamanho nem
complexidade, e o `pnpm lint` não reprova aviso. Hoje há arquivos de 300 a 1.100 linhas e
funções de 100 a 350 linhas (plano `codigo-limpo`). A plataforma fahledu fixou limites no
`fahledu/0036`; usar os mesmos números evita duas réguas para o mesmo dono.

## Decisão
- **Limites** (contagem do Biome 2.6, linhas em branco não contam; comentário conta):

  | Medida | Limite | Quem garante | Regra do Biome e opção |
  |---|---|---|---|
  | Complexidade cognitiva por função | 15 | Biome, erro | `complexity/noExcessiveCognitiveComplexity`, `maxAllowedComplexity: 15` |
  | Linhas por função ou método | 60 | Biome, erro | `complexity/noExcessiveLinesPerFunction`, `maxLines: 60`, `skipBlankLines: true` |
  | Linhas por arquivo | 300 | Biome, erro | `style/noExcessiveLinesPerFile`, `maxLines: 300`, `skipBlankLines: true` |
  | Parâmetros por função | 4 | Biome, erro | `complexity/useMaxParams`, `max: 4` |
  | Aninhamento de blocos numa função | 3 níveis | reviewer | nenhuma: o Biome 2.6 não mede |

  Mais de 4 parâmetros vira um objeto com nomes. Callback conta como nível (`if` dentro de
  `for` dentro de `filter` = 3). Uma cena do Phaser não tem exceção: cada método segue os
  limites e a classe segue o limite do arquivo (o que não cabe vai para módulos de `game`).
- **Onde vale:** TypeScript de `src/` e `scripts/`. Ficam fora dos limites de linhas e de
  complexidade: testes (`*.test.ts`, `e2e/`), fixtures (`src/domain/fixtures/`) e o que já
  está fora do Biome (`scripts/*.mjs`, `levels/generated/`).
- **Cobertura** continua no ADR 0010, sem mudança.
- **Exceção:** só com `biome-ignore` (ou a supressão de arquivo da versão instalada) na
  própria função ou arquivo, com motivo concreto. As exceções do código que já existe na
  adoção ficam listadas no plano `codigo-limpo` com o motivo "legado" e saem nos itens de
  refatoração dele. Função ou arquivo com exceção legada não cresce: um item que precisa
  mexer nele extrai antes o trecho que muda.
- **CI:** `pnpm lint` reprova erro e aviso do Biome (`--error-on-warnings`).
- **Revisão:** função ou arquivo fora dos limites sem exceção é achado bloqueante, inclusive
  o aninhamento, que o linter não mede.
- **Refatoração sem mudança de comportamento:** mexeu em `domain`, gerador ou `scripts` de
  fases, `pnpm levels:build` não altera nenhum arquivo de `levels/generated/` e o
  `levels:check` passa (ADR 0013).

## Casos-limite
- Função com 60 linhas de código e 10 em branco passa; com 61 de código, falha.
- Complexidade 15 passa; 16 falha.
- Função com 4 parâmetros passa; com 5, falha.
- Arquivo com 300 linhas de código e 40 em branco passa; com 301 de código, falha.
- `describe` de 400 linhas num `.test.ts`: nenhum limite.
- Aviso do Biome (ex.: import sem uso) no CI: falha.
- Item novo que acrescenta 5 linhas ao método com exceção legada: achado do reviewer.

## Descartado
- **Emendar o ADR 0010:** está aceito e há código (ADR 0001); o assunto entra como
  complemento.
- **Limites só como critério do reviewer:** sem a máquina, o número escorrega a cada revisão.
- **Limite de arquivo maior para a cena (ex.: 600):** a cena de 1.100 linhas mistura
  montagem, passo de física, perigos, inimigos e fundo; dividir por assunto ajuda a ler.
- **Números diferentes dos da plataforma:** o mesmo dono escreve nos dois repositórios.
- **`noExcessiveNestedCallbacks`:** pega callbacks aninhados, normais nos testes, e não blocos.
