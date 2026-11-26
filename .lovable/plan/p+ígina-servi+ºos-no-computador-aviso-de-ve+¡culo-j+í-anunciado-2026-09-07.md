# Página Serviços no computador + aviso de veículo já anunciado

## 1. Reformular a página Serviços no desktop

Hoje, no computador, a página inteira é travada na altura da tela e a lista de oficinas/serviços rola dentro de uma coluna estreita. Resultado: pouca informação visível e o rodapé parecendo maior que o conteúdo.

O que muda:

- A página passa a rolar normalmente, como as demais. Acaba a "caixa com rolagem interna".
- Os cartões passam a ocupar a largura toda: vitrine e resultados em grade de 2 colunas em telas médias e 3 em telas grandes (no celular continua 1 coluna, como está).
- O cabeçalho (título, busca, filtros e o botão Lista/Mapa) fica fixo no topo enquanto se rola, para os filtros continuarem à mão.
- Na vitrine por categoria, cada faixa continua com carrossel lateral, mas com cartões maiores e mais itens visíveis por vez no computador.
- "Ver mais" passa a carregar 24 por vez no computador (12 no celular), para o rodapé não chegar tão cedo.
- Ao escolher "Mapa", o mapa ocupa a largura toda da área de conteúdo, com o botão "Ver lista" visível também no computador.
- O convite para anunciar continua como faixa em destaque e como último item de cada carrossel.

## 2. Aviso de veículo já anunciado ao criar a conta

Quando alguém cria a conta, o sistema já sabe procurar, pelo e-mail, os anúncios que a pessoa tem no site principal da VoltiCar. Falta avisar.

O que muda:

- Logo após o cadastro (e também no primeiro acesso, caso a verificação demore), a busca por e-mail roda uma vez.
- Encontrando um ou mais veículos, aparece uma janela: "Encontramos N veículo(s) anunciado(s) com o seu e-mail", com os nomes e dois botões: "Ver no meu painel" e "Agora não".
- Ao mesmo tempo é criada uma notificação no sininho ("Você tem N veículo(s) do site da VoltiCar no seu painel"), que leva direto à seção de veículos do painel — assim a pessoa não perde o aviso se fechar a janela.
- A janela aparece só uma vez por conta; se não houver nenhum veículo, nada é mostrado.

## Detalhes técnicos

Item 1 — `src/page-components/market.tsx`:
- remover `md:h-[calc(100vh-64px)] md:overflow-hidden` do contêiner e `md:overflow-hidden` da coluna da lista; deixar o fluxo normal da página;
- cabeçalho de filtros com `sticky top-16 z-20`;
- resultados em `grid gap-4 sm:grid-cols-2 xl:grid-cols-3` usando `WorkshopCard layout="grid"` no desktop e `list` no mobile (ou um único layout responsivo no card);
- carrossel: largura do card `w-[260px] md:w-[300px]`;
- `visibleCount` inicial 12, incremento 12 no mobile e 24 a partir de `md`;
- bloco do mapa: `w-full h-[calc(100svh-64px)]` quando `viewMode === "map"`, com o botão "Ver lista" sem `md:hidden`.

Item 2:
- reaproveitar `syncMyVolticarListings` (`src/lib/volticar-sync.functions.ts`); estender o retorno com uma amostra dos títulos importados (`items: {title, permalink}[]`, até 5) e inserir em `user_notifications` (tipo `volticar_listings_found`, link `/meu-painel?aba=veiculos`) quando `count > 0` e ainda não existir notificação desse tipo para o usuário;
- disparo no `AuthProvider` (`src/hooks/use-auth.tsx`) após o primeiro carregamento do perfil, com marca `volticar:sync-done:<authUserId>` em `localStorage` para rodar uma vez;
- novo componente `src/components/volticar-listings-dialog.tsx` (shadcn `Dialog`) montado no `Layout`, aberto pelo resultado do sync; texto no feminino ("no site da VoltiCar");
- nenhuma alteração no fluxo de e-mail ou pagamento.
