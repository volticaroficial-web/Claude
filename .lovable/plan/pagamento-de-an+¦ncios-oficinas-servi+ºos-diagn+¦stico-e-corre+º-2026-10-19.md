# Pagamento de anúncios (oficinas/serviços) — diagnóstico e correção

## O que já foi confirmado
- A conta do Mercado Pago está conectada e respondendo (chave válida).
- Existem **três caminhos diferentes** que geram o pagamento, cada um com regras próprias:
  1. Cadastro novo (etapa 5 "Pagamento").
  2. Painel da oficina — botão "Ativar/Pagar" no cartão do anúncio.
  3. Painel — lista "Meus anúncios" (botão de pagar por anúncio).
- Os caminhos 2 e 3 fazem a chamada e, se der erro, só mostram um aviso rápido que some — o usuário fica sem link e sem saber o motivo.
- O endereço de retorno após pagar usa o endereço de onde o usuário está; no app (iOS/Android) esse endereço não é um site válido para o Mercado Pago, o que pode recusar a criação do link.
- O último anúncio criado é de 07/09 e há um anúncio "pendente" sem pagamento — compatível com o problema relatado.

A causa exata ainda será confirmada no primeiro passo (reprodução real), antes de mexer em qualquer coisa.

## Passo 1 — Reproduzir com um usuário real
- Entrar como usuário comum (não admin), criar um anúncio de teste e clicar "Ir para pagamento" no computador e na largura de celular.
- Repetir a partir do Painel nos dois botões de pagar.
- Registrar a resposta exata do servidor em cada caso.

## Passo 2 — Um único caminho de pagamento, robusto
- Os três botões passam a usar a mesma rotina no servidor, que:
  - confere se o anúncio é do usuário;
  - sempre usa `https://hub.volticar.com.br` como retorno e aviso de pagamento (nunca o endereço do app ou de teste);
  - responde em até ~10 s, com uma nova tentativa automática se o Mercado Pago falhar.
- Reaproveita o link se já foi gerado há pouco para o mesmo anúncio (clique duplo não cria duas cobranças).

## Passo 3 — Tela de pagamento clara (app e computador)
- Após clicar, o usuário vê sempre uma caixa fixa com: valor (R$ 39,00), botão grande "Pagar com Mercado Pago" (Pix/cartão), "Copiar link" e "Abrir em nova aba".
- No app iOS/Android o pagamento abre no navegador do sistema (o modo que as lojas aceitam), e ao voltar o painel atualiza o status sozinho.
- Se algo falhar, a mensagem fica na tela com o motivo e um botão "Tentar novamente" — nada de aviso que some.

## Passo 4 — Status e e-mails
- Pagamento confirmado: anúncio fica "Pago — aguardando aprovação" (não visível ainda).
- E-mail ao usuário: "Pagamento aprovado, seu anúncio está em análise".
- Aviso ao admin (já existe na aba Pendências) mantido.
- Ao aprovar no admin: anúncio fica visível e o usuário recebe e-mail "Seu anúncio foi aprovado e já está no ar", com o link do anúncio.
- Ajustar as mensagens atuais que dizem "sua oficina será ativada automaticamente", que contradizem a regra de aprovação.

## Passo 5 — Testes
- Teste automático das regras: só o dono pode pagar; anúncio pago fica invisível até aprovação; aprovação torna visível.
- Teste completo no navegador (computador 1280px e celular 390px): criar anúncio → link aparece → página do Mercado Pago abre.
- Conferir o caminho do app pelo mesmo fluxo em largura de celular; o teste no aparelho físico iOS/Android fica com você após publicar.
- Pagamento real de R$ 39,00 não será feito por mim; validarei até a página do Mercado Pago abrir corretamente.

## Detalhes técnicos
- Unificar `createWorkshopCheckout` (server fn) e `/api/workshops/$id/checkout` em um helper `workshop-checkout.server.ts`; `back_urls`/`notification_url` fixos em `HUB_URL`; `fetch` com `AbortController` + 1 retry; cache da preferência por ~30 min em coluna/tabela.
- `painel.tsx` (handleActivate e lista de anúncios) e `register-workshop.tsx` usam um componente comum `WorkshopPaymentPanel`.
- Native: abrir `init_point` com `@capacitor/browser` (ou `window.open(_system)`), escutar `appStateChange` para recarregar status.
- Webhook/`confirm-payment`/`reconcileWorkshop`: ao aprovar, marcar pago + pendente de aprovação em vez de publicar direto (confirmar campo atual de aprovação usado pela aba Pendências); disparar e-mails via `sendMail` existente.
