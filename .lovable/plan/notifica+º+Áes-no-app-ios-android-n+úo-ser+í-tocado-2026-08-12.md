# Notificações no App iOS (Android não será tocado)

Escopo: **somente iOS**. Nenhuma alteração no app Android, no canal Android nem no envio via Firebase para Android.

## O que os dados mostram (verificado agora)

- **Nenhum iPhone está registrado.** A tabela de aparelhos tem 12 registros, **todos Android**.
- Nas tentativas de hoje (16:20–16:21) o iPhone repete 20 vezes: `custom plugin indisponível ("NativeFirebaseReady" plugin is not implemented on ios)`. O app iOS instalado **não contém a ponte Firebase**, então nunca gera token de push.
- Consequência exata do que você relatou: com o app aberto o aviso aparece (é o tempo real do sininho), mas com o app fechado **não chega nada**, porque não existe token do aparelho no servidor.
- **Ícone de mensagem x sininho:** o ícone de mensagem lê `/api/chat/unread`, que só conta notificações com `read = false` dos tipos de mensagem. Se a notificação for marcada como lida ao abrir o sininho, o ícone de mensagem nunca acende. É preciso separar as duas leituras.

## O que será feito (iOS)

### 1. Garantir o token de push no iPhone
- Reforçar o passo de build iOS para **abortar** se a ponte Firebase (plugin + arquivo de configuração) não entrar de fato no app — hoje pode passar despercebido e gerar um app sem push.
- Registrar falha explícita no diagnóstico quando o iPhone não conseguir token (hoje fica só "skipped" repetido 20 vezes).

### 2. Caminho direto pela Apple (sem depender do Firebase)
- Se a ponte Firebase não estiver presente, salvar o token da Apple (APNs) e enviar **direto para a Apple** com a chave .p8.
- Necessário de você: chave **.p8**, **Key ID** e **Team ID** da Apple (Certificates → Keys → Apple Push Notification service). Guardo como segredo.
- Isso torna o push iOS independente do Firebase e evita novos ciclos de build por causa de configuração.

### 3. Aparecer com o app fechado + bolinha vermelha no ícone
- Enviar o push iOS com alerta, som e **badge** (número de não lidas) — é o que faz o ícone do app ficar vermelho, como no WhatsApp.
- Corrigir a limpeza do badge: zera quando o usuário lê as mensagens.

### 4. Ícone de mensagem dentro do app
- Separar a leitura do sininho da leitura das mensagens: abrir o sininho não zera mais o contador de mensagens; ele só zera ao abrir a conversa. Assim o ícone de mensagem acende junto com a notificação no iOS.

### 5. Teste antes de finalizar
- Disparo de teste real para a conta admin logada, reportando por aparelho: aceito/recusado e motivo.
- Observação honesta: enquanto não houver **um iPhone registrado**, o teste só pode confirmar o pipeline; a chegada no seu iPhone depende de um **novo build** instalado (TestFlight), porque o app atual não tem push embarcado.

## Detalhes técnicos

- `scripts/inject-ios-firebase.rb` / passo iOS do `codemagic.yaml`: validação obrigatória de plugin em Compile Sources, `GoogleService-Info.plist` no bundle e `aps-environment` nas entitlements; falhar o build caso contrário.
- `src/lib/native/push.ts` (apenas ramo `isIOS()`): após as tentativas de FCM, salvar o token APNs com `provider: "apns"` e gravar `status: "fail"` com motivo.
- Novo `src/lib/apns-send.server.ts`: envio para `api.push.apple.com` com JWT ES256 (`APNS_KEY_P8`, `APNS_KEY_ID`, `APNS_TEAM_ID`, `APNS_TOPIC`).
- `src/lib/push-send.server.ts`: roteamento por `provider` — `fcm` segue igual (Android intacto), `apns` vai pela Apple; log em `push_send_log` mantido.
- `src/routes/api/chat.unread.ts` + `src/hooks/use-message-unread-count.ts`: contador de mensagens deixa de depender do mesmo `read` usado pelo sininho.

## Observação

O push no iPhone só passa a funcionar em um **novo build** publicado. Nada no app Android será alterado.
