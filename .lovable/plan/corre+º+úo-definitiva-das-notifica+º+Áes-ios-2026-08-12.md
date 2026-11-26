# Correção definitiva das notificações iOS

## Diagnóstico confirmado

- O iPhone já está registrando corretamente na APNs: existe uma assinatura iOS com token APNs salvo e as tentativas recentes registram **“token APNs salvo para envio direto pela Apple”**.
- Três notificações reais chegaram até a API da Apple, mas todas foram recusadas com **HTTP 403 `BadEnvironmentKeyInToken`**.
- O app instalado pelo TestFlight usa o ambiente **Production**. O emissor atual já chama `api.push.apple.com`, portanto a chave `.p8` cadastrada não está autorizada para esse ambiente — é uma chave Sandbox ou uma chave específica sem autorização adequada para Production.
- Para notificações comuns do app fechado, o tópico correto é o bundle ID do aplicativo principal: **`br.com.volticar.hub`**.
- **`br.com.volticar.hub.obdwidget`** é o identificador da extensão OBD Widget/Live Activity. Ele não substitui o bundle ID do app principal e, no workflow atual, essa extensão está temporariamente desativada.
- Se o tópico estivesse errado, a APNs responderia `DeviceTokenNotForTopic`; esse não é o erro observado. A falha atual é especificamente a chave versus o ambiente.
- A ausência do plugin `NativeFirebaseReady` no build instalado não impede o caminho direto APNs: o token bruto da Apple já foi obtido e salvo.

## Plano de correção

1. **Corrigir a credencial APNs de produção**
   - Substituir, pelo formulário seguro, `APNS_KEY_P8` e `APNS_KEY_ID` por uma chave Apple Push Notifications criada para **Production**.
   - Preferir uma chave de equipe para Production; se for específica por tópico, ela precisa autorizar explicitamente `br.com.volticar.hub`.
   - Manter `APNS_TEAM_ID=MFS2F94V3K` e `APNS_TOPIC=br.com.volticar.hub`.
   - Definir explicitamente `APNS_ENV=production`, eliminando dependência do valor padrão.

2. **Tornar o diagnóstico APNs inequívoco**
   - Registrar o ambiente, tópico, status HTTP, `reason` retornado pela Apple e o identificador `apns-id`, sem registrar token completo nem chave.
   - Diferenciar claramente falhas de credencial/ambiente, tópico, token inválido e permissão.
   - Não alterar Android, Firebase Android ou a configuração bloqueada de push Android.

3. **Validar diretamente pela API da Apple antes de novo Codemagic**
   - Enviar uma notificação controlada ao token iOS já registrado usando a nova chave Production.
   - Exigir resposta HTTP 200 da APNs e confirmar a gravação do sucesso em `push_send_log`.
   - Testar com o app em primeiro plano, segundo plano e totalmente fechado.
   - Confirmar alerta na tela bloqueada, som, badge e abertura do destino ao tocar.

4. **Decidir sobre novo build somente pelos resultados**
   - Se a API retornar 200, a correção é de backend/credencial e **não exige novo Codemagic** para começar a entregar ao app já instalado.
   - Só gerar outro build se, após o HTTP 200, o aparelho não apresentar a notificação ou se for necessário corrigir o plugin Firebase adicional.
   - Manter `br.com.volticar.hub.obdwidget` fora deste ajuste; a extensão será tratada separadamente quando Live Activity/Widget for reativado com perfil próprio.

## Validação final

- Token iOS permanece registrado como `provider=apns`.
- Envio de teste retorna HTTP 200, sem `BadEnvironmentKeyInToken`.
- `last_used_at` é atualizado e o log registra sucesso.
- Mensagens, orçamentos e demais eventos usam o mesmo caminho aprovado.
- Notificação aparece com o app fechado, incluindo som e badge.

## Referências oficiais Apple

- [Establishing a token-based connection to APNs](https://developer.apple.com/documentation/usernotifications/establishing-a-token-based-connection-to-apns) — chaves atuais são restritas a Sandbox ou Production; chaves específicas também restringem tópicos.
- [Sending notification requests to APNs](https://developer.apple.com/documentation/usernotifications/sending-notification-requests-to-apns) — apps distribuídos usam o servidor Production e, em geral, `apns-topic` é o bundle ID do app.
- [Handling notification responses from APNs](https://developer.apple.com/documentation/usernotifications/handling-notification-responses-from-apns) — erros de tópico são reportados separadamente como `DeviceTokenNotForTopic`.
