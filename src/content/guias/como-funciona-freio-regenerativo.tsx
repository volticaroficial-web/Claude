import { Link } from "@tanstack/react-router";
import type { GuideMeta } from "./_types";

export const meta: GuideMeta = {
  slug: "como-funciona-freio-regenerativo",
  title: "Freio regenerativo: como funciona e como usar no carro elétrico",
  description: "Entenda como o freio regenerativo recupera energia, aumenta a autonomia e reduz a manutenção dos freios em carros elétricos e híbridos.",
  h1: "Como funciona o freio regenerativo",
  publishedAt: "2026-07-23",
  updatedAt: "2026-07-23",
  category: "Tecnologia",
  readingMinutes: 7,
  keywords: ["freio regenerativo", "one pedal drive", "regeneração carro elétrico", "recuperação de energia EV"],
};

export default function Article() {
  return (
    <>
      <p className="lead">
        Se você já dirigiu um carro elétrico, sentiu o carro "freiar sozinho" ao tirar o pé do acelerador.
        Esse é o <strong>freio regenerativo</strong>, um dos maiores diferenciais do EV: ele transforma
        energia cinética em elétrica e devolve para a bateria — aumentando a autonomia e poupando as pastilhas.
      </p>

      <h2>O princípio: motor virando gerador</h2>
      <p>
        No carro elétrico o mesmo motor que acelera também pode gerar energia. Quando você tira o pé do
        acelerador, o motor inverte a função: em vez de consumir corrente, produz corrente e envia de volta
        à bateria. Esse "arrasto elétrico" desacelera o carro sem usar os discos e pastilhas convencionais.
      </p>

      <h2>Quanto de energia é realmente recuperado</h2>
      <p>
        Em uso urbano intenso — com muitas desacelerações — a regeneração pode devolver <strong>15% a 25%</strong>{" "}
        da energia total consumida. Em rodovia constante, o ganho é mínimo (2% a 5%) porque quase não se
        freia. É por isso que EVs consomem <em>menos</em> em cidade que em estrada, o oposto dos veículos a combustão.
      </p>

      <h2>Modos de regeneração e "one pedal drive"</h2>
      <p>
        A maioria dos EVs permite escolher a intensidade da regeneração:
      </p>
      <ul>
        <li><strong>Baixa/Coast:</strong> carro desliza como automático a combustão. Confortável em rodovia.</li>
        <li><strong>Média/Normal:</strong> desaceleração perceptível ao tirar o pé.</li>
        <li><strong>Alta/One Pedal:</strong> permite dirigir usando quase só o acelerador, chegando a parar completamente. Ideal para cidade.</li>
      </ul>
      <p>
        BYD, Volvo, Renault, GWM e Tesla implementam variações desse conceito. O one pedal drive reduz o
        desgaste dos freios convencionais a quase zero em uso urbano.
      </p>

      <h2>Impacto na manutenção</h2>
      <p>
        Em carros elétricos com uso regenerativo intenso, pastilhas e discos de freio podem durar{" "}
        <strong>100 a 200 mil km</strong> — três a cinco vezes mais que em veículos a combustão. O contraponto:
        discos podem oxidar por falta de uso. Frear convencionalmente uma vez por semana em velocidade média
        ajuda a manter a superfície limpa.
      </p>
      <p>
        Ainda assim, revisão em <Link to="/oficinas">oficina especializada em EV</Link> é essencial — o sistema
        de freio hidráulico precisa ser sangrado e as calipers lubrificadas mesmo quando pouco usadas.
      </p>

      <h2>Regeneração e segurança</h2>
      <p>
        A regeneração é totalmente independente do freio de serviço. Se o motor elétrico ou o inversor falharem,
        os freios convencionais continuam funcionando por hidráulica. Todos os EVs modernos também acendem
        as luzes de freio automaticamente quando a regeneração é forte o suficiente para desacelerar o carro
        (exigência legal no Brasil e na Europa).
      </p>

      <h2>Como aproveitar melhor</h2>
      <ul>
        <li>Ative o modo de regeneração mais forte que seu conforto permitir.</li>
        <li>Antecipe frenagens: solte o acelerador antes de chegar ao ponto de parada.</li>
        <li>Em descidas longas, deixe a regeneração fazer o trabalho — poupa freio e recarrega a bateria.</li>
        <li>Em rodovia com trânsito, alterne entre coast e freio regenerativo para consumo mínimo.</li>
      </ul>

      <h2>Perguntas frequentes</h2>
      <dl>
        <dt>Dá para dirigir só com um pedal?</dt>
        <dd>Sim, no modo mais forte. Requer alguns dias de adaptação, mas depois é natural e reduz cansaço em trânsito.</dd>
        <dt>A regeneração recarrega totalmente a bateria?</dt>
        <dd>Não. Ela recupera parte da energia gasta na aceleração — nunca mais do que foi consumido.</dd>
        <dt>Carros híbridos também regeneram?</dt>
        <dd>Sim, todos os híbridos e híbridos leves (mild-hybrid) recuperam energia na frenagem, embora com menor eficiência que EVs puros.</dd>
      </dl>

      <h2>Próximos passos</h2>
      <p>
        Aprenda mais no nosso <Link to="/guia-recarga">guia completo de recarga</Link>, veja{" "}
        <Link to="/oficinas">oficinas certificadas em EV</Link> perto de você ou consulte o{" "}
        <Link to="/mapa-recarga">mapa de eletropostos</Link> para planejar sua próxima viagem elétrica.
      </p>
    </>
  );
}