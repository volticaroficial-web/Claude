# Notificações iOS, avaliação, versões e painel de cadastros

## 1. Push iOS em todos os aparelhos (iPhone 12 incluso)
O que os dados mostram hoje: só existem 3 tokens iOS gravados; o iPhone que funcionou (`F926D3…`) tem envios com HTTP 200, e os outros dois tokens iOS (mesmo usuário, criados hoje) nunca receberam envio (`last_used_at` vazio). Ou seja: o aparelho registra o token, mas o envio não o alcança — não é falha da chave APNs, é falha de cobertura/duplicidade de tokens.

Correções:
- Enviar para **todos** os tokens do usuário (iOS incluído), nunca parar no primeiro sucesso; registrar cada aparelho em `push_send_log`.
- Limpar tokens mortos: ao receber `BadDeviceToken`/`Unregistered` da Apple, remover a linha; evitar duplicidade por aparelho usando um `device_id` estável.
- Reregistrar o token a cada abertura/retomada do app (`appStateChange` → resume) e após login, para tokens que a Apple rotaciona (comum em aparelhos mais antigos após atualização do iOS).
- Payload iOS igual ao WhatsApp: `alert` + `sound` + `badge` + `content-available`, `apns-push-type: alert`, prioridade 10, `thread-id` por conversa (agrupa notificações), `apns-collapse-id` para não duplicar.
- Corrigir o contador do ícone de mensagens (hoje só o sininho conta): badge do app e badge da aba Mensagens usam a mesma origem.
- Teste real: envio dirigido a cada token iOS cadastrado, conferindo status Apple e `push_send_log` antes de encerrar.

## 2. Banner de instalação no Safari/iOS
O banner atual só aparece em Android. Passa a aparecer também em navegadores Apple (iPhone/iPad), com link para a App Store, escondido quando o app está aberto via Capacitor, quando roda em modo standalone, ou quando o usuário fechou o aviso.
Preciso do link/ID da App Store do VoltiCar para apontar corretamente (se não informar, uso a busca por nome como destino temporário).

## 3. Avaliação do app (Android e iOS)
O fluxo existe (plugin `RateApp`, Play In-App Review e SKStoreReviewController), mas hoje só dispara na primeira abertura. Revisão:
- Disparar também em ações positivas: veículo cadastrado, sessão OBD concluída, check-in em eletroposto, anúncio publicado.
- Manter cooldown de 60 dias e “não perguntar de novo”.
- Adicionar item “Avaliar o VoltiCar” no menu/console do usuário (visível só no app), que abre a loja correspondente.
- Validar o registro do plugin nos dois nativos.

## 4. Aviso de nova versão do app
- Cada aparelho passa a gravar versão do app, modelo e versão do sistema no cadastro de push.
- No admin, campos “versão mínima Android/iOS” e “versão recomendada”.
- App compara na abertura: versão abaixo da mínima mostra aviso de atualização com botão para a loja; abaixo da recomendada envia push único por versão (sem repetir para quem já atualizou).

## 5. Central de push do admin
Revisão do envio real: mesma rota de envio unificada (FCM + APNs direta), relatório por aparelho com motivo de falha, botão “enviar teste para mim”, e contagem de público separando Android/iOS. Teste real de campanha para um aparelho de cada plataforma antes de encerrar.

## 6. Reposicionar permissões negadas
Notificações e localização passam a ser pedidas novamente em momentos-chave (enviar mensagem, cadastrar veículo/oficina/eletroposto, abrir o mapa), com espaçamento entre pedidos. Quando o sistema já bloqueou de vez, mostrar aviso com atalho para as Configurações do aparelho, em vez de um pedido silencioso que não abre nada.

## 7. Nova aba “Cadastros” no admin
Painel com gráfico de cadastros por dia/semana/mês (histórico completo + novos cadastros), e tabela exportável em CSV com: nome, e-mail, data de cadastro, cidade/estado, plataforma (iOS/Android/web), modelo do aparelho, versão do app, veículos cadastrados, e-mail confirmado e último acesso. Filtros por período, plataforma e origem.

## 8. Validação
Cada item é testado de verdade antes de encerrar: envio real de push para aparelhos cadastrados com leitura da resposta da Apple/Google, verificação dos registros no banco e conferência das telas no preview. Nada de dados simulados.

## Detalhes técnicos
- Banco: colunas `device_id`, `app_version`, `device_model`, `os_version` em `push_subscriptions`; chaves em `app_settings` para versão mínima/recomendada; índice único por (`user_id`,`device_id`).
- Envio: `src/lib/push-send.server.ts` percorre todos os tokens, aplica limpeza por `reason` da Apple e grava `push_send_log`; `src/lib/apns-send.server.ts` ganha `thread-id`/`collapse-id`/`badge` correto.
- Cliente: `src/lib/native/push.ts` (reregistro no resume, metadados do aparelho), `src/lib/permission-nudge.ts` (localização + deep link para Configurações), `src/lib/rate-nudge.ts` (novos gatilhos), `src/components/android-install-banner.tsx` → banner multiplataforma.
- Admin: novo `src/components/admin/SignupsTab.tsx` + server functions de agregação; ajustes em `PushCenterTab.tsx`.
