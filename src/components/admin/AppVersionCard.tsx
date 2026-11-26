/**
 * Controle de versão do app no admin: define a versão mínima (aviso
 * obrigatório) e a recomendada (aviso leve) por plataforma, e dispara push
 * de "atualize o app" apenas para quem está desatualizado.
 */
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, ArrowUpCircle, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import {
  getAppVersionPolicy,
  saveAppVersionPolicy,
  notifyOutdatedUsers,
  type AppVersionPolicy,
} from "@/lib/app-version.functions";

const EMPTY: AppVersionPolicy = {
  ios: { min: "", latest: "", url: "" },
  android: { min: "", latest: "", url: "" },
};

export function AppVersionCard() {
  const qc = useQueryClient();
  const [form, setForm] = useState<AppVersionPolicy>(EMPTY);
  const [title, setTitle] = useState("Nova versão da VoltiCar");
  const [body, setBody] = useState("Atualize o app para receber as últimas melhorias.");

  const policyQ = useQuery({
    queryKey: ["app-version-policy"],
    queryFn: () => getAppVersionPolicy(),
  });

  useEffect(() => {
    if (policyQ.data) setForm(policyQ.data);
  }, [policyQ.data]);

  const saveM = useMutation({
    mutationFn: () => saveAppVersionPolicy({ data: form }),
    onSuccess: () => {
      toast.success("Política de versão salva.");
      qc.invalidateQueries({ queryKey: ["app-version-policy"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const notifyM = useMutation({
    mutationFn: () => notifyOutdatedUsers({ data: { title, body } }),
    onSuccess: (r) =>
      toast.success(`Push enviado: ${r.sent} aparelhos, ${r.users} usuários desatualizados.`),
    onError: (e: Error) => toast.error(e.message),
  });

  const set = (plat: "ios" | "android", field: "min" | "latest" | "url", value: string) =>
    setForm((f) => ({ ...f, [plat]: { ...f[plat], [field]: value } }));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <ArrowUpCircle className="h-4 w-4" /> Versão do app
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {(["ios", "android"] as const).map((plat) => (
          <div key={plat} className="grid grid-cols-1 md:grid-cols-3 gap-2">
            <div>
              <Label className="text-xs capitalize">{plat} — versão mínima</Label>
              <Input
                value={form[plat].min}
                onChange={(e) => set(plat, "min", e.target.value)}
                placeholder="1.0"
              />
            </div>
            <div>
              <Label className="text-xs">Recomendada</Label>
              <Input
                value={form[plat].latest}
                onChange={(e) => set(plat, "latest", e.target.value)}
                placeholder="1.2"
              />
            </div>
            <div>
              <Label className="text-xs">Link da loja</Label>
              <Input value={form[plat].url} onChange={(e) => set(plat, "url", e.target.value)} />
            </div>
          </div>
        ))}
        <Button size="sm" onClick={() => saveM.mutate()} disabled={saveM.isPending}>
          {saveM.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Salvar política
        </Button>

        <div className="border-t pt-3 space-y-2">
          <Label className="text-xs">Aviso de atualização (só quem está desatualizado)</Label>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Título" />
          <Input value={body} onChange={(e) => setBody(e.target.value)} placeholder="Mensagem" />
          <Button
            size="sm"
            variant="outline"
            onClick={() => notifyM.mutate()}
            disabled={notifyM.isPending}
          >
            {notifyM.isPending ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Send className="h-4 w-4 mr-2" />
            )}
            Notificar desatualizados
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
