# VoltiCar Hub — regras do projeto

## Estrutura

- Conteúdo que precisa grudar ao rolar usa a utilidade `stick-below-bar`
  (`src/styles.css`), cuja distância vem da altura real da barra superior fixa
  publicada em `--vc-topbar-h` por `src/hooks/use-topbar-offset.ts`. Não usar
  deslocamentos fixos (ex.: `md:top-14`) nem `safe-sticky-top` direto em blocos
  internos: eles não acompanham a barra de cada largura e deixam o conteúdo
  passar por cima ou ficar escondido atrás.
- A barra superior que deve ser considerada pela régua leva `data-vc-topbar`;
  barras que rolam junto com a página (como o cabeçalho "Início" do desktop)
  ficam sem o atributo, para a régua valer 0.
- Classifieds never call volticar.com.br with login while serving a page: list and seller phones come from DB copies (vehica_cache, vehica_seller_phones) refreshed by the periodic sync, sequentially and stopping on the first error — authenticated bursts trigger the site's Solid Security lockouts.
- City-specific charging FAQ content must share one source for visible answers and JSON-LD so search metadata never contradicts the page.
- Register browser session attachment only outside SSR using import.meta.env.SSR; window shims are not evidence of a browser and server rendering must not access localStorage.
- Keep review rating summaries synchronized by database triggers; all public surfaces must use approved reviews only, including after edits or deletion.
- Review approval emails use the managed template sender with a stable review-event idempotency key; derive the recipient from authenticated identity and retry through admin moderation, never client-provided email addresses.
- Review and admin feedback must use the mounted Sonner notifications; the legacy toast store has no renderer in the root layout.
- Route-planner range math (driving-style factor and safety margin) lives in src/lib/driving-style.ts and every range/energy calculation in the planner must go through it, so the displayed "autonomia segura" and the charging-stop plan never disagree.
- Trip battery/charging-time math lives in src/lib/trip-planner (pure, tested); UI must not compute charge times inline, so estimates stay consistent and auditable.
- Route suggestions require explicit selection and road-route confirmation before saving/navigation; selection and safety gates live in trip-planner/selection so unchosen stations never enter the itinerary.
- Use the inline VehiclePicker for garage selection in the trip drawer; expand lists above two vehicles in place to avoid overlay conflicts on mobile.
- The trip drawer and its overlay must sit above the fixed bottom navigation and map controls; use DrawerContent's scoped overlayClassName instead of raising all app drawers.
- Defer the automatic listings welcome dialog while the marked trip drawer is open; retain its pending state so it cannot trap focus behind the itinerary.
- CarPlay (EV Charging) uses only TabBar, PointOfInterest, List and Information templates, opens Maps via the car scene, and keeps favorites on-device; the search template is navigation-only and crashes the app.
- Car station selection opens a details screen (Android PaneTemplate, CarPlay CPInformationTemplate); navigation starts only from its explicit action. Android Auto screens are thin native template UIs (android-car-scaffold injected at build, ios-native/carplay) that read only /api/car/* through the pure src/lib/car helpers, so car data stays small, tested and free of invented values.
- Inject Android Auto after the last Capacitor sync with the POI category and MAP_TEMPLATES permission, verify the merged release manifest, and keep signature-based host validation in release; this prevents stale declarations without trusting arbitrary car hosts.
- inject-ios-carplay.rb runs after Firebase and declares Apple's documented two-scene manifest: a phone UIWindowScene (PhoneSceneDelegate, UISceneStoryboardFile Main, so UIKit creates the single CAPBridgeViewController) plus the CarPlay template scene; a scene manifest without the phone role leaves the iPhone black. No configurationForConnecting hook; the phone delegate forwards lifecycle/URLs to the original AppDelegate. Merge entitlements idempotently and verify signing, Push, Firebase, both scenes and storyboard in the IPA; device startup still requires Apple runtime validation.
- Keep native Java heredoc terminators aligned with the YAML script indentation and test actual file generation; shell commands must never leak into generated Java sources.
- Keep native version-number regressions covered by executing the CI shell commands with a fixed build counter; this detects incorrect store-update numbering before generating packages.
- Read the classifieds/specification caches only through server-managed access or an authenticated admin; technical OBD catalog/aggregate policies require a non-null authenticated identity, so raw caches cannot be enumerated publicly and diagnostic reads require a real account.
- Carregados.com.br imports use its public API plus address geocoding (no coordinates are exposed), in small batches via /api/public/sync/carregados-stations; stations without a locatable address or known power are skipped and reported, never filled with invented values.
- The Carregados daily sweep (/api/public/sync/carregados-daily, managed daily schedule) discovers stations by ≤1.5° map tiles split when above the API's 100-result cap, queues ids without duplicates, imports a fixed daily quota and restarts the cycle when everything is done, so newly installed stations are picked up while staying under the site's rate limits.
