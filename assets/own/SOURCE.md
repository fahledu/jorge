# Origem dos sprites derivados

Sprites feitos a partir dos packs CC0 da Kenney em `assets/kenney/` (ADR 0008), por recorte e
recoloração, gerados pelo script `scripts/derive-assets.ts` (`pnpm assets:derive`): as mesmas
folhas dão sempre os mesmos pixels. O teste `scripts/assets.test.ts` confere o hash e refaz a
derivação em memória. O crédito à Kenney (README) cobre os derivados; a licença da origem é CC0.

## hazards.png

Folha de 54×18 px com três quadros de 18×18 (plano 1h4b, aprovados pelo dono na captura):

1. **Superfície da lava:** tile 33 de `Tilemap/tilemap_packed.png` (água, superfície).
2. **Corpo da lava:** tile 73 da mesma folha (água, corpo).
3. **Bola de fogo:** chama da vela, tile 80 de
   `pixel-platformer-food/Tilemap/tilemap_packed.png`, as 11 linhas de cima e as colunas 4 a
   13; o pavio pintado da cor de dentro (e do contorno na última linha), centralizada.

Operação: as cores de cada origem, da mais escura à mais clara, viram a rampa de lava
(150,32,24), (236,98,32), (255,205,70); na bola, o pixel de dentro com os 4 vizinhos de dentro
vira a cor mais clara (o miolo). Alfa intacto.

| Arquivo | SHA-256 |
|---|---|
| hazards.png | 9c9cffb31fed7917d418418bd248e16d807b11a4bbc8325bfd523086b7c721fe |
