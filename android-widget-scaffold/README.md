# Scaffold do Widget Android — VoltiCar

Arquivos prontos pra serem injetados na pasta `android/app/src/main/` durante o build do Codemagic. NÃO importam para o bundle web — só são copiados pelo step "Inject Android widget" no `codemagic.yaml`.

## Estrutura

```
android-widget-scaffold/
├── java/br/com/volticar/hub/widget/VolticarWidget.java   → AppWidgetProvider em Java
├── res/layout/volticar_widget.xml                        → RemoteViews (UI do widget)
└── res/xml/volticar_widget_info.xml                      → metadata (180x80dp, atualiza 30 min)
```

## Como funciona

1. **JS escreve dados** via `@capacitor/preferences` (já instalado):
   ```ts
   import { syncWidgetValue } from "@/lib/native/widget-sync";
   await syncWidgetValue({ label: "Bateria 12V", value: "12.6V", vehicle: "HB20 ABC1D23" });
   ```
2. **Capacitor grava em SharedPreferences** com nome de arquivo `CapacitorStorage` (default do plugin).
3. **`VolticarWidget`** lê essas mesmas chaves a cada `updatePeriodMillis` (30 min) ou quando o JS chama `requestUpdate`.
4. **Tap no widget** abre o app na rota OBD.

## O que falta após `cap add android`

O `codemagic.yaml` (step "Inject Android widget") cuida automaticamente de:
- Copiar os 3 arquivos pra `android/app/src/main/{java,res}/...`
- Registrar `<receiver>` do widget no `AndroidManifest.xml`

## Testar localmente

```bash
bun run build
bunx cap add android   # só na 1ª vez
# rode manualmente a injeção (ou deixe o Codemagic fazer)
bash scripts/inject-android-widget.sh
bunx cap sync android
bunx cap open android  # abre Android Studio
```

## Limitações conhecidas

- O widget NÃO faz polling OBD por conta própria. Ele mostra o último valor que o app sincronizou. Para atualizar sem abrir o app, seria preciso WorkManager + BLE em background, fora do escopo desta fase.
- iOS exige WidgetKit em Swift e build separado — adicionar quando a conta Apple Developer estiver ativa.
