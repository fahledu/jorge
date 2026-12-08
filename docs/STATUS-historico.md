# Histórico do projeto

Itens concluídos, movidos do `docs/STATUS.md` para ele ficar curto. Não é lido pelo `/retomar`; consulte só quando precisar do passado (busque por texto, não leia inteiro).

## Feito

- Esqueleto: CLAUDE.md como índice, ADRs 0001 e 0002, agentes, hooks, `check-docs`, skills e CI mínimo.
- 0a: projeto definido (ADRs 0003 a 0011, roadmap, `docs/DESIGN.md` e mockup); licença MIT e créditos da Kenney.
- 1a: fundação técnica (Vite, TypeScript, Phaser, camadas do ADR 0004, escala inteira, E2E com axe e CSP, CI `stack.yml`).
- 1b: formato de trecho e fase manual (ADR 0012), `levels:build` e `levels:preview`; o fundo do pack é opaco e cobre o céu do token.
- 1c: jogador e física (pulo de 4,48 × 4,99 tiles, medido no E2E). Lição: o teto de queda fica em `stepMovement` (o `maxVelocity` do Arcade cortaria o pulo) e a cena chama `resetFlags()` a cada passo.
- 1d: perigos, coletáveis e efeito de morte; reduzir efeitos vem do `prefers-reduced-motion` até o 1i/1j.
- 1e: inimigos com trilho calculado, sem corpo do Arcade; atalho de teste com `enemies()` e `freezeEnemies()`.
- 1f: pontuação, HUD no canvas e fim de fase. Lição: com o Narrador, as setas só chegam ao jogo com o canvas em `role="application"` e com foco.
- 1g: gerador e validador (ADR 0013 substitui o 0005), 100 fases versionadas, `?fase=N` no dev; a rodada gerou os ADRs 0014 e 0015.
- 1g2: temas por bloco, espinhoso e voador vertical, `?segredo=1` no dev. Lição: topo do chão da caverna é 121–124 (141–144 deixavam uma linha).
- 1g3: temas das expansões (segunda folha com `firstgid` 181, ADR 0012); `generatorVersion` só sobe com mudança de algoritmo; castelo aprovado como está (o dono não viu o espinho sumir).
- 1h: biblioteca de trechos e conversor ASCII; a rodada dividiu o item (1h2, 1h3, 1h4) e revisou o ADR 0013 (fases maiores e mais densas).
- 1h2: rotas alternativas contínuas, com os cinco testes do validador por rota (ADR 0016).
- 1h3: plataformas móveis e que caem (ADR 0017). Risco aceito: a móvel pode empurrar o corpo para dentro da parede por um passo.
- 1h3b: espinho que sobe e desce e espinho que cai do teto, no validador como espinho fixo.
- 1h4a: curva com janela até `tier + 1`, pulo sob teto no validador, passagem com espera no túnel, reta máxima de 10 colunas.
- 1h4b: lava e bola de fogo; sprites derivados por script em `assets/own/` (ADR 0008), PNG só com `node:zlib`.
- 1h4b2: a mola vira travessia com paredão. Lição: com a física de hoje a mola não passa vão maior que o do pulo, só sobe mais.
- 1h4c: rotas de 2 a 5 trechos com saída, fases planejadas em ordem sem repetição (R1, R2 e R3 fraca).
- 1h4d: conteúdo (47 trechos novos, 11 refeitos, R3 completa, `generatorVersion` 7); o dono aprovou as fases 2, 50, 71 e 100 inteiras, sem nota por trecho. Lição: descida de 4 linhas ou degrau colado sob a faixa alta falham no teste 4 do ADR 0016. Junto: `?coluna=N` e a coluna no contador de fps (dev); cobertura de ramos do `domain` em 95,0%, no limite.
