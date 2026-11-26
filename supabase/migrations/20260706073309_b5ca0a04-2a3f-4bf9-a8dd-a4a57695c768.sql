DO $do$
DECLARE
  v_token text;
  v_mid text := gen_random_uuid()::text;
  v_html text;
BEGIN
  SELECT token INTO v_token FROM public.email_unsubscribe_tokens
   WHERE email = 'contato@volticar.com.br' AND used_at IS NULL LIMIT 1;
  IF v_token IS NULL THEN
    v_token := gen_random_uuid()::text;
    INSERT INTO public.email_unsubscribe_tokens(token, email) VALUES (v_token, 'contato@volticar.com.br');
  END IF;

  v_html := $vc$<!DOCTYPE html>
<html lang="pt-BR">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background-color:#F1F5F9;font-family:'Segoe UI',Arial,Helvetica,sans-serif">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F1F5F9;padding:24px 0">
    <tr><td align="center">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#FFFFFF;border-radius:16px;overflow:hidden;box-shadow:0 2px 8px rgba(15,22,33,0.08)">
        <tr>
          <td style="background-color:#FFFFFF;padding:24px 32px 16px" align="center">
            <img src="https://hub.volticar.com.br/__l5e/assets-v1/59159f4b-4595-4fd5-bf5b-497ceaa01046/volticar-logo.png" alt="VoltiCar" height="72" style="height:72px;display:block;border:0;margin:0 auto" />
          </td>
        </tr>
        <tr><td style="height:4px;background-color:#00E668;font-size:0;line-height:0">&nbsp;</td></tr>
        <tr>
          <td style="padding:32px">
            <h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;color:#0F1621;letter-spacing:-0.02em">Sua conta foi criada com sucesso! ⚡</h1>
            <p style="margin:0 0 8px;font-size:15px;color:#0F1621;font-weight:600">Olá, Equipe VoltiCar!</p>
            <p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#334155">Seja bem-vindo ao <strong>VoltiCar</strong> — o hub completo do carro elétrico no Brasil. Sua conta já está ativa e você pode aproveitar tudo agora mesmo:</p>
        <ul style="margin:0 0 8px;padding-left:20px;color:#334155;font-size:15px;line-height:1.9">
          <li><strong>Garagem inteligente</strong> — cadastre seus veículos, controle gastos e manutenções</li>
          <li><strong>Mapa de recarga</strong> — encontre e avalie eletropostos por todo o país</li>
          <li><strong>Oficinas especializadas</strong> — solicite orçamentos de quem entende de elétricos</li>
          <li><strong>Diagnóstico OBD</strong> — monitore a saúde do seu veículo em tempo real</li>
          <li><strong>Classificados</strong> — compre e venda veículos elétricos com segurança</li>
        </ul>
            <table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0 8px"><tr><td style="border-radius:10px;background-color:#00A94F">
                     <a href="https://hub.volticar.com.br/meu-painel" style="display:inline-block;padding:14px 32px;font-size:15px;font-weight:700;color:#FFFFFF;text-decoration:none;border-radius:10px">Acessar meu painel</a>
                   </td></tr></table>
            <p style="margin:24px 0 0;font-size:12px;line-height:1.6;color:#94A3B8">Se você não criou esta conta, pode ignorar este e-mail com segurança.</p>
          </td>
        </tr>
        <tr>
          <td style="background-color:#F8FAFC;border-top:1px solid #E2E8F0;padding:20px 32px">
            <p style="margin:0 0 4px;font-size:12px;color:#64748B;font-weight:600">VoltiCar — Hub do carro elétrico</p>
            <p style="margin:0;font-size:12px;color:#94A3B8;line-height:1.6">
              Oficinas, eletropostos, garagem inteligente e diagnóstico OBD.<br/>
              <a href="https://hub.volticar.com.br" style="color:#00A94F;text-decoration:none">hub.volticar.com.br</a> ·
              <a href="mailto:contato@volticar.com.br" style="color:#64748B;text-decoration:underline">contato@volticar.com.br</a>
            </p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>$vc$;

  INSERT INTO public.email_send_log(message_id, template_name, recipient_email, status)
  VALUES (v_mid, 'welcome_v2_test', 'contato@volticar.com.br', 'pending');

  PERFORM public.enqueue_email('transactional_emails', jsonb_build_object(
    'message_id', v_mid,
    'to', 'contato@volticar.com.br',
    'from', 'VoltiCar <noreply@hub.volticar.com.br>',
    'sender_domain', 'notify.hub.volticar.com.br',
    'subject', '[TESTE] Novo layout VoltiCar — Bem-vindo ⚡',
    'html', v_html,
    'text', 'Teste do novo layout de e-mail VoltiCar. Acesse: https://hub.volticar.com.br/meu-painel',
    'purpose', 'transactional',
    'label', 'welcome_v2_test',
    'idempotency_key', v_mid,
    'unsubscribe_token', v_token,
    'queued_at', now()::text
  ));
END $do$;