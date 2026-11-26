import { Link } from "@tanstack/react-router";
import type { GuideMeta } from "./_types";

export const meta: GuideMeta = {
  slug: "carro-hibrido-vs-eletrico-brasil",
  title: "Carro híbrido vs elétrico: qual vale mais a pena no Brasil",
  description: "Comparativo objetivo entre híbridos leves, HEV, PHEV e BEV no Brasil. Custo, autonomia, incentivos e perfil de uso ideal para cada categoria.",
  h1: "Híbrido vs elétrico: qual vale mais a pena no Brasil",
  publishedAt: "2026-07-23",
  updatedAt: "2026-07-23",
  category: "Comparativos",
  readingMinutes: 9,
  keywords: ["híbrido vs elétrico", "PHEV vs BEV", "carro híbrido Brasil", "HEV plug-in", "qual comprar híbrido ou elétrico"],
};

export default function Article() {
  return (
    <>
      <p className="lead">
        A dúvida assombra quem quer eletrificar: híbrido ou 100% elétrico? Não existe resposta universal —
        depende do seu perfil de uso, orçamento, acesso a recarga e tolerância a viagens longas. Este guia
        explica cada tipo e o cenário ideal para cada um.
      </p>

      <h2>Os quatro tipos que chegam ao Brasil</h2>
      <ul>
        <li><strong>MHEV (Mild Hybrid):</strong> motor a combustão + gerador-motor 48V pequeno. Não anda no elétrico. Ex: Corolla Cross MHEV.</li>
        <li><strong>HEV (Full Hybrid):</strong> combustão + elétrico, sem tomada. Anda pouco no elétrico (2-3 km). Ex: Corolla Hybrid, Prius, HR-V e:HEV.</li>
        <li><strong>PHEV (Plug-in Hybrid):</strong> combustão + elétrico + tomada. 30 a 100 km só no elétrico. Ex: BYD Song Plus DM-i, Jeep Commander Plug-in.</li>
        <li><strong>BEV (100% elétrico):</strong> só motor elétrico e bateria. Ex: BYD Dolphin, GWM Ora, Volvo EX30.</li>
      </ul>

      <h2>Custo total de propriedade</h2>
      <p>
        Comparando 5 anos de uso, 1.500 km/mês, incluindo compra, combustível/energia, manutenção e revenda:
      </p>
      <ul>
        <li><strong>Combustão flex:</strong> ~R$ 12.000/ano em combustível + R$ 3.000/ano em manutenção.</li>
        <li><strong>HEV:</strong> ~R$ 8.000/ano em combustível + R$ 2.500/ano manutenção. Compra 20-30% mais cara.</li>
        <li><strong>PHEV:</strong> ~R$ 3.500/ano se recarregar diariamente + R$ 2.500 manutenção. Compra 40-60% mais cara.</li>
        <li><strong>BEV:</strong> ~R$ 2.500/ano em energia + R$ 1.500 manutenção. Compra 30-80% mais cara, mas IPVA menor em vários estados.</li>
      </ul>

      <h2>Perfis ideais</h2>
      <h3>BEV puro (recomendado se…)</h3>
      <ul>
        <li>Você tem tomada em casa ou trabalho.</li>
        <li>Faz até 300 km/dia com paradas planejáveis.</li>
        <li>Vive em capital com infraestrutura de recarga.</li>
        <li>Prioriza custo por km e baixa manutenção.</li>
      </ul>

      <h3>PHEV (recomendado se…)</h3>
      <ul>
        <li>Faz até 50 km/dia na cidade + viagens longas mensais.</li>
        <li>Tem tomada em casa mas não confia no mapa de recarga da sua rota.</li>
        <li>Quer o menor consumo urbano possível sem depender de eletroposto público.</li>
      </ul>

      <h3>HEV (recomendado se…)</h3>
      <ul>
        <li>Não tem onde recarregar.</li>
        <li>Faz muitas viagens em cidades sem infraestrutura.</li>
        <li>Quer economia de combustível sem mudar hábitos.</li>
      </ul>

      <h2>Incentivos fiscais no Brasil</h2>
      <p>
        Vários estados isentam ou reduzem IPVA para BEVs (SP 0%, RJ 0%, MG isento em muitos casos, DF 0%).
        PHEVs têm redução menor. HEV puros geralmente pagam integralmente. IPI federal para importados voltou
        a ser progressivo em 2024 conforme conteúdo local — verifique a versão atual antes de comprar.
      </p>

      <h2>Recarga: o divisor de águas</h2>
      <p>
        Se você não tem <em>garantia</em> de recarregar em casa, comece com HEV ou PHEV. Um EV puro sem
        wallbox residencial vira dor de cabeça (recarga pública toda semana, tempo perdido). Consulte o{" "}
        <Link to="/mapa-recarga">mapa VoltiCar</Link> para ver se sua região tem cobertura suficiente antes
        de decidir.
      </p>

      <h2>Perguntas frequentes</h2>
      <dl>
        <dt>PHEV precisa recarregar?</dt>
        <dd>Não é obrigatório — ele funciona a gasolina. Mas sem recarregar, o consumo fica igual ou pior que um HEV, porque você carrega peso extra da bateria.</dd>
        <dt>Híbrido dá para viajar tranquilo?</dt>
        <dd>Sim. HEVs e PHEVs viajam qualquer distância como carro a combustão, sem depender de eletroposto.</dd>
        <dt>Elétrico serve para Uber?</dt>
        <dd>Excelente por custo/km, mas exige planejamento de recarga durante o dia. Muitos motoristas fazem 2 recargas curtas em horários vagos.</dd>
      </dl>

      <h2>Próximos passos</h2>
      <p>
        Explore os <Link to="/classificados">classificados de EV e híbridos</Link>, veja o{" "}
        <Link to="/mapa-recarga">mapa de recarga</Link> da sua região e agende revisão em uma{" "}
        <Link to="/oficinas">oficina especializada</Link> antes de fechar negócio.
      </p>
    </>
  );
}