# Diagnóstico do Scanner — leitura de falhas mais clara

Objetivo: com o veículo ligado e o scanner conectado (luz de injeção acesa), a aba **Diagnóstico** mostra, em um único bloco, quais são os códigos de falha, o que cada um significa, o que costuma causar, como resolver e o botão para apagar — usando sempre o veículo identificado pelo chassi (VIN) lido pelo scanner, não o cadastrado na garagem.

Nada de novo bloco embaixo: os dois cartões de falhas que existem hoje viram um só, no mesmo lugar.

## O que muda na tela

### 1. Um único cartão "Códigos de falha"
Hoje existem dois blocos separados: "Diagnóstico estendido" (pendentes/permanentes/prontidão/freeze frame) e "Códigos de falha (DTC)" (vindos do histórico salvo). Eles passam a ser um cartão só, com:

- **Faixa de estado no topo**: luz da injeção acesa ou apagada, quantidade de falhas confirmadas, hora da leitura e botão "Ler novamente".
- **Lista única de códigos**, cada um com etiqueta do tipo:
  - Confirmado (acendeu a luz)
  - Pendente (detectado neste ciclo, ainda não confirmado)
  - Permanente (só a central apaga após ciclos OK)
- Um mesmo código que aparece em mais de um modo entra uma vez só, com as etiquetas juntas.

### 2. Cada código abre e explica
Cada linha mostra de imediato, sem esperar nada: o código, o nome da falha em português, o sistema afetado (ignição, combustível, emissões…) e a gravidade por cor. Ao tocar, expande com:

- **O que significa** — explicação em linguagem simples.
- **Sintomas comuns** e **causas prováveis**.
- **Como resolver** — passos na ordem de verificação, peças normalmente envolvidas, se dá para fazer sozinho e faixa de custo em reais.
- **Urgência**: pode rodar / agendar logo / não rode.

A base técnica do catálogo aparece na hora; o detalhamento é gerado e fica guardado para não repetir custo. Quando não houver informação confiável para um código, a tela diz isso claramente em vez de inventar.

### 3. Foto do momento da falha e prontidão
Dentro do mesmo cartão, recolhidos:
- **Freeze frame** ligado ao código que o disparou (rotação, temperatura, carga no instante da falha).
- **Monitores de prontidão**, importantes para inspeção.

### 4. Apagar a falha no lugar certo
O botão de apagar sai do rodapé solto e fica no topo do cartão, ativo só com o scanner conectado. Mantém a dupla confirmação e o aviso de que o código volta se o defeito físico continuar. Depois de apagar, a tela relê sozinha os modos 03/07/0A e mostra o resultado real (inclusive se o código voltou na hora).

### 5. Veículo real pelo chassi
Marca, modelo e ano usados nas explicações passam a vir do VIN lido pelo scanner; a garagem só entra se o scanner não devolver o chassi. O cartão indica de onde veio a informação ("pelo chassi" ou "da garagem"), para o caso de o cadastro estar diferente do carro plugado.

## Detalhes técnicos

- `src/lib/obd/live-session.ts`: incluir a leitura do Modo 03 (confirmados) em `refreshObdExtendedDiagnostics`, publicando `confirmed: string[]` junto de `pending`/`permanent`/`readiness`/`freezeFrame`. Hoje os confirmados só são lidos uma vez, na conexão, e ficam presos na sessão salva.
- Novo `src/components/obd-pro/dtc-center-card.tsx` substituindo `extended-diagnostics-card.tsx` e `DtcListPanel` de `diagnostic-extras.tsx` na aba Diagnóstico (`src/page-components/obd-pro-mobile.tsx`, ~linha 886). `DiagnosticAiCard` e o chat continuam como estão.
- Base local: `describeDtc` de `src/lib/obd/dtc-catalog.ts` para título/sistema/gravidade imediatos.
- Detalhe por código: `generateDtcLaudo` (`src/lib/obd-ai.functions.ts`), já com cache em `obd_dtc_laudos`. Estender o retorno com `repairSteps: string[]` e passar marca/modelo/ano do VIN no input (`vinBrand`, `vinModel`, `vinYear`) em vez de só ler `user_vehicles`.
- Veículo pelo VIN: reutilizar `useVinResolvedVehicle` (`src/hooks/use-vin-resolved-vehicle.ts`).
- Apagar: mantém `DtcClearButton` e o evento `obd:clear-dtcs` tratado em `src/components/obd-panel.tsx`; no `onCleared`, chamar `refreshObdExtendedDiagnostics()`.
- Sem dados falsos: código fora do catálogo e sem laudo mostra estado explícito; sem scanner conectado o cartão mostra a última leitura da sessão com a data e avisa que não é ao vivo.

## Validação
Com o scanner ligado no veículo com a luz acesa: ler os códigos, conferir que os confirmados aparecem, abrir um código e ver explicação e passos, apagar e confirmar a releitura real.
