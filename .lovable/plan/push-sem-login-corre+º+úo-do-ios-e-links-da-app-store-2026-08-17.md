# Push sem login, correção do iOS e links da App Store

## 1. Push funcionando sem login (aparelho, não conta)

Hoje um aparelho só passa a receber push depois que o usuário faz login: a tabela de dispositivos exige um usuário dono, e o registro do token só roda em sessão autenticada.

Mudança:
- Permitir dispositivo "anônimo" (sem conta vinculada), identificado pelo `device_id` do aparelho.
- Assim que o app abre e a permissão de notificação é concedida, o token é gravado mesmo sem login.
- Ao fazer login, o mesmo aparelho passa a pertencer à conta (comportamento atual preservado, incluindo desvincular contas antigas no logout).
- No logout o aparelho não é apagado: volta a ser anônimo e continua recebendo os avisos gerais do painel.

Regra de envio:
- Campanhas da Central de Push (painel admin) vão para **todos os aparelhos ativos**, logados ou não, sempre com prioridade alta (entrega imediata, som/badge).
- Notificações pessoais (mensagens, alertas de conta) continuam indo só para aparelhos da conta correspondente.

## 2. iOS não recebe as notificações do painel

Causa confirmada: o app usa Capacitor 8, e o plugin nativo `NativeFirebaseReady` do iOS está registrado pelo modo antigo (macro Objective-C). No Capacitor 8 o registro válido para plugins Swift é a conformidade com `CAPBridgedPlugin` — por isso o app responde "plugin is not implemented on ios" e cai no fluxo padrão.

Consequência: no iOS o token que chega é o token bruto da Apple (APNs), e não o token do Firebase. O envio pelo caminho Firebase não encontra esse aparelho.

Correções:
- Reescrever o plugin iOS com `CAPBridgedPlugin` (identifier, jsName e lista de métodos), mantendo o mesmo contrato `{ ready, token, reason }` já usado pelo Android.
- Manter o caminho direto APNs como reserva, para que aparelhos que ainda não tenham o plugin continuem recebendo.
- Garantir no envio que aparelho iOS com token Apple use a rota APNs com prioridade 10, e aparelho com token Firebase use a rota Firebase — sem depender de adivinhação.
- Acrescentar validação no build (Codemagic) que falha caso o plugin iOS não esteja no formato novo.
- Depois do build, testar pelo painel: envio para um aparelho iOS e leitura do relatório de entrega.

## 3. Link errado da App Store

O link atual aponta para o app antigo. Atualizar para `https://apps.apple.com/br/app/volticar/id6791201667` em:
- banner "Baixe o app" (web mobile Apple),
- página `/baixar`,
- qualquer outro ponto do app/site que use o endereço antigo (busca global).

## 4. Página /baixar na versão web

- Bloco iOS deixa de dizer "em breve na App Store" e passa a exibir o botão oficial da App Store.
- No desktop, mostrar dois QR Codes lado a lado: Google Play (Android) e App Store (iOS), cada um com seu botão.
- No iPhone/iPad, botão direto para a App Store; no Android, o botão do Google Play como hoje.

## Detalhes técnicos

- Migração: `push_subscriptions.user_id` passa a aceitar nulo; índice único por `device_id` para linha ativa anônima; políticas e grants revisados para que apenas funções de servidor gravem registros anônimos.
- `saveNativePushToken`: nova variante pública (sem middleware de autenticação) validando `device_id` + token; a versão autenticada continua e passa a "adotar" a linha anônima do mesmo aparelho.
- Registro de push no cliente deixa de exigir sessão; roda na inicialização do app nativo.
- Envio de campanha: seleção de destinatários por aparelho ativo (não por usuário), em lotes, com `apns-priority: 10` e `android priority: high`.
- `ios-native/firebase/NativeFirebaseReadyPlugin.swift`: conformidade `CAPBridgedPlugin`; `.m` mantido apenas como compatibilidade.
- Verificação adicional em `codemagic.yaml` para o novo formato do plugin.
