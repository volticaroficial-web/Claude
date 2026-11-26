// Server-only: processa um relatório veicular pago.
// - Chama as rotas da API consultarplaca (v2) de acordo com o plano
// - Monta o HTML do relatório
// - Envia POR E-MAIL DIRETO PARA O CLIENTE (vehicle_reports.email),
//   nunca para o admin. O admin recebe apenas uma notificação resumida.
import { sendMail } from "./email.server";
import { notifyAdmin } from "./admin-notify.server";

const API_BASE = "https://api.consultarplaca.com.br/v2";

// Mapeamento plano -> endpoints v2 a serem chamados (além da consulta básica que é sempre incluída).
// Conforme docs.consultarplaca.com.br.
const PLAN_ENDPOINTS: Record<string, { label: string; endpoints: { path: string; title: string }[] }> = {
  bronze: {
    label: "Bronze",
    endpoints: [
      { path: "consultarRegistrosInfracoesRenainf", title: "Infrações (RENAINF)" },
    ],
  },
  prata: {
    label: "Prata",
    endpoints: [
      { path: "consultarRegistrosInfracoesRenainf", title: "Infrações (RENAINF)" },
      { path: "consultarHistoricoRouboFurto", title: "Histórico de Roubo/Furto" },
    ],
  },
  ouro: {
    label: "Ouro",
    endpoints: [
      { path: "consultarRegistrosInfracoesRenainf", title: "Infrações (RENAINF)" },
      { path: "consultarHistoricoRouboFurto", title: "Histórico de Roubo/Furto" },
      { path: "consultarRestricoesRenajud", title: "Restrições Judiciais (RENAJUD)" },
      { path: "consultarRegistrosLeiloes", title: "Registros de Leilão" },
    ],
  },
  diamante: {
    label: "Diamante",
    endpoints: [
      { path: "consultarRegistrosInfracoesRenainf", title: "Infrações (RENAINF)" },
      { path: "consultarHistoricoRouboFurto", title: "Histórico de Roubo/Furto" },
      { path: "consultarRestricoesRenajud", title: "Restrições Judiciais (RENAJUD)" },
      { path: "consultarRegistrosLeiloes", title: "Registros de Leilão" },
      { path: "consultarSinistroPerdaTotal", title: "Sinistro / Perda Total" },
      { path: "consultarHistoricoRecall", title: "Histórico de Recall" },
      { path: "consultarGravame", title: "GRAVAME (Alienação)" },
      { path: "consultarReferenciaPreco", title: "Referência de Preço (FIPE)" },
    ],
  },
};

function authHeader() {
  const user = process.env.CONSULTAR_PLACA_USER;
  const key = process.env.CONSULTAR_PLACA_KEY;
  if (!user || !key) throw new Error("API consultarplaca não configurada");
  return "Basic " + Buffer.from(`${user}:${key}`).toString("base64");
}

async function callApi(path: string, placa: string) {
  try {
    const r = await fetch(`${API_BASE}/${path}?placa=${encodeURIComponent(placa)}`, {
      method: "GET",
      headers: { Authorization: authHeader(), Accept: "application/json" },
    });
    const text = await r.text();
    let json: any;
    try { json = JSON.parse(text); } catch { json = { raw: text }; }
    return { ok: r.ok && json?.status !== "erro", status: r.status, data: json };
  } catch (e: any) {
    return { ok: false, status: 0, data: { error: e?.message || "fetch error" } };
  }
}

function escapeHtml(s: any): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function renderSection(title: string, payload: any): string {
  const dados = payload?.dados ?? payload;
  let body = "";
  if (!dados || (typeof dados === "object" && Object.keys(dados).length === 0)) {
    body = `<p style="color:#64748b">Sem registros encontrados.</p>`;
  } else if (typeof dados === "object") {
    body = `<pre style="background:#f8fafc;padding:12px;border-radius:8px;white-space:pre-wrap;word-break:break-word;font-size:12px;color:#0f172a">${escapeHtml(JSON.stringify(dados, null, 2))}</pre>`;
  } else {
    body = `<p>${escapeHtml(String(dados))}</p>`;
  }
  return `<section style="margin:20px 0"><h2 style="color:#2563eb;font-size:16px;margin:0 0 8px">${escapeHtml(title)}</h2>${body}</section>`;
}

function renderBasic(payload: any): string {
  const dv = payload?.dados?.informacoes_veiculo?.dados_veiculo || {};
  const dt = payload?.dados?.informacoes_veiculo?.dados_tecnicos || {};
  const rows: [string, any][] = [
    ["Placa", dv.placa], ["Marca", dv.marca], ["Modelo", dv.modelo],
    ["Ano modelo", dv.ano_modelo], ["Ano fabricação", dv.ano_fabricacao || dv.ano_frabricacao],
    ["Cor", dv.cor], ["Combustível", dv.combustivel], ["Procedência", dv.procedencia],
    ["Município", dv.municipio], ["UF", dv.uf_municipio],
    ["Chassi", dv.chassi], ["N° motor", dt.numero_motor], ["Potência", dt.potencia],
    ["Cilindradas", dt.cilindradas],
  ];
  const tbody = rows
    .filter(([, v]) => v != null && String(v).length > 0)
    .map(([k, v]) => `<tr><td style="padding:6px 12px;color:#64748b;font-size:13px">${k}</td><td style="padding:6px 12px;color:#0f172a;font-weight:600">${escapeHtml(v)}</td></tr>`)
    .join("");
  return `<section style="margin:20px 0"><h2 style="color:#2563eb;font-size:16px;margin:0 0 8px">Informações do Veículo</h2><table style="width:100%;border-collapse:collapse;background:#f8fafc;border-radius:8px;overflow:hidden">${tbody}</table></section>`;
}

export async function processVehicleReport(reportId: number): Promise<{ ok: boolean; message: string }> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: report, error } = await supabaseAdmin
    .from("vehicle_reports")
    .select("*")
    .eq("id", reportId)
    .maybeSingle();
  if (error || !report) return { ok: false, message: "Relatório não encontrado" };
  if (report.email_sent_at) return { ok: true, message: "E-mail já enviado anteriormente" };

  const plate = String(report.plate).toUpperCase();
  const planKey = String(report.consultar_placa_tipo || report.plan_type || "bronze").toLowerCase();
  const plan = PLAN_ENDPOINTS[planKey] || PLAN_ENDPOINTS.bronze;
  const customerEmail = String(report.email || "").trim();
  if (!customerEmail.includes("@")) {
    await supabaseAdmin.from("vehicle_reports").update({ status: "failed", error_message: "E-mail do cliente ausente" }).eq("id", reportId);
    return { ok: false, message: "E-mail do cliente ausente" };
  }

  // 1. consulta básica (gratuita)
  const basic = await callApi("consultarPlaca", plate);
  const sections: string[] = [renderBasic(basic.data)];
  const aggregated: Record<string, any> = { consultarPlaca: basic.data };

  // 2. demais endpoints conforme o plano
  for (const ep of plan.endpoints) {
    const r = await callApi(ep.path, plate);
    aggregated[ep.path] = r.data;
    sections.push(renderSection(ep.title, r.data));
  }

  const protocolo = report.protocolo || `VC-${Date.now().toString(36).toUpperCase()}-${reportId}`;
  const html = `<!doctype html>
<html><head><meta charset="utf-8"><title>Relatório VoltiCar ${escapeHtml(plate)}</title></head>
<body style="font-family:Arial,sans-serif;max-width:680px;margin:0 auto;padding:24px;color:#0f172a;background:#ffffff">
  <h1 style="color:#16a34a;margin:0 0 4px;font-size:22px">Relatório Veicular — Plano ${escapeHtml(plan.label)}</h1>
  <p style="color:#64748b;margin:0 0 4px">Placa <strong style="color:#0f172a">${escapeHtml(plate)}</strong> · Protocolo <strong style="color:#0f172a">${escapeHtml(protocolo)}</strong></p>
  <p style="color:#64748b;margin:0 0 16px">Emitido em ${new Date().toLocaleString("pt-BR")}</p>
  ${sections.join("\n")}
  <hr style="border:none;border-top:1px solid #e2e8f0;margin:32px 0">
  <p style="color:#64748b;font-size:12px">Este relatório foi gerado automaticamente pela VoltiCar a partir de dados oficiais fornecidos por terceiros. As informações são instantâneas e podem mudar nos órgãos de origem após a emissão.</p>
</body></html>`;

  // 3. envia e-mail DIRETO PARA O CLIENTE
  let sendOk = true;
  let sendErr: string | null = null;
  try {
    await sendMail({
      to: customerEmail,
      subject: `VoltiCar — Relatório ${plan.label} da placa ${plate}`,
      html,
    });
  } catch (e: any) {
    sendOk = false;
    sendErr = e?.message || "Falha ao enviar e-mail";
  }

  // 4. persiste resultado
  await supabaseAdmin.from("vehicle_reports").update({
    status: sendOk ? "ready" : "error",
    result_json: aggregated,
    report_html: html,
    email_sent_at: sendOk ? new Date().toISOString() : null,
    error_message: sendErr,
    protocolo,
  }).eq("id", reportId);

  // 5. notifica admin (resumo, sem PII pesada)
  await notifyAdmin({
    kind: "payment_pending",
    title: `Relatório ${plan.label} ${sendOk ? "entregue" : "FALHOU"} — ${plate}`,
    details: {
      Cliente: customerEmail,
      Protocolo: protocolo,
      Plano: plan.label,
      Placa: plate,
      Status: sendOk ? "Enviado ao cliente" : `Falha: ${sendErr || "desconhecida"}`,
      Relatório: `#${reportId}`,
    },
  });

  return { ok: sendOk, message: sendOk ? "Relatório enviado ao cliente" : sendErr || "Falha" };
}
