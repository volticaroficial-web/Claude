import { Link } from "@tanstack/react-router";
import type { GuideMeta } from "./_types";

export const meta: GuideMeta = {
  slug: "wallbox-carregador-residencial-instalacao",
  title: "Wallbox residencial: como instalar carregador de carro elétrico em casa",
  description: "Guia completo de wallbox residencial: potências, disjuntor, aterramento, NR-10, quanto custa e como escolher o carregador certo para seu EV.",
  h1: "Wallbox residencial: como instalar carregador de EV em casa",
  publishedAt: "2026-07-23",
  updatedAt: "2026-07-23",
  category: "Recarga",
  readingMinutes: 8,
  keywords: ["wallbox residencial", "carregador carro elétrico casa", "instalação wallbox", "NR-10 EV", "quanto custa wallbox"],
};

export default function Article() {
  return (
    <>
      <p className="lead">
        Recarga em casa é o que transforma o carro elétrico em uma experiência realmente sem esforço.
        Este guia cobre tudo o que você precisa saber: potência ideal, quadro elétrico, custos e boas
        práticas de instalação — de acordo com normas ABNT e NR-10.
      </p>

      <h2>Wallbox vs cabo portátil (Schuko)</h2>
      <p>
        Todo EV vem com um <strong>cabo de emergência</strong> que liga em tomada residencial 220V padrão
        (Schuko/NBR 14136). Ele funciona, mas entrega apenas 1,8 a 2,5 kW — recarga completa demora 20 a 30
        horas. Serve para emergência ou EVs de bateria pequena (Kwid E-Tech, Dolphin Mini).
      </p>
      <p>
        O <strong>wallbox</strong> é um carregador fixo na parede com conector Tipo 2, potências de 3,7 kW a
        22 kW, proteções elétricas e comunicação com o carro. Recarga completa em 4 a 10 horas.
      </p>

      <h2>Que potência escolher</h2>
      <ul>
        <li><strong>3,7 kW (monofásico 16A):</strong> ideal para PHEV. Recarrega 20-30 km/h.</li>
        <li><strong>7,4 kW (monofásico 32A):</strong> escolha mais comum para BEV. 50-60 km/h de recarga. Cobre uso diário em 3-6h.</li>
        <li><strong>11 kW (trifásico 16A):</strong> requer instalação trifásica. Recarga completa de um BEV em 4-6h.</li>
        <li><strong>22 kW (trifásico 32A):</strong> raro em casa, comum em condomínios comerciais. Nem todos os EVs aceitam AC 22 kW.</li>
      </ul>

      <h2>Requisitos elétricos</h2>
      <p>
        Instalar wallbox <strong>não é serviço de eletricista comum</strong>. Exige:
      </p>
      <ul>
        <li>Disjuntor exclusivo no quadro (monofásico ou trifásico compatível).</li>
        <li>DR (dispositivo residual) de 30 mA tipo A ou tipo B — o carregador exige tipo específico.</li>
        <li>Aterramento adequado (impedância verificada).</li>
        <li>Cabo dimensionado para o comprimento (bitola 6, 10 ou 16 mm² dependendo da corrente e distância).</li>
        <li>Instalador com certificação <strong>NR-10</strong>.</li>
      </ul>
      <p>
        Ignorar esses pontos pode causar aquecimento do cabo, disjuntor disparando ou até incêndio. Instalação
        incorreta invalida a garantia do carregador e, em alguns casos, do próprio veículo.
      </p>

      <h2>Quanto custa em 2026</h2>
      <ul>
        <li>Wallbox 7,4 kW nacional (BYD, WEG, Intelbras): <strong>R$ 1.500 a R$ 3.500</strong>.</li>
        <li>Wallbox premium (ABB, Wallbox Pulsar, Schneider): <strong>R$ 3.500 a R$ 8.000</strong>.</li>
        <li>Instalação profissional NR-10: <strong>R$ 800 a R$ 3.500</strong> (varia com distância do quadro).</li>
        <li>Aumento de demanda contratada (se necessário): <strong>R$ 300 a R$ 1.500</strong> na concessionária.</li>
      </ul>

      <h2>Wallbox em condomínio</h2>
      <p>
        Direito garantido pelo Código Civil, mas precisa de projeto elétrico do condomínio, aprovação em
        assembleia e medidor individual para o consumo. Muitos condomínios já têm infraestrutura pronta —
        pergunte ao síndico. Instalar sem regularizar pode gerar rateio indevido no seu vizinho.
      </p>

      <h2>Recursos que valem pagar mais</h2>
      <ul>
        <li><strong>Wi-Fi + app:</strong> agenda recarga por horário (tarifa branca), monitora consumo.</li>
        <li><strong>Load balancing:</strong> reduz potência automaticamente se outros aparelhos ligarem.</li>
        <li><strong>Modo solar:</strong> ajusta recarga à energia solar disponível em tempo real.</li>
        <li><strong>Chave RFID/PIN:</strong> impede uso por terceiros em garagem compartilhada.</li>
      </ul>

      <h2>Perguntas frequentes</h2>
      <dl>
        <dt>Preciso trocar meu quadro elétrico?</dt>
        <dd>Só se ele estiver cheio ou for antigo (fusíveis). A maioria das casas modernas comporta 7,4 kW adicionais.</dd>
        <dt>Wallbox trifásico compensa se meu EV é monofásico?</dt>
        <dd>Não. Sem carro trifásico ele funcionará em monofásico limitado. Compre o que casa com seu carro atual e o próximo.</dd>
        <dt>Posso instalar do lado de fora?</dt>
        <dd>Sim, quase todos são IP54 ou IP65. Confirme na ficha técnica se será exposto a chuva direta.</dd>
      </dl>

      <h2>Próximos passos</h2>
      <p>
        Encontre uma <Link to="/oficinas">oficina certificada em EV</Link> para orçar instalação com NR-10,
        veja o <Link to="/guia-recarga">guia completo de recarga</Link> e planeje viagens com o{" "}
        <Link to="/mapa-recarga">mapa VoltiCar</Link>.
      </p>
    </>
  );
}