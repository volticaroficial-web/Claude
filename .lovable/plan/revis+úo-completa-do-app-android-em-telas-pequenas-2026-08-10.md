# Revisão completa do app Android em telas pequenas

## Objetivo
Garantir que o app Android funcione de forma estável e legível em aparelhos compactos e antigos, sem prejudicar aparelhos maiores, com foco em conteúdo cortado, ícones borrados/pequenos e mapa de recarga.

## Diagnóstico confirmado
- Em larguras de 360–393 px, uma regra global em `src/styles.css` altera a escala base de espaçamento. Isso reduz não apenas margens, mas também dimensões derivadas de ícones e controles em todo o app.
- A página de recarga mantém ações em uma única faixa horizontal maior que a viewport; na simulação, botões chegam além da borda direita e parecem cortados.
- O mapa usa altura calculada com `100dvh` e desconto fixo, enquanto o layout também adiciona safe area e navegação inferior. Essa combinação deixa dimensões inconsistentes entre WebViews e pode ocultar partes do mapa.
- O ícone especial da Garagem é um bitmap exibido em apenas 22 px e ainda recebe filtros de brilho/sombra, o que piora a nitidez em densidades e GPUs diferentes.
- A Home gera HTML inválido com link dentro de link no banner de apoio, causando falha de hidratação. Também há uma diferença de renderização por horário no cabeçalho. Em WebViews com menos memória, a reconstrução da árvore aumenta o risco de travamento.
- A simulação em 360 × 800 e 393 × 851 confirmou os excessos horizontais e os erros de hidratação; a largura total do documento permanece contida, portanto hoje parte do conteúdo excedente é simplesmente recortada.

## Implementação
1. **Base responsiva Android**
   - Remover a alteração global de escala em telas abaixo de 400 px.
   - Substituí-la por ajustes locais e previsíveis nos componentes que realmente precisam compactar.
   - Preservar tamanhos mínimos de toque, texto e ícones; impedir quebra no meio de palavras e overflow acidental.
   - Manter o modo de baixo desempenho, mas sem degradar legibilidade ou dimensões.

2. **Cabeçalhos e navegação inferior**
   - Tornar cabeçalhos uma grade resiliente, com `min-w-0` apenas no texto e dimensões fixas para menu/ações.
   - Ajustar a navegação inferior para distribuir seis opções sem reduzir ou borrar ícones; trocar o bitmap crítico por uma apresentação nítida adequada à densidade do aparelho.
   - Validar safe areas e barras do sistema no Android sem alterar o comportamento já aprovado no iOS.

3. **Mapa de recarga**
   - Fazer o contêiner usar a altura visual disponível real, considerando cabeçalho, safe area e navegação inferior sem descontos fixos conflitantes.
   - Manter a pesquisa visível e reorganizar ações rápidas para que nenhuma pareça cortada; se houver rolagem horizontal, incluir posicionamento inicial e indicação visual coerentes.
   - Garantir que o Google Maps receba um resize após mudança de viewport/visibilidade e que centro, controles e marcadores permaneçam dentro da área útil.
   - Ajustar o mini mapa da Home para telas estreitas e reduzir o custo visual em aparelhos de baixo desempenho sem perder informação real.

4. **Estabilidade da renderização**
   - Corrigir o link aninhado do banner de apoio.
   - Tornar saudação/horário consistente entre servidor e cliente para eliminar a falha de hidratação atual.
   - Corrigir a propriedade React inválida de preload (`fetchPriority`).
   - Revisar somente os erros de console relacionados a renderização e layout desta experiência Android.

## Testes antes da conclusão
- Executar testes visuais e de interação em: 320 × 568, 360 × 800, 393 × 851 (perfil semelhante ao Redmi Note 10), 412 × 915 e desktop.
- Verificar Home, mapa de recarga, menu lateral, cabeçalhos, cards, navegação inferior, filtros, lista de postos, rota e localização.
- Medir elementos que ultrapassem a viewport, textos cortados, áreas de toque e sobreposição com as barras do sistema.
- Comparar capturas antes/depois e validar que mapa e ícones estejam nítidos e completos.
- Conferir console sem falha de hidratação/HTML inválido e executar os testes seletivos do projeto.

## Critério de aceite
Nenhum conteúdo essencial ou controle cortado nas larguras testadas; ícones legíveis e nítidos; mapa ocupando toda a área útil; navegação funcional; sem regressão em telas maiores nem alteração no app iOS.
