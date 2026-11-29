# Status do projeto

Ponto de retomada: onde o projeto está, o que vem a seguir e o que está em aberto.
Atualize ao fim de cada item do roadmap (`docs/ROADMAP.md`) ou quando uma questão for
resolvida. Questão resolvida sai daqui e vai para um ADR ou plano. "Feito" tem uma linha
por item (lição e risco aceito, se houver); o detalhe está no commit e no plano.

- **Última atualização:** 2026-11-29
- **Fase:** Fase 1 (MVP).
- **Próximo passo:** item **1h4f** (rodada final e hashes). Depois 1k-a e o deploy de prévia 1l-a.

## Em andamento e pendências

- Nenhum item em andamento.
- 1h4e (ponto de controle) em espera: o dono decide depois da opinião dos testadores da prévia
  (1l-a). Plano em rascunho, com as revisões dos ADRs 0014, 0013 e 0012 num apêndice, não
  aplicadas.
- No 1l-a, pelo handoff da plataforma (`fahledu/docs/handoff/jorge.md`): conferir `jorge-app`
  no `protected-names.json` da plataforma antes do deploy, criar a chave `jorge-release` no
  padrão do `fahledu/0034` e responder com uma nota em `docs/handoff/` (SHA do primeiro
  deploy e data da conferência da chave). Orçamento, nomes, HSTS e método de deploy já estão
  no ADR 0018.

## Fatos de produção

- Nenhum ainda: o jogo não foi publicado (deploy de prévia no 1l-a).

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

## Limites aceitos

- Hooks de caminho valem para Edit/Write, não para shell (proibição no ADR 0002).
- Scripts de teste e lint rodados pelos agentes de revisão executam código do projeto.
- Os agentes leem e editam `.env`, `.env.development` e `.env.test`: o conteúdo vai
  para o contexto do modelo e para os transcripts locais. Por isso esses arquivos não
  têm chave real; ela fica em `.env.local`, que pede confirmação (inclusive comandos que
  só citam o nome). Confirmado, o valor também vai para o contexto e os transcripts.
- Código que carrega o `.env.local` (dotenv, `--env-file`) e imprime `process.env`
  expõe o valor sem passar pelo hook.
- A pasta `kenney_pixel-platformer/` (hoje `packs/pixel-platformer/`) continua no
  histórico do git (commit inicial); é CC0, sem problema de licença.
- Escala inteira em pixel CSS: em tela com zoom de 125% ou 150% o pixel pode ficar
  irregular; se incomodar no teste à mão, vira mudança no ADR 0009.
- O HUD do canvas não é lido pelo leitor de tela (o canvas tem um rótulo fixo); tempo e
  pontos aparecem na pausa, corações e moedas não. Rever no 1j, com os menus.
- Os hooks precisam do Node instalado; sem ele, as restrições não são aplicadas.
- A confirmação de ações externas e o bloqueio de chaves olham o texto do comando: um
  comando embrulhado (`bash -c`, script) escapa, e fazer isso é contornar hook (ADR 0002).
- Os hooks de `.env` e de chaves leem o comando de shell inteiro, inclusive um heredoc:
  para escrever um documento que cita um arquivo de segredo, use Write/Edit.

## Questões em aberto

- Firefox não verificado no 1g, no 1g2 nem no 1g3.
- Rodada à mão do 1g2 e do 1g3 pelo roteiro (jogar uma fase de cada um dos 10 temas até a
  bandeira, pisar no espinhoso e no voador vertical, fps da fase 100) não feita:
  conferido só por captura de tela e E2E.
- O efeito de derrota com reduzir efeitos não tem E2E (só unidade e roteiro).
- Testadores da prévia (1l-a): se forem as mesmas 5 pessoas do teste da hipótese, elas
  deixam de "não conhecer o jogo" no teste final; o dono ainda não sabe.
- Confirmar: sem analytics nem rastreio de qualquer tipo (suposição do ADR 0007); a
  hipótese do MVP é medida por teste com 5 pessoas (`docs/ROADMAP.md`).
- Quem recruta e acompanha o teste com 5 pessoas depois do deploy.
- Sons: ficam para depois; quando entrarem, de qual pack CC0.
