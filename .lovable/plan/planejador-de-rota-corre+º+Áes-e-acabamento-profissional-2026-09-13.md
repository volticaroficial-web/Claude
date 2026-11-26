# Planejador de rota: correções e acabamento profissional

## 1. Veículo da garagem preenchendo sozinho

Hoje o planejador só preenche autonomia e capacidade depois que você abre a lista e escolhe o veículo — e se a versão escolhida não tiver esses dados cadastrados, os campos ficam como estavam, sem avisar.

O que muda:

- Ao abrir o planejador, o veículo padrão da garagem já vem selecionado e a autonomia e a capacidade já aparecem preenchidas.
- Continua possível trocar de veículo, cadastrar um novo na hora ou digitar tudo à mão.
- Uma linha abaixo dos campos diz de onde veio o número ("preenchido pelo BYD Dolphin") e, quando o veículo não tem o dado cadastrado, diz isso com clareza em vez de deixar um valor antigo no lugar.

Conferi na base: de 208 versões cadastradas, 175 têm autonomia e 199 têm capacidade de bateria — a maioria preenche sozinha.

## 2. Teclado empurrando a tela

Ao tocar em "Autonomia total" ou "Capacidade", o ajuste automático de teclado do app rola a janela inteira e esconde o resto do formulário.

Correção: dentro do planejador o teclado passa a rolar apenas a área do formulário, mantendo o campo visível e o resto do conteúdo no lugar, com espaço reservado embaixo para o teclado. Vale para todos os campos numéricos do planejador.

## 3. Sugestões ao digitar a origem e o destino

Os campos de origem e destino são texto puro hoje. Passam a mostrar sugestões de endereço enquanto você digita (cidade, rua, ponto conhecido), com a coordenada já definida ao escolher — o que também evita erro no cálculo. Inclui o atalho "Minha localização" na origem.

## 4. Erro "serviço temporariamente indisponível" ao calcular

Causa: o cálculo usa hoje dois serviços públicos gratuitos de demonstração (busca de endereço e traçado de estradas) que recusam ou limitam as chamadas vindas do servidor do app. É por isso que falha de forma intermitente.

Correção: passar o cálculo para a conta Google Maps que já está configurada na VoltiCar — mesma fonte do mapa do app — para busca de endereço, sugestões e traçado por estradas com distância e tempo reais. Se a rota realmente não existir entre os pontos, a mensagem passa a explicar o motivo em vez de um erro genérico.

## 5. Relatório antes de iniciar a viagem

O relatório já existe; será reorganizado para leitura rápida:

- Bloco de topo: distância, tempo de estrada, tempo com recargas, chegada prevista e bateria na chegada.
- Bloco de custos: energia, pedágio e total.
- Paradas em ordem, cada uma com quilômetro, bateria na chegada, quanto recarrega, tempo e desvio.
- Pedágios listados com tarifa e data de referência; quando não houver praça cadastrada no trajeto, o relatório diz isso — nada de valor estimado.
- Botões: "Iniciar no Google Maps" já com as paradas como pontos intermediários, e "Salvar como favorita".

## 6. Pontos do Carregados

Adiado a pedido — ficamos com a base atual (1.408 pontos do OpenChargeMap e de cadastros próprios) e retomamos essa importação em outro momento.

## 7. Testes antes de entregar

Antes de dizer que está pronto, executo no navegador: abrir o planejador, conferir o preenchimento pelo veículo, digitar nos dois campos numéricos com teclado aberto, escolher origem e destino pelas sugestões, calcular três rotas conhecidas (São Paulo–Rio, Ribeirão Preto–São Paulo, Curitiba–Florianópolis), conferir paradas, relatório, link do Google Maps e salvar como favorita.

## Detalhes técnicos

- `src/lib/route-planner.functions.ts`: trocar Nominatim/OSRM pelo gateway do conector Google Maps — `maps/api/geocode/json`, `places/v1/places:autocomplete` e `routes/directions/v2:computeRoutes` (campos `distanceMeters`, `duration`, `polyline.encodedPolyline`), com decodificação da polilinha no servidor. Nova server fn `suggestPlaces` para o autocomplete, com token de sessão e validação de entrada; mantida a checagem de `toll_plazas` no corredor de 3 km.
- `src/page-components/mapa-recarga.tsx`: pré-seleção do veículo padrão em efeito ao abrir o drawer; origem/destino viram combobox com debounce de 300 ms e descarte de respostas antigas; relatório reorganizado.
- Teclado: marcar o conteúdo rolável do drawer com um atributo que `src/lib/keyboard-aware.ts` respeita, rolando o container em vez da janela, e aplicar `padding-bottom: var(--kb-inset)`.
