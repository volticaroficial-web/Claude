import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { sendPublishingGuide } from "@/lib/guide-email.functions";
import { Layout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Mail, Loader2, CheckCircle2 } from "lucide-react";

export const Route = createFileRoute("/guia-app")({
  component: GuiaAppPage,
  head: () => ({ meta: [{ title: "Guia de publicação do app — VoltiCar" }] }),
});

function GuiaAppPage() {
  const send = useServerFn(sendPublishingGuide);
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function handleSend() {
    setLoading(true);
    try {
      const r = await send();
      setSentTo(r.sentTo);
      toast({ title: "Email enviado!", description: `Enviado para ${r.sentTo}` });
    } catch (e: any) {
      toast({ title: "Falha ao enviar", description: e.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }

  return (
    <Layout>
      <div className="max-w-2xl mx-auto py-12 px-4">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5 text-primary" /> Guia completo de publicação
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-muted-foreground">
              Clique no botão abaixo pra receber por email o guia completo de publicação
              da VoltiCar na Google Play (Android), os textos da loja, o checklist de tudo
              que falta e as instruções pra ativar iOS depois.
            </p>
            <Button onClick={handleSend} disabled={loading} size="lg" className="w-full">
              {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Mail className="h-4 w-4 mr-2" />}
              Enviar guia pro meu email
            </Button>
            {sentTo && (
              <div className="flex items-center gap-2 text-sm text-green-600 bg-green-50 p-3 rounded-lg">
                <CheckCircle2 className="h-4 w-4" /> Email enviado para <strong>{sentTo}</strong>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
