import { useListLeads } from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, Eye, Star, MessageSquare } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/use-auth";

export default function Dashboard() {
  const { user, loading: authLoading } = useAuth();
  const workshop = user?.workshop;

  const { data: leads = [] } = useListLeads(
    { workshopId: workshop?.id },
    { query: { enabled: !!workshop?.id, queryKey: ["/api/leads", workshop?.id] } }
  );

  if (authLoading) {
    return <Layout><div className="p-8 text-center">Carregando...</div></Layout>;
  }

  if (!workshop) {
    return (
      <Layout>
        <div className="p-8 text-center text-muted-foreground">
          Nenhuma oficina associada a esta conta.
        </div>
      </Layout>
    );
  }

  const newLeads = leads.filter(l => l.status === "new");
  const viewCount = workshop.viewCount ?? 0;
  const whatsappClicks = workshop.whatsappClickCount ?? 0;
  const conversionRate = viewCount > 0 ? (whatsappClicks / viewCount) * 100 : 0;

  return (
    <Layout>
      <div className="container mx-auto px-4 py-8">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold">Dashboard</h1>
            <p className="text-muted-foreground">Visão geral da sua oficina: {workshop.name}</p>
          </div>
          <Badge className="bg-primary/20 text-primary hover:bg-primary/20 border-none px-3 py-1">
            Plano {workshop.plan}
          </Badge>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Novos Contatos</CardTitle>
              <Users className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{newLeads.length}</div>
              <p className="text-xs text-muted-foreground">+{leads.length} no total</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Visualizações</CardTitle>
              <Eye className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{viewCount.toLocaleString("pt-BR")}</div>
              <p className="text-xs text-muted-foreground">total de visitas reais ao perfil</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Avaliação</CardTitle>
              <Star className="h-4 w-4 text-yellow-400" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{workshop.avgRating.toFixed(1)}</div>
              <p className="text-xs text-muted-foreground">{workshop.reviewCount} avaliações</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Conversões</CardTitle>
              <MessageSquare className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{conversionRate.toFixed(1)}%</div>
              <p className="text-xs text-muted-foreground">{whatsappClicks.toLocaleString("pt-BR")} cliques reais no WhatsApp</p>
            </CardContent>
          </Card>
        </div>

        <h2 className="text-xl font-bold mb-4">Leads Recentes</h2>
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-muted-foreground bg-muted/50 border-b uppercase">
                <tr>
                  <th className="px-6 py-4 font-medium">Nome</th>
                  <th className="px-6 py-4 font-medium">Contato</th>
                  <th className="px-6 py-4 font-medium">Serviço</th>
                  <th className="px-6 py-4 font-medium">Data</th>
                  <th className="px-6 py-4 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {leads.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-8 text-center text-muted-foreground">Nenhum lead encontrado</td>
                  </tr>
                ) : (
                  leads.map((lead) => (
                    <tr key={lead.id} className="hover:bg-muted/30">
                      <td className="px-6 py-4 font-medium">{lead.name}</td>
                      <td className="px-6 py-4">
                        <div>{lead.phone}</div>
                        <div className="text-muted-foreground">{lead.email}</div>
                      </td>
                      <td className="px-6 py-4">{lead.serviceType || "-"}</td>
                      <td className="px-6 py-4">{new Date(lead.createdAt).toLocaleDateString()}</td>
                      <td className="px-6 py-4">
                        <Badge variant={lead.status === "new" ? "default" : "secondary"}>
                          {lead.status === "new" ? "Novo" : "Contatado"}
                        </Badge>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </Layout>
  );
}