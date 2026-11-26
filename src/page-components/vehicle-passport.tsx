import { useRoute } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  Shield, Wrench, Calendar, Gauge, MapPin, Battery, Zap,
  Timer, Car, CheckCircle2, Printer, QrCode, ExternalLink,
  DollarSign, TrendingUp, FileText,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

type ServiceRecord = {
  id: number; title: string; description: string | null;
  kmAtService: number | null; servicedAt: string;
  workshopName: string | null; cost: string | null;
};

type PassportData = {
  vehicle: {
    id: number; licensePlate: string | null; color: string | null;
    currentKm: number; purchaseYear: number | null; nickname: string | null;
    brandText: string | null; modelText: string | null;
    createdAt: string;
  };
  brand: { name: string; slug: string } | null;
  model: { name: string; type: string; imageUrl: string | null } | null;
  version: {
    year: number; name: string;
    batteryKwh: number | null; rangeKm: number | null;
    motorHp: number | null; motorKw: number | null;
    torqueNm: number | null;
    zeroTo100: number | null; topSpeedKmh: number | null;
    chargingConnector: string | null; dcChargingKw: number | null;
    acChargingKw: number | null;
    warrantyBatteryYears: number | null; warrantyBatteryKm: number | null;
  } | null;
  serviceRecords: ServiceRecord[];
  expenses: Array<{
    id: number; category: string; description: string;
    amount: number; expenseDate: string; notes: string | null;
  }>;
  generatedAt: string;
  passportUrl: string;
};

const EXPENSE_LABEL: Record<string, string> = {
  ipva: "IPVA", licenciamento: "Licenciamento", seguro: "Seguro",
  multa: "Multa", recarga: "Recarga", acessorio: "Acessório",
  manutencao: "Manutenção", outro: "Outro",
};

function vehicleTypeLabel(type: string) {
  if (type === "eletrico") return "Elétrico";
  if (type === "hibrido") return "Híbrido";
  if (type === "phev") return "Híbrido Plug-in";
  return type;
}

function vehicleTypeBg(type: string) {
  if (type === "eletrico") return "bg-emerald-500/20 text-emerald-700 border-emerald-300";
  if (type === "hibrido") return "bg-blue-500/20 text-blue-700 border-blue-300";
  return "bg-violet-500/20 text-violet-700 border-violet-300";
}

function parseCost(cost: string | null): number {
  if (!cost) return 0;
  const n = parseFloat(cost.replace(/[^0-9,.]/g, "").replace(",", "."));
  return isNaN(n) ? 0 : n;
}

function SpecPill({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-center">
      <p className="text-gray-500 text-[10px] leading-none mb-0.5">{label}</p>
      <p className="text-gray-800 font-semibold text-sm">{value}</p>
    </div>
  );
}

export default function VehiclePassport() {
  const [, params] = useRoute("/passaporte/:token");
  const token = params?.token ?? "";

  const { data, isLoading, error } = useQuery<PassportData>({
    queryKey: ["passport", token],
    queryFn: async () => {
      const r = await fetch(`${BASE}/api/garage/passport/${token}`);
      if (!r.ok) throw new Error("Passaporte não encontrado");
      return r.json();
    },
    enabled: !!token,
    retry: false,
  });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-gray-500 text-sm">Carregando passaporte...</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
        <div className="text-center max-w-xs">
          <Car className="w-14 h-14 text-gray-300 mx-auto mb-3" />
          <h2 className="text-gray-700 font-semibold text-lg mb-1">Passaporte não encontrado</h2>
          <p className="text-gray-500 text-sm">Este link pode ter sido revogado pelo proprietário.</p>
        </div>
      </div>
    );
  }

  const { vehicle, brand, model, version, serviceRecords, expenses = [] } = data;
  const totalExpenses = expenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const expensesByCategory = expenses.reduce<Record<string, number>>((acc, e) => {
    acc[e.category] = (acc[e.category] || 0) + Number(e.amount || 0);
    return acc;
  }, {});
  const displayBrand = vehicle.brandText ?? brand?.name ?? "";
  const displayModel = vehicle.modelText ?? model?.name ?? "Veículo";
  const vehicleName = [displayBrand, displayModel].filter(Boolean).join(" ");
  const modelType = model?.type ?? "eletrico";

  const totalServices = serviceRecords.length;
  const totalCost = serviceRecords.reduce((s, r) => s + parseCost(r.cost), 0);
  const firstRecord = serviceRecords[0];
  const lastRecord = serviceRecords[serviceRecords.length - 1];
  const kmSpan = firstRecord?.kmAtService && lastRecord?.kmAtService
    ? lastRecord.kmAtService - firstRecord.kmAtService
    : null;

  const sortedRecords = [...serviceRecords].sort(
    (a, b) => new Date(a.servicedAt).getTime() - new Date(b.servicedAt).getTime()
  );

  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=${encodeURIComponent(data.passportUrl)}&bgcolor=ffffff&color=1e40af&margin=6`;

  return (
    <div className="min-h-screen bg-gray-50 print:bg-white">
      {/* Print button — hidden in print */}
      <div className="print:hidden sticky top-0 z-20 bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 bg-blue-600 rounded-lg flex items-center justify-center">
            <Zap className="w-4 h-4 text-white" />
          </div>
          <span className="font-bold text-blue-600 text-sm">VoltiCar</span>
          <span className="text-gray-400 text-sm">· Passaporte do Veículo</span>
        </div>
        <Button
          size="sm"
          onClick={() => {
            if (window.self !== window.top) {
              window.open(window.location.href, "_blank");
            } else {
              window.print();
            }
          }}
          className="bg-blue-600 hover:bg-blue-700 text-white gap-1.5"
        >
          <Printer className="w-3.5 h-3.5" />
          Imprimir / PDF
        </Button>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-8 print:px-0 print:py-0 space-y-6">

        {/* ─── HEADER ───────────────────────────────────────────── */}
        <div className="bg-gradient-to-br from-blue-700 to-blue-900 rounded-2xl print:rounded-none p-6 text-white">
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-3">
                <div className="w-8 h-8 bg-white/20 rounded-lg flex items-center justify-center">
                  <Zap className="w-4 h-4 text-white" />
                </div>
                <span className="text-white/90 font-bold text-base">VoltiCar</span>
                <span className="text-white/50 text-xs">·</span>
                <span className="text-white/70 text-xs font-medium uppercase tracking-wider">Passaporte Digital</span>
              </div>
              <h1 className="text-2xl font-bold leading-tight">{vehicleName}</h1>
              {version && (
                <p className="text-blue-200 text-sm mt-1">
                  {version.year} · {version.name}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2 mt-3">
                <Badge className={`text-xs border ${vehicleTypeBg(modelType)} print:bg-transparent`}>
                  {vehicleTypeLabel(modelType)}
                </Badge>
                {vehicle.color && (
                  <span className="text-blue-200 text-xs">{vehicle.color}</span>
                )}
                {vehicle.licensePlate && (
                  <span className="bg-white/15 text-white text-xs font-mono px-2 py-0.5 rounded">
                    {vehicle.licensePlate}
                  </span>
                )}
              </div>
            </div>
            {/* QR Code */}
            <div className="ml-4 shrink-0 text-center">
              <img
                src={qrUrl}
                alt="QR Code"
                className="w-[90px] h-[90px] rounded-xl bg-white p-1.5"
              />
              <p className="text-white/50 text-[9px] mt-1">Compartilhe</p>
            </div>
          </div>

          {/* Key stats strip */}
          <div className="grid grid-cols-3 gap-3 mt-5">
            <div className="bg-white/10 rounded-xl p-3 text-center">
              <Gauge className="w-4 h-4 text-blue-200 mx-auto mb-1" />
              <p className="text-white font-bold">{vehicle.currentKm.toLocaleString("pt-BR")}</p>
              <p className="text-blue-200/70 text-[10px]">km rodados</p>
            </div>
            <div className="bg-white/10 rounded-xl p-3 text-center">
              <Wrench className="w-4 h-4 text-blue-200 mx-auto mb-1" />
              <p className="text-white font-bold">{totalServices}</p>
              <p className="text-blue-200/70 text-[10px]">serviços</p>
            </div>
            <div className="bg-white/10 rounded-xl p-3 text-center">
              <DollarSign className="w-4 h-4 text-blue-200 mx-auto mb-1" />
              <p className="text-white font-bold">
                {totalCost > 0 ? `R$${(totalCost / 1000).toFixed(1)}k` : "—"}
              </p>
              <p className="text-blue-200/70 text-[10px]">total investido</p>
            </div>
          </div>
        </div>

        {/* ─── SPECS ───────────────────────────────────────────── */}
        {version && (
          <div className="bg-white rounded-2xl print:rounded-none border border-gray-200 p-5">
            <h2 className="text-gray-700 font-semibold text-sm uppercase tracking-wider mb-4 flex items-center gap-2">
              <Battery className="w-4 h-4 text-blue-500" /> Especificações Técnicas
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {version.batteryKwh && <SpecPill label="Bateria" value={`${version.batteryKwh} kWh`} />}
              {version.rangeKm && <SpecPill label="Autonomia" value={`${version.rangeKm} km`} />}
              {version.motorHp && <SpecPill label="Potência" value={`${version.motorHp} cv`} />}
              {version.torqueNm && <SpecPill label="Torque" value={`${version.torqueNm} Nm`} />}
              {version.zeroTo100 && <SpecPill label="0–100 km/h" value={`${version.zeroTo100}s`} />}
              {version.topSpeedKmh && <SpecPill label="Vel. máxima" value={`${version.topSpeedKmh} km/h`} />}
              {version.dcChargingKw && <SpecPill label="Carga DC máx." value={`${version.dcChargingKw} kW`} />}
              {version.acChargingKw && <SpecPill label="Carga AC" value={`${version.acChargingKw} kW`} />}
              {version.chargingConnector && <SpecPill label="Conector" value={version.chargingConnector.toUpperCase()} />}
            </div>
            {version.warrantyBatteryYears && (
              <div className="mt-4 bg-blue-50 border border-blue-200 rounded-xl p-3 flex items-center gap-2.5">
                <Shield className="w-5 h-5 text-blue-500 shrink-0" />
                <p className="text-blue-700 text-sm">
                  <strong>Garantia da bateria:</strong> {version.warrantyBatteryYears} anos
                  {version.warrantyBatteryKm ? ` ou ${version.warrantyBatteryKm.toLocaleString("pt-BR")} km` : ""}
                </p>
              </div>
            )}
          </div>
        )}

        {/* ─── SERVICE HISTORY ─────────────────────────────────── */}
        <div className="bg-white rounded-2xl print:rounded-none border border-gray-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-gray-700 font-semibold text-sm uppercase tracking-wider flex items-center gap-2">
              <Wrench className="w-4 h-4 text-blue-500" /> Histórico de Manutenções
            </h2>
            {totalCost > 0 && (
              <span className="text-emerald-600 text-xs font-semibold bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                R$ {totalCost.toLocaleString("pt-BR", { minimumFractionDigits: 2 })} total
              </span>
            )}
          </div>

          {sortedRecords.length === 0 ? (
            <div className="text-center py-8">
              <FileText className="w-10 h-10 text-gray-300 mx-auto mb-2" />
              <p className="text-gray-400 text-sm">Nenhum serviço registrado ainda.</p>
            </div>
          ) : (
            <div className="relative">
              {/* Timeline line */}
              <div className="absolute left-[15px] top-2 bottom-2 w-px bg-blue-100" />
              <div className="space-y-4">
                {sortedRecords.map((record, i) => (
                  <div key={record.id} className="flex gap-4 relative">
                    {/* Dot */}
                    <div className={`w-[30px] h-[30px] rounded-full flex items-center justify-center shrink-0 z-10 ${i === sortedRecords.length - 1 ? "bg-blue-600" : "bg-blue-100 border-2 border-blue-300"}`}>
                      <Wrench className={`w-3 h-3 ${i === sortedRecords.length - 1 ? "text-white" : "text-blue-500"}`} />
                    </div>
                    <div className="flex-1 bg-gray-50 border border-gray-200 rounded-xl p-3.5 min-w-0">
                      <div className="flex items-start justify-between gap-2 flex-wrap">
                        <p className="text-gray-800 font-semibold text-sm">{record.title}</p>
                        {record.cost && (
                          <span className="text-emerald-600 text-xs font-semibold bg-emerald-50 border border-emerald-100 px-2 py-0.5 rounded shrink-0">
                            {record.cost}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-3 mt-1.5">
                        <span className="text-gray-400 text-xs flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {format(new Date(record.servicedAt), "dd 'de' MMMM 'de' yyyy", { locale: ptBR })}
                        </span>
                        {record.kmAtService && (
                          <span className="text-blue-500 text-xs flex items-center gap-1">
                            <Gauge className="w-3 h-3" />
                            {record.kmAtService.toLocaleString("pt-BR")} km
                          </span>
                        )}
                        {record.workshopName && (
                          <span className="text-gray-400 text-xs flex items-center gap-1">
                            <MapPin className="w-3 h-3" />
                            {record.workshopName}
                          </span>
                        )}
                      </div>
                      {record.description && (
                        <p className="text-gray-500 text-xs mt-1.5 leading-relaxed">{record.description}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {kmSpan && kmSpan > 0 && (
            <div className="mt-4 flex items-center gap-2 bg-blue-50 border border-blue-200 rounded-xl p-3">
              <TrendingUp className="w-4 h-4 text-blue-500 shrink-0" />
              <p className="text-blue-700 text-sm">
                Histórico cobre <strong>{kmSpan.toLocaleString("pt-BR")} km</strong> de uso documentado.
              </p>
            </div>
          )}
        </div>

        {/* ─── EXPENSES ────────────────────────────────────────── */}
        {expenses.length > 0 && (
          <div className="bg-white rounded-2xl print:rounded-none border border-gray-200 p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-gray-700 font-semibold text-sm uppercase tracking-wider flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-blue-500" /> Gastos do Veículo
              </h2>
              <span className="text-emerald-600 text-xs font-semibold bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                R$ {totalExpenses.toLocaleString("pt-BR", { minimumFractionDigits: 2 })} total
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
              {Object.entries(expensesByCategory).map(([cat, total]) => (
                <div key={cat} className="bg-gray-50 border border-gray-200 rounded-lg p-2 text-center">
                  <p className="text-gray-500 text-[10px] uppercase">{EXPENSE_LABEL[cat] ?? cat}</p>
                  <p className="text-gray-800 font-semibold text-sm mt-0.5">R$ {total.toLocaleString("pt-BR", { minimumFractionDigits: 0 })}</p>
                </div>
              ))}
            </div>
            <div className="space-y-1.5 max-h-64 overflow-y-auto print:max-h-none print:overflow-visible">
              {expenses.map((e) => (
                <div key={e.id} className="flex items-center justify-between text-xs border-b border-gray-100 py-1.5 last:border-0">
                  <div className="flex-1 min-w-0">
                    <span className="text-gray-800 truncate block">{e.description}</span>
                    <span className="text-gray-400 text-[10px]">{EXPENSE_LABEL[e.category] ?? e.category} · {format(new Date(e.expenseDate), "dd/MM/yyyy")}</span>
                  </div>
                  <span className="text-gray-700 font-semibold shrink-0 ml-3">R$ {e.amount.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</span>
                </div>
              ))}
            </div>
          </div>
        )}


        {/* ─── FOOTER ──────────────────────────────────────────── */}
        <div className="bg-white rounded-2xl print:rounded-none border border-gray-200 p-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-emerald-100 rounded-xl flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            </div>
            <div>
              <p className="text-gray-800 font-semibold text-sm">Passaporte verificado pela plataforma VoltiCar</p>
              <p className="text-gray-400 text-xs mt-0.5">
                Gerado em {format(new Date(data.generatedAt), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                {" · "}
                Registrado na Garagem desde {format(new Date(vehicle.createdAt), "MM/yyyy", { locale: ptBR })}
              </p>
            </div>
          </div>
          <div className="mt-4 pt-4 border-t border-gray-100 flex items-center justify-between">
            <div>
              <p className="text-gray-500 text-xs">Link permanente do passaporte:</p>
              <p className="text-blue-600 text-xs font-mono break-all mt-0.5">{data.passportUrl}</p>
            </div>
            <button
              onClick={() => { navigator.clipboard.writeText(data.passportUrl); }}
              className="print:hidden ml-3 shrink-0 text-xs text-blue-600 border border-blue-200 bg-blue-50 hover:bg-blue-100 px-2.5 py-1.5 rounded-lg transition-colors"
            >
              Copiar
            </button>
          </div>
        </div>

        {/* Find workshop CTA */}
        <a
          href={`${BASE}/`}
          className="print:hidden flex items-center justify-between bg-gradient-to-r from-blue-600 to-blue-700 rounded-2xl p-5 text-white hover:from-blue-700 hover:to-blue-800 transition-all"
        >
          <div>
            <p className="font-semibold">Precisa de revisão antes de vender?</p>
            <p className="text-blue-200 text-sm mt-0.5">Encontre oficinas especializadas em EVs e híbridos</p>
          </div>
          <ExternalLink className="w-5 h-5 text-blue-300 shrink-0 ml-3" />
        </a>

        <p className="print:hidden text-center text-gray-400 text-xs pb-4">
          VoltiCar · Garagem Digital · {new Date().getFullYear()}
        </p>
      </div>
    </div>
  );
}
