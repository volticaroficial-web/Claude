# Plano: Solicitação de Avaliação In-App (Android e iOS)

## Resumo
Adicionar um fluxo nativo que solicite ao usuário avaliar o VoltiCar na Google Play Store (Android) e App Store (iOS), sem sair do app. O prompt aparece em momentos estratégicos, respeitando as regras de cada loja e sem incomodar usuários que já avaliaram ou recusaram recentemente.

## O que será construído
1. Integração com as APIs nativas de review:
   - **Android**: Google Play In-App Review API (`com.google.android.play:review`).
   - **iOS**: `SKStoreReviewController` (nativo do iOS).
2. Wrapper Capacitor para disparar a solicitação de forma unificada a partir do TypeScript/React.
3. Lógica de controle de frequência e contexto, armazenada localmente no dispositivo.
4. Garantias de que o fluxo **não** aparece no web/PWA, apenas dentro do app nativo.

## Critérios de disparo
O review será solicitado somente quando **todas** as condições abaixo forem verdadeiras:
- O app está rodando em modo nativo (Capacitor).
- Passaram-se pelo menos 7 dias desde a primeira abertura do app.
- O usuário completou uma ação positiva (ex.: adicionou um veículo, usou o OBD, abriu o mapa 3 vezes, ou salvou um serviço).
- Não houve solicitação nos últimos 60 dias.
- O usuário não marcou "Não perguntar novamente".

As ações positivas são chamadas de "triggers". Exemplos iniciais:
- `vehicle_added`
- `obd_session_completed`
- `station_visited`
- `service_saved`

## Implementação técnica

### 1. Plugin / wrapper de review
Criar um módulo próprio ou usar um plugin Capacitor existente:
- Opção recomendada: plugin `capacitor-rate-app` (abstrai Android e iOS).
- Caso seja muito antigo/quebrado, criar um plugin customizado mínimo.

O módulo expõe uma função:
```text
requestReview(): Promise<{ flowShown: boolean }>
```

### 2. Arquivos novos e alterados
- `src/lib/native/rate-app.ts` — wrapper com detecção de nativo e chamada ao plugin.
- `src/lib/rate-nudge.ts` — lógica de triggers, cooldown, first-seen e "nunca mais".
- `src/lib/native/boot.ts` — inicializa o listener de triggers no boot do app.
- `capacitor.config.ts` — configuração do plugin (se necessário).
- `codemagic.yaml` — adicionar dependência nativa Android (`play-review`) e garantir build iOS com StoreKit.

### 3. Lógica de cooldown (localStorage nativo)
Chaves sugeridas:
- `volticar:rate:first-open`
- `volticar:rate:last-asked`
- `volticar:rate:do-not-ask`
- `volticar:rate:trigger-count`

Algoritmo:
```text
se nativo e não "do-not-ask" e first-open > 7 dias e last-asked > 60 dias:
    se trigger ocorreu:
        chamar requestReview()
        se flowShown = true:
            atualizar last-asked
```

### 4. Regras das lojas
- **Apple (3.1.1 / 5.x)**: não oferecer recompensa, não interromper fluxo obrigatório, não mostrar botão customizado de "avalie 5 estrelas". Usar o prompt nativo da Apple.
- **Google Play**: não exigir review para liberar funcionalidade. O prompt pode não aparecer visualmente (silent flow) — o sistema decide.

### 5. UX
- Não haverá botão fixo de "Avalie o app" visível o tempo todo.
- O prompt surge após uma ação bem-sucedida, com delay de 1 segundo.
- Se o usuário dispensar, oferecer opção "Não perguntar novamente" (apenas iOS; no Android o sistema não permite detectar cancelamento, então usamos cooldown).

## Testes e validação
1. Testar em build de debug Android: verificar que `requestReview()` não quebra e não aparece no emulador sem Google Play.
2. Testar em build iOS: validar que `SKStoreReviewController` é chamado sem crash.
3. Verificar que no navegador/web a função é no-op.
4. Simular triggers e confirmar que o cooldown funciona.

## Riscos
- A Apple pode rejeitar se o fluxo parecer forçado ou se houver incentivo à avaliação. Será mantido 100% nativo e sem recompensas.
- O prompt do Android pode não aparecer em alguns dispositivos (comportamento esperado da API).
- Requer novo build no Codemagic para Android e iOS.

## Próximos passos pós-aprovacao
1. Aprovar o plano.
2. Implementar o wrapper e a lógica de cooldown.
3. Atualizar `codemagic.yaml` e `capacitor.config.ts`.
4. Gerar builds de teste.
5. Validar comportamento em dispositivos reais.
