# Central de Push e aba Cadastros — foco em mobile

## 1. Central de Push (admin) — reorganizar para mobile

Hoje a página é uma lista longa: estatísticas de aparelhos, diagnóstico de registros e só bem lá embaixo o formulário de envio. No celular é preciso rolar tudo para disparar um push.

Mudanças:

- **Envio primeiro.** O compositor (título, mensagem, link, imagem, público-alvo) passa a ser o primeiro bloco da página, imediatamente visível ao abrir a aba.
- **Sub-abas internas** no topo da Central de Push: `Enviar` · `Histórico` · `Modelos` · `Aparelhos` · `Diagnóstico` · `Versão do app`. Cada bloco atual vira uma sub-aba, em vez de tudo empilhado. As sub-abas rolam na horizontal no celular.
- **Barra de ação fixa no rodapé (mobile)**: mostra o público estimado ("X aparelhos") e os botões `Enviar agora` e `Agendar` sempre acessíveis enquanto se escreve a mensagem, sem rolar.
- **Público-alvo compacto**: seletor de público em chips (Todos / Tipo de perfil / Cidade / Usuário), listas de cidades e busca de usuário dentro de um painel recolhível, com contagem sempre visível.
- **Prévia da notificação** em cartão estilo aparelho, logo abaixo dos campos.
- **Tabelas viram cartões no celular** (aparelhos e diagnóstico): cada linha vira um cartão empilhado legível, mantendo tabela no desktop.
- Modelos salvos acessíveis por um botão no topo do compositor (abre lista em modal), sem precisar sair da tela de envio.

Nada da lógica de envio, segmentação ou agendamento muda — apenas apresentação e organização.

## 2. Aba "Cadastros" — visualização completa sem baixar CSV

Hoje a aba só mostra totais, gráfico e um resumo de aparelhos; para ver quem se cadastrou é preciso exportar o CSV (que também precisa ser corrigido no celular, onde o download costuma falhar).

Mudanças:

- **Sub-abas por entidade**: `Usuários` · `Veículos` · `Oficinas/Serviços` · `Eletropostos`, cada uma com a lista real dos cadastros do período.
- **Lista navegável na tela**: busca por nome/e-mail/cidade, ordenação por data, paginação (25 por página) e contagem total.
- **Detalhes por registro**: usuário (nome, e-mail, telefone, data, nº de veículos, cidade quando houver, plataforma do app); veículo (marca, modelo, ano, km, dono); oficina (nome, cidade/UF, tipo, status de assinatura, contato); eletroposto (nome, cidade/UF, data, autor).
- **Cartão de detalhe**: tocar num item abre um painel com todos os campos e atalho para o perfil/anúncio correspondente.
- **Cartões em vez de tabela no celular**, tabela no desktop.
- **Exportação corrigida**: o CSV continua disponível, mas com fallback para celular (abre em nova aba/compartilhamento quando o download direto é bloqueado) — a exportação deixa de ser o único caminho.
- Gráfico e totais permanecem no topo, mais compactos no celular.

## Detalhes técnicos

- `src/components/admin/PushCenterTab.tsx`: introduzir `Tabs` internas (shadcn), extrair os blocos atuais em subcomponentes (`PushComposer`, `PushHistory`, `PushTemplates`, `PushDevices`, `PushDiagnostics`), barra de ação `sticky bottom-0` com `env(safe-area-inset-bottom)`. Nenhuma mudança nas server functions de `src/lib/push-campaigns.functions.ts`.
- `src/lib/admin-signups.functions.ts`: nova server function `listSignups({ entity, days, q, page })` com paginação e campos ampliados (join de contagem de veículos para usuários, cidade/UF, status). Mantém `assertAdmin` e `supabaseAdmin`.
- `src/components/admin/SignupsTab.tsx`: sub-abas por entidade, busca, paginação, componente de linha responsivo (tabela ≥ md, cartões < md) e painel de detalhe em `Sheet`/`Dialog`.
- Exportação: manter `exportSignups`, ajustar o helper de download com fallback para `URL.createObjectURL` + abertura em nova aba quando `a.click()` não gera arquivo (WebView iOS/Android).
- Sem alterações de banco de dados.
