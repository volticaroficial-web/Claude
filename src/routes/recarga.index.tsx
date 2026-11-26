import { createFileRoute, Link } from "@tanstack/react-router";
import { SEO_CITIES } from "@/lib/programmatic-seo.functions";

export const Route = createFileRoute("/recarga/")({
  head: () => {
    const url = "https://hub.volticar.com.br/recarga";
    const title = "Recarga de carro elétrico no Brasil por cidade | VoltiCar";
    const description = "Encontre eletropostos por cidade: Brasília, Goiânia, São Paulo, Rio, Fortaleza e mais. Potência, conectores e preços atualizados na VoltiCar.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { name: "keywords", content: "recarga carro elétrico, eletroposto por cidade, posto de recarga brasil, carregador elétrico brasil" },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:url", content: url },
        { property: "og:type", content: "website" },
      ],
      links: [{ rel: "canonical", href: url }],
    };
  },
  component: RecargaIndex,
});

function RecargaIndex() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 space-y-8">
      <header className="space-y-3">
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight">Recarga de carro elétrico por cidade</h1>
        <p className="text-base md:text-lg text-muted-foreground">
          Selecione uma cidade para ver a lista atualizada de eletropostos, potência (kW), conectores e preços reais.
          Ou abra o <Link to="/mapa-recarga" className="underline hover:text-primary">mapa completo do Brasil</Link>.
        </p>
      </header>
      <section>
        <h2 className="text-xl font-semibold mb-4">Cidades disponíveis</h2>
        <ul className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
          {SEO_CITIES.map((c) => (
            <li key={c.slug}>
              <Link
                to="/recarga/$cidade"
                params={{ cidade: c.slug }}
                className="block rounded-lg border p-3 hover:border-primary hover:bg-primary/5 transition"
              >
                <span className="font-semibold">{c.name}</span>
                <span className="text-xs text-muted-foreground ml-2">{c.state}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}