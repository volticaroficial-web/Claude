# Menu inferior em vidro (Apple-like) + cabeçalho único no tablet

## 1. Menu inferior — só aparência

Alteração restrita a `.vc-tabbar` em `src/styles.css` e às classes de estado dos itens em `src/components/bottom-nav.tsx`. Nada de estrutura, itens, ícones, textos, tamanhos, rotas ou lógica.

Superfície de vidro:
- fundo semitransparente em camadas (surface translúcido + leve gradiente de topo para dar profundidade), sem neon nem cor forte;
- `backdrop-filter: blur(...) saturate(...)` calibrado para deixar o conteúdo passar de forma bem sutil;
- borda hairline dupla (borda externa sutil + linha interna clara via `inset` no box-shadow) para o efeito de "vidro esculpido";
- sombra suave de elevação, discreta.

Estados dos itens (sem mudar tamanho/posição de ícone e texto):
- ativo: pílula translúcida discreta atrás do ícone em vez do gradiente sólido atual, com contraste maior no ícone/rótulo;
- inativo: opacidade levemente menor, mantendo legibilidade;
- microinteração: transição curta de opacidade/escala já existente, mantida.

Compatibilidade e performance:
- fallback sólido quando não há suporte a `backdrop-filter`;
- `html.low-end` e `html.android-compact` continuam recebendo fundo sólido sem blur nem sombra pesada (regra já existente, apenas atualizada para o novo visual);
- nenhum efeito animado contínuo.

Altura, largura, padding, safe-area, quantidade e ordem dos itens permanecem idênticos.

## 2. Cabeçalho duplicado no tablet

Em telas de 768px a 1023px (tablet), nas páginas do hub aparecem dois cabeçalhos ao mesmo tempo:
- o header do `Layout` (`hidden md:block lg:hidden`);
- o header mobile do hub em `hub-page-header.tsx` / `hub-mobile-header.tsx` (`lg:hidden`).

Correção: nas páginas do hub o header do `Layout` deixa de ser exibido na faixa md, ficando apenas o cabeçalho do hub até 1024px, onde entra o topbar desktop. Um único cabeçalho em qualquer largura.

## Arquivos
- `src/styles.css` — `.vc-tabbar` e exceções low-end/android-compact.
- `src/components/bottom-nav.tsx` — apenas classes visuais dos estados ativo/inativo.
- `src/components/layout.tsx` — condição de exibição do header em modo dashboard.

## Verificação
Comparar o menu antes/depois em 320/360/393/430/768px, claro e escuro, confirmando estrutura, posição, altura, itens, ícones, textos e navegação idênticos; e conferir cabeçalho único em 768–1023px.
