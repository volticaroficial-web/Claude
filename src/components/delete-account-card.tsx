import { useState } from "react";
import { useLocation } from "wouter";
import { AlertTriangle, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/hooks/use-toast";
import { useServerFn } from "@tanstack/react-start";
import { deleteMyAccount } from "@/lib/account.functions";
import { useAuth } from "@/hooks/use-auth";

const CONFIRM_WORD = "EXCLUIR";

export function DeleteAccountCard() {
  const [, navigate] = useLocation();
  const { logout } = useAuth();
  const remove = useServerFn(deleteMyAccount);
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleDelete() {
    if (confirm.trim().toUpperCase() !== CONFIRM_WORD) {
      toast({ title: `Digite ${CONFIRM_WORD} para confirmar`, variant: "destructive" });
      return;
    }
    setBusy(true);
    try {
      await remove({ data: {} } as any);
      toast({ title: "Conta excluída", description: "Todos os seus dados foram removidos." });
      try { await logout(); } catch {}
      navigate("/");
    } catch (e: any) {
      toast({
        title: "Não foi possível excluir",
        description: e?.message || "Tente novamente em alguns instantes.",
        variant: "destructive",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="bg-card border border-destructive/30 rounded-2xl p-5 mb-6">
      <h2 className="fluid-lg font-bold flex items-center gap-2 mb-1">
        <AlertTriangle className="w-5 h-5 text-destructive" />
        Conta
      </h2>
      <p className="text-sm text-muted-foreground mb-4">
        Excluir sua conta remove permanentemente seu perfil, veículos, sessões OBD, mensagens,
        favoritos e notificações. Esta ação não pode ser desfeita.
      </p>

      {!open ? (
        <Button variant="outline" className="border-destructive/40 text-destructive hover:bg-destructive/10" onClick={() => setOpen(true)}>
          <Trash2 className="w-4 h-4 mr-1.5" />
          Excluir minha conta
        </Button>
      ) : (
        <div className="space-y-3">
          <label className="block text-sm font-medium">
            Digite <span className="font-bold">{CONFIRM_WORD}</span> para confirmar
          </label>
          <Input
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder={CONFIRM_WORD}
            autoCapitalize="characters"
          />
          <div className="flex flex-wrap gap-2">
            <Button variant="destructive" onClick={handleDelete} disabled={busy}>
              {busy ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Trash2 className="w-4 h-4 mr-1.5" />}
              Excluir definitivamente
            </Button>
            <Button variant="ghost" onClick={() => { setOpen(false); setConfirm(""); }} disabled={busy}>
              Cancelar
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}