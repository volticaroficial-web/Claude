# Ajustes Garagem, Oficina, Rota/Eletropostos e VoltiCar IA

## 1. "Não tem o adaptador?" vira botão dentro do card OBD2
- Hoje o bloco grande aparece solto na Garagem (abaixo do card "VoltiCar OBD2").
- Remover o bloco da Garagem e colocar, dentro do card VoltiCar OBD2, um botão discreto "Comprar adaptador recomendado".
- Ao tocar, abre uma janela (no celular, sobe de baixo) com o mesmo aviso sobre ELM327 clonado, o botão do link de parceria e a nota de comissão. Nada do texto de segurança é perdido.
- O mesmo vale para as outras telas do OBD que mostram esse bloco aberto.

## 2. Instagram da oficina não aparece
- Confirmado: o Instagram é salvo e enviado, mas a página da oficina só mostra WhatsApp e site.
- Adicionar o Instagram nos contatos da página (aceita "@perfil", "perfil" ou link completo, sempre abrindo o perfil correto em nova aba). Só aparece se a oficina tiver preenchido.

## 3. "Como você dirige" no planejador de rota
- Nova linha de botões: Econômico (80 km/h), Normal (100), Rápido (120), Muito rápido (130).
- Cada estilo ajusta o consumo: quanto mais rápido, menor a autonomia. Abaixo aparece a conta usada: "≈ X km por kWh · autonomia segura de Y km · margem de 10%".
- Base do cálculo: autonomia e capacidade informadas pelo usuário (ou do veículo da garagem). Fatores de ajuste por velocidade documentados e mostrados como estimativa, nunca como dado do fabricante.
- Também trocar os controles deslizantes de "Carga na saída" e "Carga na chegada" por botões rápidos (20/40/60/80/100% e 10/15/20/30/50%), mais fáceis no celular e no carro, mantendo ajuste fino.

## 4. Paradas no meio da viagem
- Lista "Destinos": Origem, paradas e Chegada, com "+ Adicionar parada" (até 5), remover (X) e reordenar arrastando.
- A rota passa por todas as paradas; as recargas sugeridas são calculadas sobre o trajeto completo, considerando a bateria em cada trecho.
- "Abrir no Google Maps" leva todas as paradas e eletropostos na ordem certa.

## 5. Revisão da área de Eletropostos (referência: PlugShare, ABRP)
Análise: a página não precisa ser recriada do zero. A base (mapa, lista, filtros, cálculo de rota por estradas reais, avaliações moderadas) está correta; o problema é organização e facilidade de uso. Proposta:
- Planejador em etapas claras: 1) Destinos  2) Bateria e estilo de direção  3) Comparar resultado.
- Resultado no estilo ABRP: distância, tempo dirigindo + tempo carregando, chegada em cada parada com % de bateria, custo de energia e pedágio.
- Ficha do eletroposto no estilo PlugShare: conectores e potência, endereço, avaliações aprovadas, "Como chegar", e estados explícitos quando a informação não existe ("Potência não informada") — nunca valores inventados.
- Filtros rápidos por tipo de conector e potência mínima no topo.
- Botões grandes e área de toque adequada, pensando no uso futuro no carro.
- Organizar o arquivo atual (2.600 linhas) em partes menores, sem mudar o que já funciona.

## 6. VoltiCar IA da Garagem não está respondendo
- Diagnóstico ainda não confirmado. Primeiro passo: reproduzir com um veículo cadastrado e ver o erro real. Suspeita principal: o modelo de IA configurado no servidor pode não ser aceito.
- Corrigir a causa e garantir que a IA use os dados reais do veículo: marca, modelo, versão e ano cadastrados, especificações do catálogo da VoltiCar, manual (quando houver), quilometragem, histórico de serviços e recalls.
- Regra mantida: se a informação não existe na base, a IA diz que não tem o dado e orienta consultar o manual; nunca inventa números.
- Mensagem de erro clara se o serviço de IA estiver fora do ar.

## 7. Testes antes de finalizar
- Celular (390px, Android e iPhone), tablet e desktop (1280px), logado com um usuário de teste e veículo cadastrado.
- Garagem: botão do adaptador abre e fecha, link correto.
- Oficina com Instagram: aparece e abre o perfil certo; sem Instagram: não aparece.
- Rota: trocar estilo de direção muda a autonomia; adicionar, remover e reordenar paradas; rota calculada passa por todas; Google Maps abre com as paradas.
- IA: pergunta sobre o veículo cadastrado responde com dados dele.
- Sem rolagem lateral no celular; sem erros no console.
- Limitação: o mapa do Google pode não carregar dentro do ambiente de testes; essa parte será conferida pelo código e precisa de validação sua no app publicado.

## Etapa 2 (não entra agora): CarPlay e Android Auto
- Tudo da área de eletropostos será feito com botões grandes, poucas etapas e busca separada da tela, para facilitar a adaptação.
- Observação importante: CarPlay e Android Auto exigem aplicativo nativo e aprovação da Apple/Google para a categoria "recarga de veículos elétricos"; vamos estudar isso na etapa 2.

## Detalhes técnicos
- Componentes: `obd-buy-adapter.tsx` vira gatilho + Dialog/Drawer; `garage-obd-promo.tsx` e `obd-pro-mobile.tsx` passam a usar o gatilho.
- `workshop-profile.tsx`: link de Instagram normalizado (`instagram.com/<handle>`).
- `mapa-recarga.tsx`: estado `drivingStyle` com fator de consumo por velocidade aplicado ao alcance útil; `waypoints[]` enviados ao cálculo de rota no servidor (OSRM aceita pontos intermediários); planejador de paradas roda por trechos. Extrair planejador, ficha e filtros em arquivos próprios.
- Teste unitário: fatores de estilo e alcance útil, ordem das paradas.
- IA: `api/garage.vehicles.$id.chat.ts` — validar o modelo do gateway (usar um modelo suportado), checar logs, injetar specs do catálogo `vehicle_versions` + recalls.
