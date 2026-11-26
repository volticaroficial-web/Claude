import { Layout } from "@/components/layout";

export default function SobrePage() {
  return (
    <Layout>
      <article className="max-w-3xl mx-auto px-4 py-10 prose prose-slate">
        <h1 className="fluid-3xl font-bold mb-2">Sobre a VoltiCar</h1>
        <p className="text-sm text-gray-500 mb-8">Mobilidade elétrica em um só lugar</p>

        <p>
          A VoltiCar é uma plataforma digital dedicada à mobilidade elétrica no Brasil,
          reunindo informações sobre veículos eletrificados, oficinas especializadas,
          classificados e um mapa colaborativo de pontos de recarga.
        </p>

        <h2 className="text-xl font-bold mt-8 mb-2">Fontes de dados</h2>
        <p>
          O mapa de recarga da VoltiCar combina dados enviados pela nossa comunidade
          com informações disponibilizadas publicamente pelo Open Charge Map.
        </p>

        <h2 className="text-xl font-bold mt-8 mb-2">Atribuição — Open Charge Map</h2>
        <p>
          Parte dos pontos de recarga exibidos no mapa é fornecida por{" "}
          <a
            href="https://openchargemap.org"
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary underline"
          >
            Open Charge Map
          </a>
          , sob licença{" "}
          <a
            href="https://creativecommons.org/licenses/by-sa/4.0/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary underline"
          >
            Creative Commons Attribution-ShareAlike 4.0 (CC BY-SA 4.0)
          </a>
          . Agradecemos à comunidade do Open Charge Map por manter esse acervo aberto.
        </p>
      </article>
    </Layout>
  );
}
