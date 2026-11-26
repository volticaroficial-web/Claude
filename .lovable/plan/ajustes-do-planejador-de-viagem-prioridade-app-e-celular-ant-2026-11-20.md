# Ajustes do planejador de viagem — prioridade App e celular (antes da etapa CarPlay/Android Auto)

Mais de 90% dos usuários usam o App e o celular: cada item é desenhado e testado primeiro no celular (toques grandes, nada sobreposto, leitura rápida ao volante) e só depois conferido no computador.

## 1. Recargas numeradas em ordem
- As recargas sugeridas aparecem numeradas na ordem da rota: "1ª recarga", "2ª recarga"...
- Cada posto já mostra, sem precisar tocar: km desde a saída, bateria estimada ao chegar e até quanto recarregar.
- O mesmo número aparece no alfinete do mapa e na linha do tempo.
- A ordem segue a posição do posto na estrada, nunca a lista de busca.

## 2. Botão único "Iniciar rota", sem escolher o app antes
- Um só botão. O app decide o link certo antes de chamar o celular:
  - **Com paradas:** abre o link do Google Maps com todas as paradas. Ele aceita várias paradas. No Android, o próprio celular pergunta qual app usar (Google Maps ou outro compatível).
  - **Sem paradas:** usa o link padrão de mapa do celular. Assim o celular oferece Waze, Apple Mapas ou Google Maps.
- Limitação real: Waze e Apple Mapas não aceitam paradas por link. Com paradas, eles não aparecem como opção, e o usuário vê uma linha curta explicando isso.
- Os três botões separados (Google/Waze/Apple) saem da tela.

## 3. Deixar montar a rota mesmo com alerta
- "Iniciar rota" e "Salvar" ficam liberados mesmo com recarga pendente ou chegada abaixo da reserva.
- O alerta continua visível em vermelho, mas não bloqueia nada.

## 4. Seletor de veículo mais limpo
- Mostra só o veículo escolhido e uma seta (⌄) ao lado.
- Tocar na seta abre a lista dos outros veículos da garagem no mesmo lugar.
- Sai o texto "Outros veículos (N)".

## 5. Conferir o compartilhamento
- Testar o botão "Compartilhar" logado, no celular e no computador.
- Confirmar que a mensagem traz origem, destino, distância e recargas em ordem, e que abre o WhatsApp corretamente.
- No celular, usar a janela de compartilhar do próprio aparelho quando existir. No computador, abrir o WhatsApp.

## 6. Depois: etapa 2 (CarPlay / Android Auto)
- Plano separado, apresentado só depois destes ajustes. Isso exige a parte nativa do app e a aprovação da Apple/Google para apps de recarga.

## Economia
- Mudanças pequenas e direcionadas no planejador atual, sem refazer telas.
- Um único teste final logado, primeiro no celular (390px) e depois em 695px, cobrindo os itens 1 a 5.

## Detalhes técnicos
- Ordem: ordenar `chosenStops` por progresso na polilinha (já calculado em `summarizeChosenStops`) e expor `order` para a timeline e para os marcadores.
- Navegação: `navigation.ts` passa a ter `startNavigationUrl(trip)`. Com waypoints, usa a URL `google.com/maps/dir/?api=1&waypoints=`. Sem waypoints, usa `geo:` no Android e `maps://` no iOS (escolha pelo user agent). Remover `NavButtons`.
- Liberação: em `selection.ts`, `canContinueTrip` deixa de exigir `!unreachable`. Ajustar os testes dele.
- `VehiclePicker`: trocar o botão de texto por um ícone ChevronDown com aria-label.
- Compartilhar: `navigator.share` com fallback para `wa.me`. Adicionar um teste do texto gerado.
