# Android Auto — VoltiCar

Código em `android-car-scaffold/`, injetado no build do Codemagic por `scripts/inject-android-car.sh` depois do último `cap sync` (categoria `POI`, permissão `MAP_TEMPLATES`). Somente `POI` é declarada (`CHARGING` foi descontinuada na Car App Library 1.3); o script remove a antiga se existir. Tocar num posto abre a tela de detalhes; a rota só começa no botão "Navegar".
Telas: Postos perto de você (mapa + lista), Buscar e Minha viagem (1ª recarga, 2ª recarga…, destino). Tocar abre a navegação no app de mapa do carro.
O carro recebe essas telas nativas de templates, não a página web nem todo o app do celular; não é necessário separar Recarga em outro aplicativo.

## Testar no computador (Desktop Head Unit)
1. Instale o APK de debug no celular. Abra o app e entre na conta (para "Minha viagem").
2. No celular: Android Auto → Configurações → toque 10x na versão → Modo desenvolvedor → "Fontes desconhecidas" e "Iniciar servidor da unidade principal".
3. No PC: `adb forward tcp:5277 tcp:5277` e rode `desktop-head-unit` (Android SDK → Extras → Android Auto DHU).
4. Roteiro: ver postos perto · Buscar "Campinas" · tocar num posto abre a navegação · Minha viagem mostra as recargas em ordem · sem internet mostra "Sem conexão".

## Publicação
Android Auto usa o pacote do celular; Android Automotive OS é outro destino, não deve ser ativado para resolver a projeção no carro. A ausência de pendências em Conteúdo do app não comprova a aprovação ou a descoberta pelo Android Auto. Consulte os requisitos de distribuição e qualidade para carros: https://developer.android.com/training/cars/distribute

O build de release mantém a validação por assinaturas da lista fornecida pela Car App Library (que não é exclusiva do emulador). `ALLOW_ALL_HOSTS_VALIDATOR` fica restrito a debug; a documentação o destina apenas ao desenvolvimento: https://developer.android.com/reference/androidx/car/app/validation/HostValidator

O Codemagic verifica a declaração de serviço, categoria, permissão e metadados no manifesto mesclado de release após gerar o AAB, disponibilizando esse manifesto como artefato. Isso não substitui instalar a mesma versão entregue pela Play Store e testar no DHU/veículo; ainda não há comprovação local da causa de o ícone não aparecer.

## Validação local
`python3 scripts/tests/android-car-manifest-test.py` verifica a migração para POI, a permissão de mapa, preservação do celular/Push, injeção repetida e recusa da verificação quando não existe manifesto de release.
