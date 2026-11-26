import { createFileRoute } from "@tanstack/react-router";
import { isValidBrazilPlate, normalizePlateForLookup } from "@/lib/plate-utils";

function pickString(...values: unknown[]): string | null {
  for (const value of values) {
    if (value == null) continue;
    const text = String(value).trim();
    if (text && text.toLowerCase() !== "null" && text.toLowerCase() !== "undefined") return text;
  }
  return null;
}

function pickYear(...values: unknown[]): string | null {
  const text = pickString(...values);
  const match = text?.match(/(?:19|20)\d{2}/);
  return match?.[0] ?? null;
}

function stripBrandFromModel(brand: string, rawModel: string): string {
  let model = rawModel.trim();
  const normalizedBrand = brand.trim().toLowerCase();

  if (model.includes("/")) {
    const [beforeSlash, ...rest] = model.split("/");
    if (beforeSlash.trim().toLowerCase() === normalizedBrand && rest.join("/").trim()) {
      model = rest.join("/").trim();
    }
  }

  if (normalizedBrand && model.toLowerCase().startsWith(`${normalizedBrand} `)) {
    model = model.slice(brand.length).trim();
  }

  return model || rawModel.trim();
}

function parseVehicleInfo(data: any, requestedPlate: string) {
  const info = data?.dados?.informacoes_veiculo || data?.informacoes_veiculo || {};
  const dv = info.dados_veiculo || data?.dados?.dados_veiculo || data?.dados?.veiculo || data?.veiculo || data?.vehicle || data?.dados || data || {};
  const dt = info.dados_tecnicos || data?.dados?.dados_tecnicos || data?.dados_tecnicos || data?.tecnicos || data?.technical || {};
  const dc = info.dados_carga || data?.dados?.dados_carga || data?.dados_carga || data?.carga || {};

  const rawModel = pickString(
    dv.modelo,
    dv.modeloCompleto,
    dv.modelo_completo,
    dv.marca_modelo,
    dv.marcaModelo,
    dv.model,
    dv.Modelo,
    data?.modelo,
    data?.marca_modelo,
    data?.marcaModelo,
  ) || "";

  let brand = pickString(dv.marca, dv.brand, dv.Marca, data?.marca, data?.brand) || "";
  let model = rawModel;

  if (!brand && rawModel.includes("/")) {
    const [maybeBrand, ...rest] = rawModel.split("/");
    brand = maybeBrand.trim();
    model = rest.join("/").trim() || rawModel;
  }

  if (brand && model) model = stripBrandFromModel(brand, model);

  return {
    dv,
    dt,
    dc,
    plate: normalizePlateForLookup(pickString(dv.placa, dv.plate, data?.placa, data?.plate) || requestedPlate),
    brand: brand.toUpperCase(),
    model: model.toUpperCase(),
    year: pickYear(dv.ano_modelo, dv.anoModelo, dv.ano, dv.year, data?.ano_modelo, data?.anoModelo, data?.ano),
    yearManufacture: pickYear(dv.ano_fabricacao, dv.ano_frabricacao, dv.anoFabricacao, data?.ano_fabricacao, data?.anoFabricacao),
    color: pickString(dv.cor, dv.color, data?.cor, data?.color),
    vehicleType: pickString(dt.tipo_veiculo, dt.tipoVeiculo, dv.tipo_veiculo, dv.tipo, dv.segmento, data?.tipo),
    subSegment: pickString(dt.sub_segmento, dt.subSegmento, dv.sub_segmento, dv.segmento),
    fuel: pickString(dv.combustivel, dv.fuel, data?.combustivel, data?.fuel),
    origin: pickString(dv.procedencia, dv.origin, data?.procedencia),
    chassi: pickString(dv.chassi, dv.chassis, data?.chassi, data?.chassis),
    engineNumber: pickString(dt.numero_motor, dt.numeroMotor, dt.motor, data?.numero_motor),
    gearboxNumber: pickString(dt.numero_caixa_cambio, dt.numeroCaixaCambio, dt.cambio),
    power: pickString(dt.potencia, dt.power, data?.potencia),
    displacement: pickString(dt.cilindradas, dt.cilindrada, dt.displacement),
    axles: pickString(dc.numero_eixos, dc.numeroEixos, dc.eixos),
    passengerCapacity: pickString(dc.capacidade_passageiro, dc.capacidadePassageiro, dc.passageiros),
    city: pickString(dv.municipio, dv.cidade, dv.city, data?.municipio, data?.cidade),
    state: pickString(dv.uf_municipio, dv.uf, dv.estado, dv.state, data?.uf, data?.estado),
    situation: pickString(dv.situacao, dv.situation, data?.situacao, data?.situation, data?.restricao, data?.restrictions) || "Sem restrição",
  };
}

// Plate lookup via api.consultarplaca.com.br (Basic Auth: email + api_key).
// Endpoint: GET /v2/consultarPlaca?placa=XXX — "consulta básica" gratuita.
// Retorna marca/modelo/ano/cor/combustível/município/UF/chassi etc.
// Plate AAA0000 is the official sandbox plate (returns example data, no credits consumed).
export const Route = createFileRoute("/api/garage/plate/$plate")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const plate = normalizePlateForLookup(String(params.plate || ""));
        if (!isValidBrazilPlate(plate)) {
          return Response.json({ error: "Placa inválida" }, { status: 400 });
        }
        const user = process.env.CONSULTAR_PLACA_USER;
        const key = process.env.CONSULTAR_PLACA_KEY;
        if (!user || !key) {
          return Response.json({ error: "API de placa não configurada" }, { status: 500 });
        }
        try {
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 18000);
          const auth = "Basic " + Buffer.from(`${user}:${key}`).toString("base64");
          const r = await fetch(`https://api.consultarplaca.com.br/v2/consultarPlaca?placa=${encodeURIComponent(plate)}`, {
            method: "GET",
            headers: { Authorization: auth, Accept: "application/json" },
            signal: controller.signal,
          });
          clearTimeout(timeout);
          const text = await r.text();
          let data: any;
          try { data = JSON.parse(text); } catch { data = { raw: text }; }
          if (!r.ok || data?.status === "erro" || data?.status === "error") {
            return Response.json({
              error: data?.mensagem || data?.message || data?.erro || "Falha na consulta",
              upstream: data,
            }, { status: r.status === 401 ? 401 : 404 });
          }

          const parsed = parseVehicleInfo(data, plate);
          if (!parsed.brand || !parsed.model) {
            return Response.json({
              error: "A consulta retornou sem marca/modelo. Cadastre manualmente ou tente novamente.",
              upstream: data,
            }, { status: 422 });
          }

          // VoltiCar regra: apenas veículos elétricos ou híbridos.
          const fuel = String(parsed.fuel || "").toLowerCase();
          const fuelIsEvHybrid = /el[eé]tr|h[ií]brid|hybrid|phev|electric/i.test(fuel);

          let catalogIsEvHybrid = false;
          try {
            const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
            const brandName = parsed.brand.trim();
            const modelName = parsed.model.trim();
            if (brandName && modelName) {
              const { data: brandRow } = await supabaseAdmin
                .from("vehicle_brands").select("id").ilike("name", brandName).maybeSingle();
              if (brandRow?.id) {
                const firstWord = modelName.split(/\s+/)[0];
                const { data: models } = await supabaseAdmin
                  .from("vehicle_models").select("type")
                  .eq("brand_id", brandRow.id)
                  .ilike("name", `%${firstWord}%`);
                catalogIsEvHybrid = (models || []).some((m: any) => ["eletrico", "hibrido", "phev"].includes(m.type));
              }
            }
          } catch {}

          const isElectricOrHybrid = fuelIsEvHybrid || catalogIsEvHybrid;

          const result = {
            plate: parsed.plate,
            brand: parsed.brand,
            model: parsed.model,
            version: parsed.model || null,
            year: parsed.year,
            yearManufacture: parsed.yearManufacture,
            color: parsed.color,
            vehicleType: parsed.vehicleType,
            subSegment: parsed.subSegment,
            fuel: parsed.fuel,
            origin: parsed.origin,
            chassi: parsed.chassi,
            engineNumber: parsed.engineNumber,
            gearboxNumber: parsed.gearboxNumber,
            power: parsed.power,
            displacement: parsed.displacement,
            axles: parsed.axles,
            passengerCapacity: parsed.passengerCapacity,
            municipality: parsed.city,
            state: parsed.state,
            city: parsed.city,
            situation: parsed.situation,
            isElectricOrHybrid,
            requestedAt: data?.data_solicitacao || null,
            extra: data,
          };
          return Response.json(result);
        } catch (e: any) {
          const message = e?.name === "AbortError" ? "Tempo esgotado na consulta da placa. Tente novamente." : (e?.message || "Falha na consulta");
          return Response.json({ error: message }, { status: 502 });
        }
      },
    },
  },
});
