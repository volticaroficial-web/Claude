# WhatsApp do anunciante nos classificados da Hub

## Problema

Hoje o número só aparece quando o vendedor escreveu o telefone no texto do anúncio. Como a maioria não escreve, os anúncios ficam sem botão de WhatsApp e o comprador não consegue falar com o dono do carro.

## O que descobri no site principal

Conferindo a conexão com volticar.com.br: o telefone do anunciante **existe** no cadastro dele, num campo próprio do sistema de anúncios (`vehica_phone`), junto de um marcador que indica se aquele número é WhatsApp (`vehica_whatsapp`). Exemplo real conferido agora: o anunciante de Ribeirão Preto tem `+5511995627418` gravado; outro anunciante (conta criada pelo Google) ainda não preencheu o telefone. Esse dado não vem junto com o anúncio na resposta pública — é preciso buscar o cadastro do anunciante pela conexão autenticada.

## Como vai funcionar

Ordem de busca do número, por anúncio:

1. Telefone do cadastro do anunciante no site principal (campo do painel de anúncios).
2. Se vazio, telefone de cobrança/celular do mesmo cadastro.
3. Se ainda vazio, o número escrito na descrição do anúncio (comportamento atual).
4. Nada encontrado: o anúncio continua sem botão de WhatsApp, mostrando só os outros contatos — nunca um número inventado.

O número passa pela normalização já existente (DDI 55, limpeza de máscara) e abre a conversa com a mensagem padrão da VoltiCar. O clique continua sendo contabilizado nas estatísticas do anúncio.

Onde aparece: página de detalhe do classificado e cartão da lista de classificados (ambos já têm o botão pronto, hoje quase sempre oculto por falta de número).

## Desempenho e privacidade

- Os cadastros consultados ficam guardados em memória por alguns minutos, como já é feito com os anúncios; a lista consulta os anunciantes em lote, sem repetir chamadas para o mesmo vendedor.
- Se o site principal falhar, o anúncio cai no número da descrição e nunca quebra a página.
- O número já é de contato comercial do anúncio; ele só aparece no botão de WhatsApp, não em texto copiável nem nos dados enviados ao Google.

## Detalhes técnicos

- Novo `src/lib/vehica-seller.server.ts`: `getSellerPhone(wpUserId)` chamando o gateway do WordPress em `/wp-json/wc/v3/customers/{id}` com `LOVABLE_API_KEY` + `WORDPRESS_API_KEY` (mesmo padrão de `src/lib/wc.server.ts`), lendo `meta_data` → `vehica_phone` / `vehica_whatsapp` e `billing.cellphone` / `billing.phone`. Cache em memória com TTL de 15 min, dedupe de chamadas em voo e `getSellerPhones(ids[])` em lote.
- `src/lib/vehica.server.ts`: `mapVehicaToVeiculo` continua síncrono devolvendo `whatsapp` da descrição; novo `enrichWhatsapp(veiculos)` aplica a ordem de prioridade usando `vendedor.id`.
- `src/routes/api/classificados.ts` e `src/routes/api/classificados.$id.ts`: aplicam o enriquecimento antes de responder, mantendo os cabeçalhos de cache atuais.
- Sem alteração de banco, de UI ou de `src/lib/whatsapp.ts`.
