# 0018. Hospedagem, CI e deploy (substitui o 0011)

- Status: Aceito
- Data: 2026-11-28
- Substitui o [ADR 0011](0011-hospedagem-ci-e-deploy.md): repete as regras dele e troca o
  deploy por `workflow_dispatch` com Environment `production` e SSH a partir do GitHub pelo
  método único da plataforma (`fahledu/0034`, handoff de 2026-11-27), com a chave de deploy
  e os segredos; registra que o segredo da borda (`fahledu/0032`) não se aplica.

## Contexto
O jogo é público, aberto a qualquer pessoa, sem login e sem rastreamento; é só arquivos
estáticos (ADR 0004), sem dado no servidor (ADR 0007). O dono já
opera uma VM com Docker Compose atrás de uma borda Caddy compartilhada, com imagem no
GHCR por SHA e deploy disparado do PC. As regras da VM são da plataforma, citadas aqui como
`fahledu/NNNN` (repositório `fahledu/fahledu`, `docs/adr/`): borda única e nomes
(`fahledu/0018`), memória e janelas (`fahledu/0019`), orçamento (`fahledu/0028`), atalhos
de shell (`fahledu/0027`), deploy e observabilidade (`fahledu/0013`), headers e
`no_cookie` (`fahledu/0009`), HSTS (`fahledu/0030`), segredo da borda (`fahledu/0032`),
método único de deploy (`fahledu/0034`). Este ADR diz como o jogo as cumpre; ele não muda
nenhuma.

## Decisão

### Nomes (padrão `fahledu/0018`)
- `<projeto>` = `jorge` (nome do jogo: Jorge). Projeto Compose `jorge`,
  pasta `/opt/jorge`, repositório `fahledu/jorge`, imagem `ghcr.io/fahledu/jorge-app`,
  alias `jorge-app` na `platform-edge`, domínio `jorge.fahledu.com.br`, site
  `jorge.caddy`.
- **O nome e o domínio não mudam depois do primeiro deploy:** o save mora no
  `localStorage` da origem (ADR 0007), e trocar o domínio faz os jogadores perderem o
  progresso.
- **Atalhos de shell na VM (`fahledu/0027`):** todo atalho começa com `jorge-`; o do
  Compose é `jorge-dc`, com `-p jorge` e o compose por caminho absoluto. Nunca `dc` nem
  outro nome genérico. Função local dentro de um script não conta.

### Contêiner
- Imagem multi-stage: build com Node (ADR 0003) e `--frozen-lockfile`; final com o
  Caddy (mesma imagem e digest da plataforma) servindo `dist/` com um `Caddyfile`
  próprio em `infra/`. Usuário sem root, `.env*` fora do contexto de build.
- Um serviço, `app`: `mem_limit: 32m`, `restart: unless-stopped`, `cap_drop: [NET_RAW]`,
  só na rede externa `platform-edge` (não entra na `platform-auth`: sem login), sem
  porta publicada, `read_only: true` com `tmpfs` para os diretórios de dados do Caddy.
  Escuta na porta 8080 (usuário sem root não abre a 80).
- `jorge.caddy` (instalado pelo script do projeto `edge`): `reverse_proxy jorge-app:8080`
  com `import no_cookie` e o header HSTS (único header definido na borda, ver abaixo).

### Headers e cache (no `Caddyfile` da imagem)
- CSP: `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:
  blob:; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'none';
  frame-ancestors 'none'; form-action 'none'`. Relaxar um item exige mudar este ADR
  com o motivo; o E2E falha com violação de CSP (ADR 0010).
- `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`,
  `Permissions-Policy` só com `fullscreen=(self)`.
- **HSTS (`fahledu/0030`):** `Strict-Transport-Security: max-age=31536000;
  includeSubDomains`, sem `preload`, num lugar só: o `jorge.caddy` na borda. O
  `Caddyfile` da imagem e o `infra/csp.ts` não o mandam. Toda resposta tem exatamente um
  header desse.
- `index.html`: `Cache-Control: no-cache`. Arquivos com hash no nome (`/assets/`):
  `public, max-age=31536000, immutable`.
- Sem requisição a terceiros: sem CDN, fonte externa, analytics ou cookie.
- **Versão nova** chega ao recarregar. Aba antiga que tenta baixar uma fase que não
  existe mais → aviso "Há uma versão nova. Recarregue a página." (o save fica, ADR 0007).

### CI e deploy
- CI (push na `main`): o que o ADR 0010 lista; push só de documentação roda só a
  checagem de documentação e de segredos.
- **Método único (`fahledu/0034`), sem exceção por ser público:** a imagem sai do Actions;
  o deploy é disparado do PC. No GitHub não há Environment `production`, secret `DEPLOY_*`
  nem workflow com SSH.
- **`release.yml` (Actions):** `workflow_dispatch` com o SHA como entrada e
  `run-name: release <sha>`, disparado pelo dono (`gh workflow run`, com confirmação, ADR
  0002). Recusa SHA que não tenha 40 caracteres, que não esteja na `main` ou sem CI verde
  nele. Nunca roda para pull request nem `pull_request_target` (repositório público:
  qualquer um abre pull request). Build `linux/amd64`, E2E contra a imagem, push no GHCR
  com tag = SHA completo (nunca `latest`); rotação mantém as 5 mais recentes e nunca apaga
  a do SHA da última tag `deploy-*`. Permissões: `contents: read` no workflow e
  `packages: write` só no job da imagem. O `actions: read`, que a plataforma precisa para
  ler execuções num repositório privado, não entra: no repositório público a leitura é
  aberta.
- **`release.sh <sha>` (PC, no repositório):** confere, nesta ordem, SHA de 40
  hexadecimais minúsculos, árvore limpa, SHA na `origin/main`, CI com `success` no SHA e a
  execução do `release.yml` com `success`, achada pelo título `release <sha>` (no
  `workflow_dispatch` o `head_sha` é a ponta da `main`) e exigindo `head_branch == "main"`,
  `path == ".github/workflows/release.yml"` e `head_sha` na `origin/main` (pelo `gh`).
  Manda a pasta de deploy (só o compose e o `jorge.caddy`, sem segredo) com
  `git -c core.autocrlf=false -c core.eol=lf archive <sha> <pasta de deploy>` como tar pelo
  stdin do `ssh`, com o SHA como único argumento, e recusa pacote com `\r`. SSH com
  `known_hosts` conferido e `StrictHostKeyChecking yes`. Depois confere health e smoke
  pela URL pública: `https://<domínio>/` = 200 com o header CSP e exatamente um
  `Strict-Transport-Security`, com o valor acima. Só com os dois verdes cria a tag
  `deploy-AAAAMMDD-HHMMSS` (UTC). Roda fora das janelas de jobs da VM (`fahledu/0019`).
- **VM:** uma linha no `authorized_keys` do `edu` com `restrict` e `command=` para um
  script fixo em `/opt/jorge/bin/`, fora da pasta trocada a cada deploy; o script é
  instalado e atualizado à mão pelo dono, nunca pelo pacote. O SHA vem só do
  `SSH_ORIGINAL_COMMAND` (40 hexadecimais); o tar, só do stdin, lido inteiro com tempo
  limite antes de pegar o lock. Sob o lock, o pacote é conferido antes de extrair (tar
  `ustar` sem compressão, assinatura no deslocamento 257; no máximo 20 MB enviados, 50 MB
  e 2000 entradas extraídos; só arquivos e pastas; sem caminho absoluto nem `..`) e
  extraído com `-m` numa pasta nova; depois `pull` (anônimo, ver "Login do GHCR"), troca,
  health do `app` em até 60 s sem volta automática (falha para o deploy), estado atual e
  anterior gravados, rotação local mantendo 5 imagens. Sem banco: sem backup pré-deploy
  nem `migrate`.
- **Primeiro deploy conferido quando:** `docker inspect` do `app` mostra
  `HostConfig.Memory` = 33554432 e o alias `jorge-app` só na `platform-edge`;
  `/opt/fahledu/bin/check-networks.sh` passa com o Jorge no ar; `free -m` e
  `docker stats --no-stream` registrados depois do deploy.
- **Login do GHCR (`fahledu/0025`):** a imagem `ghcr.io/fahledu/jorge-app` é
  pública. O pull na VM é anônimo, sem login nem token; nenhum script nem passo manual
  na VM faz `docker login` no GHCR (o script de `/opt/jorge/bin/` não tem o passo de login
  temporário do `fahledu/0034`), e o config do Docker do `edu` não tem `ghcr.io`. O único
  token do GHCR é o `GITHUB_TOKEN` do `release.yml` (`packages: write`), usado no push
  dentro do runner e nunca levado à VM. Pacote privado é mudança deste ADR, e aí vale a
  regra inteira do `fahledu/0025` (com o `ghcr.env` do `fahledu/0034`).
- **Voltar versão** = `release.sh` com o SHA anterior (a imagem dele continua no GHCR pela
  rotação acima).
- **Chave de deploy (`fahledu/0034`):** uma só para o Jorge, que não serve para mais nada
  (nunca a `id_ed25519` padrão): `ed25519` com passphrase, nunca vazia, destravada pelo
  `ssh-agent` do PC; arquivo `~/.ssh/jorge-release`, comentário `jorge-release`,
  `Host jorge-deploy` no `~/.ssh/config` com `IdentitiesOnly yes`. Conferência:
  `ssh-keygen -y -P "" -f ~/.ssh/jorge-release` tem de falhar. A chave privada fica só no
  PC; a VM tem só a pública, na linha com `command=`.
- **Sem backup:** não há dado no servidor; a imagem no GHCR e o git bastam. O
  `docs/OPERACAO.md` registra isso no lugar do teste de restauração.
- **Monitoramento:** UptimeRobot em `https://<domínio>/` a cada 5 min (mesma conta da
  plataforma). Logs só de erro do Caddy, sem log de acesso.
- **Segredos:** nenhum no servidor (nem token do GHCR) nem no GitHub, além do
  `GITHUB_TOKEN` do próprio `release.yml` para o push.
- **Segredo da borda (`fahledu/0032`): não se aplica.** O jogo é estático: o Caddy da
  imagem não lê o IP do cliente nem o `X-Forwarded-For` (sem limite, sem log de acesso), e o
  `jorge.caddy` não tem `header_up` de segredo. Passar a ler o IP do cliente é mudança deste
  ADR, com o mínimo do `fahledu/0018` antes.

### Dependências na plataforma (nota de handoff, não muda este repositório)
- Linha do projeto na tabela de orçamento de `fahledu/0028` (32 MB), na lista de
  `<projeto>` de `fahledu/0018` e alias `jorge-app` nos nomes protegidos; registro DNS
  do subdomínio. Proposta em nota para `docs/handoff/` da plataforma, escrita pela
  sessão principal com o usuário. A plataforma já fez a parte dela: `auth-db` em
  224 MB e `"jorge-app": "jorge"` nos nomes protegidos.

## Casos-limite
- Requisição com `Cookie: __Secure-fahledu_sid=...` → o contêiner recebe sem `Cookie`.
- Deploy às 05:10 UTC → fora da regra (janela do Acervo); espera.
- Imagem com `mem_limit` ausente → fora da regra; a verificação da VM alerta.
- Phaser cria textura por `data:` → permitido por `img-src`; um `eval` → bloqueado pela
  CSP e o E2E falha.
- Deploy de SHA que não está na `main` → o `release.yml` e o `release.sh` recusam.
- SHA abreviado (`0982603`) ou em maiúsculas → o `release.sh` e o script da VM recusam.
- Workflow com SSH, Environment `production` ou secret `DEPLOY_*` → fora da regra
  (`fahledu/0034`).
- `release.yml` alterado num branch e disparado com o mesmo título `release <sha>` → o
  `release.sh` recusa (`head_branch` não é `main` ou `path` diferente).
- `release.yml` com gatilho `pull_request` ou `pull_request_target` → fora da regra.
- Pacote gerado com `core.autocrlf=true` (CRLF no compose ou no `jorge.caddy`) → o
  `release.sh` recusa antes do `ssh`.
- Pacote `.tar.gz`, com 21 MB, com entrada `../bin/x`, `/etc/x` ou link simbólico → a VM
  recusa antes de extrair, sem tocar na versão no ar.
- Health do `app` sem resposta em 60 s → o deploy falha, sem volta automática; volta-se
  com `release.sh` do SHA anterior.
- Smoke com dois `Strict-Transport-Security` → sem tag `deploy-*`; a rotação do GHCR
  continua guardando a imagem da última tag.
- `ssh-keygen -y -P "" -f ~/.ssh/jorge-release` mostra a chave pública → chave sem
  passphrase, fora da regra; corrigir com `ssh-keygen -p` (a pública e a VM não mudam).
- `Caddyfile` da imagem também com HSTS → a resposta sai com dois
  `Strict-Transport-Security`; o smoke do deploy falha.
- Atalho `alias dc='docker compose'` no shell da VM → fora da regra (`fahledu/0027`);
  o certo é `jorge-dc`.
- Alguém roda `docker login ghcr.io` na VM para o Jorge → fora da regra (`fahledu/0025`):
  o pull é anônimo, e um `docker logout` depois apagaria o login de outro projeto no
  mesmo config.

## Descartado
- **Cloudflare Pages, GitHub Pages, Netlify:** mais simples para estático, mas fora do
  padrão do dono (um host, sem depender de provedor, `fahledu/0012`) e com outra
  operação a aprender.
- **Servir pelo site da plataforma (`fahledu.com.br/jogo`):** mistura o deploy do jogo com
  o da plataforma e coloca o save na mesma origem do site.
- **nginx:** a VM já usa Caddy; uma imagem a menos para manter.
- **Deploy pelo Actions com Environment `production` e revisor (o método do ADR 0011):**
  no repositório público o revisor funcionaria, mas o `fahledu/0034` fixa um método só para
  todos os projetos da VM, sem exceção, e tira do GitHub o acesso SSH à VM.
