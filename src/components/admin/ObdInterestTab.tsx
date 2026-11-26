import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Bell, Download, RefreshCw, Loader2, Mail, Phone, Smartphone, Car } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Lead {
  id: string;
  name: string;
  email: string;
  phone: string;
  device: string | null;
  vehicle: string | null;
  has_dongle: boolean;
  notes: string | null;
  user_agent: string | null;
  source: string | null;
  created_at: string;
}

export default function ObdInterestTab() {
  const [rows, setRows] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("obd_interest_leads" as any)
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500);
    if (!error && data) setRows(data as unknown as Lead[]);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const exportCsv = () => {
    const header = "Data;Nome;Email;Telefone;Aparelho;Veiculo;Dongle;Observacao\n";
    const body = rows
      .map((r) =>
        [
          new Date(r.created_at).toLocaleString("pt-BR"),
          r.name,
          r.email,
          r.phone,
          r.device ?? "",
          r.vehicle ?? "",
          r.has_dongle ? "Sim" : "Não",
          (r.notes ?? "").replace(/[\n;]/g, " "),
        ]
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(";"),
      )
      .join("\n");
    const blob = new Blob([header + body], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `obd-interessados-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <div className="p-2 bg-emerald-100 rounded-lg">
            <Bell className="h-5 w-5 text-emerald-600" />
          </div>
          <div>
            <h2 className="font-bold">Interessados no OBD</h2>
            <p className="text-xs text-muted-foreground">
              {rows.length} cadastro{rows.length === 1 ? "" : "s"} — lançamento OBD2
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={load} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-1 ${loading ? "animate-spin" : ""}`} />
            Atualizar
          </Button>
          <Button size="sm" onClick={exportCsv} disabled={!rows.length}>
            <Download className="h-4 w-4 mr-1" /> CSV
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12 text-muted-foreground">
          <Loader2 className="w-5 h-5 animate-spin mr-2" /> Carregando...
        </div>
      ) : rows.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground border border-dashed rounded-lg">
          Nenhum interessado ainda.
        </div>
      ) : (
        <div className="space-y-2">
          {rows.map((r) => (
            <div key={r.id} className="bg-white border rounded-lg p-3 hover:shadow-sm transition">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900">{r.name}</p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1 text-xs text-slate-600">
                    <span className="flex items-center gap-1"><Mail className="w-3 h-3" />{r.email}</span>
                    <span className="flex items-center gap-1"><Phone className="w-3 h-3" />{r.phone}</span>
                    {r.device && (
                      <span className="flex items-center gap-1"><Smartphone className="w-3 h-3" />{r.device}</span>
                    )}
                    {r.vehicle && (
                      <span className="flex items-center gap-1"><Car className="w-3 h-3" />{r.vehicle}</span>
                    )}
                  </div>
                  {r.notes && <p className="text-xs text-slate-500 mt-1 italic">"{r.notes}"</p>}
                </div>
                <div className="text-right text-[11px] text-slate-400">
                  <div>{new Date(r.created_at).toLocaleString("pt-BR")}</div>
                  {r.has_dongle && (
                    <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-semibold">
                      Já tem dongle
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
