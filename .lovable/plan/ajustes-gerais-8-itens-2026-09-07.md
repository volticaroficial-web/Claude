# Ajustes gerais — 8 itens

## 1. Logo sempre volta para a página inicial
Hoje, na área "Minha conta / Console", a logo do menu lateral do celular e a logo do topo não são clicáveis (só a logo da barra lateral do computador é). Vou transformar todas as logos do projeto em link para a página inicial e revisar as demais telas para garantir o mesmo comportamento.

## 2. Anúncios do site principal voltando para o Hub
O que existe hoje: uma rotina que busca os anúncios do site principal pelo e-mail do usuário e os guarda no Hub, e um endereço interno que devolve "meus anúncios". Confirmei que **nenhuma tela usa mais essas duas peças** — por isso a função sumiu para o usuário.

O que farei:
- Ao criar a conta (e também a cada login), rodar automaticamente a busca pelo e-mail no site principal e vincular os anúncios encontrados.
- Voltar o bloco "Meus anúncios do site VoltiCar" no painel do usuário, com: foto, título, preço, link, visualizações, cliques e mensagens recebidas.
- Botão "Cadastrar na Minha Garagem" em cada anúncio, aproveitando marca/modelo/ano/km.
- Visualizações somando as duas origens: as contabilizadas no Hub e as do site principal (com o mesmo multiplicador já usado hoje).
- Botão "Sincronizar agora" para atualizar sob demanda.

## 3. Scanner OBD2 sem verificações repetidas
Hoje a verificação de liberação roda de novo a cada tela do OBD e a cada retorno de foco, o que gera travadas durante a leitura. Vou verificar **uma única vez por sessão** (resultado guardado em memória do app), sem repetir ao navegar entre as telas do scanner, e o registro de uso passa a ser enviado sem bloquear a leitura.

## 4. Novo tipo de serviço
Adicionar "Desbloqueio de Multimídia" à lista de tipos de serviço (cadastro, filtros, mapa, cartões e painel Adm), com ícone e cor próprios.

## 5. Admin cadastra oficina/serviço sem pagamento
Quando quem cadastra é administrador, o cadastro é publicado direto (ativo, sem cobrança), pulando a etapa de pagamento, com um aviso "Publicação administrativa" no formulário. Para os demais usuários nada muda: só publica após pagamento aprovado.

## 6. Botão "+" escondido no app
O botão flutuante de adicionar oficina/serviço fica parcialmente atrás do menu inferior no iPhone e em Androids com barra de gestos. Vou reposicioná-lo acima do menu respeitando a área segura do aparelho, no iOS e no Android.

## 7. Padrão de moeda R$ com centavos
Criar um formatador único de Real (R$ 149.900,00) e aplicá-lo nos classificados (lista e detalhe) e nas demais telas que hoje cortam os centavos.

## 8. "A VoltiCar" no feminino
Trocar em todo o projeto (telas, e-mails, textos de SEO) as ocorrências no masculino ("o VoltiCar", "do VoltiCar", "no VoltiCar", "pelo VoltiCar") pelas formas femininas correspondentes, revisando caso a caso para não quebrar frases. Vou registrar essa regra na memória do projeto para valer daqui em diante.

## Detalhes técnicos
- Logo: `console-shell.tsx` (drawer + topo), `hub-sidebar`, `hub-mobile-menu`, `layout.tsx`.
- Anúncios externos: reativar `linkVolticarProfile` / `sync.volticar-emails` por e-mail no cadastro, expor `getMyListingStats` + `/api/user/my-listings` no painel; somar `listing_views` do Hub com o contador do site principal.
- OBD: cache do resultado de `checkObdAccess` em contexto React (sem refetch por rota); `ObdAccessGate` consome o contexto.
- Serviços: novo id `desbloqueio_multimidia` em `provider-types.ts` + mapeamentos.
- Admin grátis: verificação de papel no servidor em `workshops.functions.ts` (nunca só no cliente).
- FAB: `bottom: calc(env(safe-area-inset-bottom) + altura do menu)`.
- Moeda: helper `formatBRL` em `src/lib/format.ts` substituindo os `maximumFractionDigits: 0`.
