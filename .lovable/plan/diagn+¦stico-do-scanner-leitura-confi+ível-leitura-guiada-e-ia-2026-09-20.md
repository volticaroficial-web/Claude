# Diagnóstico do Scanner — leitura confiável, leitura guiada e IA que opera o scanner

## Problema observado

A luz da injeção apagou, mas ao atualizar a tela os mesmos códigos continuaram aparecendo. Hoje a tela pode misturar três coisas sem deixar claro: leitura ao vivo, última leitura salva no histórico e códigos permanentes (que só a central apaga). Também não há hora da leitura por tipo de código, então não dá para saber se aquilo é "de agora" ou sobra da leitura anterior.

## 1. Leitura sempre real e datada

- Cada tipo de código (confirmado, pendente, permanente) passa a guardar o horário da própria leitura e se a central respondeu, não respondeu ou respondeu "nenhum código".
- A lista exibida é zerada antes de cada nova leitura, para nunca reaproveitar o resultado anterior enquanto a nova leitura acontece.
- Nunca misturar leitura ao vivo com leitura salva: com scanner conectado, só o que veio da central agora; sem scanner, um bloco separado e claramente marcado como histórico.
- Códigos permanentes ganham explicação visível: continuam listados mesmo após o apagamento, e somem sozinhos depois de alguns ciclos de condução corretos — isso é comportamento normal, não erro.
- Se a central não responder a um dos modos, a tela diz "sem resposta" em vez de mostrar lista vazia como se estivesse tudo certo.
- Após apagar, a releitura é feita com uma pausa curta e uma nova varredura completa, e o resultado é comparado com o anterior: a tela informa o que foi apagado, o que voltou e o que permaneceu.

## 2. Leitura mais intuitiva

- Cabeçalho próprio acima da lista: "Códigos de falha encontrados", com contagem e hora da leitura.
- O botão principal passa a ser grande e explícito: "Ler códigos de falha"; durante a leitura mostra "Lendo códigos de falha…" com progresso por etapa (confirmados, pendentes, permanentes, prontidão, congelamento).
- Legenda curta explicando as três etiquetas (confirmado, pendente, permanente) logo abaixo do cabeçalho.
- Estado vazio explícito: "Nenhum código retornado pela central nesta leitura (hora)".

## 3. Diagnóstico inteligente com o veículo real do chassi

- O relatório de diagnóstico inteligente passa a receber marca, modelo e ano vindos do chassi lido pelo scanner, com a garagem apenas como reserva, e o texto mostra qual origem foi usada.
- O relatório passa a considerar também os códigos pendentes e permanentes da leitura atual, não só o histórico salvo.

## 4. Chat de IA que conversa sobre o veículo lido e opera o scanner

- O chat recebe o veículo identificado pelo chassi e a leitura atual (códigos, prontidão, leituras ao vivo).
- O assistente ganha ações reais, executadas no aparelho do usuário: ler os códigos de falha, ler os dados ao vivo do momento e apagar os códigos — esta última sempre com confirmação explícita do usuário na tela, com as mesmas orientações de segurança já existentes (ignição ligada, motor desligado, veículo parado).
- O assistente nunca apaga nada sozinho: ele propõe, o usuário confirma, e o resultado real volta para a conversa.

## Detalhes técnicos

- `src/lib/obd/live-session.ts`: estender `ObdExtendedDiagnostics` com `confirmedAt/pendingAt/permanentAt` e estado por modo (`ok` | `no-response`); limpar o estado publicado no início de `refreshObdExtendedDiagnostics`; expor um `refresh` com delay pós-Mode 04 e diff antes/depois.
- `src/components/obd-pro/dtc-center-card.tsx`: cabeçalho da lista, botão de leitura com rótulo/etapas, legenda das etiquetas, separação rígida entre ao vivo e histórico, aviso sobre permanentes.
- `src/lib/obd-ai.functions.ts` → `generateDiagnosticReport`: aceitar `vinBrand/vinModel/vinYear` e os códigos da leitura atual; `diagnostic-extras.tsx` passa esses dados via `useVinResolvedVehicle`.
- Chat: migrar `src/routes/api/garage.vehicles.$id.chat.ts` do fetch manual em `google/gemini-2.5-flash` para o modelo padrão `openai/gpt-6-astra` na Responses API com streaming, `store: false`, `forceReasoning`, e ferramentas (`ler_codigos`, `ler_dados_ao_vivo`, `apagar_codigos`) executadas no cliente via `onToolCall` do AI SDK, chamando `refreshObdExtendedDiagnostics`/`clearObdDtcs` da sessão BLE. `diagnostic-extras.tsx` passa a usar `useChat` com envio do token de autenticação.
- Nenhum dado fabricado: sem resposta da central vira estado explícito, nunca zero ou valor inventado.

## Fora deste plano

Leitura contínua com o aplicativo fechado (exige módulo nativo de Bluetooth em segundo plano e nova submissão às lojas).
