# 0016. Rotas alternativas contínuas

- Status: Aceito
- Data: 2026-11-23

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
  - Posição em pé dentro da zona é da rota alternativa; fora dela, da principal.
  - As posições na coluna da bandeira contam para as duas rotas.
- **Faixas fixas nas bordas:** nas duas colunas de borda de um trecho de rota, as linhas
  são fixas por tipo. Por isso dois trechos de rota sempre encaixam.
  - `high`: chão da principal na linha 12 (pés na 11) e chão da alternativa na linha 6
    (pés na 5).
    - Pés na linha 5 deixam acima da alternativa as 5 linhas de folga do pulo (ADR 0013).
    - Chão na linha 6 fica fora da cabeça de quem anda por baixo.
  - `tunnel`: chão da principal na linha 9 (pés na 8), que é o teto do túnel; túnel livre
    nas linhas 10 a 12; piso do túnel na linha 13 (pés na 12).
    - Com o chão da principal na linha 12, o túnel não cabe nas 15 linhas. Por isso a
      principal sobe para a linha 9 no trecho de entrada.
- **Trechos:**
  - Tags: `route-entry` (tem o ponto de entrada e sai com as faixas do tipo), `route` (as
    duas faixas atravessam) e `finish` com `route` (as duas faixas chegam à bandeira).
  - Propriedade `routeKind` (`high` ou `tunnel`) nos três.
  - Trecho de entrada começa com `entryRow` 12.
- **Sorteio:** toda fase gerada tem uma rota.
  - Tipo: sorteado com peso igual entre os tipos liberados no tier (`high` desde o tier 1,
    `tunnel` desde o tier 2).
  - Posição do trecho de entrada: entre a 1ª e a `ceil(m / 2)`-ésima posição do meio, com
    `m` = número de trechos do meio.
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
  2. de toda posição da zona alcançada a partir da principal, a bandeira é alcançável sem
     sair da zona;
  3. os pontos de entrada (trechos com passagem da principal para a zona) são 1 ou 2;
  4. de toda posição da principal à direita do primeiro ponto de entrada, um ponto de
     entrada é alcançável pela principal (quem cai volta andando);
  5. sem beco: de toda posição alcançável, a bandeira é alcançável.

  O erro diz a fase, o teste, o trecho e a coluna.
- **Túnel:**
  - Entra-se caindo por um buraco da principal sobre o túnel. Os demais buracos perto dele
    vão até o fundo (morte).
  - No túnel, o validador só anda, porque a folga do pulo não cabe. Por isso o túnel não
    tem vão nem espinho.
  - Inimigos no túnel: só andador e voador (o espinhoso seria dano certo).
- **Recompensa e perigo variáveis:**
  - O que se conta, entre o ponto de entrada e a bandeira, dentro e fora da zona: moedas,
    gema, inimigos ativos e espinhos.
  - Nas 99 fases geradas, a zona paga mais (mais moedas ou a gema) em 40% a 70% delas.
  - A zona tem menos perigo que a principal em pelo menos 25% delas.
  - Conferido por teste sobre as fases geradas.

## Descartado
- **Rota alta dentro de um trecho** (ADR 0013): é curta e sempre igual, e esconde uma rota
  baixa bloqueada.
- **Marcar a rota por uma família de tiles própria:** cada um dos 10 temas precisaria de
  uma tabela nova.
- **Deduzir a rota pelas linhas, sem zona:** não separa as rotas quando elas se tocam.
- **Túnel com a principal na linha 12:** não cabe nas 15 linhas (ADR 0009).
