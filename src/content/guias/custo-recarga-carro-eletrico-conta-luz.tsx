import { Link } from "@tanstack/react-router";
import type { GuideMeta } from "./_types";

export const meta: GuideMeta = {
  slug: "custo-recarga-carro-eletrico-conta-luz",
  title: "Quanto custa recarregar um carro elétrico no Brasil (2026)",
  description: "Calcule o custo real de recarga do seu EV em casa, no eletroposto público e no ultrarrápido. Comparação direta com gasolina e diesel.",
  h1: "Quanto custa recarregar um carro elétrico no Brasil",
  publishedAt: "2026-07-23",
  updatedAt: "2026-07-23",
  category: "Economia",
  readingMinutes: 8,
  keywords: ["custo recarga carro elétrico", "conta de luz EV", "quanto custa carregar carro elétrico", "economia carro elétrico gasolina"],
};

export default function Article() {
  return (
    <>
      <p className="lead">
        Uma das maiores vantagens do carro elétrico é o custo por quilômetro rodado — costuma ficar de
        <strong> 3 a 6 vezes menor</strong> que gasolina. Mas o valor final varia muito conforme onde e quando
        você recarrega. Este guia mostra o cálculo real por tarifa.
      </p>

      <h2>Recarga em casa: a opção mais barata</h2>
      <p>
        O kWh residencial no Brasil varia entre <strong>R$ 0,70 e R$ 1,20</strong> dependendo da concessionária e da
        bandeira tarifária. Um EV consome em média <strong>15 kWh a cada 100 km</strong> em uso urbano. Ou seja:
      </p>
      <ul>
        <li>Custo por 100 km em casa: <strong>R$ 10,50 a R$ 18,00</strong>.</li>
        <li>Um carro popular a gasolina (12 km/l a R$ 6/litro): <strong>R$ 50,00</strong>.</li>
        <li>Economia: <strong>65% a 79%</strong> por quilômetro.</li>
      </ul>

      <h2>Tarifa branca: reduza mais 30-40%</h2>
      <p>
        Se sua distribuidora oferece <strong>tarifa branca</strong>, o kWh à noite (22h-6h) pode custar até 40%
        menos que o horário de ponta. Recarregar programado para madrugada baixa o custo por 100 km para{" "}
        <strong>R$ 6,00 a R$ 12,00</strong>. Todos os EVs modernos permitem programar horário de início e fim.
      </p>

      <h2>Recarga pública AC</h2>
      <p>
        Eletropostos públicos AC (Tipo 2, 7-22 kW) em shoppings e estacionamentos cobram entre{" "}
        <strong>R$ 1,30 e R$ 2,50 por kWh</strong>. Custo por 100 km: <strong>R$ 20,00 a R$ 37,50</strong>.
        Ainda vantajoso, especialmente quando somado ao tempo estacionado que você usaria de qualquer forma.
      </p>

      <h2>Recarga ultrarrápida (DC)</h2>
      <p>
        Pontos DC 50 kW+ em rodovias e concessionárias cobram entre <strong>R$ 2,50 e R$ 4,50 por kWh</strong>.
        Custo por 100 km: <strong>R$ 37,50 a R$ 67,50</strong>. Ainda competitivo com combustão, mas a
        vantagem financeira diminui em viagens longas. Estratégia: recarregue em casa para o dia-a-dia e
        use ultrarrápido apenas em viagem.
      </p>

      <h2>Recarga gratuita: quando ainda existe</h2>
      <p>
        Alguns shoppings, hotéis e concessionárias oferecem recarga gratuita como cortesia. A tendência é
        diminuir — a maioria migrou para modelo pago via app. O{" "}
        <Link to="/mapa-recarga">mapa VoltiCar</Link> mostra qual ponto é gratuito, pago ou requer cadastro.
      </p>

      <h2>Cálculo prático: custo mensal de um dono típico</h2>
      <p>Cenário: 1.500 km/mês, 80% em casa (à noite, tarifa branca) e 20% em rodovia (DC ultrarrápido).</p>
      <ul>
        <li>Casa: 1.200 km × R$ 0,08/km = <strong>R$ 96</strong>.</li>
        <li>DC rodovia: 300 km × R$ 0,50/km = <strong>R$ 150</strong>.</li>
        <li><strong>Total: R$ 246/mês</strong> — contra R$ 750 do mesmo trajeto a gasolina.</li>
      </ul>

      <h2>Instalação de wallbox: investimento e retorno</h2>
      <p>
        Um wallbox residencial de 7-11 kW custa entre <strong>R$ 3.500 e R$ 7.000</strong> com instalação
        (varia com distância do quadro, disjuntor dedicado e demanda contratada). Payback típico: 12 a 24
        meses para quem roda 1.500 km/mês. Consulte uma <Link to="/oficinas">oficina certificada</Link> —
        instalação por eletricista sem NR-10 pode invalidar a garantia do carro.
      </p>

      <h2>Perguntas frequentes</h2>
      <dl>
        <dt>Preciso aumentar a demanda contratada para instalar wallbox?</dt>
        <dd>Depende. Wallbox de 7 kW monofásico geralmente não exige. Trifásico 11 kW+ costuma pedir aumento.</dd>
        <dt>Vale a pena painel solar para recarregar EV?</dt>
        <dd>Sim. Um sistema de 4-6 kWp cobre o consumo elétrico de casa + 1.500 km/mês, com payback de 4-6 anos.</dd>
        <dt>Recarregar todo dia estraga a bateria?</dt>
        <dd>Não. O que reduz vida útil é recarregar sempre a 100% ou descarregar até 0%. Manter entre 20% e 80% é ideal.</dd>
      </dl>

      <h2>Próximos passos</h2>
      <p>
        Calcule o custo do seu perfil com o app VoltiCar (leitura OBD em tempo real do consumo), planeje
        recargas no <Link to="/mapa-recarga">mapa de eletropostos</Link> e descubra{" "}
        <Link to="/oficinas">oficinas homologadas</Link> para instalação de wallbox.
      </p>
    </>
  );
}