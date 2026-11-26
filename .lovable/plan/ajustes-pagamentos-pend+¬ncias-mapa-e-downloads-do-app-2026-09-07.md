# Ajustes: pagamentos, pendências, mapa e downloads do app

## 1. Aviso de pagamento — texto certo para cada pessoa

Hoje, quando o pagamento é aprovado, o dono da oficina recebe "💰 Pagamento confirmado — Você recebeu R$ X". Está invertido: quem recebeu foi a VoltiCar.

O que muda:
- Para quem pagou: "Pagamento aprovado — Seu cadastro **{nome}** foi enviado para revisão da nossa equipe. Você recebe um aviso assim que for publicado." Só dispara depois da confirmação real do pagamento.
- Para o administrador: "Novo pagamento recebido — R$ X de {nome} ({tipo}). Aguardando aprovação." com link direto para a nova área de pendências.
- Vale para qualquer pagamento do projeto (oficina, serviço, plano, consulta de placa, loja): a regra passa a olhar o tipo do pagamento e escolher o texto, em vez de assumir "oficina".
- O mesmo texto vale para o e-mail correspondente.

## 2. Área de Pendências no painel do administrador

Nova aba **Pendências** (primeira da lista, antes de Dashboard), com contador vermelho no título sempre que houver algo parado.

Conteúdo:
- **Pago e aguardando aprovação** (destaque vermelho): cadastros com pagamento aprovado e ainda não publicados, com tempo de espera ("há 2 dias"), valor pago e botões Aprovar / Ver detalhes / Rejeitar.
- **Cadastros gratuitos aguardando revisão** (destaque amarelo).
- **Pagamento pendente** (cinza): cadastrou mas não pagou.
- Também aparece um selo vermelho com o número de pendências no cabeçalho do painel, visível em qualquer aba.

Aprovar/rejeitar reaproveita as ações que já existem na aba Oficinas.

## 3. Desktop — mapa recolhido na página Serviços

No computador o mapa deixa de ocupar metade da tela. A lista passa a usar a largura toda e, no topo, fica o mesmo seletor **Lista | Mapa** que já existe no celular. Ao escolher Mapa, ele abre em tela cheia; a escolha continua guardada no endereço da página (`viewMode=map`), então o link compartilhado abre do mesmo jeito.

## 4. Celular — voltar do mapa para a lista

Sobre o mapa passa a existir um botão flutuante fixo **"Ver lista"** (junto dos botões de filtro que já estão lá), para alternar a qualquer momento.

## 5. Saber quando alguém baixa o app

Resposta curta: sim, dá para acompanhar — com duas fontes que se completam.

**Números oficiais das lojas (confiáveis, mas não em tempo real):**
- Android: o Google Play Console mostra downloads, desinstalações, país e aparelho.
- iPhone: o App Store Connect mostra downloads e primeiras aberturas.
Esses são os números corretos de "download", só que ficam fora do seu painel e atualizam com atraso de algumas horas a um dia.

**Dentro do seu painel (tempo real):** o app já registra dispositivos ao pedir permissão de notificação. Podemos gravar também um evento de **primeira abertura** por aparelho (plataforma, versão do app, data) numa tabela nova e mostrar no painel: instalações por dia, Android x iPhone, versão do app em uso e quantos usuários fizeram login depois de instalar.

Diferença importante: isso mede **primeira abertura do app**, não o clique em "instalar" na loja. Na prática, quase todo mundo que baixa abre — a diferença costuma ser pequena, e essa medição é a mais útil, porque liga a instalação ao usuário e ao uso real.

Sugestão: implementar a medição interna agora (é o que dá controle diário no seu painel) e usar Play Console/App Store Connect como número oficial de referência. Se preferir, dá para trazer os números das lojas para dentro do painel depois, mas isso exige credenciais de acesso das duas lojas — fica para uma etapa seguinte.

## Detalhes técnicos

- Migração: reescrever `notify_payment_approved()` — mensagem correta ao pagador (mencionando revisão) + inserção de notificação para todos os `user_roles` com papel `admin`; tratar `payments` sem `workshop_id` (loja, doação, relatório) escolhendo o texto pelo tipo. Ajustar rótulos em `notification-email-dispatch.server.ts`.
- Nova aba em `src/page-components/admin.tsx`: `{ value: "pending", label: "Pendências", icon: AlertTriangle, perm: "workshops" }` como primeira entrada, com badge vermelho vindo de uma contagem agregada (oficinas com `subscription_status = 'active'` e `admin_approved = false`, mais `pending`). Componente `PendingTab` reaproveitando as mutations da `WorkshopsTab`.
- `src/page-components/market.tsx`: remover `md:flex-1`/`md:block` fixos do painel do mapa (linha ~635) e a largura fixa da coluna esquerda (~209); passar a alternar por `viewMode` também no desktop, mantendo `mapVisibilityVersion` para o redraw do Leaflet. Botão "Ver lista" no grupo flutuante sobre o mapa (~644).
- Item 5: tabela `app_installs` (device_id, plataforma, versão do app, modelo, first_open_at, auth_user_id opcional) + server fn chamada uma vez por dispositivo no boot nativo (guardando o marcador em Preferences do Capacitor) e um cartão no Dashboard do admin.
