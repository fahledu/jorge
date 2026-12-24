# 0020. Stack e versões (substitui o 0003)

- Status: Aceito
- Data: 2026-12-24 (troca pedida pelo dono nesta data)
- Substitui o [ADR 0003](0003-stack-e-versoes.md): repete as regras dele e muda a linha do
  Node (24 → 26), a de `@types/node` e a forma de instalar o pnpm (sem Corepack nem
  `pnpm/action-setup`). O que não está marcado como *novo* repete o 0003.

## Contexto
Jogo de plataforma 2D em pixel art para navegador, sem backend (ADR 0007), servido como
arquivos estáticos (ADR 0018). Precisa de física simples de plataforma, mapas do Tiled,
toque e teclado, e 60 fps em notebook comum e celular médio. O dono mantém outros
projetos em TypeScript com pnpm, Vite, Vitest, Playwright e Biome (plataforma
`fahledu/0003`); repetir as ferramentas poupa revisão.

O Node 26 virou LTS em outubro de 2026, e a plataforma pede a troca em todos os projetos até
por volta de abril de 2027 (`fahledu/0041`, handoff de 2026-12-19). O Node 25 em diante não
traz o Corepack, então o pnpm precisa de outra forma de instalação, a mesma em todo lugar.

## Decisão
- **Runtime de desenvolvimento e build** (*novo*)**:** Node 26 (LTS), a mesma versão exata em
  `engines`, `.nvmrc`, CI e imagem de build (tag e digest). O jogo não roda Node em produção.
  Linha LTS nova só por ADR que substitua este, junto com a plataforma.
- **Gerenciador:** pnpm 10, versão exata no `packageManager` do `package.json`. Um pacote só
  (sem workspaces) enquanto houver um app (ADR 0004).
- **Instalação do pnpm** (*novo*)**:**
  - Só por `scripts/install-pnpm.ts`, no CI, na imagem de build e no PC. Sem Corepack e sem
    `pnpm/action-setup`.
  - O script lê a versão do `packageManager` (única fonte, nunca repetida em outro arquivo),
    roda `npm install --global --ignore-scripts pnpm@<versão>` e falha se `pnpm --version`
    for diferente dela, antes de qualquer `pnpm install`.
  - No CI: `setup-node` sem cache, o script, e só então `setup-node` com `cache: pnpm`.
  - No `release.yml` (ADR 0018), o script roda a partir de um segundo checkout, com
    `ref: ${{ github.workflow_sha }}`, sobre o código do SHA pedido: um SHA anterior ao
    script não o tem.
- **Bibliotecas** (major fixado; trocar de major ou de biblioteca para o mesmo papel
  exige ADR que substitua este):

  | Área | Pacote | Major | Versão inicial |
  |---|---|---|---|
  | Runtime e gerenciador | Node, pnpm | 26 / 10 | 26.15.0 / 10.34.9 |
  | Linguagem | typescript (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`) | 6 | 6.0.3 |
  | Tipos do Node (dev; testes de `scripts/` e arquivos de configuração) | @types/node | 26 (a linha do Node) | a do `package.json` na troca |
  | Engine | phaser (Arcade Physics, loader de Tiled JSON, entrada por toque) | 3 | 3.90.0 (última do major 3) |
  | Build | vite | 7 | 7.3.8 |
  | Validação do save | zod (import `zod/mini`, menor no bundle) | 4 | 4.6.7 |
  | Testes | vitest, @vitest/coverage-v8, @playwright/test, @axe-core/playwright | 4 / 4 / 1 / 4 | 4.1.12 / 4.1.12 / 1.65.0 / 4.14.0 |
  | Lint e formato | @biomejs/biome (não formata `*.md` nem `*.yml`) | 2 | 2.6.6 |
  | Servidor estático | Caddy (imagem `-alpine`, por digest) | 2 | a mesma da plataforma (`fahledu/0003`) |
  | Edição de trechos (ferramenta do autor, fora do `package.json`) | Tiled | 1.10 ou mais nova | formato `.tmj` (ADR 0013) |

  "Versão inicial" é a instalada no item 1a (2026-11-18) ou, para Node e `@types/node`,
  nesta troca. Patch e minor vivem só no `package.json`, no `.nvmrc`, no lockfile e na
  imagem; o ADR só muda em troca de major ou de biblioteca.
- **Menus e HUD fora do canvas sem framework:** TypeScript e DOM puros, CSS à mão com os
  tokens do `docs/DESIGN.md` (ADR 0009). Sem React, sem biblioteca de UI.
- **Versão nova de um pacote:** a mais nova do major com mais de 7 dias publicada. Vale
  também para o Node e o pnpm, conferidos à mão (*novo*: o `npm install` do script não passa
  pelo `minimumReleaseAge`).
- **Versões exatas** (`save-exact=true`), `pnpm-lock.yaml` versionado, CI e imagem
  instalam com `--frozen-lockfile`.
- **Cadeia de dependências:**
  - `minimumReleaseAge: 10080` (7 dias) no `pnpm-workspace.yaml`. Exceção só para
    correção de segurança, com o motivo no commit.
  - Scripts de instalação só dos pacotes em `onlyBuiltDependencies` (hoje só
    `esbuild`, que vem com o Vite); incluir outro pede aprovação do usuário e motivo no
    commit.
  - Pacote novo: nome exato, autor, idade e downloads conferidos; preferir Web API a
    pacote pequeno (ex.: PRNG e hash de semente são código próprio, ADR 0013). Fora da
    tabela, só com motivo no plano.
- **Atualização:** revisão mensal (`pnpm outdated`), patch e minor em lote com testes
  verdes; `pnpm audit --prod --audit-level high` no CI falha o build. O Dependabot propõe só
  patch e minor, inclusive da imagem do Node.

## Casos-limite
- Phaser 3.x nova com mudança de API de física → só entra com os testes de domínio e o
  E2E de fumaça verdes e o jogo testado à mão na fase 1.
- Pacote com 6 dias de publicado → o pnpm recusa; espera ou exceção de segurança.
- `packageManager` ausente, com intervalo ou tag (`pnpm@10`, `pnpm@latest`) → o script falha
  sem instalar nada.
- `packageManager` com sufixo `+sha512...` → o script usa e compara só a versão; o sufixo não
  conta como proteção (o pnpm 10 não o confere, handoff de 2026-12-19).
- pnpm global antigo no `PATH` depois da instalação → a conferência falha antes do
  `pnpm install`.
- `release.yml` pedido para um SHA anterior ao script → instala o pnpm pelo segundo checkout,
  na versão do `packageManager` do SHA pedido.

## Risco aceito
O pnpm vem do registro do npm sem hash fixado no repositório, como as demais dependências na
primeira resolução. A versão exata, os 7 dias e o `--ignore-scripts` reduzem a exposição.

## Descartado
- **Corepack instalado pelo npm:** uma ferramenta a mais só para instalar outra.
- **`pnpm/action-setup` no CI:** não serve à imagem de build; seriam dois métodos e uma
  action de terceiro a mais.
- **Binário do pnpm conferido por SHA-256:** um hash por sistema a atualizar à mão a cada
  versão.
- **Phaser 4:** API de renderização nova e ecossistema (exemplos, plugins, respostas)
  ainda centrado no 3; o jogo não usa nada que só o 4 tenha. Migrar é ADR futuro.
- **Canvas próprio sem engine:** física, câmera, tilemap, animação e entrada por toque
  seriam código a escrever e testar.
- **Kaboom/Kaplay, Excalibur, PixiJS + física à parte:** menos maduros para Tiled e
  plataforma, ou exigem juntar várias bibliotecas.
- **Godot exportado para web:** bundle grande e lento no celular, fora da stack do dono.
- **React nos menus:** meia dúzia de telas simples não justifica o runtime.
- **ESLint + Prettier:** o Biome faz os dois com uma dependência.
