import { Link } from "@tanstack/react-router";
import type { GuideMeta } from "./_types";

export const meta: GuideMeta = {
  slug: "carregador-byd-dolphin-mini",
  title: "Carregador para BYD Dolphin Mini: qual wallbox escolher e tempos de recarga",
  description:
    "Guia do carregador do BYD Dolphin Mini: potência máxima aceita em AC e DC, wallbox ideal, requisitos elétricos da instalação e tempos reais de recarga.",
  h1: "Carregador para BYD Dolphin Mini: wallbox, instalação e tempos de recarga",
  publishedAt: "2026-07-29",
  updatedAt: "2026-07-29",
  category: "Recarga",
  readingMinutes: 7,
  keywords: [
    "carregador byd dolphin mini",
    "wallbox dolphin mini",
    "recarga byd dolphin mini",
    "tempo de recarga dolphin mini",
    "instalação carregador dolphin mini",
  ],
};

export default function Article() {
  return (
    <>
      <p className="lead">
        O BYD Dolphin Mini é hoje o elétrico mais vendido do Brasil, e a dúvida mais comum de quem
        compra é simples: qual carregador instalar em casa? Este guia reúne o que o carro aceita de
        fato, o wallbox que faz sentido, o que a instalação exige e quanto tempo cada cenário leva.
      </p>

      <h2>O que o Dolphin Mini aceita de recarga</h2>
      <p>
        O Dolphin Mini usa bateria LFP (Blade) de aproximadamente <strong>38 kWh</strong> e traz dois
        conectores no mesmo padrão brasileiro:
      </p>
      <ul>
        <li><strong>AC — Tipo 2 (IEC 62196-2):</strong> aceita até cerca de <strong>7 kW monofásico</strong>. Wallbox de 11 ou 22 kW não acelera a recarga, o carro limita.</li>
        <li><strong>DC — CCS2:</strong> aceita até cerca de <strong>65 kW</strong> de pico em corrente contínua. Eletroposto de 150 kW não entrega mais que isso.</li>
      </ul>
      <p>
        Essa é a informação que mais economiza dinheiro: <strong>não compre wallbox trifásico caro</strong>
        para este carro. Um 7,4 kW monofásico já atinge o teto do veículo.
      </p>

      <h2>Tempos de recarga reais</h2>
      <table>
        <thead>
          <tr>
            <th>Cenário</th>
            <th>Potência</th>
            <th>0–100% (aprox.)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Cabo de emergência (tomada 220V)</td>
            <td>1,8–2,3 kW</td>
            <td>18–22 h</td>
          </tr>
          <tr>
            <td>Wallbox 3,7 kW (16A monofásico)</td>
            <td>3,7 kW</td>
            <td>10–11 h</td>
          </tr>
          <tr>
            <td>Wallbox 7,4 kW (32A monofásico)</td>
            <td>~7 kW</td>
            <td>5–6 h</td>
          </tr>
          <tr>
            <td>Eletroposto DC (CCS2)</td>
            <td>até ~65 kW</td>
            <td>30–40 min (20–80%)</td>
          </tr>
        </tbody>
      </table>
      <p>
        Os tempos variam com temperatura, estado de carga inicial e limitação da rede. A curva de
        recarga DC cai bastante acima de 80%, então em viagem compensa parar mais vezes por menos tempo.
      </p>

      <h2>Qual wallbox escolher</h2>
      <ul>
        <li><strong>Uso urbano, roda até 60 km/dia:</strong> 3,7 kW resolve. Uma noite recupera muito mais do que você gastou.</li>
        <li><strong>Uso intenso ou duas recargas no mesmo dia:</strong> 7,4 kW monofásico — o melhor custo-benefício para o Dolphin Mini.</li>
        <li><strong>Vai trocar de carro em breve por um EV maior:</strong> aí sim considere 11 kW trifásico, pensando no próximo veículo, não neste.</li>
      </ul>
      <p>
        Prefira wallbox com <strong>conector Tipo 2</strong>, cabo fixo de 5 m, grau de proteção IP54 ou
        superior e app para agendar recarga em horário de tarifa mais barata.
      </p>

      <h2>Requisitos da instalação</h2>
      <ul>
        <li>Circuito exclusivo com disjuntor dedicado (32A para wallbox de 7,4 kW).</li>
        <li>DR (diferencial residual) de 30 mA — verifique se o fabricante exige tipo A ou tipo B.</li>
        <li>Cabo dimensionado pela distância até o quadro (normalmente 6 mm² ou 10 mm²).</li>
        <li>Aterramento verificado.</li>
        <li>Instalador com certificação <strong>NR-10</strong>.</li>
      </ul>
      <p>
        Em condomínio, é preciso projeto elétrico e medição individual do consumo. Confirme a demanda
        contratada com a concessionária antes de fechar a compra do wallbox.
      </p>

      <h2>Quanto custa</h2>
      <ul>
        <li>Wallbox BYD 7 kW ou equivalente nacional: <strong>R$ 1.500 a R$ 3.500</strong>.</li>
        <li>Instalação NR-10: <strong>R$ 800 a R$ 3.500</strong>, dependendo da distância do quadro.</li>
        <li>Custo por recarga completa (38 kWh a R$ 0,95/kWh): cerca de <strong>R$ 36</strong> — algo em torno de R$ 0,12/km.</li>
      </ul>

      <h2>Perguntas frequentes</h2>
      <dl>
        <dt>Posso carregar só na tomada comum?</dt>
        <dd>
          Dá, mas apenas em tomada 220V de circuito próprio e bem dimensionada. Como recurso diário
          permanente não é recomendado: o cabo e a tomada aquecem por muitas horas seguidas.
        </dd>
        <dt>Wallbox de 22 kW carrega mais rápido?</dt>
        <dd>Não neste carro. O carregador interno do Dolphin Mini limita em torno de 7 kW em AC.</dd>
        <dt>Recarga rápida DC estraga a bateria?</dt>
        <dd>
          A bateria LFP tolera bem DC ocasional. Para o dia a dia, o AC lento continua sendo o melhor
          para longevidade, e manter entre 20% e 90% ajuda.
        </dd>
        <dt>Preciso de adaptador em eletropostos?</dt>
        <dd>Não. Tipo 2 e CCS2 são o padrão dos eletropostos brasileiros.</dd>
      </dl>

      <h2>Próximos passos</h2>
      <p>
        Veja o <Link to="/guia/$slug" params={{ slug: "wallbox-carregador-residencial-instalacao" }}>guia completo de wallbox residencial</Link>,
        encontre uma <Link to="/oficinas">oficina certificada</Link> para a instalação com NR-10 e
        planeje viagens pelo <Link to="/mapa-recarga">mapa de recarga VoltiCar</Link>.
      </p>
    </>
  );
}