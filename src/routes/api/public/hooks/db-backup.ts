import { createFileRoute } from '@tanstack/react-router';

// Daily database backup to GitHub. Called by pg_cron.
// Dumps every public table to db-backups/YYYY-MM-DD/<table>.json in the configured repo.

const TABLES_TO_SKIP = new Set<string>([
  // huge/append-only or rebuildable — skip to keep backups small
  'obd_samples',
  'obd_stimulus_samples',
  'push_register_attempts',
  'listing_views',
  'qr_scans',
  'notification_logs',
  'email_send_log',
]);

async function listPublicTables(): Promise<string[]> {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { data, error } = await supabaseAdmin
    .schema('information_schema' as never)
    .from('tables' as never)
    .select('table_name')
    .eq('table_schema', 'public')
    .eq('table_type', 'BASE TABLE');
  if (error || !data) {
    // Fallback: query via RPC
    return [];
  }
  return (data as Array<{ table_name: string }>).map((r) => r.table_name);
}

async function dumpTable(table: string): Promise<unknown[]> {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const pageSize = 1000;
  const rows: unknown[] = [];
  let from = 0;
  // Paginate with .range() until short page.
  // Some tables may not support order by id; use no explicit order.
  while (true) {
    const { data, error } = await supabaseAdmin
      .from(table as never)
      .select('*')
      .range(from, from + pageSize - 1);
    if (error) throw new Error(`[${table}] ${error.message}`);
    if (!data || data.length === 0) break;
    rows.push(...(data as unknown[]));
    if (data.length < pageSize) break;
    from += pageSize;
    if (from > 200_000) break; // safety cap per table
  }
  return rows;
}

async function githubPutFile(params: {
  token: string;
  repo: string;
  path: string;
  contentBase64: string;
  message: string;
  branch?: string;
}): Promise<void> {
  const { token, repo, path, contentBase64, message, branch } = params;
  const url = `https://api.github.com/repos/${repo}/contents/${encodeURI(path)}`;
  // Look up existing SHA (needed if the file already exists that day).
  let sha: string | undefined;
  const head = await fetch(`${url}${branch ? `?ref=${encodeURIComponent(branch)}` : ''}`, {
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'User-Agent': 'volticar-backup',
    },
  });
  if (head.ok) {
    const j = (await head.json()) as { sha?: string };
    sha = j.sha;
  }
  const res = await fetch(url, {
    method: 'PUT',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'volticar-backup',
    },
    body: JSON.stringify({
      message,
      content: contentBase64,
      branch,
      sha,
    }),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`GitHub PUT ${path} failed [${res.status}]: ${body}`);
  }
}

function toBase64(s: string): string {
  // Buffer is available in the worker runtime with nodejs_compat.
  return Buffer.from(s, 'utf-8').toString('base64');
}

export const Route = createFileRoute('/api/public/hooks/db-backup')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { isAuthorizedHook, unauthorizedHookResponse } = await import('@/lib/cron-auth.server');
        if (!(await isAuthorizedHook(request))) return unauthorizedHookResponse();
        const token = process.env.GITHUB_BACKUP_TOKEN;
        const repo = process.env.GITHUB_BACKUP_REPO; // "owner/repo"
        const branch = process.env.GITHUB_BACKUP_BRANCH || 'main';
        if (!token || !repo) {
          return new Response(
            JSON.stringify({ error: 'GITHUB_BACKUP_TOKEN or GITHUB_BACKUP_REPO not configured' }),
            { status: 500, headers: { 'Content-Type': 'application/json' } },
          );
        }

        const today = new Date().toISOString().slice(0, 10);
        const folder = `db-backups/${today}`;

        const tables = await listPublicTables();
        const results: Array<{ table: string; rows: number; ok: boolean; error?: string }> = [];
        const manifest: Record<string, { rows: number; skipped?: boolean }> = {};

        for (const table of tables) {
          if (TABLES_TO_SKIP.has(table)) {
            manifest[table] = { rows: 0, skipped: true };
            results.push({ table, rows: 0, ok: true });
            continue;
          }
          try {
            const rows = await dumpTable(table);
            manifest[table] = { rows: rows.length };
            const json = JSON.stringify(rows);
            await githubPutFile({
              token,
              repo,
              branch,
              path: `${folder}/${table}.json`,
              contentBase64: toBase64(json),
              message: `backup(${today}): ${table} (${rows.length} rows)`,
            });
            results.push({ table, rows: rows.length, ok: true });
          } catch (e) {
            const msg = e instanceof Error ? e.message : String(e);
            results.push({ table, rows: 0, ok: false, error: msg });
          }
        }

        // Write manifest last so it always reflects the run.
        try {
          await githubPutFile({
            token,
            repo,
            branch,
            path: `${folder}/_manifest.json`,
            contentBase64: toBase64(
              JSON.stringify(
                {
                  generated_at: new Date().toISOString(),
                  date: today,
                  tables: manifest,
                  errors: results.filter((r) => !r.ok),
                },
                null,
                2,
              ),
            ),
            message: `backup(${today}): manifest`,
          });
        } catch (e) {
          console.error('manifest write failed', e);
        }

        return Response.json({
          ok: results.every((r) => r.ok),
          date: today,
          tables_total: tables.length,
          tables_backed_up: results.filter((r) => r.ok && !TABLES_TO_SKIP.has(r.table)).length,
          errors: results.filter((r) => !r.ok),
        });
      },
    },
  },
});
