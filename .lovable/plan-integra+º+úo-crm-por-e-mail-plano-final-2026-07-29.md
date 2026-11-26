# Integração CRM por e-mail — Plano final

Configuração global disponível para **todos os usuários** cadastrados no hub, com **painel de acompanhamento e suporte** no admin. Envio automático de leads para o CRM (Revenda Mais, AutoForce, Boom, etc.) via e-mail dedicado por usuário.

## O que o usuário vê (Meu Painel → aba "Integrações")

Aba visível para qualquer usuário logado, ao lado das abas atuais.

- Toggle **Ativar integração CRM**
- Campo **E-mail de captação do seu CRM** (validação de formato)
- Passo a passo genérico ("Onde encontrar esse e-mail no seu CRM") com exemplos: Revenda Mais, AutoForce, Boom Sistemas
- Status: ativo/inativo, data de ativação, último lead enviado, quantos leads enviados, quantas falhas
- Botão **Enviar e-mail de teste** — dispara um lead fake com Reply-To do próprio usuário para o e-mail configurado
- Histórico dos últimos 20 envios (data, anúncio, status, motivo da falha se houver)

## O que o admin vê (Admin → aba "Integrações CRM")

- Lista de todos os usuários com integração configurada
- Colunas: nome, e-mail do usuário, e-mail do CRM, status, ativação, último lead, total enviados, total falhas
- Filtros: ativos / inativos / com erro recente / busca por nome/e-mail
- Ações por linha: editar e-mail do CRM, ativar/desativar, disparar teste em nome do usuário, ver histórico completo (últimos 100 envios com payload)
- Ao admin editar o e-mail de um usuário, o usuário recebe um e-mail avisando: "Seu e-mail de integração CRM foi atualizado pelo suporte VoltiCar para X. Se não reconhece essa alteração, entre em contato."

## Comportamento do envio

Quando o comprador manda mensagem em qualquer anúncio de um vendedor com integração ativa:

- Assunto: `Novo lead VoltiCar — [Nome do comprador] — [Título do anúncio]`
- **From:** `notify@volticar.com.br`
- **Reply-To:** e-mail do comprador (vendedor/CRM responde direto no lead)
- **Corpo:** nome, e-mail e telefone (se houver) do comprador, título e link do anúncio, dados do veículo, mensagem completa
- Toda mensagem nova do comprador na mesma thread também é espelhada (histórico completo no CRM)
- Mensagem do vendedor respondendo NÃO é espelhada (evita loop e ruído)
- Se `enabled=false` ou sem e-mail configurado → não dispara nada
- Falhas ficam registradas no log com motivo (bounce, e-mail inválido, suprimido)

## Detalhes técnicos

**Migration:**
- `user_crm_integrations` (user_id UUID PK, enabled bool, lead_email text, provider_hint text, created_at, updated_at)
- `crm_lead_log` (id, user_id, listing_id, listing_message_id nullable, recipient_email, status: sent|failed|suppressed, error text, sent_at)
- RLS: dono lê/escreve o próprio; admin (`has_role('admin')`) lê tudo, edita tudo, lê todo log
- GRANTs para authenticated e service_role

**Backend:**
- Novo helper `src/lib/crm-lead-dispatch.server.ts` — recebe `listing_messages.id`, resolve vendedor, checa integração ativa, monta e envia via `sendMail` existente com Reply-To, grava em `crm_lead_log`
- `src/lib/notification-email-dispatch.server.ts` já é chamado no hook `dispatch-notification-push`; adiciono chamada paralela ao `dispatchCrmLead` ali (não duplico trigger, reaproveito o pipeline atual de `listing_message`)
- Server fns em `src/lib/crm-integration.functions.ts`: `getMyCrmIntegration`, `updateMyCrmIntegration`, `sendCrmTestEmail`, `getMyCrmLog` (todos com `requireSupabaseAuth`)
- Server fns admin em `src/lib/crm-integration-admin.functions.ts`: `listCrmIntegrations`, `adminUpdateCrmIntegration`, `adminSendCrmTest`, `adminGetCrmLog` (checam `has_role('admin')` dentro do handler)

**Frontend:**
- `src/components/crm/CrmIntegrationTab.tsx` — aba do usuário
- `src/components/admin/CrmIntegrationsTab.tsx` — aba do admin
- Registro das abas em `src/page-components/meu-painel.tsx` e `src/page-components/admin.tsx`

## Testes profissionais (executo os 5 antes de entregar)

1. Usuário ativa, cadastra e-mail próprio, dispara teste → confere caixa de entrada com Reply-To correto
2. Comprador manda mensagem real em anúncio de vendedor com integração ativa → confere chegada e cabeçalhos
3. Usuário desativa → nova mensagem NÃO dispara (verifica log vazio)
4. E-mail inválido → falha registrada com motivo claro no log admin
5. Admin edita e-mail de um usuário → usuário recebe e-mail de aviso; próxima mensagem vai para o novo endereço

## O que NÃO faço

- Não crio configuração por anúncio
- Não mudo UI de mensagens comprador/vendedor
- Não mexo em push nem em notificações in-app
- Não crio integração global do admin (é por usuário)
- Não espelho respostas do vendedor (evita loop com CRM)

## Impacto

1 migration · 2 arquivos frontend novos · 2 arquivos server fn novos · 1 helper server novo · 2 arquivos editados (meu-painel e admin para registrar as abas) · 1 arquivo editado no pipeline de hook (`dispatch-notification-push`). Nada quebra do fluxo atual — se o usuário não ativar, nenhum comportamento muda.
