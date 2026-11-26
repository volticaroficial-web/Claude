# Venda do scanner OBD2 por link de afiliado

## Resposta rápida sobre a Apple

Sim, é permitido. A regra de compra no app (3.1.1) vale para bens e serviços **digitais**. Scanner OBD2 é **produto físico**, e a própria Apple exige que produtos físicos sejam pagos fora do app. Link de afiliado do Mercado Livre abrindo no navegador é aceito.

Cuidados para não tomar rejeição:
- O link abre no navegador externo (Safari/Chrome), não numa webview de checkout embutida.
- Nada de linguagem de "assinatura", "desbloquear recurso pagando aqui" — é venda de hardware compatível.
- Deixar claro que é uma recomendação/parceria com comissão (transparência, e é exigência do próprio Mercado Livre).
- O OBD2 continua acessível sem comprar (quem já tem adaptador usa o próprio) — não pode parecer paywall externo.

## Onde a mensagem aparece

1. **Minha Garagem** — logo abaixo do card verde "VoltiCar OBD2", um card secundário compacto:
   - Título: "Não tem o adaptador?"
   - Texto: "Use o modelo homologado pela VoltiCar. Adaptadores genéricos travam a leitura e podem gerar dados errados."
   - Botão: "Ver adaptador recomendado" → abre o link de afiliado.
   - Selo discreto: "link de parceria — a VoltiCar recebe comissão".

2. **Dentro do Scanner (tela de conexão / beta fechado)** — antes de tentar conectar, uma pergunta:
   - "Você já tem um adaptador OBD2?"
   - [Sim, conectar agora] → fluxo atual de conexão.
   - [Ainda não tenho] → bloco com o modelo recomendado, requisitos (BLE, compatível com ELM327, funciona no seu carro) e botão de compra.
   - A escolha fica lembrada no dispositivo para não perguntar toda vez (com link ainda acessível num item do menu "Comprar adaptador").

3. **Tela de "beta fechado" (ObdComingSoon)** — no slide de compatibilidade, botão para o adaptador recomendado, já que ali é onde o usuário descobre o hardware necessário.

Texto padrão de aviso (mesma redação nos três pontos, tom técnico, sem promessa exagerada):
> Compre o equipamento correto. Adaptadores muito baratos costumam usar chip ELM327 clonado, que responde comandos incompletos e pode exibir leituras inconsistentes. O modelo indicado abaixo foi testado pela equipe VoltiCar.

## Acompanhamento de cliques no painel Adm

Na aba **OBD2 — Acessos**, um novo bloco "Loja / Afiliado":
- Total de cliques, cliques nos últimos 7 e 30 dias, e quantos vieram de usuários logados vs. visitantes.
- Quebra por origem: garagem, scanner, tela de beta.
- Lista dos últimos cliques (e-mail quando logado, data, origem, plataforma) com exportação CSV.
- Campo editável do **link de afiliado** e do **nome do produto**, para você trocar o link sem precisar de alteração de código.

## Sugestões extras

- **Kit indicado x evitar**: uma linha curta dizendo o que evitar ("ELM327 v2.1 genérico sem BLE") aumenta confiança e conversão.
- **Segundo link (Amazon/Shopee)** no futuro: a estrutura já guarda vários produtos, é só cadastrar.
- **Aviso pós-compra**: quem clicou recebe, dias depois, um lembrete in-app "já recebeu seu adaptador? conecte aqui".
- **Priorizar quem clicou** na fila do beta fechado do OBD2 (quem comprou tem mais chance de testar de verdade).

## Detalhes técnicos

- Nova tabela `obd_affiliate_clicks` (id, user_id nulo, email nulo, source, product_key, user_agent, created_at) com GRANT + RLS: insert permitido para `anon` e `authenticated`, leitura só para admin.
- Registro do clique por server function pública em `src/lib/obd/affiliate.functions.ts`; o e-mail só é gravado quando há sessão (resolvido no servidor, nunca do cliente).
- Configuração em `app_settings`: `obd_affiliate_url` (padrão `https://meli.la/1NSfitD`) e `obd_affiliate_label`, lidos por server function pública e editáveis pelo admin.
- Novo componente `src/components/obd-buy-adapter.tsx` (card + botão) reutilizado na garagem, no scanner e no ObdComingSoon; abre com `window.open(url, "_blank", "noopener")` e, no app nativo, via Browser do Capacitor (navegador externo) para cumprir a regra da Apple.
- Pergunta "já tem o adaptador?" guardada em `localStorage` (`obd:hasAdapter`).
- Painel: novo bloco em `src/components/admin/ObdAccessTab.tsx` alimentado por funções de agregação em `affiliate.functions.ts`.
- Sem alteração no fluxo de conexão BLE/serial existente.
