# Plano de SEO — VoltiCar (hub + site principal)

## O que o Google já mostra hoje (verificado agora)

- O mapa do site está **correto e sem erros**: enviado, baixado pelo Google em 16/09, 470 endereços, 0 erros e 0 avisos. O número "indexadas: 0" que aparece no painel é um campo antigo do Google que sempre mostra zero — não é falha.
- A página inicial da hub está **indexada** ("Enviada e indexada"), rastreada em 13/09, sem bloqueio.
- Últimos 28 dias na hub: 7 cliques e 199 aparições (antes 104) — está crescendo, mas quase tudo em buscas de "mapa de eletropostos", na posição 10 em média.
- Site principal: 28 cliques em "volticar", e já aparece em 1º lugar em "anunciar carro elétrico". Aparece também em muitas buscas de "calculadora de economia carro elétrico" (posição 9–27) sem receber cliques.

Conclusão: não há erro técnico travando a indexação. O que falta é **conteúdo com páginas específicas para cada busca** e ajustes de desempenho.

## Correções apontadas pelo Rank Math

1. **Descrição muito longa (167 caracteres)** — reescrever abaixo de 155, sem começar por "VoltiCar:". Revisar também as descrições das páginas principais (Classificados, Oficinas/Serviços, Recarga, Guia).
2. **"Nenhum mapa do site encontrado"** — o arquivo existe e funciona; o leitor do Rank Math procura o formato em vários arquivos. Vou dividir em um índice (`/sitemap.xml`) apontando para mapas por seção: páginas, guias, classificados, recarga por cidade e modelos. Isso resolve o aviso e ajuda o Google a rastrear mais rápido.
3. **Tempo de resposta 1,24s** — reduzir para perto de 0,8s: cache da resposta das páginas públicas, menos consultas no carregamento da página inicial e das listas, e imagens com tamanho declarado.
4. **www x sem www** — depende de criar o apontamento de `www.hub.volticar.com.br` no seu provedor de domínio com redirecionamento permanente. Preparo o pedido e te passo o passo a passo; a alteração no painel do domínio precisa ser sua.

## Onde está o maior ganho: páginas por veículo e por cidade

Hoje cada anúncio abre com o título "Anúncio #123" — o Google não entende que é um BYD Dolphin 2024 em São Paulo. Vou mudar para:

- **Título e descrição reais** de cada anúncio: marca, modelo, ano, quilometragem, preço em reais e cidade.
- **Ficha estruturada** (dados de veículo e oferta) com preço e disponibilidade reais, e a foto do anúncio como imagem de compartilhamento.
- **Páginas de cidade e de modelo**: "Carros elétricos à venda em São Paulo", "Comprar BYD Dolphin usado", geradas a partir dos anúncios existentes, com texto próprio, lista de anúncios e ligação para recarga e oficinas daquela cidade.
- Todas entram no mapa do site automaticamente.

## Conteúdo (blog/guias)

Já existem 11 guias publicados em `/guia` (autonomia real, bateria, wallbox, incentivos, híbrido x elétrico etc.). Eles ainda quase não recebem buscas. Próximo passo:

- Reforçar os guias existentes com perguntas frequentes e ligações para Classificados/Recarga.
- Criar pautas de intenção de compra, que é onde o dinheiro está: "Quanto custa manter um carro elétrico", "Melhores carros elétricos até R$ 200.000", "Vale a pena comprar elétrico usado", "Onde anunciar carro elétrico", "Carro elétrico em São Paulo: recarga, oficinas e preços".
- Aproveitar o que o site principal já ranqueia ("calculadora de economia") ligando essas páginas para a hub.

## Sobre aparecer nas buscas dos concorrentes

Quando alguém pesquisa "Webmotors" ou "OLX", o Google mostra a marca procurada — não é possível ocupar esse espaço por SEO comum. O caminho honesto e eficaz é:

- Páginas de comparação e alternativa ("Onde anunciar carro elétrico: comparativo de plataformas", "Alternativa especializada em EV"), que capturam quem pesquisa "anunciar carro no Webmotors vale a pena".
- Para aparecer literalmente na busca pelo nome do concorrente, só com **anúncios pagos** (Google Ads com palavras da concorrência). Posso preparar a estrutura da campanha quando você quiser.

## Rank Math e o site WordPress

Consigo conectar o WordPress e, por ele, ler e editar posts, páginas e os campos de SEO do Rank Math de cada conteúdo (título, descrição, foco). As configurações gerais do plugin não são acessíveis por essa via — essas continuam no painel do WordPress. Se você autorizar a conexão, eu já reviso títulos e descrições dos conteúdos do site principal e organizo as ligações entre `volticar.com.br` e `hub.volticar.com.br`.

## Ordem de execução

1. Descrições e títulos curtos + mapa do site dividido por seção.
2. Páginas de anúncio com dados reais (título, descrição, ficha, imagem).
3. Páginas de cidade e de modelo para classificados.
4. Desempenho (tempo de resposta).
5. Conteúdo novo no guia e ligações entre os dois sites.
6. Conexão do WordPress/Rank Math e revisão do site principal.

## Detalhes técnicos

- `src/routes/sitemap[.]xml.ts` vira índice; novas rotas `sitemap-paginas.xml`, `sitemap-guias.xml`, `sitemap-classificados.xml`, `sitemap-recarga.xml`, `sitemap-modelos.xml`.
- `src/routes/classificados.$id.tsx`: `loader` buscando o anúncio via server fn e `head()` derivado dele (title, description, `og:image`, JSON-LD `Vehicle`/`Offer` com `price`/`priceCurrency` reais). Fallback sem dados: manter head genérico.
- Novas rotas `classificados.$cidade` (ou `/comprar-carro-eletrico/$cidade`) reaproveitando o padrão de `src/lib/programmatic-seo.functions.ts` (registro curado de cidades + contagem real no banco).
- Desempenho: `Cache-Control` nas respostas públicas, revisão dos loaders de `home.tsx` e `market.tsx` (hoje `limit: 200`), e `fetchpriority`/dimensões nas imagens de topo.
- Descrições: `src/routes/__root.tsx` e `src/routes/index.tsx` (167 → ≤155 caracteres).

## Preciso de você

- Autorizar a conexão do WordPress (para o Rank Math do site principal).
- Confirmar se quer o endereço com `www` redirecionando para sem `www` — a alteração final é no painel do domínio.
