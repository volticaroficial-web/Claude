# OBD2: correção visual + controle de acesso por e-mail

## 1. Cabeçalho e barra inferior "esbranquiçados"

Causa confirmada no código: em `src/styles.css` existe uma regra global para aparelhos fracos/compactos que força **todo** `header` e `nav` a `background-color: hsl(var(--background))` (branco no tema claro) e remove `backdrop-filter`. A tela OBD é escura e usa ícones/textos brancos, então as barras ficam brancas e os ícones somem. O mesmo acontece sempre que o blur não é suportado, porque as barras usam apenas `rgba(10,14,26,0.55)` contando com o blur.

Correção:
- Criar uma classe dedicada (`.obd-bar`) em `src/styles.css` com o vidro escuro do tema OBD e **fallback sólido** (`var(--obd-bg)` opaco) via `@supports not (backdrop-filter: blur(1px))`.
- Isentar `.obd-app-shell` das regras `html.low-end` / `html.android-compact` de `header`/`nav`, aplicando nelas fundo sólido escuro + borda, mantendo contraste sem custo de GPU.
- Aplicar a classe no `<header>` e no `<nav>` de `src/page-components/obd-pro-mobile.tsx` (remover os estilos inline de fundo/blur).
- Acrescentar `padding-top: env(safe-area-inset-top)` no header OBD para não colidir com a barra de status no app, e manter o `safe-area-inset-bottom` já existente no nav.
- Nada mais da tela muda: mesmos ícones, rótulos, ordem e comportamento.

## 2. Liberação de acesso ao OBD2 por e-mail (painel do Admin)

Hoje o acesso é liberado apenas por `user.role === "admin"`; qualquer outro usuário vê o modal "em breve".

Novo modelo, no banco:
- `obd_access` — lista de liberação: e-mail (normalizado minúsculo), `user_id` quando o e-mail já tem conta, status (`allowed` / `blocked`), quem liberou, quando, observação e data opcional de expiração.
- `obd_access_events` — telemetria de uso: e-mail/usuário, tipo de evento (abriu OBD, conectou adaptador, iniciou sessão, encerrou sessão, abriu alertas/laboratório/laudo), rota acessada, duração da sessão, plataforma (web/Android/iOS) e data.
- Chave `obd_public_access` em `app_settings` para o botão **"liberar para todo mundo"**.
- RLS: cada usuário só lê a própria linha de `obd_access`; escrita e leitura completa só para admin; eventos gravados pelo próprio usuário e lidos por admin.

Verificação de acesso:
- Função de servidor `checkObdAccess` que responde `{ allowed, reason }` combinando: admin → liberado; flag global ligada → liberado; e-mail na lista com status `allowed` e sem expirar → liberado; caso contrário bloqueado.
- A verificação usa o **e-mail da sessão autenticada** (não o digitado no cliente), então cada e-mail libera exatamente a conta correspondente.
- Guard aplicado nas rotas OBD (`/garagem/veiculo/$id/obd` e sub-rotas) e nos cartões promocionais (`garage-obd-promo`, `home-obd-promo`): sem acesso, continua o modal "em breve"; com acesso, entra direto.

## 3. Painel Admin "OBD — Acessos"

Nova aba no `/admin`, ao lado de "OBD — Interessados":
- **Liberação em massa**: campo para colar vários e-mails (um por linha ou separados por vírgula), com resultado por e-mail (liberado / já existia / e-mail inválido / ainda sem conta — fica pré-autorizado e vale no primeiro login).
- **Chave geral**: liberar para todo mundo (liga/desliga), com confirmação.
- **Lista de acessos**: busca por e-mail, status, se já tem conta, data de liberação, quem liberou, último acesso, nº de sessões e tempo total de uso. Ações: bloquear, reliberar, remover, definir expiração.
- **Detalhe do usuário**: histórico de eventos (o que acessou, quando, quanto tempo, plataforma), últimas sessões OBD registradas.
- **Resumo no topo**: liberados, bloqueados, ativos nos últimos 7 dias, tempo médio de sessão.
- Exportação CSV da lista e do histórico.
- Layout mobile-first no mesmo padrão das abas "Central de Push" e "Cadastros" (composer no topo, lista paginada, modal de detalhe).

## 4. Sugestões extras de controle de sessão (incluídas no plano)

- **Limite de sessões simultâneas por conta** (evita compartilhamento de login durante o beta).
- **Cota de beta**: limite opcional de sessões/dia ou minutos/mês por e-mail, com aviso ao atingir.
- **Expiração automática do convite** (ex.: 30 dias) e reativação com um clique.
- **Registro de dispositivo** (modelo/plataforma/versão do app) junto a cada sessão, útil para suporte.
- **Encerrar sessão remotamente** pelo painel (revoga o acesso ativo na próxima verificação).
- **Motivo do bloqueio** visível ao usuário na tela ("beta encerrado", "convite expirado") em vez de erro genérico.
- **Log de auditoria** de quem liberou/bloqueou cada e-mail.

## 5. Testes antes de finalizar

- Conta admin: acessa sempre.
- Conta comum não listada: vê o modal "em breve" e não abre a tela.
- E-mail adicionado na lista: acessa após novo carregamento; conferido com 2 contas distintas.
- E-mail pré-autorizado antes de existir conta: vincula no primeiro login e libera.
- Bloqueio: acesso cortado na verificação seguinte.
- Chave global ligada: qualquer conta entra; desligada: volta a valer só a lista.
- Eventos aparecem no painel com duração correta.
- Conferência visual do cabeçalho/nav OBD em tema claro e escuro, 360/393/428 px, e simulando `html.android-compact`.

## Arquivos previstos

- `src/styles.css`, `src/page-components/obd-pro-mobile.tsx` (visual)
- Migração de banco: `obd_access`, `obd_access_events`, chave em `app_settings`, políticas e GRANTs
- `src/lib/obd/access.functions.ts` (verificação, liberação, bloqueio, telemetria, relatórios)
- `src/components/admin/ObdAccessTab.tsx` + registro da aba em `src/page-components/admin.tsx`
- Guard nas rotas OBD e ajuste em `garage-obd-promo.tsx` / `home-obd-promo.tsx`
