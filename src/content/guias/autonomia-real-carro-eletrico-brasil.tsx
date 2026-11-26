import { Link } from "@tanstack/react-router";
import type { GuideMeta } from "./_types";

export const meta: GuideMeta = {
  slug: "autonomia-real-carro-eletrico-brasil",
  title: "Autonomia real de carro elétrico no Brasil: o que esperar na prática",
  description: "Quanto anda de verdade um carro elétrico no Brasil? Compare autonomia PBEV, WLTP e uso real por modelo (BYD, GWM, VW, Renault) e clima.",
  h1: "Autonomia real de carro elétrico no Brasil",
  publishedAt: "2026-07-23",
  updatedAt: "2026-07-23",
  category: "Uso diário",
  readingMinutes: 9,
  keywords: ["autonomia carro elétrico", "quantos km faz carro elétrico", "BYD Dolphin autonomia", "autonomia real EV"],
};

export default function Article() {
  return (
    <>
      <p className="lead">
        A pergunta que todo dono novo de EV faz — <em>"quantos quilômetros meu carro elétrico faz de verdade?"</em> —
        raramente casa com o número da brochura. Este guia mostra como ler cada índice (PBEV, WLTP, EPA), quais
        fatores mais reduzem a autonomia no Brasil e quanto esperar dos modelos mais vendidos.
      </p>

      <h2>PBEV, WLTP e EPA: por que os números divergem</h2>
      <p>
        A autonomia informada no adesivo depende do ciclo de teste usado. No Brasil, o <strong>PBEV/Inmetro</strong>{" "}
        combina ciclo urbano e rodoviário em laboratório, com ar-condicionado desligado. O europeu{" "}
        <strong>WLTP</strong> é mais realista, mas ainda otimista. O americano <strong>EPA</strong> é o mais próximo
        do uso real — costuma ficar 15% a 25% abaixo do WLTP.
      </p>
      <p>
        Regra prática: para estimar autonomia real de rodovia a 110 km/h com ar ligado, tire{" "}
        <strong>25% do valor PBEV</strong> ou <strong>20% do WLTP</strong>. Em cidade, com regeneração ativa,
        os números podem até superar o adesivo.
      </p>

      <h2>O que mais consome bateria no Brasil</h2>
      <ul>
        <li><strong>Velocidade acima de 100 km/h:</strong> a resistência do ar cresce ao quadrado. A 130 km/h um EV pode consumir 40% a mais que a 90 km/h.</li>
        <li><strong>Ar-condicionado:</strong> em dias de 35 °C pode custar 8% a 12% da autonomia.</li>
        <li><strong>Aquecimento (bomba de calor vs resistiva):</strong> menos relevante no Brasil, mas em serra fria pode tirar 10%.</li>
        <li><strong>Piso e pneus:</strong> pneus murchos ou fora do padrão de eficiência energética custam facilmente 5% a 8%.</li>
        <li><strong>Bagageiro de teto e reboque:</strong> reduzem autonomia em 15% a 30%.</li>
      </ul>

      <h2>Autonomia real dos elétricos mais vendidos no Brasil</h2>
      <p>
        Números aproximados de uso misto (cidade + rodovia) com base em relatos de donos e testes independentes.
        Consulte a ficha oficial no adesivo do veículo para valores homologados.
      </p>
      <ul>
        <li><strong>BYD Dolphin Mini (GS):</strong> 180-220 km reais (adesivo 280 km PBEV).</li>
        <li><strong>BYD Dolphin Plus:</strong> 300-340 km reais (adesivo 405 km).</li>
        <li><strong>BYD Yuan Plus (Atto 3):</strong> 340-400 km reais (adesivo 480 km).</li>
        <li><strong>BYD Seal:</strong> 450-520 km reais (adesivo 570-650 km).</li>
        <li><strong>GWM Ora 03:</strong> 260-310 km reais (adesivo 350 km).</li>
        <li><strong>Volvo EX30:</strong> 380-440 km reais (adesivo 480 km).</li>
        <li><strong>Renault Kwid E-Tech:</strong> 160-190 km reais (adesivo 220 km).</li>
        <li><strong>Volkswagen ID.4:</strong> 380-450 km reais (adesivo 500 km).</li>
      </ul>

      <h2>Como medir sua autonomia real</h2>
      <p>
        Todo carro elétrico exibe um consumo em <strong>kWh/100 km</strong> ou <strong>km/kWh</strong>. Divida a
        capacidade útil da bateria (nem toda capacidade nominal é usável) pelo consumo médio para achar a autonomia
        real do seu perfil de direção. Ferramentas OBD-II como as da{" "}
        <Link to="/">VoltiCar</Link>{" "}
        leem o <em>State of Charge</em> (SOC) real, o <em>State of Health</em> (SOH) da bateria e o consumo
        acumulado — informação bem mais precisa que o computador de bordo.
      </p>

      <h2>Planejando viagens longas</h2>
      <p>
        A regra dos 20/80 é a melhor amiga da viagem: chegue ao eletroposto com 20% de bateria e saia com 80%.
        Recarregar de 20% a 80% em ultrarrápido leva 20 a 40 minutos na maioria dos EVs modernos. Use o{" "}
        <Link to="/mapa-recarga">mapa de recarga da VoltiCar</Link>{" "}
        para escolher paradas com conectores CCS2 e potência mínima de 50 kW em rodovias federais.
      </p>

      <h2>Perguntas frequentes</h2>
      <dl>
        <dt>Ar-condicionado consome muita bateria?</dt>
        <dd>Em média 8% a 12% em dias quentes. Menos que em carro a combustão em termos absolutos, mas mais perceptível pois a energia total é menor.</dd>
        <dt>Autonomia cai muito com a bateria envelhecida?</dt>
        <dd>Após 8 anos, a bateria costuma reter 80% a 90% da capacidade — perda perceptível mas dentro da garantia.</dd>
        <dt>Vale mais a pena o modelo com bateria maior?</dt>
        <dd>Depende do uso. Para trajetos urbanos até 60 km/dia, a bateria menor entrega o mesmo dia a dia com menor custo e peso.</dd>
      </dl>

      <h2>Próximos passos</h2>
      <p>
        Já tem um EV? Cadastre seu veículo na <Link to="/">VoltiCar</Link> e use o diagnóstico OBD para medir a
        autonomia real e a saúde da bateria. Está pesquisando modelos? Veja os{" "}
        <Link to="/classificados">classificados de carros elétricos</Link>{" "}
        e as <Link to="/oficinas">oficinas especializadas</Link> perto de você.
      </p>
    </>
  );
}