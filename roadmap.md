# Roadmap

## Agora: Tela preta no iPhone com CarPlay (25/11)
- [x] Corrigir arquitetura: manifesto de cenas sem cena do iPhone causa tela preta; agora cena iPhone (Main.storyboard) + cena CarPlay no modelo oficial da Apple, com testes.
- [x] Aplicar opção 1: CarPlay com cena independente e iPhone com AppDelegate + Main.storyboard original; 7 testes Ruby (41 assertions), 6 testes de pipeline e 5 de Android aprovados; YAML/Bash das 25 etapas válidos. Assinatura e abertura reais ainda não comprovadas.
- [x] Esclarecer aviso ITMS-90725: entrega 241 aceita; SDK iOS 27/Xcode 27 obrigatório a partir de abril de 2027, sem relação comprovada com a tela preta.
- [ ] Rodar o Codemagic iOS e confirmar no iPhone que o app abre e no CarPlay que as telas aparecem (depende do ambiente Apple e aparelho do usuário).

## Agora: Numeração Android/iOS (24/11)
- [x] Alterar a numeração dos dois workflows para BUILD_NUMBER + 200 e adicionar testes executando os comandos reais com build 6 → 206.
- [ ] Gerar novos pacotes no Codemagic e confirmar aceitação nas lojas (depende do ambiente e envio do usuário).

## Agora: Correções Codemagic Android/iOS (24/11)
- [x] Corrigir delimitador da geração Java no Android e validar separação dos plugins (teste executa o Bash real).
- [x] Suspender temporariamente CarPlay no iOS, limpar cenas residuais e preservar Push/cenas do telefone (3 testes de regressão e 5 de manifesto Android aprovados; YAML/Bash validados).
- [ ] Gerar AAB/IPA no Codemagic e confirmar abertura do iPhone e presença no Android Auto (depende do ambiente e aparelhos do usuário).

## Agora: Descoberta no Android Auto (23/11)
- [x] Atualizar declaração POI e permissão de mapa, preservando a validação segura dos hosts e o app do celular.
- [x] Injetar após o último sync e adicionar conferência do manifesto de release no Codemagic; testes locais de migração, repetição e dados do carro aprovados.
- [ ] Confirmar presença no carro com a nova versão da Play Store (depende do Codemagic, publicação e veículo do usuário).

## Segurança: 16 alertas selecionados (23/11)
- [x] Fechar leitura direta dos dois caches internos e exigir identidade nas três tabelas técnicas OBD já restritas a contas autenticadas.
- [x] Validar as cinco regras no banco, bloqueio anônimo e consulta de ficha técnica existente; cinco alertas removidos após nova varredura.
- [ ] Definir restrição dos outros 11 catálogos/conteúdos públicos (aguarda confirmação; exigir login altera páginas públicas).

## Agora: Ativação do CarPlay (23/11)
- [x] Injetar delegate, entitlement EV Charging e scene automaticamente no iOS pelo Codemagic, preservando Push e o app no celular.
- [x] Validar injeção repetida (2 testes, 16 assertions) e adicionar verificação do entitlement/scene no IPA final; assinatura real depende do Codemagic.
- [ ] Compilar no Codemagic e testar no simulador CarPlay/veículo (depende do ambiente Apple do usuário).

## Seleção de recargas e veículos (20/11)
- [x] Postos são sugestões: selecionar e confirmar antes de salvar ou iniciar; recalcular com os postos escolhidos.
- [x] Mais de dois veículos: seleção compacta com lista expansível dos demais cadastrados.
- [x] Testes de seleção, confirmação e disposição em celular (390px), tela atual (695px) e desktop (1280px) com sessão autenticada; 68 testes automáticos aprovados.
- [x] Painel acima dos controles fixos; aviso automático de anúncios adiado até o planejador fechar.

## Agora: Avaliações
- [x] Corrigir médias e estrelas das avaliações aprovadas nas oficinas e serviços.
- [x] Avisar o autor por e-mail somente após aprovação do Admin; envio aceito em teste, chegada à caixa de entrada não confirmada.
- [x] Revisar avaliações dos eletropostos com os mesmos critérios; testes de moderação e conferência das médias existentes.

## Agora: Recarga no Rio de Janeiro
- [x] Melhorar título, descrição e conteúdo com informações disponíveis; verificar a página e o acesso ao mapa.

## Agora: Planejador de rota
- [ ] 1. Pré-selecionar veículo padrão e preencher autonomia/capacidade; origem do dado visível
- [ ] 2. Teclado não empurrar a tela dentro do planejador
- [ ] 3. Autocomplete origem/destino (Google Places) + "Minha localização"
- [ ] 4. Migrar geocoding/rotas para o conector Google Maps; erros claros
- [ ] 5. Relatório da viagem reorganizado
- [ ] 7. Testes de ponta a ponta no navegador

## Depois
- [ ] 6. Importação de pontos do Carregados (adiado a pedido do usuário)

## Garagem, oficina, rota e IA (20/11)
- [x] Adaptador OBD2 vira botão com janela de detalhes
- [x] Instagram visível na página da oficina
- [x] "Como você dirige" e botões de bateria no planejador
- [x] Paradas intermediárias na rota (até 5)
- [x] VoltiCar IA da garagem: respostas completas e baseadas no veículo
- [x] Faixa vazia de 72px abaixo do cabeçalho na Garagem removida
- [ ] Ficha do eletroposto estilo PlugShare, filtros rápidos e divisão do arquivo do mapa (próxima rodada)
- [ ] Etapa 2: CarPlay / Android Auto

## Planejador de viagens (20/11)
- [x] Fase 1: sugestões a partir de 2 letras, rolagem até o relatório, escolha de veículo e "Adicionar" com um toque
- [x] Fase 2 (parcial): motor de recarga por curva + etapas com reserva (src/lib/trip-planner), tempo de recarga do relatório já usa a curva
- [x] Fase 3 (parcial): linha do tempo de etapas e "Sugerir recargas"
- [ ] Fase 3: cores de compatibilidade no mapa e cartão "Adicionar à viagem"
- [x] Fase 4: Waze / Apple Maps / Google com aviso de limitação
- [x] Compartilhar resumo no WhatsApp
- [ ] Fase 5: salvar viagem ativa, cartão "Continuar viagem", link compartilhável e WhatsApp
- [ ] Fase 6: testes ponta a ponta
