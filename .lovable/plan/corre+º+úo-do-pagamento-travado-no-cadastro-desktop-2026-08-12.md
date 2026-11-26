# Correção do pagamento travado no cadastro desktop

## Problema confirmado
No cadastro de oficina/serviço, antes de criar o anúncio o navegador consulta um serviço externo de mapas (Nominatim/OpenStreetMap) **sem tempo limite**. Se essa consulta travar (rede corporativa, VPN, bloqueador ou limite de uso no IP do cliente), o fluxo nunca avança e a página do Mercado Pago não abre — o botão fica preso em "Enviando...".

## O que será feito

1. **Tempo limite na busca de endereço (4s)**
   A consulta de coordenadas passa a ter limite de 4 segundos. Se demorar ou falhar, o cadastro segue normalmente com as coordenadas informadas no formulário (o endereço continua correto e pode ser refinado depois no painel).

2. **Feedback de progresso**
   Em vez de um "Enviando..." genérico, o botão mostra a etapa atual: "Localizando endereço...", "Criando anúncio...", "Abrindo pagamento...". Assim o usuário e o suporte sabem onde parou.

3. **Plano B para abrir o pagamento**
   Na tela de checkout, além do botão, o link do Mercado Pago aparece em texto com botão "Copiar link", para casos em que o navegador bloqueia a abertura automática (bloqueadores/pop-ups).

4. **Registro de erro**
   Se a criação do pagamento falhar, a mensagem exibida passa a incluir o motivo retornado pelo servidor, facilitando diagnosticar sem novo build.

## Detalhes técnicos
- `src/page-components/register-workshop.tsx`: envolver o `fetch` do Nominatim em `AbortController` com `setTimeout(4000)`; estado `submitStage` para o rótulo do botão; exibição do `checkoutUrl` com botão de cópia na etapa 5.
- Nenhuma mudança de banco de dados, de servidor ou no fluxo de pagamento em si.
