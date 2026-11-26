# Planejador de Viagens da Recarga — correções + evolução

## Auditoria (o que já existe e será reaproveitado)

- **Página:** `mapa-recarga.tsx` (2.700 linhas) já tem mapa, lista de eletropostos, planejador com origem/destino, sugestões de endereço, veículo da garagem, "Como você dirige", até 5 paradas, cálculo de paradas e link para Google Maps.
- **Servidor:** `route-planner.functions.ts` já tem sugestões de lugares (Google), cálculo de rota (Google Routes, com paradas) e salvar/listar/favoritar/excluir rotas.
- **Banco:** `saved_routes` (origem, destino, distância, tempo, energia, paradas e parâmetros em JSON, por usuário) — será ampliada, não duplicada. `vehicle_versions` já tem bateria, autonomia, potência AC e DC e conector. `charging_stations` e `charging_station_reviews` dão potência, conector, preço e avaliação aprovada.
- **Cálculo:** `driving-style.ts` (estilo de direção + reserva de 10%) continua sendo a única fonte de autonomia.
- **Faltam:** curva de carga por veículo, tipo de motorização (elétrico / plug-in / híbrido) por versão, disponibilidade em tempo real dos postos, clima e elevação. Esses dados serão tratados como **estimativa**, com o aviso na tela, e nunca inventados.

## Fase 1 — Correções rápidas (pedidos 1, 2, 3)

1. **Sugestões ao digitar:** hoje aparecem só a partir de 3 letras. Passar para 2 letras, priorizar cidades, estados e bairros do Brasil, e mostrar "carregando" na lista.
2. **Rolagem suave:** ao calcular, a tela desce suavemente até o relatório da viagem, respeitando a barra superior fixa.
3. **Trocar de veículo e "Adicionar veículo":** reproduzir o problema no navegador antes de corrigir. A causa ainda não foi confirmada; a suspeita é que o seletor seja reiniciado pela pré-seleção automática ou que o toque fique preso por camadas do painel. Em seguida corrigir para funcionar com um toque, no celular e no computador.

## Fase 2 — Motor de cálculo testável (núcleo de segurança)

Criar o novo módulo `src/lib/trip-planner/`, só com cálculos e coberto por testes:
- `energy.ts`: consumo por trecho (kWh/100 km derivado de bateria útil ÷ autonomia × estilo de direção), com o fator de reserva vindo de `driving-style.ts`.
- `charging.ts`: tempo de recarga por **curva estimada em faixas** (por exemplo, potência cheia até cerca de 50%, depois caindo até 80% e mais forte até 100%), limitada pelo menor valor entre a potência do posto e a do carro. Quando o carro não tiver potência DC cadastrada, o resultado vem marcado como "estimativa".
- `plan.ts`: monta as etapas (saída → paradas → destino) com a bateria na chegada e na saída, a energia adicionada, o tempo de recarga, o tempo total e o alerta de trecho crítico (chegada abaixo da reserva). O plano só é marcado como "seguro" quando nenhum trecho fica abaixo da reserva.
- `suggest.ts`: sugere postos ao longo da rota pontuando compatibilidade de conector, potência, desvio, preço, avaliação e atualização do dado, e não apenas a proximidade.
- Regras por tipo de veículo: os híbridos comuns não recebem recomendação de posto, e os plug-in usam só a autonomia elétrica.
- Testes para os 9 primeiros cenários do pedido (sem recarga, 1 parada, várias paradas, bateria baixa, posto incompatível, posto sem confirmação, trecho impossível, troca de parada, mudança da bateria).

## Fase 3 — Nova interface do planejador (mantendo a cara do app)

- **Mapa central** com o traçado, origem e destino, postos compatíveis e incompatíveis com cores diferentes, paradas numeradas e o desvio desenhado.
- **Painel compacto de resumo:** veículo, bateria inicial, distância, tempo total, número de paradas, tempo de recarga e % de chegada.
- **Linha do tempo de etapas** no estilo dos modelos enviados: para cada posto, nome, km percorrido, desvio, conector, potência, compatibilidade, avaliação, preço, bateria na chegada → tempo de recarga → bateria na saída. Selos "Confirmado / Estimado / Sem dado".
- Adicionar, remover e reordenar postos direto no mapa ou na lista, com novo cálculo automático a cada mudança.
- Campo "Atualizar bateria real" para recalcular durante a viagem.
- No celular, o painel fica como gaveta inferior arrastável; no computador, como coluna lateral.

## Fase 4 — Navegação externa

Botão "Iniciar navegação" com escolha entre:
- **Google Maps:** rota completa com paradas.
- **Apple Maps:** destino com paradas onde for aceito; se não for, segue até a próxima parada, com aviso.
- **Waze:** só um destino, com aviso claro de que leva até a próxima parada.

A VoltiCar guarda em que parada a viagem está e oferece "Próxima parada" ao voltar ao app.

## Fase 5 — Salvar, viagem ativa e compartilhar

- Ampliar `saved_routes`: veículo, bateria inicial, etapas calculadas, preferências, status (rascunho / ativa / encerrada), parada atual e `share_token`.
- **Cartão flutuante discreto** na parte de baixo do mapa principal: destino, próxima parada e os botões "Continuar viagem", Editar e Encerrar. O cartão só aparece quando há uma viagem salva ou ativa.
- **Compartilhar:** gera um link público `/viagem/<token>`, só de leitura, com rota, paradas, recargas e horários, sem nome ou e-mail do dono. Há também um botão de WhatsApp. O dono pode revogar o link.

## Fase 6 — Testes finais

Testes automáticos do motor, mais testes no navegador logado (celular e computador) para salvar e reabrir, compartilhar e abrir o link sem login, links dos navegadores, o cartão no mapa e falha da API (mensagem clara, sem tela quebrada).

## Detalhes técnicos

- A lógica sai do componente gigante: novos componentes em `src/components/trip-planner/`; `mapa-recarga.tsx` passa a só montá-los.
- O cálculo crítico roda no servidor (`planTrip` em `route-planner.functions.ts`) usando os módulos puros; a tela só exibe o resultado.
- Migração: novas colunas em `saved_routes`, função `get_shared_trip(token)` (segura, devolve só campos públicos) e RLS por dono. Se `vehicle_models` não tiver tipo de motorização, entra uma coluna `powertrain` (elétrico / plug-in / híbrido), sem duplicar cadastro.
- Registrar no AGENTS.md a regra de que todo cálculo de viagem passa por `src/lib/trip-planner`.
- CarPlay e Android Auto continuam na etapa 2, mas o motor fica separado da tela para ser reaproveitado lá.

## Ordem de entrega

A Fase 1 entra primeiro, sozinha, para você já sentir a melhora. As Fases 2 a 6 vêm em seguida, nessa ordem.
