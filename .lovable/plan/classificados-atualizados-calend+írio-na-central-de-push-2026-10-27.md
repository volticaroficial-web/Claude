# Classificados atualizados + Calendário na Central de Push

## 1. Classificados não mostram veículos novos

**O que foi confirmado:** o site principal tem hoje 229 veículos (o mais novo é um Volvo XC60 T8), mas a cópia guardada na Hub tem 226 e foi atualizada pela última vez às 21h de ontem (horário de Brasília). Algumas cópias por categoria estão paradas desde 20/10.

**Causa:** a página responde com a cópia e dispara a atualização "em segundo plano", mas o servidor encerra o trabalho assim que a página é entregue, então a atualização nunca termina. A sincronização periódica só renova a lista padrão.

**Correção:**
- Garantir que a atualização em segundo plano seja concluída mesmo após a resposta (registrar a tarefa para o servidor esperar por ela).
- Reduzir a validade da cópia para ~2 minutos, para veículos novos aparecerem quase na hora.
- Na sincronização periódica, renovar também todas as cópias vencidas (categorias, marcas), uma por vez, usando só o endereço público (sem login, sem risco de bloqueio do Solid Security).
- Atualizar agora as cópias guardadas para já aparecerem os 3 veículos novos.
- Testar: abrir Classificados e confirmar que o Volvo XC60 T8 aparece e que a página continua abrindo em menos de 1 s.

## 2. Central de Push com calendário

Nova aba **Calendário** (primeira aba) na Central de Push do Admin:
- Visão mensal com setas para trocar de mês e botão "Hoje".
- Cada dia mostra as mensagens daquele dia como etiquetas coloridas:
  - **Verde** = já disparada
  - **Amarelo/âmbar** = na fila (agendada)
  - **Cinza** = rascunho salvo (sem horário de envio)
  - **Vermelho** = falhou / cancelada
- Legenda das cores acima do calendário.
- Clicar num dia abre um painel com as mensagens do dia e o botão **"Nova mensagem neste dia"**: título, texto, link, imagem, público (mesmas opções da aba Enviar) e horário. Opções: **Agendar** (entra na fila) ou **Salvar rascunho**.
- Clicar numa mensagem existente: ver detalhes; se ainda na fila ou rascunho, editar, reagendar ou cancelar; se já disparada, ver estatísticas (reaproveita o painel atual).
- No celular, o calendário vira lista por dia para caber na tela.

## Detalhes técnicos
- `src/lib/vehica.server.ts`: usar `waitUntil` do contexto da requisição (fallback: aguardar a atualização com tempo limite) em vez de `void refresh()`; TTL 2 min; nova função `refreshStaleVehicaKeys()` chamada por `sync.volticar-emails.ts`, sequencial e parando no primeiro erro.
- `push_campaigns` já tem `status` e `scheduled_at`; o processador `process-push-campaigns` já dispara agendadas. Adicionar suporte ao status `draft` (com `scheduled_at` opcional para o dia escolhido) e funções de editar/cancelar em `push-campaigns.functions.ts` (somente admin).
- Novo componente `src/components/admin/PushCalendar.tsx`, integrado como aba em `PushCenterTab.tsx`.
