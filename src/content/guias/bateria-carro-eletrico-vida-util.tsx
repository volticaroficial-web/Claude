import { Link } from "@tanstack/react-router";
import type { GuideMeta } from "./_types";

export const meta: GuideMeta = {
  slug: "bateria-carro-eletrico-vida-util",
  title: "Bateria de carro elétrico: quanto dura e como preservar",
  description: "Vida útil real da bateria de tração, garantias no Brasil, como medir o State of Health (SoH) e boas práticas para durar mais.",
  h1: "Bateria de carro elétrico: vida útil e como preservar",
  publishedAt: "2026-07-23",
  updatedAt: "2026-07-23",
  category: "Bateria",
  readingMinutes: 9,
  keywords: ["bateria carro elétrico vida útil", "state of health bateria", "SoH EV", "garantia bateria BYD", "trocar bateria carro elétrico"],
};

export default function Article() {
  return (
    <>
      <p className="lead">
        A bateria de tração é o componente mais caro do carro elétrico. Saber como ela envelhece, o que a
        acelera e como medir sua saúde real é essencial — tanto para quem tem quanto para quem vai comprar
        um EV usado.
      </p>

      <h2>Vida útil esperada</h2>
      <p>
        Baterias de íon-lítio de tração modernas (NMC, NCA, LFP) duram <strong>8 a 15 anos</strong> ou
        <strong> 200.000 a 500.000 km</strong> mantendo pelo menos 80% da capacidade original. As baterias
        <strong> LFP (Lítio-Ferro-Fosfato)</strong>, usadas na maioria dos BYD e no BYD Dolphin, são as mais
        duráveis — resistem a mais ciclos e a temperaturas altas.
      </p>

      <h2>Garantias no Brasil</h2>
      <ul>
        <li><strong>BYD:</strong> 8 anos ou 160.000 km, 70% de capacidade mínima.</li>
        <li><strong>GWM:</strong> 8 anos ou 160.000 km.</li>
        <li><strong>Volvo:</strong> 8 anos ou 160.000 km.</li>
        <li><strong>Volkswagen:</strong> 8 anos ou 160.000 km, 70% de retenção.</li>
        <li><strong>Renault:</strong> 8 anos ou 160.000 km no Kwid E-Tech.</li>
        <li><strong>Nissan Leaf:</strong> 8 anos ou 160.000 km — cobria capacidade abaixo de 9 barras (~66%).</li>
      </ul>

      <h2>State of Health (SoH): o número que importa</h2>
      <p>
        SoH é a porcentagem de capacidade útil restante em relação à bateria nova. Um EV com{" "}
        <strong>SoH 92%</strong> após 5 anos e 80.000 km está excelente. Abaixo de 80% em EVs modernos é
        sinal de desgaste acelerado — investigue histórico de recarga rápida frequente ou defeito celular.
      </p>
      <p>
        O SoH não aparece no painel — é lido via OBD-II com scanner compatível. A{" "}
        <Link to="/">VoltiCar</Link> oferece leitura OBD nativa em EVs BYD, GWM, Volvo, Renault, VW e Nissan.
        Antes de comprar um usado, exija o laudo de SoH.
      </p>

      <h2>O que acelera o envelhecimento</h2>
      <ul>
        <li><strong>Recarga rápida DC frequente:</strong> aquece a bateria. Uso ocasional (viagens) tudo bem; diário todos os dias reduz vida útil em 10-20%.</li>
        <li><strong>Ficar em 100% por muito tempo:</strong> mantém as células em stress químico. Programe para 80% no dia-a-dia.</li>
        <li><strong>Descarregar até 0%:</strong> agride as células. Deixar abaixo de 10% por dias é pior.</li>
        <li><strong>Calor extremo:</strong> baterias sem gerenciamento térmico ativo (Nissan Leaf antigo) sofrem em cidades quentes.</li>
        <li><strong>Carro parado por meses com 100% ou 0%:</strong> pior cenário. Deixe entre 40% e 60% se for guardar.</li>
      </ul>

      <h2>Boas práticas para preservar</h2>
      <ul>
        <li>Recarregue diariamente entre 20% e 80%.</li>
        <li>Use DC ultrarrápido apenas em viagem.</li>
        <li>Se for viajar longe, recarregue até 100% pouco antes de sair — não deixe a noite inteira.</li>
        <li>Estacione à sombra em dias muito quentes.</li>
        <li>Faça revisão do sistema de arrefecimento da bateria conforme manual.</li>
      </ul>

      <h2>Quanto custa trocar a bateria</h2>
      <p>
        Fora da garantia, a substituição custa entre <strong>R$ 50 mil e R$ 150 mil</strong> dependendo do modelo.
        Alguns fabricantes já oferecem reparo modular (troca só das células defeituosas), com custo de{" "}
        <strong>R$ 8 mil a R$ 25 mil</strong>. A tendência é queda de preço com o crescimento do mercado.
      </p>

      <h2>Bateria e valor de revenda</h2>
      <p>
        SoH afeta diretamente o preço de um EV usado. Um veículo com laudo comprovando SoH acima de 90%
        vale 10% a 20% mais que um sem laudo. Compradores estão cada vez mais informados — fornecer o
        laudo se tornou padrão nos <Link to="/classificados">classificados de EV</Link>.
      </p>

      <h2>Perguntas frequentes</h2>
      <dl>
        <dt>Bateria LFP realmente é melhor?</dt>
        <dd>Para longevidade e segurança térmica, sim. Para densidade energética (autonomia por peso), NMC ainda leva vantagem.</dd>
        <dt>Posso deixar meu EV descarregado por semanas?</dt>
        <dd>Não. Deixe entre 40% e 60% se for guardar. Bateria zerada por meses pode ser irrecuperável.</dd>
        <dt>Frio prejudica a bateria?</dt>
        <dd>Frio extremo reduz autonomia temporariamente, mas não desgasta permanentemente. Calor persistente é bem pior.</dd>
      </dl>

      <h2>Próximos passos</h2>
      <p>
        Meça o SoH do seu EV com o diagnóstico OBD da <Link to="/">VoltiCar</Link>, agende revisão em uma{" "}
        <Link to="/oficinas">oficina certificada</Link> ou consulte os{" "}
        <Link to="/classificados">classificados</Link> — sempre com laudo de bateria.
      </p>
    </>
  );
}