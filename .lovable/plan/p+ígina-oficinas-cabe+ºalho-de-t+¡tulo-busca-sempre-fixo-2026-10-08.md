# Página Oficinas: cabeçalho de título + busca sempre fixo

## O que está acontecendo hoje

Medi a página `/oficinas` em várias larguras rolando a página. O bloco que vai do título
**"Serviços de Carro Elétrico e Híbrido"** até o campo de cidade está marcado para grudar
no topo, mas a distância usada (56 px) não bate com a barra que existe acima dele em cada
tamanho de tela:

| Tela | Barra acima do bloco | Onde o bloco gruda | Resultado |
|---|---|---|---|
| Computador (1024 px ou mais) | "Início" + ações — **sai rolando junto** (não é fixa) | 56 px | sobra uma faixa de ~20–76 px onde os cards aparecem por cima/atrás do bloco; parece que o cabeçalho rola junto |
| Tablet (768–1023 px) | barra mobile fixa de ~51 px | 56 px | fresta de 5 px com conteúdo passando por cima |
| Painel estreito / celular (abaixo de 768 px) | barra mobile fixa de ~51 px | 0 px | o bloco sobe e fica **escondido atrás** da barra do VoltiCar |

Ou seja: em nenhuma largura o bloco fica realmente parado logo abaixo da barra do site.

## O que vou fazer

**1. Uma única régua para "logo abaixo da barra superior".**
A barra que fica fixa no topo (menu + logo + ações) passa a publicar a própria altura em uma
variável (`--vc-topbar-h`), medida de verdade no navegador e atualizada quando a janela muda
de tamanho. No computador, onde essa barra não é fixa e sai rolando, a régua vale 0 — o bloco
gruda no topo absoluto, sem faixa vazia nem conteúdo por cima.

**2. O bloco da página Oficinas usa essa régua.**
Troco o valor fixo de 56 px por `calc(safe-area + régua)`, assim ele gruda exatamente encostado
embaixo da barra do VoltiCar em qualquer largura, inclusive dentro do app (respeitando a área
do relógio/bateria). Deixo o fundo do bloco fechado (sem transparência), para nenhum card
aparecer por trás dele enquanto rola.

**3. Mesmo ajuste na página Classificados.**
A barra de filtros de `/classificados` usa hoje exatamente o mesmo valor fixo de 56 px e tem o
mesmo defeito (fresta no tablet, escondida atrás da barra no celular). Aplico a mesma régua lá,
para as duas páginas ficarem iguais.

**4. Conferir do jeito que o usuário vê.**
Rolagem real no navegador em 695, 768, 1024, 1280 e 1440 px de largura, em várias posições de
rolagem, com captura de tela de cada caso, conferindo que:
- o bloco fica parado e encostado embaixo da barra do VoltiCar (nada passa por cima dele);
- o campo de cidade, os botões "Lista"/"Mapa" e as etiquetas continuam clicáveis;
- a alternância Lista ↔ Mapa e o mapa recolhido no desktop seguem funcionando;
- nada mudou no mobile além do bloco ter ficado visível.

## O que **não** muda

- A barra "Início" do computador continua saindo rolando (decisão intencional: assim o bloco
  de busca ocupa o topo e não come ~250 px da tela). Se você preferir que ela também fique
  fixa, é um ajuste de uma linha — me avise.
- Nada muda em preços, filtros, busca, mapa, anúncios ou notificações.
- Ao chegar no rodapé da página, o bloco pode subir alguns pixels nos últimos ~150 px de
  rolagem (comportamento normal de listas longas). Só vou mexer nisso se aparecer na checagem.

## Detalhes técnicos

- `src/components/hub/hub-page-header.tsx`: efeito que mede a altura da barra fixa visível
  (`ResizeObserver` + `resize`) e grava `--vc-topbar-h` em `documentElement`; quando a barra
  está oculta (desktop) a régua fica 0.
- `src/styles.css` (Tailwind v4): `@utility stick-below-bar { position: sticky; top:
  calc(env(safe-area-inset-top, 0px) + var(--vc-topbar-h, 0px)); }` no nível do arquivo.
- `src/page-components/market.tsx` (linha 226): `sticky top-0 md:top-14` → `stick-below-bar`,
  com fundo sólido (`bg-background`) mantendo `z-20`.
- `src/page-components/classificados.tsx` (linha 682): `sticky safe-sticky-top md:top-14` →
  `stick-below-bar`.
- Checagem com Playwright (scripts em `/tmp/browser/`), typecheck e build.
