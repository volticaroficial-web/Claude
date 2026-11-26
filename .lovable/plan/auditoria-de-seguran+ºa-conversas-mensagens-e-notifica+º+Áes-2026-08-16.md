# Auditoria de segurança — conversas, mensagens e notificações

## Diagnóstico (o que encontrei, com evidência)

### 1. Vazamento real de conversas entre compradores (crítico)
`src/routes/api/listing-messages.ts` (GET) monta a caixa de entrada assim:
busca as mensagens que **eu** enviei, pega os anúncios envolvidos e depois busca
**todas as mensagens daqueles anúncios enviadas por qualquer outra pessoa**
(`.in("listing_id", meus)` + `.neq("sender_id", eu)`).

Consequência: se Daiane e Romário mandaram mensagem para o mesmo anúncio,
Romário vê as mensagens da Daiane. Não é cache do aparelho — o servidor
entrega mesmo. O mesmo trecho ainda marca essas mensagens como lidas.

Causa raiz: **não existe conversa no banco**. A tabela `listing_messages` tem
apenas `listing_id` e `sender_id`; não há `conversation_id` nem destinatário.
Uma resposta do vendedor não sabe para qual comprador é, então o código
"adivinha" pelo anúncio.

### 2. Autorização vive no JavaScript, não no banco
A rota usa `supabaseAdmin` (ignora RLS) e decide o acesso em JS.
As políticas de `listing_messages` existem (remetente/vendedor), mas nunca são
exercidas nesse caminho — e também não cobrem "participante da conversa".

### 3. Push preso ao aparelho, não à conta
`push_subscriptions` guarda `user_id` + `device_id` + token. No login, o app
só apaga tokens antigos **do mesmo usuário** naquele aparelho
(`src/lib/push-registration.functions.ts`). No logout **nada é feito**
(`logout()` em `src/hooks/use-auth.tsx` só faz `signOut()` + `setUser(null)`).

Consequência: o aparelho fica com uma linha ativa da conta antiga; quando
alguém manda mensagem para o usuário anterior, o push cai no aparelho de quem
está logado agora. Também não há `is_active` / `logout_at`, e há linhas antigas
com `device_id` nulo (tokens órfãos que nunca expiram).

### 4. Logout não limpa contexto local
Sem `queryClient.clear()`, sem cancelar queries, sem desregistrar push, sem
limpar chaves locais por usuário. A tela de mensagens mantém `msgs` em estado
até desmontar.

### 5. Realtime aberto demais
`mensagens.tsx` assina `postgres_changes` na tabela inteira e lê
`payload.new.recipient_id` — coluna que não existe.

## O que vou fazer

### Banco (migrações, sem apagar dados)
1. `listing_messages` ganha `conversation_id uuid`, `buyer_id int`,
   `recipient_id int`, `sender_auth_id uuid`. Backfill: cada par
   (anúncio + comprador) vira uma conversa; respostas do vendedor são ligadas à
   conversa do comprador correspondente (hoje, a mais antiga do anúncio, que é
   exatamente o comportamento atual — nenhum histórico se perde).
2. Índice único por (`listing_id`, `buyer_id`) e índices de leitura.
3. Função `is_conversation_participant(conversation_id)` (security definer) e
   novas políticas RLS de SELECT/INSERT/UPDATE baseadas em participação —
   conhecer o `conversation_id` não dá acesso.
4. `push_subscriptions`: colunas `is_active`, `logout_at`, `last_seen_at`;
   índice único por `device_id` ativo; limpeza dos tokens órfãos
   (`device_id` nulo) desativados, sem apagar histórico.

### Backend
5. GET/POST de `/api/listing-messages` reescritos por conversa: quem lê recebe
   só as conversas em que participa; o remetente é sempre derivado do token
   (nunca do corpo da requisição); resposta do vendedor exige participação.
6. Trigger de notificação passa a usar `recipient_id` da conversa em vez de
   inferir o destinatário pelo anúncio.
7. Envio de push passa a resolver: destinatário → tokens **ativos** daquele
   `user_id` → envia; token inválido (410/NotRegistered) é desativado.
8. Novas server functions: `registerDeviceForUser` (assume o aparelho para a
   conta atual, desativando vínculos de outras contas naquele `device_id`) e
   `releaseDeviceOnLogout`.

### Frontend
9. `logout()`: cancelar queries → `queryClient.clear()` → liberar dispositivo →
   `signOut()` → limpar chaves locais por usuário → navegar.
10. Login: registrar o dispositivo para a conta atual antes de aceitar push.
11. `mensagens.tsx`: agrupar por conversa, filtro de realtime por conversa e
    reset de estado quando o `authUserId` muda.

### Testes
12. Suite automatizada (A–L do pedido) rodando contra o banco com contas de
    teste: acesso cruzado por `conversation_id`, troca de conta no mesmo
    aparelho, histórico preservado, token inválido, isolamento de push.

## Riscos
- Backfill de conversas em anúncios com múltiplos compradores: a atribuição das
  respostas do vendedor segue a regra atual (comprador mais antigo). Nenhuma
  mensagem é apagada ou movida entre contas.
- Ao ativar RLS por participação, qualquer tela que lesse mensagens por outro
  caminho passa a depender da nova rota — vou revisar todos os pontos de leitura.
