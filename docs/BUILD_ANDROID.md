# Build Android — Passo a passo

> **iOS está pré-configurado** (`capacitor.config.ts` tem bloco iOS, `codemagic.yaml` tem workflow comentado). Quando a conta Apple Developer estiver ativa, basta descomentar — zero retrabalho.

## 1. Antes de tudo — criar conta Google Play Console

1. Acesse https://play.google.com/console/signup
2. Pague a taxa única de **US$ 25** (cartão internacional).
3. Verifique identidade (documento, ~24-48h).
4. Aceite acordos de distribuição.
5. Crie um app novo: **"VoltiCar - Elétricos e Híbridos"** > Telefone e tablet > Gratuito.

## 2. Gerar keystore de assinatura (uma vez só, guarde MUITO bem)

Em qualquer máquina com Java:

```bash
keytool -genkey -v -keystore volticar-release.jks \
  -keyalg RSA -keysize 2048 -validity 10000 \
  -alias volticar
```

Anote: senha do keystore, alias (`volticar`), senha da chave.

> **CRÍTICO:** se você perder essa keystore, NUNCA mais consegue atualizar o app na Play Store. Faça backup em 2 lugares diferentes (Drive + pendrive offline).

## 3. Configurar Codemagic (build cloud)

### Teste gratuito do ícone antes do Codemagic

Antes de gastar um build no Codemagic, rode localmente ou aqui no ambiente:

```bash
bun run test:android-icons
```

Esse comando usa a mesma injeção de ícones do Codemagic, mas em uma pasta Android temporária. Ele valida:

- `ic_launcher.png` e `ic_launcher_round.png` byte-a-byte em mdpi/hdpi/xhdpi/xxhdpi/xxxhdpi;
- tamanhos corretos dos foregrounds adaptive;
- XML adaptive apontando para `@mipmap/ic_launcher_foreground` e fundo branco;
- safe-zone do Android para evitar corte por máscara;
- prévias visuais em `icon-test-output/`.

Se esse teste falhar, **não rode Codemagic**. Se passar, o arquivo nativo gerado terá os ícones corretos; depois da instalação/update, desinstale e reinstale o app no celular para limpar cache do launcher.

1. Crie conta em https://codemagic.io (login com GitHub/Lovable).
2. Conecte este repositório.
3. Em **Teams > Environment variables**, crie o grupo `android_keystore`:
   - `CM_KEYSTORE` → upload do `volticar-release.jks`
   - `CM_KEYSTORE_PASSWORD` → senha do keystore
   - `CM_KEY_ALIAS` → `volticar`
   - `CM_KEY_PASSWORD` → senha da chave
4. Crie o grupo `google_play`:
   - `GCLOUD_SERVICE_ACCOUNT_CREDENTIALS` → JSON da service account (passo 4 abaixo)
5. Se o Codemagic solicitar cobrança, ative a cobrança pré-paga com cartão. O workflow está configurado para **Linux X2**, que é a opção mais barata para Android.
6. Rode o workflow `android-workflow` (botão **Start new build**).

Saída: `.aab` assinado em `android/app/build/outputs/bundle/release/`.

## 4. Criar service account Google Play (pra Codemagic publicar automaticamente)

1. Play Console > **Configurações > Acesso à API**.
2. Vincule um projeto Google Cloud (cria automático se não tiver).
3. Crie service account: nome `codemagic-publisher`, papel `Service Account User`.
4. Gere chave JSON (botão **Manage keys > Create new key > JSON**), baixe.
5. De volta na Play Console > **Acesso à API**, conceda à service account permissão de **Release manager** no app VoltiCar.
6. Faça upload do JSON como variável `GCLOUD_SERVICE_ACCOUNT_CREDENTIALS` no Codemagic.

## 5. Primeira publicação — manual (uma vez só)

A Google exige que o **primeiro** upload do `.aab` seja feito manualmente pela web. Codemagic só publica updates depois.

1. Play Console > seu app > **Produção > Criar nova versão**.
2. Faça upload do `.aab` que o Codemagic gerou (baixe dos artifacts do build).
3. Preencha **Listagem da loja** copiando os textos de `docs/PLAY_STORE_LISTING.md`.
4. Suba 8 screenshots + ícone 512x512 + feature graphic 1024x500.
5. Preencha **Conteúdo do app** (questionário, ~15min).
6. Envie pra revisão.
7. Aprovação: 1-3 dias na primeira vez, depois algumas horas.

## 6. Updates seguintes

A partir da v1.0.1, o fluxo é:
1. Você muda código no Lovable.
2. Aperta **Build** no Codemagic (ou auto-trigger por commit).
3. Codemagic gera `.aab` e publica automaticamente no track `internal` da Play Store.
4. Você promove pra `production` na Play Console quando quiser.

## 7. Push notifications (Firebase Cloud Messaging)

Depois do app no ar, ativar push:

1. Criar projeto em https://console.firebase.google.com.
2. Adicionar app Android, package name: `br.com.volticar.hub`.
3. Baixar `google-services.json`.
4. No **Codemagic → Teams → Environment variables**, criar o grupo `firebase` e adicionar a variável `GOOGLE_SERVICES_JSON` (secure). Cole o conteúdo INTEIRO do arquivo JSON ou envie como variável do tipo File. O pipeline grava o arquivo em `android/app/google-services.json` e injeta o plugin no Gradle automaticamente (etapa "Configure Firebase").
5. O app solicita a permissão de notificação antes do login/cadastro e registra o token FCM automaticamente. Como push é obrigatório, se o `google-services.json` estiver ausente/incorreto, o build falha em vez de gerar um app sem push.
6. Em **Firebase → Configurações do projeto → Contas de serviço**, gerar nova chave privada (JSON).
7. No Lovable, salvar como secret `FIREBASE_SERVICE_ACCOUNT_JSON` (cole o JSON inteiro) — usado pela server function que dispara o push.
8. Pronto — `sendNativePush` em `src/lib/push.functions.ts` envia push pra qualquer user_id.

> **Importante:** sem `GOOGLE_SERVICES_JSON`, o APK/AAB **não deve ser gerado**. Configure essa variável com o JSON correto do app Android `br.com.volticar.hub` antes de publicar uma nova versão nativa.


## Custos totais (Android)

| Item | Custo |
|---|---|
| Google Play Console | US$ 25 (única vez) |
| Codemagic | Pago por uso quando a cobrança é exigida; usar **Linux X2** reduz o custo por build |
| Firebase FCM | Grátis (ilimitado) |
| **Total** | **US$ 25** |
