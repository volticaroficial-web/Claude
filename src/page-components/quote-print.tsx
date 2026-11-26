import { useEffect, useState } from "react";
import { useRoute } from "wouter";
import { useServerFn } from "@tanstack/react-start";
import { getQuote, type QuoteFull } from "@/lib/quotes.functions";
import { StatusBadge, fmtBRL, fmtDate } from "./quotes-shared";
import { Loader2, Printer } from "lucide-react";

export default function QuotePrint() {
  const [, params] = useRoute("/orcamentos/:id/imprimir");
  const id = params?.id ? Number(params.id) : null;
  const fetchQ = useServerFn(getQuote);
  const [data, setData] = useState<{ quote: QuoteFull } | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    fetchQ({ data: { id } }).then(setData).catch(e => setErr(e?.message ?? "Erro"));
  }, [id, fetchQ]);

  if (err) return <div className="p-12 text-center text-rose-600">{err}</div>;
  if (!data) return <div className="p-12 text-center"><Loader2 className="inline w-5 h-5 animate-spin" /></div>;

  const q = data.quote;
  const ws = q.workshop_snapshot as any;
  const client = q.client_snapshot as any;
  const veh = q.vehicle_snapshot as any;

  return (
    <div className="bg-gray-100 min-h-screen print:bg-white">
      <style>{`
        @media print {
          .no-print { display: none !important; }
          .a4 { box-shadow: none !important; margin: 0 !important; max-width: 100% !important; }
          @page { size: A4; margin: 14mm; }
          body { background: white; }
        }
        .a4 { width: 210mm; min-height: 297mm; }
      `}</style>

      <div className="no-print sticky top-0 z-10 bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between">
        <p className="text-sm font-semibold">Orçamento #{q.id} — {ws?.name ?? "Oficina"}</p>
        <button onClick={() => window.print()} className="bg-primary hover:bg-primary/90 text-white font-semibold px-4 py-2 rounded-lg text-sm flex items-center gap-2">
          <Printer className="w-4 h-4" /> Imprimir / Salvar PDF
        </button>
      </div>

      <div className="mx-auto a4 bg-white shadow-lg my-8 p-12 print:p-0 print:my-0 print:shadow-none text-gray-900 text-sm">
        {/* Header */}
        <header className="flex items-start justify-between border-b-2 border-gray-900 pb-4 mb-6">
          <div className="flex items-center gap-4">
            {ws?.logo_url && <img src={ws.logo_url} alt={ws.name} className="h-16 w-16 object-contain" />}
            <div>
              <h1 className="text-2xl font-extrabold leading-tight">{ws?.name ?? "Oficina"}</h1>
              {(ws?.city || ws?.state) && <p className="text-xs text-gray-600">{[ws?.city, ws?.state].filter(Boolean).join(" · ")}</p>}
              {(ws?.phone || ws?.whatsapp) && <p className="text-xs text-gray-600">{ws?.phone || ws?.whatsapp}</p>}
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs uppercase font-bold text-gray-500">Orçamento</p>
            <p className="text-3xl font-extrabold text-primary">#{q.id}</p>
            <div className="mt-1"><StatusBadge status={q.status} /></div>
          </div>
        </header>

        {/* Parties */}
        <section className="grid grid-cols-2 gap-6 mb-6">
          <div>
            <p className="text-xs uppercase font-bold text-gray-500 mb-1">Cliente</p>
            <p className="font-semibold">{client?.name ?? "—"}</p>
            {client?.email && <p className="text-xs text-gray-600">{client.email}</p>}
            {client?.phone && <p className="text-xs text-gray-600">{client.phone}</p>}
          </div>
          <div>
            <p className="text-xs uppercase font-bold text-gray-500 mb-1">Veículo</p>
            {veh ? (
              <>
                <p className="font-semibold">{veh.brand} {veh.model} {veh.year ?? ""}</p>
                {veh.plate && <p className="text-xs text-gray-600">Placa: {veh.plate}</p>}
                {veh.km != null && <p className="text-xs text-gray-600">{Number(veh.km).toLocaleString("pt-BR")} km</p>}
                {veh.color && <p className="text-xs text-gray-600">Cor: {veh.color}</p>}
              </>
            ) : <p className="text-xs text-gray-500">Não informado</p>}
          </div>
        </section>

        {q.client_request && (
          <section className="mb-5">
            <p className="text-xs uppercase font-bold text-gray-500 mb-1">Solicitação do cliente</p>
            <p className="text-sm whitespace-pre-line text-gray-800">{q.client_request}</p>
          </section>
        )}

        {/* Items table */}
        <section className="mb-5">
          <p className="text-xs uppercase font-bold text-gray-500 mb-2">Itens</p>
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-gray-100 text-xs uppercase">
                <th className="text-left px-3 py-2 border border-gray-200">Tipo</th>
                <th className="text-left px-3 py-2 border border-gray-200">Descrição</th>
                <th className="text-right px-3 py-2 border border-gray-200 w-14">Qtd</th>
                <th className="text-right px-3 py-2 border border-gray-200 w-24">Unit.</th>
                <th className="text-right px-3 py-2 border border-gray-200 w-28">Total</th>
              </tr>
            </thead>
            <tbody>
              {q.items.length === 0 ? (
                <tr><td colSpan={5} className="text-center px-3 py-4 text-gray-400 border border-gray-200">Sem itens</td></tr>
              ) : q.items.map(it => (
                <tr key={it.id} className="border-b border-gray-100">
                  <td className="px-3 py-2 border border-gray-200 text-xs">{it.kind === "service" ? "Serviço" : "Peça"}</td>
                  <td className="px-3 py-2 border border-gray-200">{it.description}{it.brand ? <span className="text-xs text-gray-500"> · {it.brand}</span> : null}</td>
                  <td className="px-3 py-2 border border-gray-200 text-right">{it.quantity}</td>
                  <td className="px-3 py-2 border border-gray-200 text-right">{fmtBRL(it.unit_price)}</td>
                  <td className="px-3 py-2 border border-gray-200 text-right font-semibold">{fmtBRL(it.total ?? 0)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr><td colSpan={4} className="px-3 py-1.5 text-right text-gray-600">Subtotal</td><td className="px-3 py-1.5 text-right border border-gray-200">{fmtBRL(q.subtotal)}</td></tr>
              {Number(q.discount) > 0 && <tr><td colSpan={4} className="px-3 py-1.5 text-right text-gray-600">Desconto</td><td className="px-3 py-1.5 text-right border border-gray-200 text-rose-600">- {fmtBRL(q.discount)}</td></tr>}
              <tr className="text-base font-extrabold"><td colSpan={4} className="px-3 py-2 text-right">TOTAL</td><td className="px-3 py-2 text-right border-2 border-gray-900 text-primary">{fmtBRL(q.total)}</td></tr>
            </tfoot>
          </table>
        </section>

        {/* Conditions */}
        <section className="grid grid-cols-2 gap-6 mb-6 text-xs">
          {q.estimated_duration && <div><p className="uppercase font-bold text-gray-500 mb-0.5">Prazo</p><p>{q.estimated_duration}</p></div>}
          {q.valid_until && <div><p className="uppercase font-bold text-gray-500 mb-0.5">Validade da proposta</p><p>{fmtDate(q.valid_until)}</p></div>}
          {q.payment_terms && <div className="col-span-2"><p className="uppercase font-bold text-gray-500 mb-0.5">Condições de pagamento</p><p>{q.payment_terms}</p></div>}
          {q.workshop_notes && <div className="col-span-2"><p className="uppercase font-bold text-gray-500 mb-0.5">Observações</p><p className="whitespace-pre-line">{q.workshop_notes}</p></div>}
        </section>

        {/* Signatures */}
        <section className="grid grid-cols-2 gap-8 mt-16 pt-4">
          <div className="border-t border-gray-400 pt-2 text-center text-xs text-gray-600">
            <p>{ws?.name ?? "Oficina"}</p>
            <p>Responsável</p>
          </div>
          <div className="border-t border-gray-400 pt-2 text-center text-xs text-gray-600">
            <p>{client?.name ?? "Cliente"}</p>
            <p>Aprovação do cliente</p>
          </div>
        </section>

        <footer className="mt-8 pt-4 border-t border-gray-200 text-[10px] text-center text-gray-500">
          Documento gerado em {new Date().toLocaleString("pt-BR")} via VoltiCar — orçamentos digitais para veículos elétricos e híbridos.
        </footer>
      </div>
    </div>
  );
}
