# Jorge

Jogo de plataforma 2D para o navegador: 100 fases que ficam mais difíceis aos poucos,
pontos por inimigos derrotados, moedas e fases concluídas, e progresso e recordes
pessoais salvos no próprio navegador. Funciona no computador (teclado) e no celular em
paisagem (toque). Sem cadastro, sem login, sem cookies e sem rastreio.

> Status: MVP em desenvolvimento (Fase 1), ainda sem versão publicada. O andamento está em
> `docs/STATUS.md` e o plano em `docs/ROADMAP.md`. Veja como o jogo vai ficar em
> `docs/mockup/index.html`.

## Pré-requisitos

- Git
- Node 26 (LTS) e pnpm 10 (versões exatas no ADR da stack)
- Docker, só para testar a imagem de produção

## Como rodar

```bash
pnpm install                          # dependências
pnpm exec playwright install chromium # uma vez, para os testes E2E
pnpm dev                              # jogo em http://localhost:5190
pnpm test                             # testes (test:quiet mostra só falhas e total)
pnpm lint && pnpm typecheck           # Biome e tsc
pnpm e2e                              # Playwright com axe
pnpm build                            # build de produção
```

Fases:

```bash
pnpm levels:build            # gera as 100 fases a partir dos trechos em levels/chunks/
pnpm levels:check            # confere que as fases versionadas são as que o gerador produz
pnpm levels:preview <fase>   # prévia em PNG em .preview/ (--sheet: folha numerada)
pnpm levels:ascii <trecho>   # desenho em texto de um trecho
pnpm levels:draw <arquivo>   # grava o trecho em levels/chunks/ a partir do desenho
pnpm assets:derive           # regera os sprites derivados em assets/own/
```

## Créditos e licenças

- **Código:** licença MIT, veja `LICENSE`.
- **Arte:** [Pixel Platformer](https://kenney.nl/assets/pixel-platformer), de Kenney
  ([kenney.nl](https://www.kenney.nl)), licença
  [Creative Commons Zero (CC0)](http://creativecommons.org/publicdomain/zero/1.0/).
  Os arquivos da arte não estão sob a licença MIT.

## Documentação

- `CLAUDE.md`: contexto e índice das regras (lido pelo Claude Code em toda sessão)
- `GUIA.md`: como trabalhar com os agentes
- `docs/adr/`: decisões de arquitetura
- `docs/ROADMAP.md` e `docs/STATUS.md`: plano e andamento
- `docs/DESIGN.md` e `docs/mockup/index.html`: design system e mockup
