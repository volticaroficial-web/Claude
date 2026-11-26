# Notificações, e-mails e pré-carregamento — diagnóstico e correção

## O que a investigação mostrou (dados reais do projeto)

**iOS — push nunca chega (causa confirmada)**
- Nos registros de tentativas de push, o iPhone chega até "register() chamado" em todas as vezes, mas nenhum token iOS foi salvo — a tabela de aparelhos tem 11 registros, todos Android.
- O envio hoje usa exclusivamente o canal do Firebase (FCM). O app iOS não tem o Firebase embarcado (a configuração do Firebase só é aplicada no fluxo Android). Sem isso o token do iPhone é um token puro da Apple, que o Firebase não aceita — mesmo que fosse salvo, o envio falharia.

**Android — pipeline roda, entrega precisa de confirmação**
- As notificações são gravadas e o disparo acontece (todas as linhas recentes têm marca de push enviado), e um aparelho teve uso confirmado às 23:53 de ontem.
- Falta o que hoje não existe: registro da resposta do Firebase por aparelho. Sucesso e falha são marcados igual, então não dá para saber se o Firebase recusou o token.

**Notificação dentro do app (som/pop-up)**
- O sino funciona por tempo real e a tabela está publicada corretamente.
- Porém o sino usa o sistema de navegação antigo (wouter), enquanto o app já foi padronizado no roteador principal — clicar na notificação pode não navegar.

**E-mails — não estão faltando, estão duplicados**
- Todos os envios recentes constam como enviados: boas-vindas, mensagens, oficinas, eletropostos, pagamentos.
- Problemas reais encontrados:
  - Dois e-mails de boas-vindas por cadastro (dois fluxos diferentes disparando).
  - Um e-mail por mensagem recebida (mensagem inicial e cada resposta, às vezes em duplicidade pelo caminho antigo e pelo novo). O pedido é: um único e-mail por conversa nova.

**Classificados e Loja**
- Nenhuma dessas páginas é pré-carregada; os dados só são buscados ao abrir a página.

## O que será feito

### 1. Push iOS
- Embarcar o Firebase no build iOS (arquivo de configuração do Firebase e biblioteca de mensagens no fluxo de build), para que o token do iPhone seja um token válido de envio.
- Ajustar o registro no app para só salvar token iOS válido e registrar falha explícita quando não vier.
- Requisito externo: a chave de push da Apple (APNs .p8) precisa estar cadastrada no projeto Firebase. Confirmo o estado e aviso se faltar.

### 2. Push Android e observabilidade
- Gravar a resposta do Firebase por aparelho (aceito/recusado e motivo) em log e expor na tela de diagnóstico.
- Marcar "push enviado" apenas quando houver ao menos uma entrega aceita.
- Botão de teste real na tela de diagnóstico, mostrando a resposta bruta.

### 3. Notificação dentro do app
- Migrar o sino para o roteador principal (som, pop-up e clique navegando corretamente em todas as telas).

### 4. E-mails
- Manter um único e-mail de boas-vindas por cadastro (desativar o fluxo duplicado).
- Mensagens: enviar e-mail somente na primeira mensagem de cada conversa; respostas seguintes não geram e-mail. Controle por marca de "e-mail já enviado" na conversa, à prova de reenvio.
- Revisão dos demais gatilhos (cadastro de oficina, eletroposto, pagamento, veículo) para garantir envio único e assunto correto.

### 5. Pré-carregamento de Classificados e Loja
- Ao abrir o app, buscar em segundo plano (baixa prioridade, após a tela inicial) a primeira página de classificados e a listagem da loja, com cache curto — abrindo a página, o conteúdo já aparece.

## Detalhes técnicos

- `codemagic.yaml`: novo passo iOS injetando `GoogleService-Info.plist` e o pod `FirebaseMessaging`, com swizzling do APNs para o token virar token FCM.
- `src/lib/native/push.ts`: validação do token iOS antes de salvar; log de falha quando o listener não retorna.
- `src/lib/push-send.server.ts`: retorno detalhado por aparelho e gravação em `push_send_log` (nova tabela, migration com GRANTs e RLS restrita).
- `src/routes/api/public/hooks/dispatch-notification-push.ts`: só marca `push_sent_at` quando houver envio aceito.
- `src/components/notification-bell.tsx`: trocar `wouter` por `@/components/app-router-link`.
- E-mail: marca `first_email_sent_at` na conversa (migration) verificada em `notification-email-dispatch.server.ts`; remover o segundo disparo de boas-vindas.
- Pré-carregamento: `queryClient.prefetchQuery` disparado no shell após hidratação, usando as mesmas `queryOptions` de classificados e loja.

## Testes antes de entregar

1. Teste real de push Android com resposta do Firebase registrada e visível.
2. Teste de push iOS após build (dependente de gerar novo build no Codemagic).
3. Mensagem nova entre dois usuários: confere 1 e-mail; segunda mensagem: nenhum e-mail; sino com som e pop-up.
4. Cadastro novo: exatamente 1 e-mail de boas-vindas.
5. Abrir o app e conferir classificados e loja já carregados.

## Observação

O push iOS só passa a funcionar em um novo build publicado — o app atual na App Store não tem o Firebase embarcado.