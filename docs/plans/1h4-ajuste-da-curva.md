# Dificuldade e variedade das fases (antes: ajuste da curva)

- Item do roadmap: 1h4, dividido em 1h4a a 1h4f (decisão 1)
- Status: Aprovado (2026-11-25, revisão depois da rodada de diagnóstico; a versão aprovada em
  2026-11-24 está no git)

## Por que o plano mudou

A rodada de diagnóstico (registro de 2026-11-25 no `docs/ROTEIRO-TESTE.md`) desmentiu a
premissa da versão aprovada ("o problema é a curva"). O problema é o conteúdo:

- a rota de cima fica perto do alvo; a de baixo (principal sob a faixa alta, e o túnel) fica
  em 1 ou 2, quase vazia. Os trechos de rota são mais da metade da fase (ADR 0016), então
  metade da fase é só andar;
- antes da bifurcação a nota não sobe (1 na 50, 3 na 100). Causa provável: a entrada da rota
  pode cair na 1ª posição do meio, e aí "antes da bifurcação" é só o trecho de início, que não
  tem inimigo;
- o voador vertical não chega a quem anda embaixo (alcance de 3 células, `src/domain/enemies.ts`,
  e spawns altos nos trechos);
- as rotas ficam sempre no mesmo lugar e da mesma forma ("tudo muito parecido");
- nenhuma fase passou do alvo; fps folgado (121 na 50, 120 na 100): a tarefa de desempenho sai.

O dono subiu o alvo (a mais fácil das geradas no mínimo 3, a mais difícil quase 5) e pediu
elementos novos, com referência nas mecânicas do gênero (não em conteúdo: nada de nomes,
personagens, arte, música ou fases de outros jogos; só sprites CC0 já aceitos, ADR 0008, e
nomes próprios do Jorge).

## Decisões pendentes

**Resolvida (2026-11-25, mola como caminho, item 1h4b2):** depois da fase 34 o dono pediu "um
vão longo que precise usar a mola". As revisões 1h4b2 dos ADRs 0013 e 0012 foram **aceitas**
(2026-11-25), com os números medidos por `springLaunch()`:
- *Aprovado pelo dono:* **travessia com paredão** (ADR 0013, molas): a mola na borda de um vão
  de 2 colunas (poço sem fundo ou de lava), pouso 5 ou 6 linhas acima. Sem mudar a física.
- *Descartado:* vão plano longo com impulso horizontal da mola. Com a
  física de hoje a mola não atravessa na mesma altura mais que o pulo comum (5 colunas vazias
  nos dois casos, 6 no pulo com o coyote), porque ela lança 13 px antes da célula; o vão plano
  pede mudar a física da mola (ADR 0014), o pouso de toda mola e o E2E da fase 1.
- O pilar com moedas e a mola de atalho saem dos 12 trechos (`bluff` a `crown`); o pilar pode
  ficar como terreno, sem mola, se o trecho quiser as moedas no alto pelos degraus.

Resolvidas (2026-11-25): o dono aprovou todas as suposições recomendadas e respondeu às
perguntas (abaixo). As revisões do 1h4a foram escritas nos ADRs 0012, 0013, 0016 e 0017
(revisão de 2026-11-25); as dos outros subitens entram no começo de cada um (1h4b: 0012,
0013, 0014, 0017; 1h4c: 0012, 0013, 0016; 1h4e: plano próprio; 1l-a: 0007, 0011), como
"Revisões de ADR propostas" diz. Até lá não são regra (ADR 0001).

1. **Divisão do item.** *Suposição:* o 1h4 vira seis subitens, cada um com commit e teste
   próprios (detalhe em "Tarefas por agente"):
   - **1h4a. Regras e correções:** curva, voador vertical, reta máxima, pulo sob teto,
     frequência dos elementos que se mexem, molas (só regras, código e testes; conteúdo
     mínimo para passar).
   - **1h4b. Lava e bola de fogo:** sprites, terreno novo, entidade nova, regra da passagem
     com espera.
   - **1h4c. Rotas variadas:** rota com saída, posição e comprimento sorteados, formas novas
     de entrada.
   - **1h4d. Conteúdo:** trechos refeitos e novos com tudo acima; rodada curta do dono em 3
     fases.
   - **1h4e. Ponto de controle:** plano próprio (decisão 12).
   - **1h4f. Rodada final e hashes.**
   Ordem: as regras antes do conteúdo, para os trechos serem escritos uma vez só.

2. **Notas-alvo novas** (pedido do dono). *Suposição:* a fase 1 (tutorial manual) **fica
   fora** da tabela: ela ensina um elemento por vez e a hipótese do MVP mede justamente se
   leigos passam dela sem ajuda; endurecê-la iria contra isso. Tabela para a ficha do roteiro
   (escala de 1 a 5, com meio ponto, como o dono já usou):

   | Fase | 2 | 10 | 20 | 31 | 50 | 63 | 80 | 100 |
   |---|---|---|---|---|---|---|---|---|
   | Nota-alvo | 3 | 3 | 3,5 | 3,5 | 4 | 4 | 4,5 | 4,5 |

   - A nota vale **por trecho da fase**: antes da bifurcação, principal depois dela e rota
     alternativa. Cada uma fica a até 0,5 do alvo; a alternativa fica igual ou acima da
     principal (ADR 0016: ela é a desafiadora).
   - Piso: nenhuma fase gerada abaixo de 3 em nenhum trecho. Teto: nenhuma nota 5 ("quase
     desisti"); "quase 5" é 4,5.
   - Ao longo da tabela a nota não cai mais de 0,5 de uma fase para a seguinte.
   - O qa troca a tabela do roteiro depois da aprovação.

3. **Curva** (revisão do ADR 0013). *Suposição:* fica a janela da versão aprovada (`tier + 1`
   com peso 1); a densidade sobe para `0,8 + 0,2 × (n − 1) / 99` (0,80 na fase 2, 0,82 na 10,
   0,86 na 31, 0,90 na 50, 1,0 na 100). O motivo da cautela anterior (fps da 100 não medido)
   caiu: 120 fps. O grosso do ganho vem do conteúdo (decisões 4, 9 e 11); a curva só não pode
   segurar.

4. **Reta máxima** (regra nova, ADR 0013): resposta direta ao "muito tempo só andando".
   *Suposição:* em todo trecho do meio, de rota e de chegada, nenhuma sequência de mais de
   **10 colunas** seguidas sem desafio, contada separadamente na principal e na zona da rota.
   Desafio numa coluna: vão, espinho (de qualquer tipo), lava, plataforma, bola de fogo, degrau
   de 2 linhas ou mais, ou célula do trilho de um inimigo do trecho. Por quê 10: cerca de 1,6 s
   correndo a 6 tiles/s (`physics.ts`). Inimigo conta mesmo que a densidade o desligue: é a
   conta do trecho, determinística; com a densidade de 0,8 ou mais, quase todos ficam. O
   trecho de início fica isento (é onde o jogador nasce). Conferido no `library.test.ts`.

5. **Voador vertical que não chega ao chão** (regra nova, ADR 0012). *Suposição:* conferência
   no build, sem mudar o alcance: seja `g` a primeira linha sólida abaixo do spawn do `flyer-v`
   na coluna dele; a última célula do trilho tem de ser `g − 2` ou mais baixa (a linha da
   cabeça de quem está em pé ali). Sem chão na coluna → falha. O erro diz o arquivo, o id e a
   coluna; os trechos errados (a fase 100, coluna 27, é um) são corrigidos no 1h4a.
   Alternativa: o trilho do `flyer-v` desce sempre até o chão; muda todos os trilhos de uma
   vez e pode criar paredes de dano altas; descartada.

6. **Espinhos no túnel e pulo sob teto** (decisão 5 da versão aprovada, resolvida pelo dono;
   ampliada). O pulo baixo vale para qualquer teto, não só para o túnel: sob a faixa alta a
   principal tem 4 linhas de folga (pés na 11, faixa na 6), e hoje o validador não deixa pôr ali
   obstáculo que pede pulo (ADR 0016: só sob abertura da faixa). *Suposição:* o validador ganha
   o **pulo sob teto** com folga de 2 linhas acima dos pés (túnel: pés na 12, teto na 9) e de 4
   (sob a faixa alta), cada um com o
   alcance medido por `physics.ts` com teto e por E2E, e o limite abaixo da medida, como os
   demais. O plano B da versão aprovada (esperar o `spike-timed` do piso do túnel) continua de
   reserva, agora como caso da regra da passagem com espera (decisão 9).
   **Medido no 1h4a (2026-11-25):** `ceilingJumpGap` dá 2,24 tiles com folga 2, 2,95 com 3 e
   3,87 com 4; alcance do validador 1, 1 e 2. A folga 4 (sob a faixa alta) ganha o pulo sob
   teto; a 2 (túnel) não, e o espinho fixo no piso do túnel fica reprovado. **O plano B
   entrou** (opção C do dono): `spike-timed` no piso do túnel desde a dificuldade 4 pela
   passagem com espera, já no 1h4a (janela de 72 passos do abaixado ≥ 3 × 20 da travessia de
   2 tiles; 2 colunas de chão de espera de cada lado; um por passagem), e andador no túnel
   como desafio em qualquer dificuldade. Escrito nos ADRs 0017 ("Passagem com espera"), 0013
   e 0016; a bola de fogo (1h4b) reaproveita a regra por outra revisão do 0017.

7. **Elementos que se mexem pela fase** (revisão do ADR 0017). *Suposição:* fica a
   frequência da versão aprovada (5 fases de 11–20 com `mover`, 7 de 21–30 com algum, 63 de 70
   em 31–100 com elementos em 2 trechos ou mais, um na segunda metade); fica o máximo de 2
   tipos por trecho; **sai a distância mínima de 8 colunas** entre tipos diferentes. Motivo: o
   pedido do 1h3b (espalhados pela fase) é atendido pela frequência e pelo limite de tipos, e o
   pedido novo ("obstáculos combinados, trechos que façam pensar") precisa de elementos perto
   um do outro.

8. **Lava** (ideia 2 do dono). Não há lava nem fogo no pack base nem nas expansões copiadas
   (conferido nas folhas de `assets/kenney/`): o base tem água azul; a de doces tem velas com
   chama, mas a folha da expansão só carrega no tema dela, e elemento com papel no jogo usa o
   mesmo sprite em todos os temas (ADR 0015, ADR 0017). *Suposição:*
   - **Sprite:** lava = recoloração da água do pack base, e a bola de fogo = recorte da chama
     da vela da expansão de doces, recolorido, os dois em `assets/own/` com a origem no
     `SOURCE.md` de lá (o ADR 0008 já permite derivados ali; os arquivos da Kenney não mudam).
     Feitos por um script reproduzível em `scripts/`, conferidos na folha numerada e
     aprovados pelo dono antes do uso. Alternativas: água azul como "água funda" (mata igual,
     sem recolorir, mas o jogador pode esperar nadar: "água nadável" está no "Para depois"); ou
     outro pack CC0 (revisão do ADR 0008).
   - **Efeito:** encostar na lava mata, como cair num buraco (revisão do ADR 0014, "Morte").
     Duas formas: o fundo de um vão (o vão continua vão para o arco e o validador) e a poça
     rasa de 1 linha sobre chão, que o validador trata como espinho (pular por cima, até 3
     seguidas, ADR 0013).
   - Mesma aparência nos 10 temas (não entra na tabela de troca do tema).

9. **Bola de fogo e passagem com espera** (ideia 2; regra nova no ADR 0017, exceção explícita
   no ADR 0012). A bola salta da lava em linha reta para cima e volta, num ciclo fixo
   contado desde o começo da tentativa (como o `spike-timed`), fere como espinho e não pode ser
   pisada. Ela fica dentro do arco do vão de lava, o que o ADR 0012 hoje proíbe. *Suposição:*
   uma regra única, **passagem com espera**, para elemento periódico que ocupa um arco ou uma
   passagem só parte do ciclo; o validador continua sem tempo e trata o elemento como ausente
   se o build conferir, com o arquivo e a coluna:
   - a janela livre (tempo seguido em que ele não ocupa o arco ou a célula) é pelo menos 3
     vezes o tempo de atravessar (o pulo inteiro sobre o vão, de `physics.ts`, ou a travessia a
     pé de 2 tiles);
   - chão de espera de pelo menos 2 colunas antes, fora do alcance dele;
   - um elemento periódico por arco ou passagem.
   Valem por ela: a bola de fogo no vão de lava e, se o pulo sob teto falhar na medida, o
   `spike-timed` do piso do túnel (o plano B). Os voadores comuns continuam proibidos no arco
   (o trilho deles depende do terreno, não de um ciclo fixo conferível). Alternativa: bola de
   fogo só em poça rasa, fora de vão, sem mudar o ADR 0012; perde o caso clássico (pular o
   poço com a bola subindo) e fica para o dono escolher.

10. **Escada de blocos estreitos com voadores** (ideia 3). *Suposição:* só conteúdo, sem regra
    nova: degraus de 1 ou 2 blocos sobre um poço ou lava (bloco suspenso sobre poço já é
    aceito; o teste da biblioteca só proíbe sobre chão), com `flyer-v` **sobre os degraus**, não
    sobre os vãos (o arco do ADR 0012 cobre só as colunas do vão). Com a decisão 5, o voador
    desce até a cabeça de quem está no degrau: o jogador espera ele subir ou o pisa. Voador
    horizontal cruzando os vãos da escada continua proibido.

11. **Rotas variadas** (revisão do ADR 0016; o dono pediu rotas contínuas até a bandeira no
    1h2, por isso precisa de decisão dele). *Suposição:*
    - **Rota com saída:** trecho novo `route-exit` (por tipo) que devolve a zona à principal.
      A rota ocupa de 2 a 5 trechos do meio (`route-entry`, `route`s, `route-exit`), sorteados
      em comprimento e posição, com pelo menos **2 trechos do meio antes da entrada** (o antes
      da bifurcação deixa de ser só o início) e pelo menos 1 depois da saída. A chegada volta a
      ser uma só para as duas rotas na maioria das fases; o `finish` com `route` continua
      existindo para quando a rota sorteada vai até o fim.
    - **Formas:** pelo menos 3 formas de entrada por tipo, desenhadas de jeitos diferentes
      (alta: pilar com placa, escada de blocos da decisão 10, plataforma móvel; túnel: buraco
      com placa, descida por degraus, poço com plataforma que cai). Dados, não regra.
    - Testes do validador: o 2 vira "da zona, a saída (ou a bandeira) é alcançável sem sair
      da zona"; o 4 conta até a saída; recompensa e perigo contados da entrada à saída. A
      faixa de recompensa e perigo não muda.
    - Alternativa mais simples (mantém a rota contínua): só sortear a entrada entre a 3ª e a
      `m − 2`-ésima posição. Atende o "antes da bifurcação", mas a rota continua a acabar
      sempre na bandeira e do mesmo jeito.
    - Uma rota por fase (duas, de tipos diferentes, ficam para depois).

12. **Ponto de controle no meio da fase** (revisão do ADR 0014; hoje está no "Descartado" de
    lá com o motivo "fases curtas, no máximo 11 trechos", que não vale mais: a fase 100 tem 18
    trechos e cerca de 700 tiles). Com o alvo de 4,5 no fim, morrer no trecho 15 e voltar ao
    começo empurra para o "quase desisti". *Suposição:* entra no MVP como **1h4e**, com plano
    próprio (o detalhe muda o save, a pontuação e o desafio: ADRs 0014, 0007, 0013 e 0016).
    Proposta para o plano dele: um por fase gerada, no começo do trecho do meio da posição
    `ceil(m / 2) + 1`, fora da zona de rota; tocá-lo ativa; morrer depois recomeça ali com 3
    corações; no desafio a morte gasta vida do mesmo jeito; o que foi coletado e derrotado
    antes dele fica; o relógio continua. Se o dono recusar, sai do 1h4 e fica no "Para
    depois".

13. **Mecânicas do gênero** (pedido do dono, avaliação em "Mecânicas do gênero avaliadas").
    *Suposição:* entram no 1h4 as de custo baixo ou médio e ganho alto (sequência de
    plataformas que caem, mola opcional, escada com voadores, lava, bola de fogo, ponto de
    controle); o resto vai para o "Para depois".

14. **Deploy de prévia** (proposta da sessão principal; avaliação em "Deploy de prévia").
    *Suposição:* o 1l vira **1l-a** (prévia logo depois do 1h4) e **1l-b** (versão final
    depois do 1k), com a revisão do ADR 0011 e uma frase no ADR 0007.

15. **Toque antes da prévia** (o dono respondeu: os testadores jogam no computador **e** no
    celular). O 1k inteiro depende do 1j2 (menus, configuração no save), então pô-lo antes da
    prévia puxaria 1i, 1i2, 1j e 1j2 junto. *Suposição:* o 1k vira dois:
    - **1k-a. Toque mínimo** (antes do 1l-a, logo depois do 1h4f): botões esquerda, direita,
      pular e pausa no DOM, com vários toques ao mesmo tempo, aparecendo em `auto` (`pointer:
      coarse` ou primeiro toque); aviso "Gire o aparelho" com pausa; ajuste de escala abaixo de
      2× conferido em 844×390; botão de tela cheia na pausa e na seleção de fase da prévia; E2E
      no perfil de celular do Playwright; fase 50 com média de 55 fps num celular real (pelo
      `pnpm dev` na rede local). Tudo isso já é regra do ADR 0009: nenhuma revisão.
    - **1k-b. Restante** (depois do 1j2, como hoje): a opção que força os controles ligados
      ou desligados (configuração, ADR 0007), o botão de tela cheia no título e os casos-limite
      de controle do ADR 0009 vistos no celular real com os menus completos.
    Ordem proposta: 1h4a–1h4f → 1k-a → 1l-a → 1i → 1i2 → 1j → 1j2 → 1k-b → 1l-b.
    Alternativa descartada: prévia só no computador primeiro e celular depois; o dono não sabe
    quantos testadores usam cada um, e quem abrir no celular sem botões não consegue jogar.

Da versão aprovada, continuam: coração em lugar difícil sem mudança de número (6 antiga);
aviso do `spike-drop` como está (9 antiga; a ficha não apontou problema). A volta longa da rota
(10 antiga) fica resolvida pela rota com saída, se a decisão 11 passar. O fps (7 antiga) está
resolvido: a tarefa de desempenho sai.

### Perguntas ao dono

Respostas do dono (2026-11-25):

- Os testadores jogam no computador e no celular (virou a decisão 15).
1. A rota pode ter saída e voltar à principal antes da bandeira (decisão 11)? **Sim.**
2. Ponto de controle entra no MVP (decisão 12)? **Sim, como 1h4e, com plano próprio.**
3. Lava e bola de fogo derivadas dos sprites atuais em `assets/own/` (decisão 8)? **Sim**, com
   a aparência aprovada por captura antes de entrar.
4. Os testadores da prévia são as mesmas 5 pessoas do teste da hipótese? **Em aberto** (questão
   no `docs/STATUS.md`).

## Objetivo

O dono joga fases em que nenhum trecho é só andar: antes da bifurcação, na principal e na
rota alternativa há obstáculos combinados que pedem atenção e tempo, de nota 3 na fase 2 a
4,5 na 100. As rotas aparecem em lugares e formas diferentes, há lava com bola de fogo, escadas
de blocos com voadores e sequências de plataformas que caem, e as fases longas têm um ponto de
controle. As fases 1, 10, 50 e 100 ficam fixadas em teste depois da rodada final.

## Critérios de aceitação

- Dadas as fases 2, 10, 20, 31, 50, 63, 80 e 100 do conteúdo novo, quando o dono as joga pela
  ficha, então cada trecho (antes da bifurcação, principal, alternativa) fica a até 0,5 da
  nota-alvo da decisão 2, nenhum abaixo de 3, nenhum 5, e a alternativa não fica abaixo da
  principal.
- Dada qualquer fase gerada, quando o dono anda por ela, então não encontra mais de 10 colunas
  seguidas sem nada a fazer, nem na principal nem na rota.
- Dado um voador vertical sobre chão, quando o dono fica parado embaixo dele, então é atingido
  (ou o pisa).
- Dadas três fases de blocos diferentes indicadas pelo `qa`, quando o dono as joga, então a
  rota alternativa começa em lugares diferentes da fase, tem formas de entrada diferentes e
  (decisão 11) volta à principal antes da bandeira em pelo menos uma.
- Dada uma fase com lava indicada pelo `qa`, quando o dono cai nela, então morre; quando pula
  o poço esperando a bola de fogo descer, então passa.
- Dada uma fase com escada de blocos e voadores, quando o dono a sobe, então chega ao resto
  do caminho esperando ou pisando os voadores.
- Dada uma fase com espinho no piso do túnel, quando o dono passa por ele (pulo baixo ou
  esperando, decisão 6), então segue sem dano.
- Dada uma fase gerada com mola (1h4b2), quando o dono corre para ela segurando a direita,
  então passa o vão e pousa no alto do paredão; sem a mola não há como passar.
- Dada uma fase de 51 a 100 com ponto de controle (decisão 12), quando o dono morre depois
  dele, então recomeça nele.
- Dadas as fases 1, 10, 50 e 100, quando o dono as joga pelo roteiro, então chega à bandeira
  pelas duas rotas onde houver.
- Dadas as 100 fases regeneradas, quando o CI roda o `levels:check`, então passa, e a fase 1
  continua igual.

## Fora de escopo

- Nível de dificuldade escolhido pelo jogador (já no "Para depois").
- Mecânicas deixadas para depois (lista em "Mecânicas do gênero avaliadas"); as novas foram
  copiadas para o "Para depois".
- Duas rotas alternativas na mesma fase. *Copiado para "Para depois".*
- ~~Mola como caminho obrigatório~~: entrou no 1h4b2 (pedido do dono, fase 34); saiu do
  "Para depois".
- Mudar o tutorial (fase 1) ou pôr nele os elementos novos (já no "Para depois" para
  plataformas e rotas).
- Alívio no começo do bloco (continua descartado, ADR 0013).
- Medir fps no celular (é do 1k).
- Inimigo de fogo que anda (mesmo papel do espinhoso; só mudaria o sprite).

## ADRs aplicáveis

0012, 0013, 0014, 0015, 0016, 0017, 0008, 0007, 0011, 0009, 0010, 0004.

## Mecânicas do gênero avaliadas

Ordenadas por ganho sobre custo. "Validador" diz como a fase continua sempre concluível.

| Mecânica | Decisão | Custo | ADR | Validador |
|---|---|---|---|---|
| Sequência de plataformas que caem, pulando de uma para outra | **1h4d** | baixo (só trechos) | nenhum (0017 já cobre) | `faller` sólido para atravessar (0017) |
| Escada de plataformas estreitas com voador no caminho | **1h4d** | baixo | nenhum (decisões 5 e 10) | pulo comum; voador ignorado, fora do arco do vão |
| Mola como caminho: vão com paredão do outro lado | **1h4b2/1h4d** | baixo a médio | 0013 e 0012 (revisões 1h4b2, aceitas) | lançamento só da célula da mola, limites de `springLaunch()` |
| Lava (poço e poça) | **1h4b** | médio (sprite derivado, tile novo, morte) | 0012, 0013, 0014 | poço = vão; poça = espinho |
| Bola de fogo que salta da lava | **1h4b** | médio (entidade no `domain`, como o `spike-timed`) | 0017 (passagem com espera), 0012 (exceção do arco) | ausente se a janela e o chão de espera passarem no build |
| Ponto de controle na fase longa | **1h4e** (decisão 12) | médio (tentativa, save, desafio) | 0014, 0007, 0013, 0016 | o validador confere também do ponto à bandeira |
| Plataforma que some e volta em ciclo | depois | médio | 0017 | pela passagem com espera, uma por vez |
| Parede ou teto que esmaga em ciclo | depois | médio | 0017 | passagem com espera |
| Obstáculo que rola na direção do jogador (pedra, barril) | depois | médio-alto (gerador de obstáculos, colisão com o terreno) | 0014, 0012, 0017 | ignorado como inimigo; arco |
| Bloco que quebra ou solta item batido por baixo | depois | médio-alto (batida da cabeça decidida no `domain`, não no Arcade; terreno que muda na tentativa; bloco suspenso sobre chão, hoje proibido) | 0014, 0012, 0013 | bloco sempre sólido; item opcional |
| Esteira | depois | alto (física nova; sprite só na folha da fábrica) | 0004, 0013, 0017 | alcance muda com o sentido |
| Corda, cipó ou escada para subir | depois | alto (estado de escalada, movimento novo) | 0013, 0014 | movimento novo de subida |
| Inimigo que atira | depois (já no "Para depois") | alto (projétil, mira) | 0014, 0012 | arco com projétil |
| Área secreta escondida | depois (já no "Para depois") | médio | 0014 | não precisa alcançar |

## Deploy de prévia

Proposta: **1l-a** logo depois do 1h4 (infra completa do ADR 0011, jogo como está, seleção
de fase simples e aviso "Versão de teste"); **1l-b** depois do 1k, troca para a versão final.

- **ADR 0011:** cabe sem mudar headers, CSP, nomes nem orçamento. O domínio da prévia é o de
  produção (`jorge.fahledu.com.br`): o ADR diz que o domínio não muda depois do primeiro
  deploy, e um subdomínio só de prévia pediria outro DNS, outro alias e outra linha de
  orçamento na plataforma. A nota de handoff (DNS, orçamento) passa a ser pré-requisito do
  1l-a. Revisão: um build de prévia (modo próprio do Vite, como o `e2e`) com a seleção de
  fase e o aviso, e o `scripts/check-dist.ts` conferindo que o build final não os leva.
- **ADR 0007:** a prévia não grava nada no navegador (antes do 1i não há save; depois, o build
  de prévia o desliga). Assim o "antes do item 1l" do ADR 0007 (formato muda sem subir o
  `schemaVersion`) passa a ler "antes do 1l-b", sem save publicado de verdade.
- **ADR 0014:** a prévia não tem modos nem progresso: todas as 100 fases abertas, como no
  `?fase=N` do dev. É desvio consciente do "concluir `n` libera `n + 1`", só no build de
  prévia, escrito no ADR 0011.
- **ADR 0009:** os testadores jogam também no celular, e sem botões de toque o jogo não se
  joga lá: o 1k-a (decisão 15) vem antes do 1l-a. Ele só implementa o que o ADR 0009 já
  diz; fica para o 1k-b a configuração que força os controles (depende do save e dos menus).
- **Hipótese do MVP:** o teste de 5 pessoas pede quem "não conhece o jogo". Quem testar a
  prévia não serve para ele (pergunta 4). O "MVP entregue quando" passa para o 1l-b.
- Roadmap: divisão do 1k e do 1l escrita no `docs/ROADMAP.md` em 2026-11-25 (1k-a depende de
  1h4f; 1l-a de 1k-a e da nota de handoff aceita; 1k-b de 1j2; 1l-b de 1k-b e 1l-a).

## Revisões de ADR propostas

*Aplicadas em 2026-11-25:* as marcadas (1h4a), nos ADRs 0012, 0013, 0016 e 0017. As demais o
architect escreve no começo do subitem que as usa.
Números de `physics.ts` seguem a lógica do validador (ADR 0013: limite abaixo da medida).

### ADR 0013 (1h4a)

- **Janela:** `[max(1, tier − 2), min(10, tier + 1)]`, peso 1 para `tier + 1` (3, 2 e 1
  continuam). Casos: tier 1 → {1, 2}, pesos 3 e 1; tier 9 → {7, 8, 9, 10}, pesos 1, 2, 3, 1;
  tier 10 → {8, 9, 10}.
- **Densidade:** `0,8 + 0,2 × (n − 1) / 99`. Casos: fase 2 com 5 andadores elegíveis
  (0,802…) → 4; fase 10 com 16 (0,818…) → 13; fase 100 com 10 (1,0) → 10. Saem os casos
  antigos (fase 2 → 3, fase 10 → 9, fase 100 → 9).
- **Reta máxima** (decisão 4), no lugar do "pelo menos 2 andadores e um vão ou espinho" das
  dificuldades 1 e 2 (que continua valendo, somado). Casos: 10 colunas seguidas sem desafio
  na principal → aceita; 11 → falha com o arquivo e a coluna; 11 na zona do túnel → falha;
  trecho de início com 15 → aceita.
- **Pulo sob teto** (decisão 6): movimento novo de `(c, r)` para `(c', r)` na mesma linha,
  quando só cabe a folga `f` de 2 a 4 linhas (`r − f` a `r − 1` livres em todas as colunas
  entre elas), sobre no máximo 1 tile de espinho (ou poça de lava) na linha `r`, com chão
  livre de 1 coluna de cada lado; alcance por `f` medido em `physics.ts` com teto. Casos
  escritos com a medida (1 espinho com chão dos dois lados → aceita; 2 seguidos → rejeita;
  espinho na linha `r − 1` → rejeita).
- **Molas** (aplicada no 1h4a; *substituída pela revisão 1h4b2, aceita*): era mola ao pé de
  um pilar com moedas, ignorada pelo validador. Passa a travessia com mola (regra, limites de
  `springLaunch()`, lançamento no validador e casos no ADR 0013, arco no ADR 0012); 25 das 99
  fases com mola continua.
- **Lava** (1h4b): no modelo, célula de lava não é chão nem passagem (como espinho); a queda
  que termina nela não dá posição. Poça de lava sobre chão conta como espinho no "até 3
  seguidos".
- `generatorVersion` 5 (janela e densidade); 6 no 1h4c (sorteio da rota).

### ADR 0012

- **Voador vertical alcança o chão** (1h4a, decisão 5). Casos (chão na linha 13): spawn na
  linha 5 (trilho até 8) → falha; na 8 (até 11) → aceita; na 7 (até 10) → falha; coluna sem
  chão → falha.
- **Tiles e spawn novos** (1h4b): tile de lava na paleta base (fora da troca de tema), spawn
  `fireball` (nome a fechar no plano do 1h4b) sobre lava, com `phase` como o `spike-timed`.
- **Exceção do arco** (1h4b, decisão 9): a bola de fogo pode ficar no arco do vão de lava se
  passar na passagem com espera do ADR 0017; qualquer outro inimigo continua fora do arco.
- **Tag `route-exit`** (1h4c) no formato, com `routeKind`.

### ADR 0014

- **Morte** (1h4b): "0 corações, queda num buraco **ou contato com a lava**".
- **Ponto de controle** (1h4e, se a decisão 12 passar): sai do "Descartado"; regras no plano
  do 1h4e.

### ADR 0016 (1h4c, se a decisão 11 passar)

- Rota alternativa de 2 a 5 trechos do meio, com `route-exit` ou até a bandeira; pelo menos 2
  trechos do meio antes da entrada e 1 depois da saída; sorteio do comprimento e da posição
  (valores consumidos na mesma posição da ordem do ADR 0013). Casos com `m` = 8 e `m` = 16
  escritos no ADR.
- Composição: para cada tier e tipo liberado, pelo menos 1 `route-exit` na janela.
- Testes 2 e 4 até a saída; recompensa e perigo da entrada à saída.
- Túnel: sai "o túnel não tem vão nem espinho" (decisão 6 da versão aprovada, já resolvida
  pelo dono): continua sem vão; espinho pode, se o validador passar. Caso-limite "túnel com um
  tile de espinho → falha" vira "2 espinhos seguidos no piso → falha".
- Principal sob a faixa alta: obstáculo pode ficar fora da abertura se o pulo sob teto
  (folga 4) passar.

### ADR 0017

- **Frequência** (1h4a): a da versão aprovada (5 de 11–20 com `mover`; 7 de 21–30; 63 de 70
  em 31–100, com elementos em 2 trechos ou mais e um na segunda metade). Casos: 4 → falha, 5
  → passa; 62 → falha, 63 → passa.
- **No máximo 2 tipos por trecho**, sem distância mínima (decisão 7). Caso: 3 tipos → falha.
- **Onde aparecem** (1h4a): `spike-timed` e `spike-drop` podem ficar na zona do túnel e na
  principal sobre ele; `mover` e `faller` continuam fora do túnel.
- **Bola de fogo** (1h4b): entidade em `moving.ts`, passo fixo, sem Arcade; ciclo
  (escondida, subindo, descendo) com `phase`; fere como espinho, não é pisável, não é
  derrotada, não dá pontos; desde a dificuldade 5 (proposta). Números no plano do 1h4b.
- **Passagem com espera** (*aplicada no 1h4a só para o `spike-timed` do piso do túnel*,
  decisão 6; a extensão à bola de fogo fica no 1h4b, decisão 9): as três condições, conferidas no build sobre as
  constantes e a posição; um teste das constantes falha se alguém mudar ciclo ou corrida sem
  rever a regra. Sai do "Descartado" a parte que a contradiz (fica descartado o elemento
  periódico sem as três condições).

### ADR 0007 e ADR 0011 (1l-a, se a decisão 14 passar)

- 0011: build de prévia (seleção de fase, aviso de versão de teste, sem save, todas as fases
  abertas), no mesmo domínio e infra; o build final sem eles.
- 0007: "antes do item 1l" passa a "antes do item 1l-b".

## Modelo de dados

Sem save nem banco. Muda a saída do build (99 fases, `generatorVersion` 5 no 1h4a e 6 no 1h4c,
`contentHash` novos, a 001 igual) e o `LevelInfo` ganha lava e bolas de fogo (1h4b) e, no
1h4e, o ponto de controle.

## Contratos

- `src/domain/curve.ts`: `difficultyWindow` até `tier + 1`, `chunkWeight` com 1 para `tier +
  1`, `enemyDensity` nova; assinaturas iguais.
- `physics.ts`: alcance do pulo com teto de `f` linhas (como `jumpReach`).
- `src/domain/moving.ts`: bola de fogo (estado por passo e caixa), no padrão do `spike-timed`.
- Formato do `.tmj`: tile de lava, spawn da bola de fogo, tag `route-exit` (ADR 0012).

## Regras e casos de borda

- Ponto de partida do conteúdo (1h4d; o `game` ajusta até a reta máxima, a frequência e as
  faixas do ADR 0016 passarem):
  - todos os `route` e `finish` com `route`: a principal sob a faixa alta e o túnel ganham
    desafio a cada 10 colunas ou menos (espinho com pulo sob teto, `spike-timed`,
    `spike-drop` sob a faixa, andadores, voador vertical ao alcance);
  - trechos de dificuldade 1 e 2 refeitos para nota 3 na fase 2: mais vãos e degraus, menos
    chão plano;
  - sequências de 3 a 5 `faller` (desde a dificuldade 3), escadas de blocos com `flyer-v`
    (desde a 5), poços e poças de lava (lava desde a 3, bola de fogo desde a 5, propostas);
  - `workshop` e `foundry` com 2 tipos cada (decisão 7);
  - travessias com mola (1h4b2) em trechos sem rota de dificuldades espalhadas, no lugar dos
    12 pilares de mola;
  - entradas de rota em 3 formas por tipo e `route-exit` de cada tipo (1h4c).
- Mais perigo na principal e no túnel mexe na faixa "zona com menos perigo em 25 fases ou
  mais" (ADR 0016): corrige-se o conteúdo, não a faixa.
- A janela nova muda as fases 2 a 10: sai o teste "fases 2 a 10 iguais antes do 1h3".
- E2E que dependem de uma fase (`e2e/moving.spec.ts`, `e2e/routes.spec.ts`) apontam para outra
  pelo `level()` se a fase mudou.
- Ficha da rodada: a da versão aprovada, com a nota por trecho (antes da bifurcação,
  principal, alternativa), mortes também por lava e bola de fogo, e se usou o ponto de
  controle.

## Interface

Nenhuma tela nova no 1h4. Sprites novos (lava e bola de fogo) aprovados pelo dono na folha
numerada antes do uso. O ponto de controle (1h4e) precisa de um sprite com papel no jogo e de
um aviso acessível ao ativar: no plano do 1h4e, com o `docs/DESIGN.md`.

## Testes necessários

- `src/domain/curve.test.ts`: janela, pesos e densidade (casos do ADR 0013 acima).
- `scripts/library.test.ts`: reta máxima (10 aceita, 11 falha, início isento); voador
  vertical (casos do ADR 0012 acima); 3 tipos de elemento por trecho → falha; travessia com
  mola (casos do ADR 0013, 1h4b2);
  espinho no túnel aceito; contagens por dificuldade com os trechos novos.
- `physics.test.ts` e teste do validador: pulo sob teto com folga 2 e 4; E2E que passa por
  cima de um espinho sob a faixa alta e que passa o `spike-timed` do piso do túnel esperando
  (decisão 6, plano B); testes da passagem com espera do túnel (casos do ADR 0017).
- 1h4b: unidade do ciclo da bola de fogo (passos de cada estado, `phase`), passagem com
  espera (janela 3× aceita, abaixo falha; sem chão de espera → falha; 2 elementos no mesmo
  arco → falha), morte na lava (unidade e E2E), teste dos hashes de `assets/own/`.
- 1h4c: casos do ADR 0016 revisto (posição, comprimento, `route-exit`, testes 2 e 4).
- Sobre as fases geradas: frequência (5 / 7 / 63), molas (25), faixas do ADR 0016.
- `scripts/build-levels.test.ts` (1h4f): hashes de 1, 10, 50 e 100 no lugar dos provisórios;
  a 1 continua `75fcce77239d9109`.
- `pnpm levels:build` duas vezes → idêntico; `levels:check` passa; E2E que conclui as 100.

## Tarefas por agente

**1h4a. Regras e correções**
1. **architect:** revisões do ADR 0013 (janela, densidade, reta máxima, pulo sob teto,
   molas), 0012 (voador vertical), 0016 (espinho no túnel, obstáculo sob a faixa) e 0017
   (frequência, tipos, onde aparecem). A sessão principal muda a linha 13 do CLAUDE.md.
2. **game:** `curve.ts`, `GENERATOR_VERSION` 5, pulo sob teto em `physics.ts` e no validador,
   conferência do voador vertical e da reta máxima, com testes; corrige os trechos que a
   conferência do voador reprovar.
3. **qa:** E2E do pulo sob teto (folga 2 e 4) antes dos trechos que o usam; testes sobre as
   fases geradas; tabela de notas-alvo nova no roteiro.

**1h4b. Lava e bola de fogo**
4. **architect:** plano curto do 1h4b (números da bola de fogo, nome do spawn, tile da lava) e
   revisões dos ADRs 0012, 0013, 0014 e 0017; o dono aprova os sprites.
5. **game:** script de derivação para `assets/own/` com `SOURCE.md`; lava no terreno, morte,
   bola de fogo em `moving.ts`, cena, prévia e conversor ASCII; passagem com espera no build.
6. **qa:** E2E (morrer na lava, passar o poço esperando a bola) e testes da passagem com
   espera.

**1h4b2. Mola como caminho** (aprovado pelo dono em 2026-11-25)
4a. **architect:** revisões 1h4b2 dos ADRs 0013 e 0012, aceitas, com os números medidos
    (feito).
4b. **game:** `springLaunch()` em `physics.ts` (contrato no ADR 0013) com teste
    (`heightTiles` igual a `springRise`, `reachTiles` decrescente em `k`, `colunasMola(5)` ≥ 3);
    `standingMoves` recebe as células das molas ativas (de `validatorTerrain`, pelos spawns) e
    acrescenta o lançamento; casos do validador do ADR 0013; travessia no teste da biblioteca
    e arco da mola no build (ADR 0012).
4c. **game:** os 12 trechos do pilar viram travessias (o pilar sai ou fica sem mola), pelo
    `levels:ascii`/`levels:draw`; `levels/README.md`; 25 das 99 fases com mola.
4d. **qa:** E2E numa fase gerada com travessia: correr segurando a direita → pousa no alto;
    soltar a direita no ar → cai no vão.

**1h4c. Rotas variadas** (decisão 11 aprovada; detalhe, não repetição de trechos e conta de
trechos em `docs/plans/1h4c-rotas-variadas.md`, aprovado em 2026-11-25)
7. **architect:** revisões dos ADRs 0016, 0012 e 0013.
8. **game:** sorteio de comprimento e posição, `route-exit`, testes 2 e 4, `GENERATOR_VERSION`
   6; trechos `route-exit` mínimos para a composição.

**1h4d. Conteúdo**
9. **game:** trechos refeitos e novos (lista em "Regras e casos de borda"), pelo
   `levels:ascii`/`levels:draw` (ADR 0012); tabela de `levels/README.md`.
10. **qa** (com o dono): ajusta os E2E; rodada curta nas fases 2, 50 e 100 (nota por trecho).
    Fora do alvo volta à tarefa 9 uma vez.

**1h4e. Ponto de controle** (se a decisão 12 passar)
11. **architect:** plano próprio e revisão do ADR 0014 (e 0007, 0013, 0016 se preciso).

**1h4f. Rodada final e hashes**
12. **qa** (com o dono): rodada final nas fases da tabela (decisão 2) e em 1, 10, 50 e 100
    pelas duas rotas, mais uma com lava, uma com escada e uma com mola; registro. Fora do alvo
    volta ao 1h4d uma vez; se falhar de novo, o dono decide se fecha assim.
13. **qa:** fixa os hashes de 1, 10, 50 e 100.
14. **sessão principal:** `docs/STATUS.md`; com as decisões 14 e 15 aprovadas, o architect
    escreve o 1k-a, o 1k-b, o 1l-a e o 1l-b no roadmap e as revisões dos ADRs 0007 e 0011.

## Riscos e alternativas descartadas

- **Só mexer na curva** (premissa da versão aprovada): a ficha mostrou que a principal sob a
  rota e o túnel ficam vazios em qualquer densidade; sem conteúdo, a curva não chega a 3.
- **Endurecer a fase 1:** contra a hipótese do MVP (leigo passa da fase 1 sem ajuda).
- **Contar inimigos ativos na reta máxima:** dependeria do sorteio da fase; a conta por trecho
  é determinística e a densidade alta cobre a diferença.
- **Distância de 8 colunas entre tipos:** impede os obstáculos combinados pedidos agora.
- **Voador comum no arco pela passagem com espera:** o trilho dele depende do terreno e da
  posição de spawn, o ciclo não é fixo como o da bola de fogo; manter proibido.
- **Bola de fogo sem a exceção do arco:** mais simples, mas tira o caso que o dono descreveu.
- **Validador com tempo:** caro; a passagem com espera reduz o tempo a uma conta sobre
  constantes, conferida no build.
- **Notas do dono como única régua:** ele já conhece o jogo; leigos tendem a achar mais
  difícil. A prévia (decisão 14) é a chance de conferir isso antes do MVP; se os leigos
  acharem 4,5 impossível, o alvo do topo baixa.
- **Pulo sob teto mal medido:** se o limite passar do alcance real, a fase fica impossível;
  o E2E mede e o limite fica abaixo (plano B: passagem com espera).
- **Seis subitens custam rodadas do dono:** há uma rodada curta no 1h4d e a final no 1h4f;
  os demais subitens fecham com testes automáticos.
