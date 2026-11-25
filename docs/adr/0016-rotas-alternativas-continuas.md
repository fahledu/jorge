# 0016. Rotas alternativas contínuas

- Status: Aceito
- Data: 2026-11-23
- Esclarecimento: 2026-11-23 (plano 1h2), lacunas preenchidas sem mudar as decisões:
  perfil exato das colunas de borda e a zona nelas, a zona cobre o chão da alternativa,
  combinações de tags, só o `route-entry` tem passagem para a zona, valores consumidos no
  sorteio, definição de ponto de entrada, testes 2 e 4 sobre posições alcançáveis, contagem
  de recompensa e perigo, casos-limite.
- Revisão: 2026-11-25 (plano 1h4, item 1h4a, pedido do dono): o túnel aceita espinho, e
  obstáculo da principal sob a faixa alta pode ficar fora da abertura, os dois pelo pulo sob
  teto do ADR 0013. Na rodada de diagnóstico a principal sob a faixa e o túnel tiveram nota 1
  a 2: quase vazios. A rota com saída e a posição variável entram no 1h4c, por outra revisão.
- Revisão: 2026-11-25 (1h4a, depois da medida do pulo sob teto, decisão do dono): no piso do
  túnel só o `spike-timed` pela passagem com espera (ADR 0017); andador no túnel registrado
  como desafio esperado.

## Contexto
Na rodada 1 do 1h, o dono jogou até a fase 31 e achou o seguinte. As rotas altas de cada
trecho (ADR 0013, tag `alt`) são um "V de ponta-cabeça" curto, todas iguais. Por baixo, a
cabeça bate nas plataformas. O validador aceitava a fase porque a rota alta chegava à
bandeira, mesmo com a de baixo bloqueada.

O pedido do dono:
- uma rota alternativa opcional e desafiadora, contínua até a bandeira;
- subida só em 1 ou 2 pontos fixos;
- quem cai continua por baixo ou volta andando;
- recompensa e perigo que variam;
- às vezes um túnel abaixo do chão, pego caindo no buraco certo.

Este ADR substitui a seção "Caminhos alternativos" do ADR 0013 (revisão de 2026-11-23, plano
1h). Implementação no item 1h2.

## Decisão
- **Rota principal e rota alternativa:**
  - Toda fase gerada tem uma rota principal, que leva sozinha do início à bandeira.
  - Tem também uma rota alternativa opcional: começa num ponto de entrada e segue contínua
    até a bandeira, atravessando os trechos até o de chegada.
  - Fase manual não tem rota alternativa.
- **Tipos:** `high` (por cima) e `tunnel` (abaixo do chão). Outros tipos entram por
  revisão deste ADR.
- **Zona da rota:**
  - No `.tmj`, a camada `routes` (formato no ADR 0012) tem retângulos alinhados à grade.
    A união deles é a zona da rota alternativa.
  - Posição em pé dentro da zona é da rota alternativa; fora dela, da principal. A posição
    é a célula dos pés (ADR 0013).
  - A zona cobre também a célula sólida logo abaixo de cada posição em pé dela (o chão da
    alternativa); o build confere, com o arquivo, a coluna e a linha. Serve para o arco por
    rota (ADR 0012).
  - As posições na coluna da bandeira contam para as duas rotas.
- **Faixas fixas nas bordas:** nas duas colunas de borda de um trecho de rota, as linhas
  são fixas por tipo. Por isso dois trechos de rota sempre encaixam.
  - `high`: chão da principal na linha 12 (pés na 11) e chão da alternativa na linha 6
    (pés na 5).
    - Pés na linha 5 deixam acima da alternativa as 5 linhas de folga do pulo (ADR 0013).
    - Chão na linha 6 fica fora da cabeça de quem anda por baixo. Pular, não: sob o chão
      da alternativa a principal não tem a folga do pulo, então obstáculo da principal fica
      onde a faixa alta tem abertura (o validador confere pelo teste 1). *Revisão 1h4:* ou
      sob a faixa, se o pulo sob teto (ADR 0013, folga de 4 linhas) passar por cima dele.
  - `tunnel`: chão da principal na linha 9 (pés na 8), que é o teto do túnel; túnel livre
    nas linhas 10 a 12; piso do túnel na linha 13 (pés na 12).
    - Com o chão da principal na linha 12, o túnel não cabe nas 15 linhas. Por isso a
      principal sobe para a linha 9 no trecho de entrada.
  - **Perfil da coluna de borda** (camada `terrain`; decoração livre; o build confere com o
    arquivo e a coluna):
    - `high`: linhas 0 a 5 livres, 6 sólida, 7 a 11 livres, 12 a 14 sólidas; a zona cobre
      as linhas 0 a 6 e nada abaixo.
    - `tunnel`: linhas 0 a 8 livres, 9 sólida, 10 a 12 livres, 13 e 14 sólidas; a zona
      cobre as linhas 10 a 14 (até o fundo, para o buraco sobre o túnel ser vão da
      principal no arco por rota) e nada acima.
    - Valem nas duas bordas do `route`, na direita do `route-entry` e na esquerda do
      `finish` com `route`. A esquerda do `route-entry` não tem zona.
- **Trechos:**
  - Tags: `route-entry` (tem o ponto de entrada e sai com as faixas do tipo), `route` (as
    duas faixas atravessam) e `finish` com `route` (as duas faixas chegam à bandeira).
  - Propriedade `routeKind` (`high` ou `tunnel`) nos três.
  - Combinações aceitas: `route-entry` sozinha, `route` sozinha, `finish` com `route`.
    Qualquer outra (`start` com rota, `route-entry` com `route` ou com `finish`), tag de
    rota sem `routeKind` ou `routeKind` sem tag de rota faz o build falhar com o arquivo.
  - `route-entry` e `route` são trechos do meio (um coração cada, ADR 0013); `finish` com
    `route` é trecho de chegada (sem coração).
  - `entryRow` e `exitRow` são do chão da principal. Trecho de entrada começa com
    `entryRow` 12 e termina na linha da principal do tipo (12 no `high`, 9 no `tunnel`);
    `route` entra e sai nessa linha; `finish` com `route` entra nela.
  - Só o `route-entry` tem passagem da principal para a zona; `route` e `finish` não (o
    teste da biblioteca confere). Assim a fase tem os pontos de entrada de um trecho só.
- **Sorteio:** toda fase gerada tem uma rota.
  - Tipo: sorteado com peso igual entre os tipos liberados no tier (`high` desde o tier 1,
    `tunnel` desde o tier 2), na ordem `high`, `tunnel`: `tipos[floor(v × k)]`, com `k` o
    número de tipos liberados. Consome um valor mesmo com um tipo só.
  - Posição do trecho de entrada: entre a 1ª e a `ceil(m / 2)`-ésima posição do meio, com
    `m` = número de trechos do meio: `1 + floor(v × ceil(m / 2))`. Consome um valor.
  - Os dois valores vêm logo depois do trecho de início, em cada tentativa (ordem do ADR
    0013).
  - Antes da entrada, trechos sem rota; na posição dela, um `route-entry` do tipo; depois,
    trechos `route` do tipo; na chegada, `finish` com `route` do tipo.
  - Janela e pesos de dificuldade: como no ADR 0013.
- **Composição da biblioteca** (o build confere):
  - Para cada tier `t` e cada tipo liberado nele, a janela de `t` tem pelo menos 1
    `route-entry` e 2 `route` do tipo.
  - Há pelo menos 1 `finish` de cada tipo.
- **Validador por rota:** além do validador do ADR 0013, toda fase gerada passa por estes
  testes:
  1. a principal sozinha (sem posições na zona) chega à bandeira;
  2. de toda posição da zona alcançável a partir do início, a bandeira é alcançável sem
     sair da zona;
  3. os pontos de entrada são 1 ou 2;
  4. de toda posição da principal alcançável a partir do início e à direita da primeira
     coluna do primeiro ponto de entrada, uma posição de entrada é alcançável pela
     principal (quem cai volta andando);
  5. sem beco: de toda posição alcançável, a bandeira é alcançável.

  - **Posição de entrada:** posição da principal com um movimento (andar, sair da borda ou
    pular, ADR 0013) para uma posição da zona. **Ponto de entrada:** grupo de colunas
    vizinhas com posição de entrada.
  - O erro diz a fase, o teste, o trecho e a coluna.
- **Túnel:**
  - Entra-se caindo por um buraco da principal sobre o túnel. Os demais buracos perto dele
    vão até o fundo (morte).
  - No túnel a folga do pulo comum não cabe. Por isso o túnel não tem vão. *Revisão 1h4
    (pedido do dono):* espinho pode, de qualquer tipo (fixo, `spike-timed`, `spike-drop`,
    ADR 0017), na zona do túnel e na principal sobre ele, desde que o validador passe: o
    `spike-drop` no teto do túnel, andando por baixo; o espinho no piso, pelo pulo sob teto
    (ADR 0013, folga de 2 linhas). Plataforma continua fora do túnel. *Revisão 1h4 (depois
    da medida):* o pulo sob teto com folga 2 alcança 1 e não passa por cima de um espinho
    (ADR 0013); no piso do túnel o espinho fixo fica reprovado, e só entra o `spike-timed`
    pela passagem com espera (ADR 0017), desde a dificuldade 4, como em toda parte.
  - Inimigos no túnel: só andador e voador (o espinhoso seria dano certo). *Revisão 1h4:* o
    andador no túnel é permitido e esperado como desafio, em qualquer dificuldade. O pulo
    sob teto sobe 34 px (54 px livres menos o corpo de 20) e vai 2,24 tiles: não passa por
    cima dele com folga; o jogador pisa o andador (14 px de altura) ou leva dano. Não
    contradiz o arco do ADR 0012: o túnel não tem vão, então não há salto obrigatório nele.
  - A zona do túnel vai até a linha 14 em toda coluna dele (o build confere).
- **Recompensa e perigo variáveis:**
  - O que se conta, das colunas da primeira coluna do primeiro ponto de entrada até a da
    bandeira, dentro e fora da zona (pela célula do spawn ou do tile): moedas, gema,
    inimigos ativos e tiles de espinho.
  - A zona **paga mais** se tem a gema ou mais moedas que a principal. A zona tem **menos
    perigo** se inimigos ativos mais espinhos dentro dela são menos que fora.
  - Nas 99 fases geradas, a zona paga mais em 40% a 70% delas (40 a 69 fases).
  - A zona tem menos perigo que a principal em pelo menos 25% delas (25 fases ou mais).
  - Conferido por teste sobre as fases geradas.

## Casos-limite
- Fase 5 (tier 1) → rota `high`; o sorteio do tipo consome um valor. Fase 11 (tier 2) →
  `high` ou `tunnel`.
- `m` = 8 (fase 10) → entrada na posição 1 a 4; `m` = 9 (fase 13) → 1 a 5; `m` = 16 (fase
  100) → 1 a 8.
- Entrada na posição 4 com `m` = 8 → posições 1 a 3 sem rota, 4 `route-entry`, 5 a 8
  `route`, chegada `finish` com `route`, todos do mesmo tipo.
- Janela do tier 2 sem `route-entry` `tunnel` → build falha com o tier e o tipo; janela do
  tier 1 com um só `route` `high` → falha; sem `finish` `tunnel` → falha.
- Tags `start` e `route`, `route-entry` e `route`, `route-entry` e `finish`, `route` sem
  `routeKind`, `routeKind` sem tag de rota, `routeKind: "Tunnel"` → build falha com o
  arquivo.
- `route` `high` com o chão da alternativa na linha 7 na última coluna, ou com a zona
  descendo à linha 7 na borda → build falha com o arquivo e a coluna.
- Zona com uma posição em pé cujo chão fica fora dela → build falha com a coluna e a linha.
- Parede de 4 linhas na principal sob a faixa alta, alternativa livre → teste 1 falha com
  o trecho e a coluna.
- Vão de 4 na faixa alta (cair leva à principal) → teste 2 falha; vão de 3 → aceita.
- Três escadas separadas da principal para a zona → teste 3 falha; duas → aceita;
  alternativa inalcançável (nenhuma) → falha.
- Depois da entrada, descida de 4 linhas na principal sem subida de volta → teste 4 falha;
  descida de 3 → aceita.
- Poço fechado por paredes de 4 linhas, alcançável → teste 5 falha.
- Alternativa que só toca a principal na coluna da bandeira → aceita.
- Pés na linha 8 ao lado de um buraco da principal sobre o túnel → sair da borda leva aos
  pés na linha 12, dentro da zona.
- Túnel com um vão ou um `spiky` → o teste da biblioteca falha com o arquivo (*revisão
  1h4*). Túnel com 1 tile de espinho fixo no piso, com chão dos dois lados → os testes por
  rota falham (pulo sob teto com folga 2 alcança 1, ADR 0013); `spike-timed` no piso com 2
  colunas livres de cada lado → aceito, com 1 → o build falha (ADR 0017, "Passagem com
  espera"). `spike-drop` no teto do túnel (linha 10), com as linhas 11 e 12 livres e o piso
  na 13 → aceito.
- Andador no túnel, em trecho de dificuldade 2 → aceito (nenhuma conferência de arco no
  túnel, que não tem vão).
- Espinho na principal sob a faixa alta, longe de abertura, com chão dos dois lados → aceito
  se o pulo sob teto com folga 4 passar; 2 seguidos → teste 1 falha.
- Fase com 3 moedas na zona, 5 fora e a gema fora → não paga mais; gema na zona → paga mais.
- 40 fases em que a zona paga mais → passa; 39 ou 70 → falha. 25 com menos perigo → passa;
  24 → falha.

## Descartado
- **Rota alta dentro de um trecho** (ADR 0013): é curta e sempre igual, e esconde uma rota
  baixa bloqueada.
- **Marcar a rota por uma família de tiles própria:** cada um dos 10 temas precisaria de
  uma tabela nova.
- **Deduzir a rota pelas linhas, sem zona:** não separa as rotas quando elas se tocam.
- **Túnel com a principal na linha 12:** não cabe nas 15 linhas (ADR 0009).
- **Contar pontos de entrada por trecho** (leitura possível do texto anterior): uma escada
  e uma segunda, longe, no mesmo trecho contariam como um; o pedido é "1 ou 2 pontos".
- **Gerador que prefere a gema da zona:** a zona pagaria mais em quase toda fase, contra a
  faixa de 40% a 70%; a gema segue o sorteio do ADR 0014 e os trechos de rota a põem na
  zona.
