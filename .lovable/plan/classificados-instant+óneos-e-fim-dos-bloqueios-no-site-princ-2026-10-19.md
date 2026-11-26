# Classificados instantâneos e fim dos bloqueios no site principal

## O que os testes mostraram
- Primeira abertura dos Classificados: **29 segundos** (preview e hub.volticar.com.br). Segunda abertura: 0,02 s, só porque ficou guardada na memória daquele servidor.
- O próprio site volticar.com.br entrega a lista de veículos em **~2 segundos**. A lentidão não é a lista.
- A demora vem da busca do WhatsApp de cada anunciante: para cada vendedor o hub faz um acesso **com login** ao site principal (até 2 tentativas, uma por conexão WordPress). Com dezenas de vendedores, são dezenas de logins por abertura.
- Vários desses acessos voltam com erro (página de bloqueio). É isso que o Solid Security interpreta como "várias tentativas de login" e gera os e-mails de bloqueio.
- A memória onde guardamos o resultado se perde a cada novo servidor, então o ciclo se repete com frequência.

## O que vamos fazer
1. **Guardar os WhatsApp dos anunciantes no banco da Hub** (uma tabela simples: vendedor, telefone, data). A página nunca mais consulta o site principal com login ao abrir.
2. **Atualizar esses telefones em segundo plano**, de forma espaçada (a sincronização periódica que já existe), usando apenas **uma** conexão WordPress, com pausa entre pedidos e parada imediata ao primeiro erro de bloqueio — sem rajadas de login.
3. **Guardar também a lista de veículos no banco** (já existe a tabela de anúncios sincronizados). A página abre lendo do banco da Hub (instantâneo) e uma atualização silenciosa traz anúncios novos em seguida.
4. **Abrir a página já com os veículos**: carregar no servidor antes de exibir, mantendo a cópia no aparelho para reaberturas.
5. **Conferir as conexões WordPress**: testar cada uma de forma inofensiva; se uma estiver com senha inválida (gerando falhas de login), desligá-la do uso e avisar você para reconectar.
6. **Testes**: medir a abertura no computador e no celular (meta: menos de 1 s), confirmar que o WhatsApp continua aparecendo nos anúncios e que nenhuma tentativa com erro é feita ao site principal durante a navegação.

## Para você fazer depois
- No Solid Security, liberar o usuário da conexão (ou o acesso via Senha de Aplicativo) caso esteja na lista de bloqueados.

## Detalhes técnicos
- Nova tabela `vehica_seller_phones (wp_user_id pk, phone, fetched_at, last_error)` com RLS (leitura só servidor).
- `enrichWhatsapp` passa a ler essa tabela; remove chamadas WC por requisição em `/api/classificados` e `/api/classificados/$id`.
- Refresh de telefones dentro de `sync.volticar-emails.ts`: só vendedores sem telefone ou com dado > 7 dias, sequencial com intervalo, circuit breaker em 401/403/500.
- `/api/classificados` lê de `external_listings` (publish) e dispara atualização do Vehica em segundo plano; formato de resposta mantido.
- Detalhe do anúncio também lê do banco, sem baixar a lista inteira.
