import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/garage/vehicles/$id/chat")({
  server: {
    handlers: {
      POST: async ({ request, params }) => {
        const vehicleId = Number(params.id);
        const { getGarageContext, buildVehicleDetails } = await import("@/lib/garage-api-utils.server");
        const ctx = await getGarageContext(request, vehicleId);        if ("error" in ctx) return ctx.error;

        const body = await request.json().catch(() => ({}));
        const question = String(body.message || "").trim();
        const history: Array<{ role: "user" | "assistant"; content: string }> = Array.isArray(body.history)
          ? body.history.slice(-10).filter((m: any) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
          : [];

        const details = await buildVehicleDetails(ctx.supabaseAdmin, ctx.vehicle!);
        const { vehicle, brand, model, version } = details;
        // Pull recent service history for context
        const { data: recs } = await ctx.supabaseAdmin
          .from("service_records")
          .select("title,description,km_at_service,serviced_at,cost")
          .eq("user_vehicle_id", vehicleId)
          .order("serviced_at", { ascending: false })
          .limit(5);

        // === Contexto OBD real (PIDs suportados, últimos DTCs, alertas, viagens) ===
        // Alimenta a IA com dados verdadeiros do veículo — sem invenção.
        const [{ data: lastSession }, { data: alertEvents }, { data: tripsCtx }] = await Promise.all([
          ctx.supabaseAdmin
            .from("obd_sessions")
            .select("started_at, ended_at, dtcs, summary, protocol")
            .eq("user_vehicle_id", vehicleId)
            .order("started_at", { ascending: false })
            .limit(1)
            .maybeSingle(),
          ctx.supabaseAdmin
            .from("obd_alert_events")
            .select("metric, value, threshold, created_at")
            .eq("vehicle_id", vehicleId)
            .order("created_at", { ascending: false })
            .limit(10),
          ctx.supabaseAdmin
            .from("obd_trips")
            .select("started_at, distance_km, duration_s, avg_speed, max_speed, avg_consumption, idle_time_s, max_temp")
            .eq("user_vehicle_id", vehicleId)
            .order("started_at", { ascending: false })
            .limit(10),
        ]);

                const summary = (lastSession?.summary ?? {}) as Record<string, { value?: number; unit?: string }>;
        const supportedPids = Object.keys(summary).sort();
        const lastDtcs = ((lastSession?.dtcs as string[] | null) ?? []).slice(0, 12);
        const livePidsLine = supportedPids.slice(0, 24).map((p) => {
          const r = summary[p];
          return typeof r?.value === "number"
            ? `${p}=${r.value}${r.unit ?? ""}`
            : `${p}=?`;
        }).join(", ");

        // Estatísticas reais das últimas viagens (só entram se tivermos ≥1 valor real)
        const nums = (arr: number[]) => arr.filter((n) => typeof n === "number" && Number.isFinite(n) && n > 0);
        const avg = (a: number[]) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : null);
        const trips = tripsCtx ?? [];
        const distances = nums(trips.map((t: any) => Number(t.distance_km)));
        const consumptions = nums(trips.map((t: any) => Number(t.avg_consumption)));
        const avgSpeeds = nums(trips.map((t: any) => Number(t.avg_speed)));
        const maxSpeeds = nums(trips.map((t: any) => Number(t.max_speed)));
        const totalDist = distances.reduce((s, v) => s + v, 0);
        const tripStats = trips.length ? [
          `- Viagens analisadas: ${trips.length}`,
          totalDist ? `- Distância total: ${totalDist.toFixed(1)} km` : "",
          consumptions.length ? `- Consumo médio real: ${(avg(consumptions) ?? 0).toFixed(2)}` : "",
          avgSpeeds.length ? `- Velocidade média real: ${Math.round(avg(avgSpeeds) ?? 0)} km/h` : "",
          maxSpeeds.length ? `- Velocidade máx observada: ${Math.round(Math.max(...maxSpeeds))} km/h` : "",
        ].filter(Boolean).join("\n") : "- Nenhuma viagem OBD registrada.";

        // === Contexto ao vivo enviado pelo app (scanner plugado agora) ===
        // Só entra no prompt se vier do cliente; nada é inventado aqui.
        const liveRows: Array<{ pid?: string; label?: string; value?: number; unit?: string }> =
          Array.isArray(body.live) ? body.live.slice(0, 40) : [];
        const liveVin = typeof body.vin === "string" ? body.vin.trim().slice(0, 32) : "";
        const liveEcu = typeof body.ecuName === "string" ? body.ecuName.trim().slice(0, 64) : "";
        const liveDtcs = (body.dtcs ?? {}) as { confirmed?: string[]; pending?: string[]; permanent?: string[] };
        const dtcLine = (arr: unknown) =>
          Array.isArray(arr) && arr.length ? arr.filter((x) => typeof x === "string").slice(0, 20).join(", ") : "";
        const liveBlock = [
          liveVin ? `- VIN lido pelo scanner: ${liveVin}` : "",
          liveEcu ? `- Módulo/ECU: ${liveEcu}` : "",
          liveRows.length
            ? `- PIDs ao vivo: ${liveRows
                .map((r) => `${r.label ?? r.pid}=${r.value}${r.unit ?? ""}`)
                .join(", ")}`
            : "",
          dtcLine(liveDtcs.confirmed) ? `- DTC confirmados agora: ${dtcLine(liveDtcs.confirmed)}` : "",
          dtcLine(liveDtcs.pending) ? `- DTC pendentes agora: ${dtcLine(liveDtcs.pending)}` : "",
          dtcLine(liveDtcs.permanent) ? `- DTC permanentes agora: ${dtcLine(liveDtcs.permanent)}` : "",
        ].filter(Boolean);

        // Veículo real identificado pelo chassi (VIN) tem prioridade sobre a garagem.
        const vinBrand = typeof body.vinBrand === "string" ? body.vinBrand.trim().slice(0, 40) : "";
        const vinModel = typeof body.vinModel === "string" ? body.vinModel.trim().slice(0, 60) : "";
        const vinYear = Number.isFinite(Number(body.vinYear)) ? Number(body.vinYear) : null;

        const brandName = vinBrand || vehicle.brandText || brand?.name || "";
        const modelName = vinModel || vehicle.modelText || model?.name || "";
        const vehicleLabel = [brandName, modelName, vinYear ?? version?.name].filter(Boolean).join(" ").trim() || "veículo";

        const vehicleType = model?.type === "eletrico" ? "100% elétrico" : model?.type === "hibrido" ? "híbrido" : model?.type === "phev" ? "híbrido plug-in" : "tipo de motorização não cadastrado";
        const fipeYear = Number(String((vehicle as { fipeYearCode?: string | null }).fipeYearCode ?? "").split("-")[0]) || null;
        const modelYear = vinYear ?? version?.year ?? fipeYear;

        const systemPrompt = [
          `Você é a VoltiCar IA, especialista técnica em manutenção e operação de veículos no Brasil (elétricos, híbridos e a combustão).`,
          `Responda em português, de forma direta, prática e curta (no máximo 4 parágrafos curtos).`,
          `Sempre que possível, use os dados do veículo do usuário para personalizar a resposta.`,
          ``,
          `DADOS DO VEÍCULO DO USUÁRIO:`,
          `- ${vehicleLabel} (${vehicleType})`,
          modelYear ? `- Ano/modelo: ${modelYear}${!version?.year && fipeYear ? " (tabela FIPE)" : ""}` : "- Ano/modelo: não cadastrado",
          (vehicle as { licensePlate?: string | null }).licensePlate ? `- Placa cadastrada (não divulgue): sim` : "",
          vehicle.purchaseYear ? `- Adquirido em: ${vehicle.purchaseYear}` : "",
          `- KM atual: ${(vehicle.currentKm || 0).toLocaleString("pt-BR")} km`,
          version?.batteryKwh ? `- Bateria: ${version.batteryKwh} kWh` : "",
          version?.rangeKm ? `- Autonomia (catálogo): ${version.rangeKm} km` : "",
          version?.motorHp ? `- Potência: ${version.motorHp} cv` : "",
          version?.chargingConnector ? `- Conector: ${version.chargingConnector.toUpperCase()}` : "",
          version?.dcChargingKw ? `- Recarga DC máx.: ${version.dcChargingKw} kW` : "",
          version?.warrantyBatteryYears ? `- Garantia bateria: ${version.warrantyBatteryYears} anos${version.warrantyBatteryKm ? `/${version.warrantyBatteryKm.toLocaleString("pt-BR")} km` : ""}` : "",
          ``,
          `DADOS OBD REAIS (última sessão${lastSession?.started_at ? ` de ${new Date(lastSession.started_at).toLocaleString("pt-BR")}` : ""}):`,
          lastSession?.protocol ? `- Protocolo: ${lastSession.protocol}` : "",
          `- PIDs suportados nesta ECU (${supportedPids.length}): ${supportedPids.slice(0, 40).join(", ") || "aguardando leitura"}`,
          livePidsLine ? `- Leituras recentes: ${livePidsLine}` : "",
          `- DTCs ativos: ${lastDtcs.length ? lastDtcs.join(", ") : "nenhum"}`,
          ``,
          ...(liveBlock.length ? [`LEITURA AO VIVO (scanner conectado agora):`, ...liveBlock, ``] : []),
          `ESTATÍSTICAS REAIS DE VIAGENS (PID 010D/015E/015B):`,
          tripStats,
          ``,
          `ALERTAS DISPARADOS (últimos):`,
          alertEvents?.length
            ? alertEvents.map((a: any) => `- ${new Date(a.created_at).toLocaleString("pt-BR")} · ${a.metric} = ${a.value} (limite ${a.threshold})`).join("\n")
            : "- Nenhum alerta disparado.",
          ``,
          `ÚLTIMOS SERVIÇOS REGISTRADOS:`,
          recs?.length ? recs.map((r: any) => `- ${new Date(r.serviced_at).toLocaleDateString("pt-BR")} · ${r.title}${r.km_at_service ? ` @ ${r.km_at_service} km` : ""}${r.cost ? ` · ${r.cost}` : ""}`).join("\n") : "- Nenhum serviço registrado ainda.",
          ``,
          ``,
          `REGRAS:`,
          `- Baseie-se APENAS nos dados OBD reais listados acima. Nunca invente PIDs, DTCs ou valores.`,
          `- Se um PID não estiver na lista de suportados, diga que a ECU deste veículo não expõe esse parâmetro.`,
          `- Se não houver leitura recente para um dado, avise "sem leitura disponível" em vez de estimar.`,
          `- Quando fizer sentido, recomende registrar o serviço na aba Histórico ou um gasto na aba Gastos.`,
          `- Para questões fora de manutenção/operação automotiva, redirecione gentilmente.`,
          `- ESPECIFICAÇÕES TÉCNICAS (óleo, capacidades, pressão de pneus, torque, bateria, intervalos de revisão):`,
          `  1) Use primeiro os dados do catálogo VoltiCar acima.`,
          `  2) Se o catálogo não tiver o dado, responda com a especificação oficial publicada pelo fabricante para EXATAMENTE este modelo, versão e ano/modelo,`,
          `     apenas quando tiver alta confiança, e identifique como "Referência do fabricante para ${vehicleLabel}${modelYear ? ` ${modelYear}` : ""} — confirme no manual do proprietário".`,
          `  3) Se a especificação variar por versão/motor/ano e você não tiver certeza de qual se aplica, diga isso claramente e liste o que precisa ser confirmado. Nunca chute números.`,
          `- Considere a quilometragem atual para recomendar revisões e itens de desgaste.`,
          ``,
          `COMANDOS DO SCANNER (você pode operar o aparelho, sempre com o usuário confirmando):`,
          `- Para propor uma nova leitura de códigos de falha, termine a resposta com a marcação [[ACAO:ler_codigos]].`,
          `- Para propor apagar os códigos de falha, termine a resposta com [[ACAO:apagar_codigos]] e explique antes que o`,
          `  correto é apagar só depois do reparo, com a ignição ligada, motor desligado e veículo parado.`,
          `- Nunca use mais de uma marcação por resposta e nunca use marcação se o scanner não estiver conectado agora.`,
          `- Códigos permanentes (Modo 0A) NÃO são apagáveis por scanner: explique que a própria central os remove.`,
        ].filter(Boolean).join("\n");


        const messages = [
          { role: "system", content: systemPrompt },
          ...history.map((m) => ({ role: m.role, content: m.content })),
          { role: "user", content: question || "Olá" },
        ];

        const apiKey = process.env.LOVABLE_API_KEY;
        if (!apiKey) {
          const fallback = `data: ${JSON.stringify({ content: "IA indisponível no momento. Tente novamente em instantes." })}\n\ndata: ${JSON.stringify({ done: true })}\n\n`;
          return new Response(fallback, { headers: { "Content-Type": "text/event-stream; charset=utf-8" } });
        }

        const upstream = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
          method: "POST",
          headers: { "Content-Type": "application/json", "Lovable-API-Key": apiKey },
          body: JSON.stringify({
            model: "openai/gpt-6-astra",
            reasoning_effort: "low",
            messages,
            stream: true,
          }),
        });


                if (!upstream.ok || !upstream.body) {
          const status = upstream.status;
          const msg = status === 429 ? "Limite de uso da IA atingido. Tente novamente em alguns minutos."
            : status === 402 ? "Créditos de IA esgotados. Avise o administrador."
            : "Falha ao consultar a IA. Tente novamente.";
          const payload = `data: ${JSON.stringify({ content: msg })}\n\ndata: ${JSON.stringify({ done: true })}\n\n`;
          return new Response(payload, { headers: { "Content-Type": "text/event-stream; charset=utf-8" } });
        }

        // Transform OpenAI SSE into the simple { content } / { done } stream the client expects
        const reader = upstream.body.getReader();
        const decoder = new TextDecoder();
        const encoder = new TextEncoder();
        let buffer = "";

        const stream = new ReadableStream({
          async start(controller) {
           try {
            for (;;) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop() || "";
            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed.startsWith("data:")) continue;
              const payload = trimmed.slice(5).trim();
              if (!payload || payload === "[DONE]") continue;
              try {
                const json = JSON.parse(payload);
                const delta = json.choices?.[0]?.delta?.content;
                if (delta) controller.enqueue(encoder.encode(`data: ${JSON.stringify({ content: delta })}\n\n`));
              } catch { /* ignore parse errors */ }
            }
            }
           } catch (err) {
            console.error("[garage-chat] stream interrompido", err);
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({ content: "\n\n(A resposta foi interrompida. Tente perguntar novamente.)" })}\n\n`));
           }
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({ done: true })}\n\n`));
            controller.close();
          },
          cancel() { void reader.cancel().catch(() => {}); },
        });

        return new Response(stream, { headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache" } });
      },
    },
  },
});
