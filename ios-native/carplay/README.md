# CarPlay — VoltiCar (categoria EV Charging)

As telas estão em `CarPlaySceneDelegate.swift`: Perto (mapa de postos), Buscar e Minha viagem (1ª recarga, 2ª recarga…, destino).
Os dados vêm de `/api/car/stations` e `/api/car/trip`. O login é lido de `CapacitorStorage.vc_car_token`, que o app grava quando o usuário entra na conta.

## 1. Pedir a permissão à Apple (obrigatório)
https://developer.apple.com/contact/carplay/ → escolha **EV Charging**. Texto sugerido:

> A VoltiCar é um app brasileiro para motoristas de veículos elétricos. No CarPlay, ele mostra os eletropostos próximos com potência e conector, permite buscar por cidade e lista as paradas de recarga da viagem planejada no iPhone. A navegação é entregue ao Apple Mapas. O app não exibe vídeo nem conteúdo que distraia o motorista.

## 2. Depois da aprovação
1. Em Apple Developer → Identifiers → App ID da VoltiCar, habilite **CarPlay EV Charging** e salve (concluído pelo titular em 23/11/2026).
2. Rode o workflow **VoltiCar iOS** no Codemagic. `scripts/inject-ios-carplay.rb` adiciona o Swift ao target App, mescla `com.apple.developer.carplay-charging = true` nos entitlements e registra a scene do CarPlay no Info.plist automaticamente. Não é preciso adicionar os arquivos manualmente no Xcode.
3. O passo roda depois da configuração Firebase, preservando Push e as configurações de scenes do celular. A verificação do IPA exige o entitlement CarPlay assinado e a scene registrada.
4. Se a assinatura reclamar de CarPlay, regenere o perfil de distribuição do App ID com a capability aprovada e rode novamente; um perfil antigo pode não conter o novo entitlement.
5. No TestFlight, instale a nova versão no iPhone, entre na conta, autorize localização e conecte-o a um veículo compatível. Confira Perto, Buscar e Viagem; teste Navegar com um posto real. A aprovação do entitlement não substitui a revisão do app pela Apple.
6. Para teste local, use Xcode → Simulator → I/O → External Displays → CarPlay. A compilação Swift e o funcionamento na multimídia precisam ser validados no ambiente Apple; os testes locais da injeção não substituem esse teste.

Teste da injeção (Ruby + gem xcodeproj): `ruby scripts/tests/inject-ios-carplay-test.rb`.
