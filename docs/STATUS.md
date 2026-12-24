# Status do projeto

Ponto de retomada: onde o projeto está, o que vem a seguir e o que está em aberto.
Atualize ao fim de cada item do roadmap (`docs/ROADMAP.md`) ou quando uma questão for
resolvida. Questão resolvida sai daqui e vai para um ADR ou plano. "Feito" tem uma linha
por item (lição e risco aceito, se houver); o detalhe está no commit e no plano.

- **Última atualização:** 2026-12-24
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
- Também no 1l-a, pedidos novos do handoff (releitura de 2026-12-16):
  - Deploy por digest (fahledu/0035, 2026-12-10, sem prazo): `release.yml` grava
    `digests.txt` (artefato `image-digests`), `release.sh` o baixa da execução validada e
    a VM exige `@sha256`, sem cair para a tag. Como o Jorge ainda não foi ao ar, nascer
    direto em digest evita a transição em dois commits. Contrato completo no handoff.
  - IP do cliente atrás da Cloudflare (2026-12-15): o Jorge não tem API nem leitura de IP
    prevista, então nada quebra sem o `header_up` no `reverse_proxy` do `.caddy`.
  - Também pendentes: trocar `fahledu/0019` por `fahledu/0028` no ADR 0011 (pelo
    `architect`), Dependabot para `docker` e `docker-compose` (node major ignorado),
    alinhar Node 24.22.3 em `.nvmrc`, `engines`, Dockerfile e CI, `release.sh` com
    `core.autocrlf=false` e filtro por `head_branch`/`path`, chave `~/.ssh/jorge-release`
    com passphrase, teste de um só `Strict-Transport-Security`.
- Também no 1l-a (releitura de 2026-12-24):
  - **O comando `deploy` da plataforma é obrigatório** (decisão do dono, 2026-12-24; no
    handoff é opcional). O primeiro deploy já nasce com `deploy.conf` na raiz
    (`project=jorge`, `images=app`, `smoke_urls` com página que responda 200,
    `version_header=no` sem `X-Release-Sha`), `release.yml` com o artefato `image-digests`
    e o script da VM. Formato: fahledu/0047. O ADR 0018 e o 1l-a do roadmap
    falam em `release.sh`: revisar pelo `architect` antes de implementar. No script da VM,
    o modo `check` é opcional (sem ele, recusar com `usage:` no stderr).
  - `.caddy` filtrado (fahledu/0043): upstream literal `jorge-app:<porta>`, sem
    `file_server`, `root`, `log` nem bloco global.
  - Verificação da VM (fahledu/0044): serviço `app` e imagem
    `ghcr.io/fahledu/jorge-app` não mudam sem avisar; nenhuma porta publicada no host nem
    `network_mode: service:` ou `container:`.
- Node 26 (item próprio, prazo por volta de abril de 2027): 26.15.0 ou mais nova com 7 dias,
  pnpm via `npm` sem Corepack. Pronto num branch, **sem merge** até o dono juntar todos os
  projetos. Cuidados (release de SHA antigo, pnpm 12 no Alpine) no handoff.

## Fatos de produção

- Nenhum ainda: o jogo não foi publicado (deploy de prévia no 1l-a).

## Feito

Histórico em `docs/STATUS-historico.md` (não leia inteiro; busque por texto).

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
