// Server-only: layout profissional padrão dos e-mails VoltiCar.
// Header escuro com logo, corpo claro, CTA verde e rodapé institucional.

export const HUB_URL = "https://hub.volticar.com.br";
export const LOGO_URL = `${HUB_URL}/__l5e/assets-v1/59159f4b-4595-4fd5-bf5b-497ceaa01046/volticar-logo.png`;

export function brandedEmail(opts: {
  heading: string;
  greeting?: string;
  intro?: string;
  /** Linhas de detalhes (rótulo → valor) exibidas em tabela */
  rows?: Record<string, string | number | null | undefined>;
  /** HTML extra livre (listas, parágrafos) — já sanitizado pelo chamador */
  contentHtml?: string;
  cta?: { label: string; url: string };
  footerNote?: string;
}): string {
  const rowsHtml = Object.entries(opts.rows || {})
    .filter(([, v]) => v !== undefined && v !== null && String(v).trim().length > 0)
    .map(
      ([k, v]) =>
        `<tr>
          <td style="padding:10px 16px;color:#64748B;font-size:13px;border-bottom:1px solid #E2E8F0;white-space:nowrap">${k}</td>
          <td style="padding:10px 16px;color:#0F1621;font-size:14px;font-weight:600;border-bottom:1px solid #E2E8F0">${String(v)}</td>
        </tr>`,
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background-color:#F1F5F9;font-family:'Segoe UI',Arial,Helvetica,sans-serif">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F1F5F9;padding:24px 0">
    <tr><td align="center">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#FFFFFF;border-radius:16px;overflow:hidden;box-shadow:0 2px 8px rgba(15,22,33,0.08)">
        <!-- Header -->
        <tr>
          <td style="background-color:#FFFFFF;padding:24px 32px 16px" align="center">
            <img src="${LOGO_URL}" alt="VoltiCar" height="72" style="height:72px;display:block;border:0;margin:0 auto" />
          </td>
        </tr>
        <!-- Faixa verde -->
        <tr><td style="height:4px;background-color:#00E668;font-size:0;line-height:0">&nbsp;</td></tr>
        <!-- Corpo -->
        <tr>
          <td style="padding:32px">
            <h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;color:#0F1621;letter-spacing:-0.02em">${opts.heading}</h1>
            ${opts.greeting ? `<p style="margin:0 0 8px;font-size:15px;color:#0F1621;font-weight:600">${opts.greeting}</p>` : ""}
            ${opts.intro ? `<p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#334155">${opts.intro}</p>` : ""}
            ${rowsHtml ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;background:#F8FAFC;border-radius:10px;overflow:hidden;margin:0 0 20px;border:1px solid #E2E8F0">${rowsHtml}</table>` : ""}
            ${opts.contentHtml || ""}
            ${
              opts.cta
                ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0 8px"><tr><td style="border-radius:10px;background-color:#00A94F">
                     <a href="${opts.cta.url}" style="display:inline-block;padding:14px 32px;font-size:15px;font-weight:700;color:#FFFFFF;text-decoration:none;border-radius:10px">${opts.cta.label}</a>
                   </td></tr></table>`
                : ""
            }
            ${opts.footerNote ? `<p style="margin:24px 0 0;font-size:12px;line-height:1.6;color:#94A3B8">${opts.footerNote}</p>` : ""}
          </td>
        </tr>
        <!-- Rodapé -->
        <tr>
          <td style="background-color:#F8FAFC;border-top:1px solid #E2E8F0;padding:20px 32px">
            <p style="margin:0 0 4px;font-size:12px;color:#64748B;font-weight:600">VoltiCar — Hub do carro elétrico</p>
            <p style="margin:0;font-size:12px;color:#94A3B8;line-height:1.6">
              Oficinas, eletropostos, garagem inteligente e diagnóstico OBD.<br/>
              <a href="${HUB_URL}" style="color:#00A94F;text-decoration:none">hub.volticar.com.br</a> ·
              <a href="mailto:contato@volticar.com.br" style="color:#64748B;text-decoration:underline">contato@volticar.com.br</a>
            </p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}
