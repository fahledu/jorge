# Ponto de controle

- Item do roadmap: 1h4e (plano-mãe: `docs/plans/1h4-ajuste-da-curva.md`, decisão 12, aprovada
  pelo dono em 2026-11-25: "Sim, como 1h4e, com plano próprio")
- Status: Rascunho. **Em espera: decidir depois da opinião dos testadores da prévia (1l-a).**
  (Decisão do dono, 2026-11-29: talvez o ponto nem seja necessário.)

## Decisões pendentes

**Revisões de ADR propostas (o dono decide antes das tarefas, se o item voltar):** ADR 0014
(regras do ponto: tentativa, pontos, relógio, desafio, aviso; o checkpoint sai do
"Descartado"), ADR 0013 (posição no gerador, validador, `generatorVersion` 8) e ADR 0012
(spawn `checkpoint` só na fase gerada). Os textos ficam no apêndice deste plano; os ADRs não
foram alterados. Aceito o item, o `architect` os escreve nos ADRs. Até lá, onde este plano
cita os ADRs 0014, 0013 ou 0012 para uma regra do ponto (casos-limite, descartados), a
referência é a revisão proposta no apêndice.

**Se o item voltar depois do 1l-a**, muda em relação ao rascunho: o 1h4f já terá fixado os
hashes das fases 1, 10, 50 e 100 e a rodada de notas terá sido feita sem o ponto. O
`generatorVersion` 8 muda os hashes de 10, 50 e 100 (o teste fixado é atualizado no item), e a
prévia publicada passa a ter fases novas no deploy seguinte (nada é gravado no navegador na
prévia, ADR 0007, então nada se perde). **Sem mudança:** ADR 0007 (o ponto não vai para o save), 0016 (o
ponto fica fora da rota; os testes por rota não mudam), 0009 (o aviso usa a região de status
que já existe), 0008 (sprite derivado pela regra de hoje), 0017.

Ambiguidades, cada uma com a suposição adotada:

1. **Em quais fases.** *Suposição:* **todas as geradas (2 a 100)**, um ponto cada; a fase 1
   (tutorial manual, curta) não tem. É a proposta aprovada no plano-mãe ("um por fase
   gerada"). A fase 10 já tem cerca de 230 tiles (40 s só correndo). Alternativas: só de 51 a
   100 (o mínimo do roadmap), ou desde o tier 3.
2. **Quantos por fase.** *Suposição:* **um**. Dois na fase 100 (cerca de 700 tiles) ficam
   para depois, se o teste da prévia pedir.
3. **Como ativa.** *Suposição:* **o corpo encosta na coluna do ponto, em qualquer altura**
   (ADR 0014). Não dá para passar sem ativar: pular por cima, ir pela rota ou de mola também
   ativa. Alternativa: tocar o sprite (perde-se o ponto ao passar pulando, e o validador
   teria de conferir o alcance do sprite).
4. **O que se mantém ao voltar.** *Suposição:* **o registro do momento da ativação**: moedas,
   corações e inimigos pegos ou derrotados **antes de ativar** continuam contados e fora do
   mapa; o que foi pego depois volta ao mapa e sai da conta. Alternativas descartadas no ADR
   0014: manter tudo até a morte (morrer de propósito depois de coletar vira tática) e zerar
   tudo (pune o que já foi feito).
5. **Relógio.** *Suposição:* **continua** do tempo da morte. Morrer custa o tempo perdido
   (bônus de tempo menor), como hoje custa recomeçar. Alternativas descartadas no ADR 0014:
   voltar ao tempo da ativação e zerar.
6. **Desafio.** *Suposição:* morrer depois do ponto **gasta 1 vida** e volta ao ponto; com 0
   vidas, fim de jogo. O desafio ainda não existe (é o 1i2): a regra entra no ADR agora e o
   código no 1i2.
7. **Save.** *Suposição:* **o ponto não persiste.** Fechar a aba já conta como morte no
   desafio e "Continuar partida" recomeça a fase do início (ADR 0014); no livre, fechar a aba
   perde a tentativa. Nenhum campo novo; o `schemaVersion` não muda. Alternativa: gravar o
   ponto na partida do desafio (fica para depois).
8. **Posição no gerador.** *Suposição* (ADR 0013): trecho-alvo `ceil(m / 2) + 1` (5 com 8
   trechos do meio, 9 com 16), ou o trecho do meio sem rota mais perto (empate: o de antes);
   coluna entre as 6 primeiras do trecho, na linha do chão de entrada, sem perigo nas
   vizinhas nem trilho de inimigo ativo. Escrito depois de todos os sorteios, **sem consumir
   valor do PRNG**: a lista `chunks` de cada fase não muda.
9. **`generatorVersion` e `contentHash`.** *Suposição:* `generatorVersion` vai a **8**
   (mudança de algoritmo); mudam os `contentHash` das 99 geradas; a fase 1 continua
   `75fcce77239d9109`. Os hashes fixados no 1h4f (10, 50 e 100) são atualizados no item.
10. **Sprite.** *Suposição:* **derivado em `assets/own/checkpoint.png`** por `pnpm
    assets:derive` (ADR 0008), a partir da bandeira do pack (mastro 131, pano 111 e 112 de
    `tilemap_packed.png`): **inativo** com o pano a meio mastro, cinza e parado; **ativo** com
    o pano no topo, numa cor diferente da bandeira de chegada, tremulando em 2 quadros como
    ela (4 fps). A ativação sobe o pano em cerca de 300 ms; com reduzir efeitos, troca na
    hora. Antes de derivar, o `game` confere na folha numerada se o pack já tem outro
    marcador que sirva sem recolorir; se tiver, usa o tile direto e o dono escolhe. A
    aparência é aprovada por captura (como a lava no 1h4b).
11. **Aviso acessível.** *Suposição:* usa a região `role="status"` do aviso de tentativa
    perdida (`src/ui/attempt-lost-toast.ts`), sem botão e sem tirar o foco:
    - ao ativar: título **"Ponto de controle!"**, linha **"Se cair, você volta aqui."**;
      some depois de 2 s (ou quando a tentativa recomeça);
    - ao morrer com o ponto ativo: o título de hoje ("Ops! Você caiu." etc.) e a linha
      **"Voltando ao ponto de controle…"** no lugar de "Recomeçando a fase N…".
    Textos no `strings.ts`; o dono aprova os textos e a variante do componente no
    `docs/DESIGN.md` (a sessão principal atualiza).
12. **Invulnerabilidade ao voltar.** *Suposição:* **nenhuma** (como no início da fase); a
    posição escolhida pelo gerador já é segura (item 8).

## Objetivo

Nas fases longas, quem morre depois da metade não volta ao começo: passa por uma bandeira
no meio da fase, vê o aviso e, se cair, recomeça ali com 3 corações, mantendo os pontos do
que fez antes dela. O relógio continua, então morrer ainda custa.

## Critérios de aceitação

- Dada uma fase de 51 a 100 indicada pelo `qa`, quando o dono passa pelo ponto de controle e
  morre depois dele, então recomeça em pé no ponto, com 3 corações.
- Dada qualquer fase de 2 a 100, quando o dono a joga, então encontra um ponto de controle
  perto da metade, no caminho principal, fora da rota alternativa; na fase 1 não há ponto.
- Dado o ponto ainda não ativado, quando o dono passa pela coluna dele (andando, pulando por
  cima ou de mola), então a bandeira muda de aparência e aparece "Ponto de controle!", que o
  Narrador lê sem tirar o foco do jogo.
- Dado "Reduzir efeitos" ligado, quando o ponto ativa, então a bandeira troca de aparência
  sem animação.
- Dadas moedas e inimigos pegos antes do ponto e outros depois, quando o dono morre depois
  do ponto, então os de antes continuam contados no HUD e fora do mapa, e os de depois voltam
  ao mapa e saem da conta.
- Dado o relógio em 55 s na hora da morte depois do ponto, quando o dono volta ao ponto,
  então o relógio continua de 55 s.
- Dado que o dono morreu antes de passar pelo ponto, quando a fase recomeça, então recomeça
  do início, como hoje.
- Dada a fase concluída com o ponto ativo, quando o dono escolhe "Jogar de novo", então a
  fase começa do início, com o ponto inativo.
- Dadas as 100 fases regeneradas, quando o CI roda o `levels:check`, então passa; a fase 1
  fica igual e a lista de trechos de cada fase gerada não muda.

(Desafio: "morrer depois do ponto gasta uma vida e volta ao ponto" é critério do 1i2, que
implementa o modo; os casos-limite estão no ADR 0014.)

## Fora de escopo

- Mais de um ponto de controle por fase. *Copiado para "Para depois".*
- Ponto de controle gravado no save (continuar do ponto depois de fechar a aba). *Copiado
  para "Para depois".*
- Ponto de controle na fase 1 e apresentado no tutorial. *Copiado para "Para depois".*
- Contagem de quantas vezes o jogador voltou ao ponto no resumo da fase ou nos recordes.
  *Copiado para "Para depois".*
- Som ao ativar (já está em "Sons e música" no "Para depois").
- Ponto marcado à mão no trecho; ponto sorteado; invulnerabilidade ao voltar (descartados
  nos ADRs 0013 e 0014).
- As regras do desafio no código (vidas e fim de jogo com o ponto): 1i2.
- "Recomeçar" da pausa: a regra está no ADR 0014; o botão é do 1j.

## ADRs aplicáveis

0014, 0013, 0012, 0007, 0016, 0017, 0009, 0008, 0004, 0010.

## Modelo de dados

- **Save:** nenhuma mudança (ADR 0007).
- **Fase gerada:** um spawn `checkpoint` (ponto, centro da célula), id = maior id de spawn + 1;
  os retângulos de `routes` passam a começar depois dele (ADR 0012). `generatorVersion` 8.
- **`LevelInfo`** (`src/domain/level.ts`): `checkpoint: { id: number; x: number; y: number } |
  null` (null na fase 1); mais de um → erro de formato em `readLevelInfo`.
- **Tentativa** (`src/domain/attempt.ts`): o estado ganha o registro do ponto (`null` ou o
  estado guardado na ativação); `AttemptContacts` ganha `checkpoint: boolean` (o corpo encosta
  na coluna).

## Contratos

- `stepAttempt`: o ponto entra na ordem do ADR 0014 (depois da coleta, antes do pisão); o
  passo devolve se o ponto ativou nele (a cena troca o sprite e emite o evento).
- Função pura nova (nome a critério do `game`, ex. `respawnAtCheckpoint(state)`): do estado
  na morte, devolve o da volta: o registro, com `hearts` 3, `invulnerableMs` 0, `elapsedMs` do
  estado na morte e o registro mantido. Sem registro → não se aplica (a cena recomeça do
  início com `initialAttempt()`).
- Gerador (`src/domain/generator.ts`): escolha do trecho e da coluna (ADR 0013), depois do
  sorteio do item secreto, sem chamar o PRNG; erro com a fase e os trechos tentados.
- Build (`scripts/levels.ts`): `checkReachable` também do ponto à bandeira; `checkpoint` em
  trecho ou fase manual falha com o arquivo.
- Eventos (`src/game/events.ts`): `checkpointReached` (número da fase); `attemptLost` ganha
  se volta ao ponto (`toCheckpoint: boolean`), para a linha do aviso.
- Cena: a volta ao ponto usa o `scene.restart` de hoje, com o estado da volta e a posição do
  ponto nos dados da cena (como o `startCol` do dev), mantendo ativos o sprite e o registro.
- Ganchos de teste (só no build de E2E): o ponto da fase (coluna, linha, ativo).
- Prévia (`scripts/level-preview.ts`): o ponto com uma letra própria (sugestão `K`), listada
  em `levels/README.md`.

## Regras e casos de borda

Os casos-limite das revisões Propostas dos ADRs 0014 (tentativa, pontos, relógio, desafio) e
0013 (posição, validador). Específicos da cena:

- A morte com o ponto ativo mostra o mesmo efeito de morte (anjo); o relógio não conta
  durante o efeito.
- Na volta, a câmera começa no ponto; plataformas, espinhos que se mexem e bolas de fogo
  recomeçam o ciclo do passo 0 (como no início da fase).
- O aviso de ativação não aparece de novo ao voltar ao ponto (o ponto já está ativo).
- `?coluna=N` (dev) continua começando na coluna pedida; o ponto ativa ao passar por ele.
- Pausa e perda de foco durante o aviso: o aviso continua; não pausa nem tira o foco.

## Interface

- Sprite do ponto (inativo e ativo) na camada dos objetos, atrás do jogador; a aparência é
  aprovada por captura antes do E2E.
- Aviso de ponto de controle: variante do "Aviso de tentativa perdida" do `docs/DESIGN.md`
  (mesmos tokens), textos da decisão 11. Diverge do mockup, que não tem ponto: a sessão
  principal acrescenta a variante no `docs/DESIGN.md` e o sprite no mockup, se o dono quiser
  vê-lo lá antes.

## Testes necessários

- **Unidade (`domain`, cobertura ≥ 95%, hoje no limite: o código novo entra todo coberto):**
  - todos os casos-limite *Proposto 1h4e* do ADR 0014 que não dependem do desafio (fase 60:
    130 + 1100 + bônus de 90 s; moeda pega à esquerda do ponto depois de ativar volta; coração
    e ponto no mesmo passo; ponto e espinho no mesmo passo com 1 coração; ativa no alto do
    pulo; 5 mortes depois do ponto; morte antes do ponto; "Jogar de novo");
  - a volta: `hearts` 3, `invulnerableMs` 0, `elapsedMs` mantido, coletados, derrotados e
    eventos do registro;
  - gerador: os casos *Proposto 1h4e* do ADR 0013 com biblioteca sintética (alvo, empate,
    rota até a bandeira, coluna recusada por espinho, andador ativo e desligado, sem
    candidato), id = maior + 1, nenhum valor do PRNG consumido (mesma sequência antes e
    depois);
  - `readLevelInfo`: fase com um ponto, sem ponto (fase 1), com dois (erro).
- **Build e fases geradas (`scripts/`):** `checkpoint` em trecho ou fase manual → falha com o
  arquivo; ponto de onde a bandeira não se alcança → falha com a fase e a coluna; as 99
  geradas com exatamente um ponto, fora da zona de rota, na posição da regra; a 001 sem ponto
  e com o hash de hoje; a lista `chunks` das 99 igual à da versão 7 (conferida no diff do
  `levels:build`); `levels:build` duas vezes idêntico; `levels:check` passa.
- **Assets:** `scripts/assets.test.ts` confere o hash do `checkpoint.png` e refaz a derivação
  em memória.
- **E2E (Playwright com axe, sem violação de CSP):** numa fase de 51 a 100 (o `qa` escolhe),
  pôr o jogador antes do ponto pelo gancho, andar até passar por ele, conferir o texto
  "Ponto de controle!" na região de status e o ponto ativo; pegar uma moeda depois do ponto,
  cair num buraco; conferir o jogador em pé na coluna do ponto, 3 corações, a moeda de volta
  ao mapa, a contagem de moedas igual à da ativação e o relógio não menor que o da morte.
  Axe sem violações com o aviso aberto. Fase 1: o gancho diz que não há ponto.

## Tarefas por agente

0. **architect** (depois da aprovação): escrever nos ADRs 0014, 0013 e 0012 as revisões do
   apêndice.
1. **devops:** nada de infra (sem dependência nova, mesma origem, CSP igual). Conferir que o
   CI já roda o teste de assets e o `levels:check` com o arquivo novo (deve bastar o que
   existe).
2. **game, domínio da tentativa:** registro do ponto, contato `checkpoint` na ordem do passo,
   função da volta e os testes de unidade da tentativa e da pontuação.
3. **game, gerador e build:** escolha do trecho e da coluna, spawn `checkpoint` com o id,
   `GENERATOR_VERSION` 8, `LevelInfo.checkpoint`, erro de `checkpoint` em trecho ou fase
   manual, alcance do ponto à bandeira no build, letra na prévia e em `levels/README.md`;
   `pnpm levels:build` e `levels:check`. Se alguma fase não tiver candidato, corrigir o
   trecho (conteúdo), não a regra.
4. **game, sprite:** folha numerada para procurar marcador no pack; se não houver,
   `assets/own/checkpoint.png` por `pnpm assets:derive`, com origem e hash em
   `assets/own/SOURCE.md`; captura para o dono aprovar.
5. **game, cena e interface:** desenho do ponto (inativo, ativação, ativo; reduzir efeitos),
   ativação pela coluna, volta ao ponto pelo `scene.restart` com o estado da volta, eventos
   `checkpointReached` e `attemptLost` com `toCheckpoint`, aviso e textos no `strings.ts`,
   gancho de teste do ponto.
6. **qa:** E2E acima; testes sobre as fases geradas; indica a fase de 51 a 100 do primeiro
   critério e uma de 2 a 50 para o dono conferir.
7. **Sessão principal:** variante do aviso no `docs/DESIGN.md` e textos para o dono aprovar;
   `docs/STATUS.md` ao fechar.

## Riscos e alternativas descartadas

- **Trechos sem coluna segura no começo:** um trecho candidato com perigo ou andador ativo nas
  6 primeiras colunas passa a vez ao seguinte; se uma fase ficar sem nenhum, o build falha e o
  conteúdo corrige. Não se sabe quantos antes de rodar.
- **Cobertura do `domain` no limite (95,0%):** código novo sem teste derruba o CI.
- **Hashes mudam nas 99 geradas:** os fixados no 1h4f (10, 50 e 100) são atualizados no
  item; a prévia não grava nada, então nenhum save se perde.
- **Mais fácil do que o alvo da curva:** o ponto baixa a dificuldade sentida nas fases longas,
  e a rodada de notas do 1h4f terá sido feita sem ele. Se o item voltar, o dono joga de novo
  uma fase longa (ex.: 100) com o ponto antes de fechar.
- **Exploração:** morrer de propósito depois do ponto enche os corações (3) a custo de tempo
  no livre e de vida no desafio. Aceito.
- Descartados (com o motivo nos ADRs 0013 e 0014): ponto no trecho, sorteado, na metade da
  largura, mais de um, relógio que volta ou zera, pontos zerados, manter tudo, gravar no save,
  invulnerabilidade ao voltar.

## Apêndice: revisões propostas dos ADRs (não aplicadas)

Texto escrito nos ADRs em 2026-11-29 e retirado no mesmo dia, quando o dono pôs o item em
espera. Os ADRs 0014, 0013 e 0012 estão como no commit anterior. Se o item voltar, o
`architect` revê este texto (datas, números de versão, casos com fases que mudaram) e o
escreve nos ADRs como revisão Proposta.

### ADR 0014

**Linha de revisão no cabeçalho:** ponto de controle no meio das fases geradas; o checkpoint
sai do "Descartado". Motivo: o "Descartado" dizia "fases curtas, no máximo 11 trechos", e a
fase 100 tem hoje 18 trechos e cerca de 700 tiles (ADR 0013).

**Em "Jogador", no item "Morte":** com o ponto de controle ativo, a morte volta ao ponto em
vez de ao início; seção "Ponto de controle".

**Seção nova "Ponto de controle"** (depois de "Pontuação de uma tentativa"):

- **Onde:** um por fase gerada (2 a 100), num trecho do meio sem rota perto da metade da
  fase; posição, conferência e validador no ADR 0013, tipo de spawn no ADR 0012. A fase 1
  (manual) não tem.
- **Ativar:** o corpo do jogador encosta na coluna do ponto, em qualquer altura, com o jogo
  rodando. Ativar não dá pontos nem coração. O ponto fica ativo até a tentativa acabar
  (bandeira, sair ou abandonar). Ordem no passo: queda e lava → coleta → **ponto** → pisão →
  bandeira → dano.
- **Registro:** ao ativar, guarda-se o estado da tentativa naquele passo, depois da coleta:
  o que foi coletado (moedas e corações), os inimigos derrotados e a lista de eventos de
  pontos.
- **Morrer com o ponto ativo** (0 corações, queda ou lava, em qualquer lugar da fase,
  inclusive à esquerda do ponto): a tentativa **continua**. Depois do mesmo efeito de morte,
  o jogador volta em pé no ponto, com 3 corações e sem invulnerabilidade. Fica o que está no
  registro: o coletado não volta ao mapa, o derrotado não volta, os eventos continuam. O
  resto volta como no começo da fase: moedas, corações e inimigos fora do registro voltam
  aos spawns; plataformas, espinhos que se mexem e bolas de fogo recomeçam o ciclo (ADR
  0017).
- **Relógio:** continua do tempo em que morreu (o tempo até a morte conta; o efeito de
  morte não, como hoje). Não volta ao tempo da ativação nem zera.
- **Pontos:** só com a fase concluída, como antes; valem os eventos do registro mais os
  feitos depois da última volta ao ponto.
- **Morrer sem o ponto ativo:** como antes, a fase recomeça do início.
- **Recomeçar do início:** "Jogar de novo" (fase concluída) e "Recomeçar" da pausa começam
  tentativa nova, do início e sem ponto ativo (o custo de "Recomeçar" no desafio segue a
  regra de abandonar, acima; não muda aqui).
- **Livre:** voltar ao ponto não custa nada.
- **Desafio:** morrer com o ponto ativo gasta 1 vida, como qualquer morte, e volta ao ponto;
  com 0 vidas → fim de jogo. O ponto **não vai para o save**: a tentativa interrompida conta
  como morte e "Continuar partida" recomeça a fase do início, sem ponto (ADR 0007 não muda).
- **Aviso:** ao ativar, a bandeira do ponto muda de aparência e um aviso sem botão, que não
  tira o foco e é lido pelo leitor de tela, diz que o ponto foi ativado; ao morrer com o
  ponto ativo, o aviso de tentativa perdida diz que o jogador volta ao ponto (ADR 0009). Com
  reduzir efeitos, a troca de aparência é instantânea.

**Em "Modo desafio":** no item "Morte", "com o ponto de controle ativo, recomeça no ponto";
em "Partida guardada", "do início, sem o ponto de controle".

**Casos-limite novos** (bloco "Ponto de controle", antes de "Livre"):

- Fase 60, livre: 3 moedas e 1 andador antes do ponto (130 em eventos), ativa aos 40 s;
  depois pega 2 moedas e derrota 1 voador (+220) e cai num buraco aos 55 s → volta ao ponto
  com 3 corações, relógio em 55 s, 3 moedas e 1 andador contados; as 2 moedas e o voador
  voltam ao mapa. Conclui aos 90 s sem pegar mais nada → 130 + 1100 + bônus de tempo de 90 s.
- Ativa o ponto, volta para a esquerda, pega 1 moeda antes do ponto e cai num buraco antes
  dele → volta ao ponto; a moeda volta ao mapa (não estava no registro).
- Pega um coração e encosta na coluna do ponto no mesmo passo → o coração entra no registro.
- Encosta na coluna do ponto e num espinho no mesmo passo, com 1 coração → o ponto ativa
  antes do dano; morre e volta ao ponto.
- Passa pela coluna do ponto no alto de um pulo → ativa.
- Morre 5 vezes depois do ponto no livre → volta 5 vezes, sem custo; conclui → pontos do
  registro mais os do último trecho jogado, relógio somando as 5 tentativas até a morte.
- Morre antes de ativar o ponto → recomeça do início, como antes.
- Conclui com o ponto ativo e escolhe "Jogar de novo" → começa do início, ponto inativo.
- Fase 1 → sem ponto; morrer recomeça do início.
- Desafio, fase 55 com 3 vidas: ativa o ponto e morre → 2 vidas, volta ao ponto; morre de
  novo → 1 vida, ponto; morre de novo → fim de jogo.
- Desafio: pega o item secreto depois do ponto (4 → 5 vidas) e cai → 4 vidas, volta ao
  ponto, o item continua ausente.
- Desafio: ativa o ponto na fase 70 com 3 vidas e fecha a aba → ao voltar, "Continuar
  partida": 2 vidas, fase 70 do início, ponto inativo.

**Em "Descartado":** o item "Checkpoint no meio da fase" sai (vai para a seção nova), e
entram:

- **Relógio que volta ao tempo da ativação** ao voltar ao ponto: no livre, a segunda metade
  teria tentativas ilimitadas sem custo nenhum, e o recorde de tempo não separaria quem
  morreu de quem não morreu. **Relógio zerado:** daria bônus de tempo de presente. **Pontos
  zerados ao voltar ao ponto:** pune o que já foi feito sem motivo; o registro mantém o que
  foi feito antes do ponto. **Manter tudo o que foi pego até morrer:** morrer de propósito
  depois de coletar viraria tática (o motivo de "pontos de tentativa incompleta"). **Ponto
  gravado no save** (continuar do ponto depois de fechar a aba): campo novo na partida, e
  fechar a aba já conta como morte; fica para depois. **Invulnerabilidade ao voltar:** a
  posição do ponto já é segura (ADR 0013).

### ADR 0013

**Linha de revisão no cabeçalho:** o build põe o ponto de controle do ADR 0014 em cada fase
gerada, sem consumir valor do PRNG, e o validador confere a bandeira a partir dele. Muda a
saída: `generatorVersion` vai a 8; a lista `chunks` das fases não muda.

**Em "Gerador"** (antes do item do `generatorVersion`):

- **Ponto de controle** (regras de jogo no ADR 0014, spawn `checkpoint` no ADR 0012): o build
  escreve um em cada fase gerada, depois de todos os sorteios, **sem consumir valor do PRNG**
  (a lista `chunks` e os outros spawns não mudam; o `checkpoint` leva o id seguinte ao maior
  id de spawn da fase; os retângulos da camada `routes` vêm depois dele, ADR 0012).
  - **Trecho:** com `m` trechos do meio numerados de 1 a `m`, o alvo é `t = ceil(m / 2) + 1`
    (5 com `m` = 8, 9 com `m` = 16). Candidatos: os trechos do meio sem rota (sem
    `routeKind`, ADR 0016), em ordem de `|i − t|`, empate para o menor `i`.
  - **Coluna:** no candidato, a primeira coluna `c` entre a 1ª e a 6ª do trecho
    (deslocamento 0 a 5) em que `(c, entryRow − 1)` é posição em pé do modelo do validador e,
    nas colunas `c − 1` a `c + 1`, não há espinho, lava, mola nem célula de spawn do ADR
    0017 (inclusive o trilho do `mover` e a coluna do `spike-drop`), e nas linhas
    `entryRow − 2` e `entryRow − 1` da coluna `c` nenhuma célula do trilho de inimigo ativo
    (`entryRow` do trecho). Sem coluna, vai ao candidato seguinte; sem nenhum, o build falha
    com a fase e os trechos tentados.
  - O spawn fica no centro da célula `(c, entryRow − 1)`, como os outros.

**Em "Validador"** (depois dos testes por rota):

- **Ponto de controle:** a bandeira também precisa ser alcançável a partir da posição em pé
  do `checkpoint`, pelo mesmo modelo (com as molas ativas); falhou → o build falha com a
  fase, a coluna do ponto e a coluna mais à direita alcançada. O ponto não tem teste de
  alcance próprio: ele ativa pela coluna, em qualquer altura (ADR 0014), e todo caminho do
  início à bandeira passa por ela.

**Casos-limite novos:**

- `m` = 8 com a rota nos trechos 3 a 6 → candidatos 7, 2, 8, 1 → ponto no trecho 7;
- `m` = 8 com a rota nos trechos 4 a 6 → 3 e 7 empatam (distância 2) → trecho 3;
- `m` = 8 com a rota nos trechos 5 e 6 → trecho 4 (distância 1);
- `m` = 8 com a rota do trecho 4 até a bandeira → trecho 3;
- `m` = 16 sem rota no trecho 9 → trecho 9;
- espinho na coluna 1 do trecho → colunas 0, 1 e 2 recusadas; ponto na 3, se ela servir;
- andador ativo com trilho nas colunas 0 a 8 do trecho, na linha dos pés → trecho recusado,
  vai ao seguinte; o mesmo andador desligado pela densidade → aceito na coluna 0;
- nenhum candidato com coluna → o build falha com a fase e os trechos tentados;
- ponto numa posição de onde a bandeira não se alcança → o build falha com a fase e a coluna
  do ponto;
- toda fase gerada tem exatamente um `checkpoint`, fora da zona de rota; a 001 nenhum, e o
  hash dela não muda; a lista `chunks` das 99 geradas é a mesma da versão 7.

**Em "Descartado":** **ponto de controle desenhado no trecho** (spawn no `.tmj`): exigiria um
em cada trecho que pode cair na metade e não garante a posição. **Sorteado pelo PRNG:**
mudaria a sequência e todas as fases. **Na metade da largura em tiles:** cairia na rota, num
vão ou na lava. **Mais de um por fase:** fica para depois, se a fase 100 pedir.

### ADR 0012

**Linha de revisão no cabeçalho:** spawn `checkpoint`, só na fase gerada, escrito pelo build
(ADR 0013, ADR 0014).

**Em "Spawns"** (depois da lista de tipos e propriedades): **`checkpoint`** (ponto de
controle, ADR 0014) existe só na fase gerada, escrito pelo build (posição no ADR 0013), um por
fase, sem propriedades nem `minTier`. Num trecho ou numa fase manual, o build falha com o
arquivo.

**Caso-limite novo:** `checkpoint` num trecho ou em `levels/manual/001.tmj` → build falha com o
arquivo; fase gerada lida pelo jogo com dois `checkpoint` → erro de formato.
