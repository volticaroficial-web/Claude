# Setas para rolar os cards na página Oficinas (desktop)

## Problema
Cada categoria da vitrine (Oficinas, Eletricistas, etc.) mostra os cards numa fileira horizontal com a barra de rolagem escondida. No computador, sem tela de toque, não há como chegar aos cards das pontas.

## O que muda
- Setas redondas "anterior" e "próxima" nas laterais de cada fileira, só no computador (no celular segue o deslizar com o dedo).
- Cada clique avança cerca de uma "página" de cards, com rolagem suave.
- A seta some (ou fica apagada) quando já está no início ou no fim; se todos os cards cabem na tela, nenhuma seta aparece.
- Leve degradê nas bordas indicando que há mais cards.
- Rolagem com Shift + roda do mouse e trackpad continua funcionando.

## Detalhes técnicos
- Novo componente `src/components/market/scroll-row.tsx`: envolve a div `overflow-x-auto snap-x scrollbar-hide`, usa ref + `scrollBy({ left: ±clientWidth*0.9, behavior: "smooth" })`, observa `scroll` e `ResizeObserver` para atualizar `canPrev/canNext`. Botões `hidden md:flex`, `aria-label` "Ver anteriores"/"Ver próximos", ícones ChevronLeft/ChevronRight, cores por tokens do tema.
- Em `src/page-components/market.tsx` (linha ~591), trocar a div da fileira por `<ScrollRow>` mantendo os mesmos filhos.
- Verificar com Playwright em 1280px: setas aparecem, clicar leva até o card "Anuncie aqui" no fim; em 390px as setas não aparecem.
