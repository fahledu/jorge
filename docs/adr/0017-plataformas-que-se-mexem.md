# 0017. Plataformas que se mexem

- Status: Aceito
- Data: 2026-11-23

## Contexto
O dono pediu uma plataforma móvel, em que o vão só se atravessa com ela perto, e uma
plataforma que cai pouco depois de pisada. A colisão do jogador não pode ganhar regra nova
que dependa do Arcade (ADR 0014, "pontuação conferível"), e o validador conservador (ADR
0013) não modela nada que se mexe. Implementação no item 1h3. Os números (tempos, período,
velocidade) e a confirmação dos sprites na folha numerada saem do plano dele e voltam para
cá.

## Decisão
- **Entidade no `domain`** (`src/domain/platforms.ts`):
  - A posição é calculada por passo fixo, sem Arcade.
  - Só se pousa por cima: a plataforma é atravessável por baixo e pelos lados, então nunca
    esmaga.
  - Quem está em cima é levado junto.
  - Pouso, carona e queda são decididos no `domain`, como o pisão.
- **Spawns novos** (formato no ADR 0012):
  - `mover`: vai e volta na horizontal; largura `length` de 2 a 3 tiles; percurso `travel`
    de 2 a 6 células para a direita.
  - `faller`: largura de 1 a 3 tiles; cai um tempo fixo depois de pisada e volta ao lugar
    alguns segundos depois e ao recomeçar a tentativa.
  - O trilho do `mover` não passa por sólido nem espinho e tem 2 linhas livres acima.
- **Validador:**
  - `mover`:
    - Cada coluna do trilho é uma posição em pé, e todas se ligam entre si (carona).
    - Subir e descer dele seguem as regras do pulo, como se a célula da plataforma fosse
      sólida.
    - O modelo vale porque o movimento é periódico e o jogador pode esperar no chão até a
      plataforma chegar.
  - `faller`:
    - Conta como sólido para atravessar, mas não serve de espera: dele não se embarca num
      `mover`.
    - Os testes de volta e de beco do ADR 0016 o tratam como ausente.
- **Sprites:**
  - O mesmo sprite em todos os temas, porque têm papel no jogo (ADR 0015).
  - Vêm da `tilemap_packed.png` já copiada, sem arquivo novo (ADR 0008).
  - Suposição, a aprovar na folha numerada: `mover` com a tábua (GIDs 49 a 51) e `faller`
    com a nuvem (GIDs 154 a 156).

### Espinho que sobe e desce
Pedido depois do esboço: um perigo periódico.
- **No `domain`, na mesma linha das plataformas:** mesmo módulo (`src/domain/platforms.ts`
  passa a se chamar `src/domain/moving.ts`), passo fixo, sem Arcade.
  - O ciclo (levantado, descendo, abaixado, subindo) conta passos desde o começo da
    tentativa, não a partir de quando o jogador chega. Assim é determinístico e conferível
    (ADR 0014).
  - Levantado, fere como o espinho fixo (dano e empurrão, ADR 0014). A caixa de dano
    acompanha a altura visível. Abaixado, não fere nem é chão: é passagem.
- **Spawn `spike-timed`** (formato no ADR 0012):
  - A célula do spawn é livre, e a de baixo é sólida e não é espinho.
  - Propriedade opcional `phase`, de 0 a 3, desloca o ciclo em quartos do período.
  - Período e tempos de cada estado ficam no plano do 1h3, como constantes do `domain`.
- **Validador:** trata o espinho como espinho fixo, sempre levantado: não é chão nem
  passagem, e o jogador tem de pular por cima. Esperar que ele abaixe é atalho do jogador,
  nunca exigência. Por isso nenhuma fase depende do tempo dele.
- **Arco de salto (ADR 0012):** conta como inimigo na conferência do arco. Como fica sempre
  sobre chão, nunca cai nas colunas de um vão; a regra só confirma isso.
- **Sprite:**
  - É o mesmo espinho do pack base (id 68, GID 69), para o jogador reconhecer o perigo
    (ADR 0015).
  - Sobe e desce recortado na altura da célula. Antes de subir, aparece só a ponta por um
    instante; com reduzir efeitos (ADR 0009), a ponta aparece sem tremer.
  - Nenhum arquivo novo (ADR 0008).

## Descartado
- **Espinho periódico como passagem no validador** (esperar que abaixe): exigiria tempo no
  modelo, e uma fase poderia depender de uma janela curta.
- **Plataforma com corpo do Arcade:** seria regra de jogo fora do `domain` (ADR 0014).
- **Validador com tempo** (simular a plataforma passo a passo): é caro; o modelo de
  posições do trilho basta.
