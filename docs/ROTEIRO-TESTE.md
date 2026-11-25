# Roteiro de teste à mão

Antes de fechar um item que mexe em física, trechos ou controles (ADR 0010). Usado a
partir do item 1c: antes dele não há fase jogável. Anote o resultado no fim deste arquivo
ou na mensagem do commit.

## Preparação

1. `pnpm install` e `pnpm build` (o build tem de passar).
2. **Notebook:** `pnpm dev` e abra `http://localhost:5190` no Chrome.
3. **Celular na mesma rede Wi-Fi:** `pnpm dev --host` e abra no celular o endereço
   `Network:` que o Vite mostra (porta 5190). Segure o celular deitado (paisagem).
4. **Firefox e WebKit** (o E2E só roda Chromium): repita o passo 2 no Firefox e, se tiver
   acesso a um Mac ou iPhone, no Safari.
5. Contador de fps: aparece só no `pnpm dev`, no canto superior direito do jogo, com o fps
   atual e a média dos últimos 30 s (atualiza 2 vezes por segundo). No build de produção
   ele não existe.
6. Outra fase: só no `pnpm dev`, `http://localhost:5190/?fase=N` (1 a 100) abre a fase N ao
   clicar em "Jogar"; valor inválido abre a 1. No jogo publicado abre sempre a 1 até a
   seleção de fases (1i e 1j).

## O que fazer

Para cada fase **1, 10, 50 e 100**, no notebook (teclado) e no celular (toque):

- Jogue do início até a bandeira. Anote se conseguiu, quantas tentativas e qualquer trecho
  impossível ou injusto.
- Controles: andar, pular baixo (toque curto) e alto (segurado), pausar (Esc/P no teclado,
  botão no celular), voltar do jogo depois de trocar de aba.
- Perigos e coletáveis: o espinho tira 1 coração do topo, empurra e faz piscar; tocar
  outro espinho piscando não tira coração; com 0 corações (ou caindo num buraco) o
  personagem vira anjinho e sobe até sair da tela, e a fase recomeça com tudo de volta;
  a mola leva até a plataforma alta das moedas; moedas e coração somem ao serem pegos.
  Com "Reduzir efeitos" do sistema ligado: transparência fixa em vez de piscar, e o
  anjinho some parado no lugar.
- Inimigos: o andador vai e volta, virando na parede e na beira da mesa; o voador vai e
  volta no ar. Cair em cima derrota (vira de cabeça para baixo e cai para fora da tela) e
  faz quicar, nos dois; encostar de lado ou bater por baixo tira 1 coração e empurra;
  piscando, encostar não fere, mas o pisão vale; o derrotado não volta até a fase
  recomeçar. Com "Reduzir efeitos": o derrotado some parado, de cabeça para baixo.
- HUD (topo): corações, moedas, pontos com 6 dígitos, tempo subindo e "FASE 1", legível
  em 1920×1080 e no celular. Moeda soma 10, andador 100, voador 200, coração 0.
- Resumo da bandeira: anote inimigos, moedas e o tempo da partida e confira a tabela
  (quantidade × pontos, 510 da fase 1, bônus de 10 por segundo abaixo de 0:45, total).
  O foco fica em "Jogar de novo", e Enter recomeça com o HUD zerado.
- Aviso de tentativa perdida: "Ops! Você caiu." no buraco e "Ops! Acabaram os corações."
  sem corações, com "Recomeçando a fase 1…"; some quando a fase recomeça, com tudo zerado.
- Pausa: a linha mostra fase, tempo com décimos e pontos; espere alguns segundos pausado
  e confira que o tempo continua de onde parou.
- Fase 1: aparecem um de cada vez, nesta ordem, o pulo, o vão, a moeda, o espinho, a mola,
  o coração, o andador e o voador. Anote se a fase ainda parece curta.
- Imagem: pixels nítidos (sem borrão), sem faixas pretas fora do lugar, sem tremor da
  câmera com "Reduzir efeitos" ligado.
- Fases geradas (2 a 100, com `?fase=N`): os morros do fundo ficam logo acima do chão do
  início; nas junções dos trechos, grama e terra têm a borda certa (sem degrau cortado no
  meio do tile); a bandeira é alcançável só pulando. Anote a fase e a coluna de qualquer
  junção estranha (`pnpm levels:preview levels/generated/NNN.json` mostra a fase em PNG).
- Temas (ADR 0015), com `?fase=N` no `pnpm dev`: `1` campo, `11` floresta, `21` fazenda,
  `31` deserto, `41` caverna, `51` fábrica, `61` templo, `71` neve, `81` doces e `91`
  castelo, cada um com o seu céu, faixa de morros, terreno e decoração, sem emenda entre o
  céu e a faixa nem borda errada nas junções; decoração que não parece plataforma;
  jogador, espinho, moeda, inimigo e bandeira legíveis (caverna, fábrica e castelo em
  especial). Jogue uma fase de cada tema até a bandeira.
- Inimigos novos (a partir da fase 31 e 41, ex.: `?fase=42`): o espinhoso (robô com broca)
  fere ao ser pisado e não é derrotado; o voador vertical (bloco de cara brava) sobe e
  desce e é derrotado pisando, somando 200. `?fase=42&segredo=1` mostra a gema do item
  secreto (sem efeito até o 1i2); sem `segredo=1` ela não aparece.
- **Fps:** com o contador, fique 30 s numa parte movimentada da fase e anote a média.
  Meta: 60. Mínimo aceitável: 55 de média. Abaixo disso, o item não fecha.

## Trechos com rota única (item 1h)

No notebook com teclado, pelo `pnpm dev` com `?fase=N`: fases **2, 10 e 31**, só pelo chão,
até a bandeira. Anote se concluiu, quantas tentativas e:

- se alguma plataforma bate na cabeça de quem anda por baixo ou bloqueia a passagem;
- se a fase pareceu repetida de outra já jogada (2 e 10 em especial);
- qualquer trecho injusto: inimigo no pouso de um salto, salto que parece impossível,
  espinho invisível, com a fase e o que havia ali (`pnpm levels:preview
  levels/generated/NNN.json` ajuda a achar a coluna).

O ajuste da curva, com a ficha por fase e a nota de 1 a 5, fica no item 1h4.

## Rotas alternativas (item 1h2)

No notebook com teclado, pelo `pnpm dev` com `?fase=N`: fase **2** (rota alta) e fase **11**
(túnel), cada uma duas vezes até a bandeira, uma por cada rota.

- **Rota alta (fase 2):** a subida é o pilar com a placa de seta em cima; lá em cima a faixa segue
  até a bandeira, com vãos de até 3 tiles. Confira que dá para ir até o fim sem descer, que
  cair de um vão leva à rota de baixo e que dá para voltar andando até o pilar. Na outra
  vez, ignore a faixa: a rota de baixo chega sozinha à bandeira e nada bate na cabeça onde é
  preciso pular.
- **Túnel (fase 11):** depois de subir o degrau, a fileira tem um buraco que mata e, perto
  da placa de seta, o buraco que leva ao túnel. Caia no certo e ande até a bandeira sem
  pular. Na outra vez, pule os buracos e siga por cima.
- Anote em cada fase qual rota pareceu pagar mais (moedas, gema) e qual pareceu mais
  perigosa, e se alguma volta ficou longa demais (decisão 5 do plano 1h2, revista no 1h4).
- `pnpm levels:preview levels/generated/NNN.json` mostra a zona da rota em rosa e os
  pontos de entrada com um `E`.

## Plataformas (item 1h3)

No notebook com teclado, pelo `pnpm dev` com `?fase=N`: fase **21** (trecho `crumble`, com as
duas plataformas) até a bandeira; se sobrar tempo, fase **31** (plataforma móvel na rota alta).

- **Plataforma móvel (tábua):** espere na beira até ela chegar, suba e fique parado: ela leva
  até o outro lado, também na volta, sem escorregar. Pule de cima dela: o pulo é igual ao do
  chão. Passe por baixo e pule através dela: não bate a cabeça e pousa em cima na descida.
- **Plataforma que cai (nuvem):** pise nela; ela treme meio segundo e cai, e quem fica cai
  junto. Volte e confira que ela está de novo no lugar uns 3 s depois. Com "reduzir efeitos"
  do sistema ligado, ela cai sem tremer.
- Morra ou caia de propósito: no recomeço, as plataformas voltam ao começo do ciclo.
- Anote se alguma espera pareceu longa demais ou se o pouso falhou (atravessou a plataforma
  descendo), com a fase e a coluna. `pnpm levels:preview levels/generated/NNN.json` mostra a
  plataforma no início do trilho, com o trilho tracejado.

## Espinhos que se mexem (item 1h3b)

No notebook com teclado, pelo `pnpm dev` com `?fase=N`: fase **63** (trecho `workshop`, com os
quatro elementos: tábua, nuvem, espinho que sobe e desce e espinho no teto) até a bandeira; se
sobrar tempo, fase **55** (espinho periódico, e espinho do teto também sob a faixa alta).

- **Espinho que sobe e desce:** fique ao lado e olhe o ritmo: levantado 1,5 s, desce, fica
  abaixado e, pouco antes de subir, aparece só a ponta tremendo. Encoste nele levantado: perde
  um coração e é empurrado. Passe por cima dele abaixado: nada acontece. Parado em cima dele
  enquanto só a ponta aparece, não fere. Com "reduzir efeitos" ligado, a ponta não treme.
- **Espinho no teto:** chegue à coluna ao lado dele, embaixo do bloco: ele treme meio segundo
  e cai; espere ele sumir no chão e passe sem dano. Uns 3 s depois ele está de novo no teto.
  Pare embaixo dele: ele cai em cima e tira um coração. Ande por cima do bloco: ele não cai.
  Com "reduzir efeitos", em vez de tremer ele desce um pouco e para.
- Morra ou caia de propósito: no recomeço, os espinhos voltam ao começo do ciclo e ao teto.
- Anote se o aviso da ponta ou do teto pareceu curto demais para reagir, com a fase e a
  coluna. Na prévia (`pnpm levels:preview levels/generated/NNN.json`), o periódico aparece
  levantado com um `T` e o do teto virado com um `D` e a coluna da queda tracejada.

## Ajuste da curva (item 1h4)

Duas rodadas pelo `pnpm dev` com `?fase=N`, no notebook com teclado. Plano:
`docs/plans/1h4-ajuste-da-curva.md`.

- **Diagnóstica** (antes de mexer no código): fases **20, 50, 63 e 100**.
- **Final** (item 1h4f): as fases da tabela abaixo e **1, 10, 50 e 100** pelas duas rotas,
  mais uma com lava, uma com escada e uma com mola.

Jogue cada fase até a bandeira, sem forçar morte, como um jogador jogaria. Preencha uma ficha
por fase e copie o resumo para o registro abaixo.

**Nota de dificuldade:** 1 = muito fácil, passei sem prestar atenção; 2 = fácil, pede um pouco
de atenção; 3 = na medida, morri algumas vezes; 4 = difícil, várias tentativas; 5 = difícil
demais, quase desisti.

Alvos revistos depois da rodada diagnóstica (decisão 2 do plano); a fase 1, tutorial, fica
fora. Vale meio ponto (3,5).

| Fase | 2 | 10 | 20 | 31 | 50 | 63 | 80 | 100 |
|---|---|---|---|---|---|---|---|---|
| Nota-alvo | 3 | 3 | 3,5 | 3,5 | 4 | 4 | 4,5 | 4,5 |

A nota vale por trecho da fase (antes da bifurcação, principal depois dela e rota
alternativa): cada um a até 0,5 do alvo, a alternativa igual ou acima da principal. Nenhum
trecho abaixo de 3, nenhuma nota 5, e a nota não cai mais de 0,5 de uma fase para a seguinte
da tabela.

**Ficha (uma por fase):**

```
Fase:
Concluiu? (sim/não)        Tentativas:        Tempo da que concluiu:
Mortes por causa: buraco __  inimigo __  espinho fixo __  espinho que se mexe __  plataforma __
Nota de dificuldade (1 a 5):
Rota usada: principal / alta / túnel
Coração: pegou? (sim/não)  valeu o risco? (sim/não/fácil demais)
Plataformas e espinhos que se mexem: espalhados ou juntos? em que parte da fase?
Espinho do teto acertou alguma vez? (sim/não)
Alguma volta à entrada da rota pareceu longa? (coluna)
Fps médio em 30 s (só 50 e 100):
Observações (com a coluna, se der):
```

O fps aparece no canto da tela no `pnpm dev`. A coluna é a posição em tiles: pela prévia
`pnpm levels:preview levels/generated/NNN.json`, ou pelo `window.__jorgeTest` no build e2e.

## Registro

| Data | Item | Aparelho e navegador | Fase | Concluiu? | Fps médio (30 s) | Observações |
|---|---|---|---|---|---|---|
| 2026-11-18 | 1c | Notebook, Edge (Chromium), monitor de 120 Hz | 1 | sim | 115 | Plataforma da linha 7 fora do pulo, como previsto (mola, 1d). Fase curta demais: alongar no 1e. |
| 2026-11-19 | 1d | Notebook, Edge (Chromium), monitor de 120 Hz | 1 | sim | 120 | Morte em todos os buracos e por 0 corações no espinho; piscando, o espinho não fere; coração da plataforma recuperou 1; moedas coletadas; pausa com Esc e P. "Reduzir efeitos" sem efeito (lido só ao abrir; agora acompanha o sistema) e personagem olhando para o lado oposto ao andar: corrigidos depois e conferidos à mão no mesmo dia. |
| 2026-11-19 | 1e | Notebook, Edge (Chromium), monitor de 120 Hz | 1 (180 tiles) | sim, cerca de 4 vezes | 118 | Pisão e morte testados em todos os inimigos (mortes forçadas de propósito). Tamanho da fase 1 melhor. |
| 2026-11-20 | 1g | Notebook (navegador não anotado) | 2, 10, 50, 70 e 100 | 2, 10 e 50 sim; 70 não | 117 na fase 100 (119 em 30 s) | Todas as fases com a mesma cara (fundo, terreno, inimigos, espinhos): variedade pedida ao roadmap. Pedido também: limite de vidas com game over e vida extra persistente. |
| 2026-11-24 | 1h3 | Notebook (navegador não anotado) | 21 | sim | — | A tábua levou e a nuvem tremeu e caiu; nada estranho na carona. Dúvida se os vãos do `crumble` (5 e 6 colunas) dariam para pular sem as plataformas: não dão (o pulo alcança 4,99 tiles). |
| 2026-11-25 | 1h4 (diagnóstica) | Notebook (navegador não anotado) | 20 | sim, pelas duas rotas | — | Nota 3 (alvo 3), entre 3 e 3,5: rota de baixo 2 (mais fácil que o alvo), rota alta 3. |
| 2026-11-25 | 1h4 (diagnóstica) | Notebook (navegador não anotado) | 50 | sim, pelas duas rotas | 121 (120,9 em 30 s) | Antes da bifurcação: nota 1. Depois: por baixo (túnel) nota 1, por cima (principal) nota 3 (alvo 3 a 4). Uma primeira passada (nota 0, só andando, sem ver dois caminhos) foi desconsiderada pelo dono; ao voltar para medir o fps, a fase estava diferente (provável fase errada ou cache; nada mudou no código nem nas fases). |
| 2026-11-25 | 1h4 (diagnóstica) | Notebook (navegador não anotado) | 63 | sim, pelas duas rotas | — | Antes da bifurcação: nota 3. Depois: rota de baixo nota 1, quase nada (um inimigo só e o resto uma reta); rota alta nota 3, quase 4 (alvo 4). |
| 2026-11-25 | 1h4 (diagnóstica) | Notebook (navegador não anotado) | 100 | sim, pelas duas rotas | 120 (118,6 em 30 s) | Antes da bifurcação: nota 3. Depois: rota de baixo nota 2, rota alta nota 4 (alvo 4 a 5). O que sobe e desce logo no começo (voador vertical da coluna 27) não chega ao chão: parado embaixo, não pega; visto também em outra fase. |
