# Planejador de viagens VoltiCar — continuação (Fases 3 a 6)

Sim, é possível. Boa parte da base já existe: mapa, sugestões de endereço, veículo da Garagem, "Como você dirige", paradas, cálculo de recarga por curva e seleção obrigatória dos postos. Este plano completa o que falta do documento, no estilo das imagens de referência (tema escuro, cartões limpos, linha do tempo de paradas).

## Fase 3 — Montar a viagem visualmente
- Linha do tempo por etapa: saída → posto(s) → destino. Cada etapa mostra distância, bateria na chegada, energia adicionada, tempo e potência da recarga, e % de saída.
- Resumo fixo no topo: distância, tempo dirigindo, tempo carregando, tempo total e bateria na chegada.
- Postos no mapa com cor: compatível, incompatível, sem dados confirmados. Toque no posto abre um cartão compacto (potência, conectores, nota aprovada, desvio estimado) com "Adicionar à viagem".
- Reordenar, trocar e remover paradas. Tudo é recalculado na hora.
- "Sugerir recargas": monta uma sequência automática (pontua segurança, compatibilidade, potência e desvio, não só proximidade). O usuário pode mudar tudo.
- Alertas: trecho sem posto compatível, chegada abaixo da reserva, híbrido convencional (nesse caso não recomenda posto).
- Etiquetas "Confirmado / Estimado / Sem dados" com a origem de cada número. Nada inventado.

## Fase 4 — Navegação externa
- Botões Google Maps, Waze e Apple Maps, com aviso claro: o Waze só aceita um destino por vez, então a viagem é aberta parada por parada.

## Fase 5 — Salvar e compartilhar
- Salvar a viagem confirmada (já existe tabela para isso) e cartão "Continuar viagem" no mapa com a próxima parada.
- Link de compartilhamento somente leitura + botão WhatsApp.

## Fase 6 — Testes
- Testes automáticos dos 14 cenários do documento (bateria baixa, sem postos, híbrido, troca de posto, reserva etc.).
- Teste completo logado no celular (390px), tablet e computador, sem informações sobrepostas.

## Limites honestos
- Disponibilidade em tempo real, preço, clima e relevo só aparecem se houver fonte real; caso contrário o cálculo é marcado como estimativa.
- CarPlay / Android Auto continuam na etapa 2.

## Detalhes técnicos
- Novo `src/lib/trip-planner/suggest.ts` (pontuação de postos) + testes; `plan.ts` ganha reserva configurável e marcação de origem de dados.
- Componentes novos em `src/components/trip-planner/` (timeline, summary-bar, station-card, nav-buttons) para tirar código de `mapa-recarga.tsx`.
- Compartilhamento: coluna `share_token` em `saved_routes` + função de leitura pública restrita ao token.
- Cálculos sempre via `driving-style.ts` e `trip-planner`, conforme regras do projeto.
