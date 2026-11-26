# Menu inferior visível (iOS/Android/Web)

## Problema
O menu inferior usa fundo `bg-background/90`, ou seja, praticamente a mesma cor da página. A separação vinha só da sombra e do desfoque — e em aparelhos Android compactos/antigos as regras de otimização removem `box-shadow` e forçam `background-color: hsl(var(--background))` em todo `nav`, deixando a barra literalmente fundida com o fundo.

## Correção
1. Dar à barra inferior uma superfície própria (surface elevado, translúcido no estilo iOS) em vez de `background/90`, com borda mais definida e sombra de elevação — mesmo visual em web, Android e iOS.
2. Criar uma classe dedicada (ex.: `.vc-tabbar`) em `src/styles.css` com o material iOS: fundo semitransparente do surface, blur/saturate, borda hairline e sombra suave; fallback sólido (surface, não background) quando não há suporte a blur.
3. Isentar a barra das regras de baixo desempenho: nos blocos `html.low-end` / `html.android-compact`, excluir `.vc-tabbar` do reset de `box-shadow` e do `background-color: hsl(var(--background))`, aplicando nela um fundo sólido de surface + borda + sombra leve, garantindo contraste sem custo de GPU.
4. Manter layout, tamanhos, ícones, rótulos e comportamento atuais — só a camada de fundo/contorno muda.

## Arquivos
- `src/styles.css`: nova classe `.vc-tabbar` e ajuste das exceções em low-end/android-compact.
- `src/components/bottom-nav.tsx`: trocar as classes/estilo inline do contêiner pela nova classe.

## Verificação
Conferir a barra em claro e escuro, em 320/360/393/412 px, e simulando `html.android-compact`, garantindo contraste visível contra o conteúdo por trás.
