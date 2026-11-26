# Ajustes: garagem, recarga, planejador de rota e desempenho

## 1. Ano de compra não aceita digitação

Confirmado no componente de ano: quando você escolhe "Outro ano..." e começa a digitar, o campo bloqueia qualquer número menor que o ano mínimo. Ao digitar "2" (primeiro dígito de 2022), o valor é rejeitado e nada aparece.

Correção: deixar digitar livremente e só validar quando o campo perde o foco ou no envio do formulário, avisando com mensagem clara se o ano for inválido. Vale para adicionar e editar veículo.

## 2. Mapa de recarga abrindo na região do usuário

Hoje o mapa só centraliza depois de apertar o botão de localização. Passa a pedir a posição assim que a página abre (uma vez), centralizar na região e listar os pontos próximos. Se a pessoa recusar ou o GPS falhar, mantém o comportamento atual (visão geral do Brasil ou cidade da busca), sem travar a tela. Quando o usuário busca outra cidade, o mapa não volta sozinho para o GPS.

## 3. Planejador de rota — reforma

Problemas confirmados no código atual: a rota é traçada em linha reta (não segue estradas), as paradas são escolhidas por proximidade dessa reta, e a carga de saída/chegada só serve para um cálculo de alcance aproximado.

O que muda:

- **Veículo da garagem**: ao escolher o veículo, preenche autonomia e capacidade da bateria automaticamente; os dois campos continuam editáveis a qualquer momento (hoje a capacidade nunca é preenchida pelo veículo e a autonomia é sobrescrita).
- **Campos editáveis**: corrigir os campos numéricos de autonomia e capacidade, que hoje travam a digitação pelo mesmo motivo do item 1, e permitir digitar a carga de saída e de chegada em número, além do controle deslizante.
- **Rota real**: calcular o trajeto por estradas (serviço de rotas do Google, usando a chave já configurada da VoltiCar), com distância e tempo reais.
- **Paradas de verdade**: escolher os pontos de recarga ao longo do traçado real, respeitando a carga de saída, a carga mínima de chegada e a autonomia informada. Cada parada mostra quanto de bateria chega, quanto recarrega, tempo estimado de recarga e custo estimado.
- **Preço do kWh**: campo para o usuário informar o valor médio pago por kWh; usado no custo total; quando o ponto tem preço cadastrado, usa o do ponto.
- **Pedágios**: o Sem Parar faz exatamente esse cálculo, mas não oferece um serviço aberto para outros aplicativos consultarem — o cálculo deles é de uso interno do site. O que dá para fazer com a mesma qualidade: montar a nossa tabela de praças de pedágio (localização, rodovia, concessionária e tarifa por categoria de veículo) a partir dos dados abertos da ANTT e das agências estaduais, que é a mesma fonte de tarifa que o Sem Parar usa, e somar as praças que o traçado da rota atravessa. Antes de publicar, eu confiro alguns trajetos conhecidos contra o planejador do Sem Parar para validar os valores. O relatório mostra a data de referência das tarifas. Se depois você quiser exatidão contratual, existe a opção de falar com o Sem Parar sobre acesso oficial — aí eu integro.
- **Relatório antes de iniciar**: tela de resumo com distância, tempo de viagem, tempo total com recargas, lista ordenada de paradas, energia consumida, custo de energia, custo de pedágio, custo total e chegada prevista. Botões para abrir no Google Maps com as paradas e para salvar a rota.

## 4. Rota favorita na Minha Garagem

Salvar rotas planejadas (com origem, destino, veículo e configurações) e marcar favoritas. Na Minha Garagem, uma aba nova ao lado de Notícias lista as rotas favoritas, com botão para reabrir a rota já preenchida no planejador.

## 5. Importar pontos do carregados.com.br

Confirmado: faço a extração. Como vai funcionar:

- Uma rotina lê os pontos do mapa do Carregados (nome, endereço, cidade, estado, coordenadas, conectores, potência, rede/operador e preço quando informado) em lotes, com ritmo lento para não sobrecarregar o site.
- **Sem duplicar**: antes de gravar, cada ponto é comparado com o que já existe — mesma coordenada dentro de ~80 metros com nome parecido é tratado como o mesmo ponto. Nesse caso só completamos campos vazios (por exemplo potência ou conector que faltava) e nunca sobrescrevemos o que veio de cadastro nosso ou já verificado.
- Os pontos novos entram marcados com a origem "carregados", o que permite reverter a importação inteira se algo sair errado.
- Antes de publicar, eu te mostro um resumo: quantos pontos novos, quantos já existiam e quantos foram completados.
- Registro que o projeto já sincroniza com a base internacional OpenChargeMap; a nova origem soma a essa, sem conflito.
- Observação honesta: o acervo é de terceiros e a importação depende do layout atual do site — se eles mudarem, a rotina precisa de manutenção.

## 6. Lentidão no iPhone (página Serviços)

Causa provável identificada: a página passou a pedir até 200 cadastros de uma vez, com as imagens, já na primeira abertura. Correção:

- Carregar uma primeira leva pequena (os que aparecem na tela) e buscar o restante conforme a rolagem.
- Pedir do servidor só os campos que o card usa.
- Imagens com carregamento adiado e tamanho reduzido.
- Guardar o resultado em cache para as próximas aberturas.

Depois de aplicar, meço o tempo de abertura antes/depois para confirmar o ganho.

## 7. Permissão de notificações recusada

Hoje já existe um mecanismo que repete o pedido, mas só a cada 24h na volta ao app — e no iPhone, quando a pessoa recusa no aviso do sistema, o aviso não pode ser reaberto pelo app: só pelos Ajustes do aparelho.

Proposta:

- Antes do aviso do sistema, mostrar uma tela nossa explicando o benefício ("avise quando chegar mensagem do comprador", "alertas do seu veículo"). Só quem aceita aí vê o aviso do sistema — assim a recusa definitiva fica muito mais rara.
- Gatilhos por uso: ao enviar a primeira mensagem, ao cadastrar veículo, ao publicar anúncio, ao salvar uma rota — pedir no momento em que a notificação faz sentido.
- Se já foi recusado no sistema, mostrar um aviso discreto com atalho para os Ajustes do aparelho, no máximo uma vez por semana.

## Detalhes técnicos

- `src/components/year-quick-select.tsx`: remover o bloqueio em `handleChange`; validar no blur/submit. Mesmo padrão nos campos numéricos do planejador em `src/page-components/mapa-recarga.tsx`.
- `src/page-components/mapa-recarga.tsx`: chamar a localização no mount (uma vez, sem sobrescrever busca por cidade); substituir `findChargingStops`/linha reta por rota real; novo `src/lib/route-planner.functions.ts` (server fn) chamando Directions com a chave do servidor, retornando polilinha, distância, duração e praças de pedágio cruzadas.
- Nova tabela `toll_plazas` (lat/lng, rodovia, concessionária, tarifa por categoria, data de referência) + `saved_routes` (usuário, origem/destino, veículo, parâmetros, favorito) com RLS por `auth.uid()` e GRANTs.
- Serviços: `useListWorkshops` com `limit` inicial ~12 e paginação por rolagem; projeção de colunas na rota `src/routes/api/workshops.ts`.
- Notificações: pré-aviso próprio em `src/lib/permission-nudge.ts` + chamadas nos fluxos citados.
