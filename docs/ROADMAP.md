# Roadmap de implementação

Ordem de construção. Um item por vez, com commit ao final de cada um; o andamento fica
em `docs/STATUS.md`. As regras estão nos ADRs citados: leia-os antes de começar o item.

Para cada item, "Pronto quando" vale além da lista geral do `CLAUDE.md` ("Antes de dizer
que terminou").

## Fase 0: definição

### 0a. Definição do projeto (concluído)
- **Escopo:** descrição, escopo da primeira versão, ADRs de fundação, este roadmap,
  design system (`docs/DESIGN.md`, com interface), mockup em HTML
  (`docs/mockup/index.html`), CLAUDE.md, agentes e áreas ajustados à stack
  (`/iniciar-projeto`).
- **ADRs:** 0001, 0002.
- **Depende de:** nada.
- **Pronto quando:** nenhum marcador de preenchimento pendente em `CLAUDE.md`, `README.md`,
  `docs/` e `.claude/agents/`; ADRs de fundação, design system
  e mockup aceitos pelo usuário; `node scripts/check-docs.mjs` e os testes dos hooks passam.

## Fase 1: MVP

- **Hipótese:** quem abre o site entende o jogo sem instrução, joga várias fases na
  primeira visita e volta outro dia para avançar e bater os próprios recordes; e trechos
  feitos à mão, combinados por um gerador, rendem 100 fases que parecem variadas e ficam
  mais difíceis sem desenhar cada uma. (Suposição: a descrição não trouxe hipótese.)
- **MVP entregue quando:** no domínio de produção (ADR 0018), num notebook com teclado e
  num celular em paisagem com toque, um jogador sem conta nem cadastro abre o site,
  conclui a fase 1, vê a fase 2 liberada e o recorde da fase 1 na tela de recordes,
  fecha e reabre o navegador e encontra o mesmo progresso; joga uma partida do desafio
  até o fim e vê o apelido no top 10; as 100 fases passam no
  `levels:check` do CI e o E2E conclui cada uma pelo atalho de teste; o dono jogou à mão
  as fases 1, 10, 50 e 100 até a bandeira, com média de 55 fps ou mais nos dois
  aparelhos.
- **Como medir:** sem telemetria (o jogo não tem analytics nem rastreio, ADR 0007), o
  sinal é qualitativo: um teste com 5 pessoas que não conhecem o jogo, cada uma no
  próprio aparelho, sem explicação. Observar se passam da fase 1 sem ajuda e quantas
  fases jogam na primeira sessão; uma semana depois, pedir que mostrem a tela de recordes
  e perguntar se voltaram por conta própria e se as fases pareceram repetidas.
  Confirma: 4 de 5 passam da fase 1 sozinhas, a maioria joga 5 ou mais fases e ao menos
  2 voltaram. Derruba: a maioria trava na fase 1 ou não volta, ou "é tudo igual".

### 1a. Fundação técnica
- **Escopo:** Vite + TypeScript + Phaser num pacote só, com as pastas do ADR 0004 e o
  esqueleto de cada camada (cena vazia com a câmera e a escala do ADR 0009, tela de
  título no DOM, `storage` vazio, `domain` com um teste); Biome com a regra de
  importações do `domain`; Vitest com cobertura e `test:quiet`; Playwright com axe e uma
  fumaça que abre o título; CI do ADR 0010; `pnpm-workspace.yaml` com a defesa de
  cadeia (ADR 0003); versões exatas conferidas e anotadas no ADR 0003; cópia dos assets
  para `assets/kenney/` com `SOURCE.md`, teste de hashes e a pasta do pack no
  `.gitignore` (ADR 0008); tokens do `docs/DESIGN.md` num arquivo de variáveis CSS;
  `docs/ROTEIRO-TESTE.md` (ADR 0010). Sem regra de jogo.
- **ADRs:** 0003, 0004, 0008, 0009, 0010.
- **Depende de:** 0a.
- **Pronto quando:** `pnpm dev` abre o título num navegador; lint, typecheck,
  `test:quiet`, build e E2E passam; CI verde; teste de importações falha ao importar
  `phaser` no `domain` (conferido e desfeito).

### 1b. Formato de trecho e fase manual
- **Escopo:** leitura e validação de `.tmj` no `domain` (camadas, spawns,
  propriedades), `pnpm levels:build` só com as fases manuais, normalizando
  `levels/manual/001.tmj` para `levels/generated/001.json` com tileset embutido; prévia
  em PNG (`pnpm levels:preview`) para o agente ver o que desenhou; carregamento sob
  demanda da fase no jogo; fase 1 (tutorial) escrita por um agente no formato do Tiled
  e desenhada com fundo, terreno e câmera seguindo um ponto. Sem jogador.
- **ADRs:** 0004, 0005, 0008, 0012.
- **Depende de:** 1a.
- **Pronto quando:** a fase 1 aparece na tela com a escala certa em 1920×1080 e em
  844×390; o build de fases é determinístico (dois builds, mesmo arquivo).

### 1c. Jogador e física
- **Escopo:** constantes de `physics.ts`, jogador com animação de 2 frames, andar,
  pulo com altura variável, colisão com o terreno, câmera, morte por queda e recomeço,
  bandeira que conclui a fase; entrada por teclado pela abstração de comandos; pausa
  (Esc/P) e pausa por perda de foco; contador de fps de debug só no modo de
  desenvolvimento (ADR 0010).
- **ADRs:** 0004, 0006, 0009.
- **Depende de:** 1b.
- **Pronto quando:** a fase 1 é jogável do início à bandeira pelo teclado; o alcance
  real do pulo (medido) é de pelo menos 4 tiles de altura e de vão.

### 1d. Perigos e coletáveis
- **Escopo:** corações (3, dano, invulnerabilidade, coleta), espinhos com empurrão,
  molas, moedas; morte por 0 corações.
- **ADRs:** 0006, 0008, 0009.
- **Depende de:** 1c.
- **Pronto quando:** os casos-limite de dano do ADR 0006 passam (unidade) e são vistos à
  mão na fase 1.

### 1e. Inimigos
- **Escopo:** andador (vai e volta, vira na borda e na parede) e voador (vai e volta no
  ar); derrota pisando, dano no resto; inimigo derrotado não volta na tentativa. Fase 1
  (tutorial) alongada, apresentando um elemento por vez (pulo, vão, espinho, mola, moeda,
  coração, andador, voador): no teste à mão do 1c, os 100 tiles atuais pareceram curtos
  demais.
- **ADRs:** 0006, 0012.
- **Depende de:** 1d.
- **Pronto quando:** pisar derrota e qualquer outro contato fere, nos dois tipos, na fase 1;
  a fase 1 nova é concluída à mão do início à bandeira.

### 1f. Pontuação, HUD e fim de fase
- **Escopo:** eventos da tentativa e cálculo puro de pontos e bônus de tempo; HUD no
  canvas (corações, pontos, moedas, tempo); tela de fase concluída com o resumo; tela de
  morte e recomeço.
- **ADRs:** 0006, 0009.
- **Depende de:** 1e.
- **Pronto quando:** os exemplos de pontuação do ADR 0006 passam como teste; o resumo da
  fase 1 bate com o que foi feito na partida.

### 1g. Gerador de fases e validador
- **Escopo:** PRNG, curva, sorteio e encaixe de trechos, ativação de spawns por
  densidade e tier, validador de alcançabilidade, `levels:build` e `levels:check` no CI;
  10 trechos provisórios para exercitar o gerador (8 do meio com dificuldades 1, 1, 3, 4,
  6, 7, 9 e 10, mais um de início e um de chegada); as 100 fases geradas.
- **ADRs:** 0013.
- **Depende de:** 1f.
- **Pronto quando:** os casos-limite do ADR 0013 passam; as 100 fases existem, passam no
  validador e abrem no jogo; `levels:check` falha com um arquivo gerado editado à mão.

### 1g2. Temas e inimigos novos
- **Escopo:** pedido depois do teste à mão do 1g ("todas as fases têm a mesma cara").
  Sistema de temas a cada 10 fases com a tabela dos 10 (ADR 0015): troca de terreno e
  decoração da paleta base pelo gerador, fundo com faixa, cor de céu e tom por tema,
  variante de cor dos inimigos por tema; completos os 5 temas que saem só do pack base
  (campo, floresta, deserto, caverna, neve); os 5 de expansão (fazenda, fábrica,
  templo, doces, castelo) usam provisoriamente um tema do pack base (fazenda → campo,
  fábrica → caverna, templo → deserto, doces → neve, castelo → caverna; plano 1g2);
  inimigos novos espinhoso e voador vertical, e o tipo de spawn do item secreto (só o
  spawn, o sorteio de um por fase e o sprite; o efeito, só no desafio, é do 1i2); as 100
  fases regeneradas com os 10 trechos provisórios. Nenhum arquivo novo em
  `assets/kenney/`.
- **ADRs:** 0015, 0014 (inimigos e spawn do item secreto), 0013, 0012, 0008.
- **Depende de:** 1g; ADRs 0014 e 0015 aceitos.
- **Pronto quando:** os casos-limite do ADR 0015 que não dependem das expansões passam;
  `?fase=1`, `11`, `31`, `41` e `71` mostram campo, floresta, deserto, caverna e neve,
  cada um com o seu céu, e com jogador, inimigos e espinhos legíveis; `?fase=21` mostra o
  provisório do campo; espinhoso fere ao ser pisado e voador vertical é derrotado
  pisando, numa fase gerada.

### 1g3. Temas das expansões
- **Escopo:** temas fazenda, fábrica, templo, doces e castelo com terreno e decoração
  das expansões CC0 da Kenney (ADR 0015), no lugar dos provisórios do 1g2: tabela de
  tiles de cada um pela folha numerada da expansão, céu e tom de cada um; fase gerada com
  mais de um tileset embutido (adição ao ADR 0012, no plano); cópia dos arquivos usados
  das expansões para `assets/kenney/<pasta do pack>/` **pelo usuário** (pasta protegida
  por hook), com `License.txt` e SHA-256 no `SOURCE.md` (ADR 0008); as fases 21–30,
  51–70 e 81–100 regeneradas.
- **ADRs:** 0015, 0008, 0012, 0013.
- **Depende de:** 1g2; adição ao ADR 0012 e esclarecimento do ADR 0013 aceitos (plano 1g3).
- **Pronto quando:** os casos-limite restantes do ADR 0015 passam; `?fase=21`, `51`,
  `61`, `81` e `91` mostram fazenda, fábrica, templo, doces e castelo, legíveis; as
  fases 1–20, 31–50 e 71–80 não mudam; o teste de hashes cobre os arquivos novos.

### 1h. Biblioteca de trechos
- **Escopo:** trechos escritos por um agente pelo conversor ASCII (ADR 0012), na paleta
  base, 3 ou mais por dificuldade de 1 a 10 (6 na 1, 4 na 2) e 3 de início, com spawns de
  todos os inimigos e item secreto em lugar difícil em boa parte; rota única sempre
  transitável (a rota alta por trecho e a tag `alt` saem, revisão do ADR 0013 de
  2026-11-23); conferência no build de nenhum inimigo no arco de um salto obrigatório
  (ADR 0012); os 10 trechos provisórios revistos ou refeitos.
- **ADRs:** 0012, 0013, 0014, 0015, 0008.
- **Depende de:** 1g3.
- **Pronto quando:** os casos-limite do arco passam (unidade); as 100 fases regeneradas
  passam no `levels:check` e a 001 fica igual; o dono joga as fases 2, 10 e 31 pelo chão
  até a bandeira e as acha diferentes entre si.

### 1h2. Rotas alternativas contínuas
- **Escopo:** pedido na rodada à mão do 1h. Rota alternativa opcional em toda fase gerada,
  alta ou túnel, do ponto de entrada até a bandeira: camada `routes` (ADR 0012), trechos
  `route-entry`, `route` e de chegada por tipo, sorteio do tipo e da entrada, composição da
  biblioteca, validador por rota, recompensa e perigo variáveis conferidos sobre as fases
  geradas (ADR 0016); arco por rota (ADR 0012); item secreto na rota alternativa (ADR
  0014); `generatorVersion` 4 (o 1h já subiu para 3; mudança de algoritmo, ADR 0013).
  Plano: `docs/plans/1h2-rotas-alternativas-continuas.md`.
- **ADRs:** 0016, 0013, 0012, 0014.
- **Depende de:** 1h; esclarecimento do ADR 0016 e revisão do ADR 0012 aceitos (plano 1h2).
- **Pronto quando:** os casos-limite do ADR 0016 passam (unidade); as 100 fases passam no
  `levels:check` e no E2E, e a 001 fica igual; o dono joga uma fase com rota alta e uma com
  túnel pelas duas rotas até a bandeira.

### 1h3. Plataformas móveis e que caem
- **Escopo:** pedido na rodada à mão do 1h. Plataforma móvel e plataforma que cai no
  `domain`, em passo fixo e sem Arcade (pouso e carona); spawns `mover` e `faller` (ADR
  0012); validador com plataformas; sprites do pack base aprovados na folha numerada;
  trechos que os usam, na rota principal e na alta. Plano (parte A):
  `docs/plans/1h3-plataformas-e-espinho-periodico.md`.
- **ADRs:** 0017, 0016, 0013, 0012, 0014, 0015, 0008, 0009.
- **Depende de:** 1h2.
- **Pronto quando:** os casos-limite de plataformas do ADR 0017 passam (unidade); E2E sobe
  numa plataforma móvel e atravessa um vão maior que o pulo; o dono joga uma fase com as
  duas plataformas até a bandeira.

### 1h3b. Espinho que sobe e desce, espinho que cai do teto
- **Escopo:** espinho periódico e espinho do teto (pedido durante o plano do 1h3, só sob
  teto de passagem) no `domain`, em passo fixo e sem Arcade; spawns `spike-timed` e
  `spike-drop` (ADR 0012); validador, arco e contagem de perigo com os dois; trechos que os
  usam e os que juntam os quatro elementos. Plano (parte B):
  `docs/plans/1h3-plataformas-e-espinho-periodico.md`.
- **ADRs:** 0017, 0016, 0013, 0012, 0014, 0015, 0008, 0009.
- **Depende de:** 1h3.
- **Pronto quando:** os casos-limite de espinhos do ADR 0017 passam (unidade); E2E fere no
  espinho periódico levantado e não abaixado, e passa sob um espinho do teto depois de ele
  cair; o dono joga uma fase com os quatro elementos até a bandeira.

### 1h4. Dificuldade e variedade das fases
A rodada de diagnóstico (2026-11-25) mostrou que o problema era o conteúdo, não só a curva:
principal sob a rota e túnel quase vazios, rotas sempre iguais, voador vertical que não chega
ao chão. O item foi dividido em 1h4a a 1h4f (mais o 1h4b2, mola como caminho; o 1h4e, ponto
de controle, ficou em espera para depois do 1l-a). Plano (todos os subitens):
`docs/plans/1h4-ajuste-da-curva.md`. A rodada de diagnóstico, feita, está no registro do
`docs/ROTEIRO-TESTE.md`.

### 1h4a. Regras e correções
- **Escopo:** curva nova (janela até `tier + 1`, densidade), reta máxima de 10 colunas,
  molas nas fases geradas, pulo sob teto no validador (medido em `physics.ts` e por E2E),
  voador vertical ao alcance (e os trechos que ele reprovar corrigidos), espinho no túnel e
  sob a faixa alta, no máximo 2 tipos de elemento que se mexe por trecho, testes de
  frequência e de molas sobre as fases geradas; `generatorVersion` 5; tabela de notas-alvo
  nova no roteiro. Só o conteúdo mínimo para as conferências passarem.
- **ADRs:** 0013, 0012, 0016, 0017.
- **Depende de:** 1h3b.
- **Pronto quando:** os casos-limite das revisões de 2026-11-25 dos ADRs 0012, 0013, 0016 e
  0017 passam; E2E passa por cima de um espinho sob teto com folga 2 (ou o plano B do plano
  1h4 entra) e 4; as 100 fases passam no `levels:check` e a 001 fica igual.

### 1h4b. Lava e bola de fogo
- **Escopo:** plano curto do subitem (números da bola de fogo, nome do spawn, tile da lava)
  e revisões dos ADRs; sprites derivados do pack em `assets/own/` por script reproduzível,
  com `SOURCE.md` e teste de hashes, aparência aprovada pelo dono por captura antes de
  entrar; lava no terreno (poço e poça; encostar mata), bola de fogo no `domain` em passo
  fixo; regra da passagem com espera (exceção do arco para a bola de fogo); conversor ASCII,
  prévia e cena.
- **ADRs:** 0017, 0012, 0013, 0014, 0015, 0008.
- **Depende de:** 1h4a; revisões do 1h4b aceitas.
- **Pronto quando:** casos-limite da bola de fogo e da passagem com espera passam
  (unidade); E2E morre na lava e passa o poço esperando a bola descer; o dono aprovou a
  aparência.

### 1h4b2. Mola como caminho
- **Escopo:** pedido do dono depois da fase 34 (a mola não tinha utilidade): `springLaunch()`
  em `physics.ts` medida e os números escritos no ADR 0013; lançamento da mola no grafo do
  validador; conferência da travessia com mola no teste da biblioteca e do arco da mola no
  build; os 12 trechos com pilar de mola trocados por travessias (ou outros, até as 25 fases
  passarem); E2E da travessia.
- **ADRs:** 0013, 0012.
- **Depende de:** 1h4b; revisões do 1h4b2 aceitas pelo dono (2026-11-25, aprovado).
- **Pronto quando:** os casos-limite das revisões 1h4b2 dos ADRs 0012 e 0013 passam; o E2E
  corre para a mola segurando a direita e pousa no paredão, e sem segurar cai no vão; 25 das 99
  fases com mola; as 100 fases passam no `levels:check` e a 001 fica igual.

### 1h4c. Rotas variadas
- **Escopo:** rota alternativa com saída (`route-exit`, que devolve a zona à principal) ou
  até a bandeira, de 2 a 5 trechos do meio, com posição e comprimento sorteados, pelo menos 2
  trechos do meio antes da entrada e 1 depois da saída; testes 2 e 4 e recompensa e perigo até
  a saída; não repetição de trechos entre e dentro das fases (pedido do dono, fases 10 e 19);
  `generatorVersion` 6; trechos `route-exit` e `finish` sem rota mínimos para a composição.
  Plano: `docs/plans/1h4c-rotas-variadas.md` (aprovado, 2026-11-25).
- **ADRs:** 0016, 0012, 0013.
- **Depende de:** 1h4a; plano do 1h4c e revisões dos ADRs 0013, 0016 e 0012 aceitos (feito,
  2026-11-25).
- **Pronto quando:** os casos-limite dos ADRs 0013 e 0016 revistos passam; nenhuma fase gerada
  repete um trecho mais de 2 vezes nem uma sequência de 3 trechos de outra; as 100 fases
  passam no `levels:check` e no E2E, e a 001 fica igual.

### 1h4d. Conteúdo
- **Escopo:** trechos refeitos e novos com as regras do 1h4a a 1h4c: principal sob a faixa e
  túnel com desafio a cada 10 colunas ou menos, dificuldades 1 e 2 para nota 3, sequências de
  plataformas que caem, escadas de blocos com voador vertical sobre os degraus, poços e poças
  de lava com bola de fogo, `workshop` e `foundry` com 2 tipos, travessias com mola (1h4b2), 3
  formas de entrada por tipo de rota; a folga de trechos da tabela do plano do 1h4c e a regra
  dos 2 primeiros trechos diferentes no bloco (R3, aprovada; ADR 0013, revisão 1h4d); tabela
  de `levels/README.md`; E2E ajustados. Plano: `docs/plans/1h4d-conteudo.md` (47 trechos
  novos e 11 refeitos, em 6 lotes).
- **ADRs:** 0012, 0013, 0016, 0017.
- **Depende de:** 1h4b, 1h4b2, 1h4c.
- **Pronto quando:** as conferências da biblioteca e das fases geradas passam; o dono joga as
  fases 2, 50 e 100 e a nota de cada trecho fica a até 0,5 do alvo do plano (fora do alvo
  volta ao conteúdo uma vez).

### 1r. Node 26 e pnpm sem Corepack
- **Escopo:** pedido da plataforma (handoff de 2026-12-19, 12-23 e 12-24), prazo por volta de
  abril de 2027. Node 26 em `.nvmrc`, `engines` e CI; `@types/node` na linha 26;
  `scripts/install-pnpm.ts` com teste, no lugar do `pnpm/action-setup`. Feito no branch
  `chore/node-26`, **sem merge** até o dono juntar todos os projetos; até lá a `main` segue
  no Node 24. A imagem de build e o `release.yml` nascem no 1l-a; se ele entrar na `main`
  antes do merge, leva o script junto, no Node 24, e o branch passa tudo para o 26.
- **ADRs:** 0020, 0010.
- **Depende de:** nada. Nenhum item espera por ele.
- **Pronto quando:** no Node 26, lint, typecheck, testes, `levels:check`, build e E2E passam;
  CI verde no pull request do branch; nenhum workflow usa Corepack nem `pnpm/action-setup`;
  no dia do merge, a versão do Node é a 26.x mais nova com mais de 7 dias.

### 1h4f. Rodada final e hashes
- **Escopo:** rodada final do dono pela ficha nas fases da tabela de notas-alvo do plano e
  em 1, 10, 50 e 100 pelas duas rotas, mais uma com lava, uma com escada e uma com mola;
  registro; hashes das fases 1, 10, 50 e 100 fixados em teste.
- **ADRs:** 0013, 0016, 0010.
- **Depende de:** 1h4d.
- **Pronto quando:** as notas ficam no alvo do plano (ou o dono decide fechar depois de uma
  volta ao 1h4d); fases 1, 10, 50 e 100 jogadas até a bandeira pelas duas rotas; as 100
  passam no `levels:check`; hashes fixados.

### 1q-a. Limites no linter
- **Escopo:** as quatro regras de tamanho e complexidade no `biome.json` (testes e fixtures
  fora) e `--error-on-warnings` no `lint`; cada violação do código atual com `biome-ignore`
  de motivo "legado", listada no apêndice do plano. Sem mudar comportamento. Plano:
  `docs/plans/codigo-limpo.md`.
- **ADRs:** 0019, 0010.
- **Depende de:** 1h4f.
- **Pronto quando:** um arquivo novo com função de 61 linhas de código faz o `pnpm lint`
  falhar; um aviso do Biome reprova no CI; o legado passa com as exceções listadas no plano.

### 1k-a. Toque mínimo
- **Escopo:** pedido para a prévia (os testadores jogam no computador e no celular). Botões
  esquerda, direita, pular e pausa no DOM, com vários toques ao mesmo tempo, em `auto`
  (`pointer: coarse` ou primeiro toque); aviso "Gire o aparelho" com pausa; ajuste de escala
  abaixo de 2× conferido em 844×390; tela cheia na pausa e na seleção de fase da prévia; E2E no
  perfil de celular do Playwright. Sem a configuração que força os botões (é do 1k-b).
- **ADRs:** 0009, 0010.
- **Depende de:** 1h4f.
- **Pronto quando:** num celular real em paisagem, a fase 1 vai até a bandeira só pelo toque;
  segurar esquerda e tocar em pular valem juntos; girar para retrato pausa; fase 50 com média
  de 55 fps ou mais nele (pelo `pnpm dev` na rede local).

### 1l-a. Deploy de prévia
- **Escopo:** a infra completa do 1l (Dockerfile, `Caddyfile` com headers e cache, compose,
  `jorge.caddy`, `release.yml` e `release.sh` com a chave `jorge-release` (método do
  `fahledu/0034`), monitoramento, `docs/OPERACAO.md`, Dependabot das
  imagens, HSTS só na borda, atalho `jorge-dc`), no domínio final, com o build de prévia:
  seleção de fase simples (as 100 abertas), aviso "Versão de teste", nada gravado no
  navegador; `scripts/check-dist.ts` confere que o build final não leva nada disso. Pnpm na
  imagem e no `release.yml` pelo `scripts/install-pnpm.ts` (ADR 0020). Revisões
  dos ADRs 0018 e 0007 (plano 1h4, decisão 14) no começo.
- **ADRs:** 0018, 0007, 0009, 0010, 0020.
- **Depende de:** 1k-a; nota de handoff aceita na plataforma; revisões dos ADRs 0018 e 0007
  aceitas.
- **Pronto quando:** deploy de um SHA pelo `release.sh` (imagem do `release.yml`) e volta
  para o anterior pelo `release.sh`, como no `docs/OPERACAO.md`; headers e CSP conferidos no domínio; num notebook e num celular, a
  seleção de fase abre a fase 50 e ela vai até a bandeira; nada gravado no `localStorage`.

### 1q-b. Código limpo: domain e scripts
- **Escopo:** refatoração sem mudar comportamento, uma tarefa por sessão: módulo comum de
  `scripts/` ("ler se existir" e `sha256`) e os dois `catch` que engolem erro; `generator.ts`,
  `tmj.ts`, `level.ts`, `routes.ts`, `reach.ts` e `moving.ts` no `domain`; `chunk-ascii.ts`,
  `level-preview.ts` e `levels.ts` em `scripts/`. Ordem dos sorteios do PRNG intacta. Plano:
  `docs/plans/codigo-limpo.md`.
- **ADRs:** 0019, 0004, 0013, 0010.
- **Depende de:** 1q-a, 1l-a.
- **Pronto quando:** `pnpm levels:build` não altera nenhum arquivo de `levels/generated/`, os
  hashes fixados no 1h4f batem e o `levels:check` passa; nenhuma exceção "legado" sobra no
  `domain` nem em `scripts/`.

### 1q-c. Código limpo: cena da fase
- **Escopo:** média do empurrão e tremor do espinho periódico da cena para o `domain`, com
  teste; `#step` em passos nomeados e `create` dividido; criação de itens, inimigos, perigos,
  bandeira e fundo em módulos de `src/game/`; construtor de `Enemy` e `crop` com objeto de
  opções. Extração, não reescrita: ordem do passo igual e zero alocação por passo. Plano:
  `docs/plans/codigo-limpo.md`.
- **ADRs:** 0019, 0004, 0014, 0017, 0010.
- **Depende de:** 1q-b.
- **Pronto quando:** E2E completo e axe passam; o dono joga o roteiro (fases 1, 10, 50 e 100)
  e o jogo se comporta como antes, com a fase 100 em 55 fps ou mais de média; nenhuma
  exceção "legado" sobra no código.

### 1h4e. Ponto de controle (condicional: só se o teste da prévia pedir)
- **Escopo:** em espera por decisão do dono (2026-11-29): talvez não seja necessário; ele
  decide depois da opinião dos testadores da prévia (1l-a). Se entrar: ponto de controle no
  meio das fases geradas (morrer depois dele recomeça ali). Plano em rascunho:
  `docs/plans/1h4e-ponto-de-controle.md` (tentativa, pontos, relógio, desafio, save, posição
  no gerador, validador, sprite e aviso acessível; as revisões dos ADRs 0014, 0013 e 0012
  ficam no apêndice dele, não aplicadas). Se não entrar, o item sai do roadmap e o plano fica
  como registro.
- **ADRs:** 0014, 0013, 0012, 0007, 0016, 0009, 0008.
- **Depende de:** 1l-a (opinião dos testadores); plano do 1h4e e revisões dos ADRs 0014, 0013
  e 0012 aceitos. Nenhum item depende dele.
- **Pronto quando:** os critérios de aceitação do plano passam; no mínimo, o dono morre depois
  do ponto numa fase de 51 a 100 e recomeça nele; as 100 passam no `levels:check`, a 001
  igual, a lista de trechos das geradas sem mudança e os hashes fixados no 1h4f atualizados.

### 1i. Save, progresso e recordes
- **Escopo:** `storage` com o formato, schema, migração, mescla e tratamento de save
  ilegível, de versão nova e de armazenamento indisponível; fase liberada e recordes por
  fase (pontos, tempo, inimigos, moedas, `contentHash` da fase, conclusões); apagar progresso; "Novo recorde!" no fim da fase. Só o modo livre; a partida do desafio,
  o top 10 e `storySeen` entram no formato no 1i2 e no 1j2, ainda na versão 1 (nada
  publicado antes do 1l-b: a prévia do 1l-a não grava nada; ADR 0014).
- **ADRs:** 0004, 0006, 0007.
- **Depende de:** 1f, 1q-c.
- **Pronto quando:** os casos-limite do ADR 0007 passam (unidade, com fixture da
  versão 1); recarregar a página mantém o progresso.

### 1i2. Modo desafio: partida, vidas e top 10
- **Escopo:** pedido depois do teste à mão do 1g. Regras puras da partida no `domain`
  (começo, morte, vida extra que não volta, conclusão, fim de jogo, zerar, desistir,
  tentativa interrompida); item secreto só no desafio; vidas no HUD; partida no save com
  `id` e `seq` contra outra aba; top 10 com a ordem e a validação do apelido, mescla
  entre abas; conclusão no desafio grava também no livre. Entrada provisória
  `?modo=desafio` só no `pnpm dev` (os menus são do 1j).
- **ADRs:** 0014, 0007, 0004.
- **Depende de:** 1i, 1g2; ADR 0014 aceito (com as mudanças no 0007).
- **Pronto quando:** os casos-limite do ADR 0014 passam (unidade); no `pnpm dev`, pegar
  a vida extra, morrer, fechar a aba no meio de uma fase e voltar mostra as vidas certas
  e o item ausente.

### 1j. Menus, seleção de fase e recordes
- **Escopo:** título com a escolha do modo ("Livre", "Desafio" com "Continuar
  partida" ou "Nova partida"), seleção de fase do livre (liberadas e o recorde de cada
  uma), tela de recordes (total, fases concluídas, por fase pontos e tempo) e top 10 do
  desafio, pausa (continuar, recomeçar, sair; no desafio, aviso de que sair custa uma vida,
  e "Desistir da partida"), fim da partida com a janela do apelido, configurações
  (reduzir efeitos, controles de toque, apagar progresso com confirmação, que apaga
  também o top 10), créditos com o aviso de onde o progresso e o apelido ficam, fim de
  jogo do livre, aviso de versão nova, "Carregando" e "Erro de tela"; textos pt-BR do
  mockup. Antes de codar, a sessão principal atualiza mockup e `docs/DESIGN.md` com as
  telas novas (modo, vidas no HUD, fim da partida, top 10) e o usuário aprova.
- **ADRs:** 0014, 0007, 0009.
- **Depende de:** 1i2.
- **Pronto quando:** todas as telas navegáveis só por teclado; axe sem violações em
  cada uma; a fumaça do ADR 0010 passa completa; uma partida do desafio vai do título ao
  apelido no top 10 só pelo teclado.

### 1j2. Historinha da fase 1
- **Escopo:** janela em HTML (diálogo modal sobre o canvas) que conta a história do jogo
  e do Jorge e explica como ganhar e perder pontos e, no desafio, vidas. Aparece antes
  da fase 1 na primeira vez (em qualquer modo), marcada no save (`storySeen`) só ao
  fechar ou pular; botão "Pular"; reaberta pelo menu ("Como jogar"). Acessível pelo
  ADR 0009: foco no primeiro botão, Esc fecha, sem tempo para ler, sem animação com
  reduzir efeitos. Texto: rascunho do architect no plano do item, a partir das regras
  dos ADR 0014; o usuário aprova antes de ir para `strings.ts`.
- **ADRs:** 0009, 0014, 0007.
- **Depende de:** 1j.
- **Pronto quando:** na primeira visita a historinha abre antes da fase 1, "Pular" e Esc
  fecham e ela não volta ao recarregar; abre de novo pelo menu; axe sem violações; lida
  pelo Narrador do começo ao fim.

### 1k-b. Toque completo
- **Escopo:** o que o 1k-a deixou: configuração que força os controles de toque ligados ou
  desligados (ADR 0007), tela cheia no título, casos-limite de controle do ADR 0009 com os
  menus completos.
- **ADRs:** 0009, 0007, 0010.
- **Depende de:** 1j2, 1k-a.
- **Pronto quando:** os casos-limite de controle do ADR 0009 vistos num celular real, com os
  menus; fase 50 com média de 55 fps ou mais nele.

### 1l-b. Deploy da versão final
- **Escopo:** troca a prévia pela versão final no mesmo domínio e infra do 1l-a: build sem a
  seleção de fase da prévia nem o aviso, com o save, os modos e os menus; primeira versão
  publicada do save (fixture da versão 1, ADR 0007); `docs/OPERACAO.md` atualizado.
- **ADRs:** 0018, 0007, 0010.
- **Depende de:** 1k-b, 1l-a.
- **Pronto quando:** deploy de um SHA pelo `release.sh` e volta para o anterior; headers e CSP
  conferidos no domínio; o critério "MVP entregue quando" cumprido.

## Fase 2 (proposta): ranking global e save na nuvem

Não é prioridade e não tem data: o usuário escolhe se e quando ela entra, ao fechar a
Fase 1. Nada desta fase é regra (sem ADR Aceito) e a Fase 1 continua 100% estática,
sem backend. Do lado do MVP, o preparo é só o que custa pouco: recordes por fase com
pontos, tempo, inimigos, moedas e o `contentHash` da fase (ADR 0013, ADR 0007), e o
domínio determinístico (ADR 0004), com o que a nota "pontuação conferível" do ADR 0014
diz para não fechar.

- **Objetivo:** quem quiser compara a própria pontuação com a de outros jogadores e
  leva o progresso de um aparelho para outro.
- **Itens (alto nível, a detalhar em planos):** serviço de backend com banco; envio de
  resultado de fase; ranking global (total e por fase); save na nuvem com a mescla do
  ADR 0007; identidade do jogador; moderação; deploy do backend na VM.
- **O que a fase terá de decidir (cada um vira ADR antes do código):**
  - **Identidade:** anônimo com apelido e token no navegador, ou login pela conta
    fahledu (introspecção e sessão central da plataforma, `fahledu/0015` e
    `fahledu/0016`); o que acontece com o save local ao entrar.
  - **Moderação de apelido** num jogo público: lista de bloqueio, revisão, denúncia,
    apelido padrão gerado.
  - **Antifraude de pontuação:** o servidor revalida (replay das entradas sobre a fase
    de `seed` e `contentHash` conhecidos exige física determinística, o que a engine não
    garante entre aparelhos) ou só aplica limites plausíveis por fase (pontos máximos,
    tempo mínimo, inimigos e moedas existentes), mais limite de envio.
  - **LGPD e dados pessoais:** o apelido (e o e-mail, se houver login) passa a ser dado
    pessoal; base legal, retenção, exclusão a pedido, aviso de privacidade.
  - **Backend e banco:** stack (alinhar com a plataforma), banco próprio ou não,
    `mem_limit` dentro do orçamento da VM (`fahledu/0019`), backup com restauração
    testada, janela de job.
  - **Recordes feitos em versão antiga da fase** (`contentHash` diferente): entram ou
    não no ranking global.

## Para depois

Tudo o que foi cortado de uma fase ou do "Fora de escopo" de um plano e vale lembrar,
uma linha cada, com a origem, sem detalhar nem ordenar. Ex.:
`- Exportar relatório em CSV (fora de escopo do plano 2b)`. Ninguém implementa daqui
direto: ao fechar uma fase, o usuário escolhe o que vira item da próxima; o escolhido
sai desta lista, e o descartado também.

- Fases especiais e chefes a cada 10 fases, feitas à mão (fora do MVP)
- Mais inimigos: bola de espinhos, saltador, andador grande de 2 pisões (desenhos sem uso na folha de personagens), atiradores (fora do MVP)
- Chaves e portas, blocos "?" com itens e poderes (fora do MVP)
- Água nadável e escadas (fora do MVP)
- Sons e música, com pack CC0 (fora do MVP)
- Controle (gamepad) (fora do MVP)
- PWA: instalar na tela inicial e jogar offline (fora do MVP)
- Vários jogadores com saves separados no mesmo navegador (fora do MVP)
- Exportar e importar o save, para não perder progresso ao limpar o navegador (fora do MVP)
- Remapear teclas (fora do MVP)
- Conquistas e estatísticas (fora do MVP)
- Fonte pixel com licença OFL nos títulos dos menus (fora do MVP, ADR 0009)
- Outros idiomas (fora do MVP)
- Plataformas atravessáveis por baixo (fora de escopo do plano 1c)
- Voador com trajetória em onda (fora de escopo do plano 1e; o vertical entrou no 1g2)
- Passagem secreta (bloco falso, parede atravessável) levando ao item secreto (fora do MVP, ADR 0014)
- Quique mais alto ao pisar no inimigo segurando o pulo (fora de escopo do plano 1e)
- Pontos flutuando no lugar do inimigo derrotado ou da moeda (fora de escopo do plano 1f)
- Tempo-alvo do bônus visível durante a fase (fora de escopo do plano 1f)
- Morros do fundo acompanhando a altura do chão ao longo da fase (fora de escopo do plano 1g)
- Fases além das 100, geradas sem fim (fora de escopo do plano 1g)
- Apresentar o espinhoso e o voador vertical ao jogador antes do primeiro encontro (fora de escopo do plano 1g2)
- Cenário grande das expansões (estufa, canos, máquinas, mesa de doces) como fundo ou objeto das fases dos temas (fora de escopo do plano 1g3)
- Plataforma móvel vertical e outros tipos de rota alternativa além de alta e túnel (fora de escopo do plano 1h)
- Rota alta e túnel apresentados no tutorial (fase 1 manual com rota alternativa) (fora de escopo do plano 1h2)
- Pista visual própria na entrada da rota alternativa (brilho, ícone), além da decoração do trecho (fora de escopo do plano 1h2)
- Recorde e resumo da fase dizendo por qual rota o jogador foi (fora de escopo do plano 1h2)
- Plataformas e espinho periódico apresentados no tutorial (fase 1 manual) (fora de escopo do plano 1h3)
- Inimigo andando sobre plataforma móvel ou que cai (fora de escopo do plano 1h3)
- Nível de dificuldade escolhido pelo jogador (fácil, normal, difícil) (fora de escopo do plano 1h4)
- Plataforma que some e volta em ciclo (fora de escopo do plano 1h4)
- Parede ou teto que esmaga em ciclo (fora de escopo do plano 1h4)
- Obstáculo que rola na direção do jogador, como pedra ou barril (fora de escopo do plano 1h4)
- Bloco que quebra ou solta item quando batido por baixo (fora de escopo do plano 1h4)
- Esteira (fora de escopo do plano 1h4)
- Corda ou cipó para subir (fora de escopo do plano 1h4)
- Duas rotas alternativas na mesma fase (fora de escopo do plano 1h4)
- Bola de fogo em poça rasa de lava (fora de escopo do plano 1h4b)
- Lava animada, com ondas e brilho (fora de escopo do plano 1h4b)
- Lava que sobe ou desce durante a fase (fora de escopo do plano 1h4b)
- Medida de semelhança entre fases inteiras de blocos diferentes (proporção de trechos em comum) (fora de escopo do plano 1h4c)
- Mais de um ponto de controle por fase, nas fases mais longas (fora de escopo do plano 1h4e; depende do 1h4e entrar)
- Ponto de controle gravado no save, para continuar dele depois de fechar a aba (fora de escopo do plano 1h4e; depende do 1h4e entrar)
- Ponto de controle na fase 1, apresentado no tutorial (fora de escopo do plano 1h4e; depende do 1h4e entrar)
- Quantas vezes o jogador voltou ao ponto de controle, no resumo da fase ou nos recordes (fora de escopo do plano 1h4e; depende do 1h4e entrar)
- Ranking global top 100 do desafio no servidor, com pódio dos 3 melhores: exige
  pontuação conferível (nota do ADR 0014), moderação de apelido e LGPD, `connect-src` na
  CSP (ADR 0018) e integração com a plataforma fahledu; detalhe na Fase 2 (fora do MVP)
