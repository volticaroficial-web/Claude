# Etapa 2 — VoltiCar no Android Auto e no Apple CarPlay

## O que o motorista vai ter na tela do carro
- **Postos perto de mim:** uma lista dos eletropostos mais próximos, com nome, distância, potência e conector. Também aparecem como alfinetes no mapa.
- **Buscar:** busca por cidade ou nome do posto. No carro, a busca é por voz ou pelo teclado do sistema, e só com o carro parado.
- **Minha viagem:** se houver uma rota planejada no celular, a central mostra a 1ª recarga, a 2ª recarga e assim por diante, cada uma com km e bateria estimada.
- **Navegar:** tocar em um posto abre a navegação no app de mapa do carro (Google Maps, Waze ou Apple Mapas).
- Visual padrão do carro, com letras grandes e poucos itens por tela, seguindo as regras de segurança da Apple e do Google. Não dá para desenhar telas livres: o carro só aceita os modelos prontos de "lista" e "mapa de pontos".

## Limites reais
- O VoltiCar não vira um GPS dentro do carro. A navegação passo a passo fica com o Google Maps, o Waze ou o Apple Mapas, porque esses dois sistemas só liberam esse modo para apps de navegação aprovados.
- Disponibilidade do posto em tempo real não é mostrada, porque esse dado não existe hoje.
- **Apple:** o CarPlay exige uma permissão especial de "app de recarga" (EV Charging). Ela é pedida pela sua conta de desenvolvedor Apple, e a Apple analisa o pedido. Sem essa aprovação, o CarPlay não aparece.
- **Google:** o Android Auto exige publicar na categoria "Recarga" da Play Store. A Google também faz uma revisão própria para carros.
- Não consigo testar a tela do carro aqui. O teste é feito por você no simulador (Desktop Head Unit do Android e simulador de CarPlay do Xcode) ou em um carro, após a compilação.

## Etapas
1. **Dados para o carro:** criar um endereço seguro que entrega postos próximos ou por busca, e a viagem planejada da sua conta, num formato leve.
2. **Android Auto (primeiro, porque não depende da aprovação da Apple):** tela de lista e mapa de postos, busca e "Minha viagem", seguindo o mesmo esquema já usado para o widget Android, que é injetado na compilação.
3. **CarPlay:** as mesmas telas no modelo da Apple, prontas para ativar quando a permissão sair.
4. **Testes:** testes automáticos dos dados e da ordem das recargas, compilação no Codemagic e o roteiro de teste no simulador para você seguir.
5. **Lojas:** textos e capturas para a categoria de carro nas duas lojas.

## O que depende de você
- Pedir na sua conta Apple Developer a permissão CarPlay "EV Charging". Eu preparo o texto do pedido.
- Rodar a compilação no Codemagic e testar no simulador ou no carro.

## Detalhes técnicos
- API: `src/routes/api/car/stations.ts` (lat/lng/raio/consulta, pública, limitada, apenas dados públicos) e `src/routes/api/car/trip.ts` (autenticado por token, última `saved_routes` ou viagem ativa, com paradas ordenadas pelo `trip-planner`).
- Android: `android-car-scaffold/` com Car App Library (`androidx.car.app`). `CarAppService`, `PlaceListMapTemplate`, `SearchTemplate`, `ListTemplate`, categoria `androidx.car.app.category.CHARGING` no manifest e `automotive_app_desc.xml`. Script `scripts/inject-android-car.sh` chamado no `codemagic.yaml`, no mesmo padrão do widget. A navegação usa a intent `geo:`/`google.navigation:`.
- iOS: `ios-native/carplay/` com `CPTemplateApplicationSceneDelegate`, `CPPointOfInterestTemplate`, `CPListTemplate` e `CPSearchTemplate`. Entitlement `com.apple.developer.carplay-charging` e cena CarPlay no Info.plist.
- Sessão: o token do usuário é guardado de forma nativa (Preferences) quando ele está logado no app, para o carro ler a viagem. Sem login, mostra só os postos.
- Sem dados fictícios: campo ausente mostra "Não informado".
