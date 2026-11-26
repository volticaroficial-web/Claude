import { createClient } from '@supabase/supabase-js';
const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
const { data, error } = await sb.auth.admin.listUsers({ page: 1, perPage: 200 });
const u = data?.users?.find(u => u.email === 'contato@volticar.com.br');
console.log(JSON.stringify({ found: !!u, id: u?.id, confirmed: u?.email_confirmed_at }, null, 2));
