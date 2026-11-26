import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import buildAndroidMd from "../../docs/BUILD_ANDROID.md?raw";
import playStoreMd from "../../docs/PLAY_STORE_LISTING.md?raw";

function mdToHtml(md: string) {
  // Conversão simples (suficiente para email): headings, listas, código, links, negrito.
  let html = md
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  html = html.replace(/```([\s\S]*?)```/g, (_, c) =>
    `<pre style="background:#0f172a;color:#e2e8f0;padding:12px;border-radius:8px;overflow-x:auto;font-size:12px"><code>${c}</code></pre>`
  );
  html = html.replace(/`([^`]+)`/g, '<code style="background:#f1f5f9;padding:2px 6px;border-radius:4px;font-size:13px">$1</code>');
  html = html.replace(/^### (.+)$/gm, '<h3 style="color:#0f172a;margin:18px 0 8px">$1</h3>');
  html = html.replace(/^## (.+)$/gm, '<h2 style="color:#16a34a;margin:24px 0 10px;border-bottom:1px solid #e2e8f0;padding-bottom:6px">$1</h2>');
  html = html.replace(/^# (.+)$/gm, '<h1 style="color:#0f172a;margin:0 0 16px">$1</h1>');
  html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" style="color:#16a34a">$1</a>');
  html = html.replace(/^- (.+)$/gm, '<li>$1</li>');
  html = html.replace(/(<li>[\s\S]*?<\/li>\n?)+/g, (m) => `<ul style="margin:8px 0 12px 20px;color:#334155">${m}</ul>`);
  html = html.replace(/^(?!<[hupcl])(.+)$/gm, '<p style="margin:8px 0;color:#334155;line-height:1.55">$1</p>');
  return html;
}

export const sendPublishingGuide = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: userData } = await context.supabase.auth.getUser();
    const email = userData.user?.email;
    if (!email) throw new Error("Sem e-mail no perfil");

    const checklist = `
      <h2 style="color:#16a34a">✅ Checklist do que falta pra publicar</h2>
      <ol style="color:#334155;line-height:1.7">
        <li>Criar conta <strong>Google Play Console</strong> (US$ 25 única vez) — <a href="https://play.google.com/console/signup">play.google.com/console/signup</a></li>
        <li>Gerar <strong>keystore</strong> <code>volticar-release.jks</code> (comando no guia)</li>
        <li>Criar conta <strong>Codemagic</strong> grátis e conectar o repositório</li>
        <li>Adicionar variáveis no Codemagic: <code>CM_KEYSTORE</code>, <code>CM_KEYSTORE_PASSWORD</code>, <code>CM_KEY_ALIAS</code>, <code>CM_KEY_PASSWORD</code></li>
        <li>Criar projeto <strong>Firebase</strong> e baixar <code>google-services.json</code> + service account JSON</li>
        <li>Salvar <code>FIREBASE_SERVICE_ACCOUNT_JSON</code> como secret no Lovable</li>
        <li>Primeiro upload do <code>.aab</code> manual na Play Console + preencher listagem</li>
        <li>iOS: aguardar liberação da conta Apple Developer (US$ 99/ano)</li>
      </ol>
    `;

    const html = `
      <div style="font-family:Arial,sans-serif;max-width:720px;margin:0 auto;padding:24px;color:#0f172a;background:#fff">
        <div style="background:#0f172a;color:#fff;padding:24px;border-radius:12px;margin-bottom:24px">
          <h1 style="margin:0;color:#22c55e">⚡ VoltiCar — Guia de Publicação</h1>
          <p style="margin:8px 0 0;color:#cbd5e1">Tudo que você precisa pra colocar o app na Google Play Store.</p>
        </div>
        ${checklist}
        <hr style="border:none;border-top:2px solid #16a34a;margin:32px 0"/>
        ${mdToHtml(buildAndroidMd)}
        <hr style="border:none;border-top:2px solid #16a34a;margin:32px 0"/>
        ${mdToHtml(playStoreMd)}
        <p style="color:#64748b;font-size:12px;margin-top:32px;text-align:center">VoltiCar — guarde este email, ele tem tudo que você precisa.</p>
      </div>
    `;

    const { sendMail } = await import("./email.server");
    await sendMail({
      to: email,
      subject: "VoltiCar — Guia completo de publicação (Android + iOS)",
      html,
    });
    return { ok: true, sentTo: email };
  });
