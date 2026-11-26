# Página Serviços: nova organização + cadastro grátis para administrador

## 1. Publicação sem cobrança também para Oficinas

Hoje o cadastro de oficina e o de serviço passam pelo mesmo caminho de gravação, mas a liberação administrativa só é aplicada em um deles. Vou mover a verificação de administrador para o ponto único onde o cadastro é criado, de modo que qualquer administrador — cadastrando oficina **ou** serviço — publique direto (ativo, aprovado, sem cobrança) e pule a etapa de pagamento. Também vou mostrar no formulário o aviso "Publicação administrativa — sem cobrança" assim que o administrador for reconhecido. Para os demais usuários nada muda.

## 2. Por que só aparecem ~10 resultados

A lista corta os resultados em 11 itens fixos, mesmo quando a busca traz mais. Vou remover esse corte, mostrar o total real e carregar mais conforme o usuário rola/clica em "Ver mais".

## 3. Nova organização da página Serviços

Proposta (baseada no que você descreveu — vitrine da Loja + busca dos Classificados):

**Topo — busca no padrão Classificados**
- Uma barra única: o que procura + cidade (com detectar minha localização) + botão Buscar.
- Abaixo, faixa de "chips" por categoria (Oficina, Carregadores, Solar, Ar Condicionado, Limpeza Solar, Elétrica Residencial, Desbloqueio de Multimídia, Outros) com contador de quantos existem em cada uma.
- Botão "Filtros" abre painel com cidade/estado, marcas atendidas, somente verificados e ordenação (mais bem avaliados, mais próximos, mais recentes).

**Corpo — vitrine por categoria (modo padrão, sem filtro escolhido)**
- Uma faixa por categoria: título do serviço em cima ("Instalação de Carregadores", "Oficinas"...), carrossel horizontal com os anúncios daquela categoria e um link "Ver todos (N)" à direita.
- Categorias sem nenhum anúncio ficam ocultas.
- O card de destaque "Anuncie sua oficina ou serviço" continua, entrando como último item de cada carrossel e também como faixa fixa acima da vitrine.

**Corpo — modo resultado (quando há busca/filtro/categoria escolhida)**
- Vira grade de cards (2 colunas no computador, 1 no celular) + mapa ao lado, como hoje, sem corte de 11 itens.

**Card do prestador (informação padronizada)**
- Foto/logo, selo "Verificado", etiqueta colorida da categoria.
- Nome, nota e nº de avaliações, cidade/estado (e distância quando a localização estiver disponível).
- Até 3 especialidades em etiquetas.
- Linha de contato com os ícones disponíveis: WhatsApp, telefone, **Instagram**, site.
- Botões: "Ver perfil" e "WhatsApp".

## 4. Instagram não aparece no card

O Instagram é salvo, mas o card não exibe. Vou incluí-lo na linha de contato (ícone que abre o perfil), tanto no formato lista quanto no carrossel.

## Detalhes técnicos
- `src/routes/api/workshops.ts` (POST): consultar `has_role(auth_user_id,'admin')` com o cliente admin e gravar `subscription_status: 'active'`, `is_admin_created: true`, `admin_approved: true`; `register-workshop.tsx` já trata o retorno e pula o checkout — adicionar o aviso no formulário via nova função leve `amIAdmin`.
- `src/page-components/market.tsx`: remover `slice(0, 11)`, paginação por `offset` (50 por página) e novo modo vitrine com `providerType` agrupado; carrossel reutilizando o padrão de `loja-volticar.tsx`.
- `src/components/workshop-card.tsx`: nova variante `carousel` + linha de contatos com Instagram (`workshop.instagram`, já mapeado em `api-mappers.server.ts`).
- Contadores por categoria: uma consulta agregada em `workshops.functions.ts`.
