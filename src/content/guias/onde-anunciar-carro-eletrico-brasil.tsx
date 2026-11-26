import { Link } from "@tanstack/react-router";
import type { GuideMeta } from "./_types";

export const meta: GuideMeta = {
  slug: "onde-anunciar-carro-eletrico-brasil",
  title: "Onde anunciar carro elétrico no Brasil: portais generalistas x hub especializado",
  description:
    "Comparativo de onde anunciar carro elétrico ou híbrido no Brasil: portais generalistas, redes sociais e hub especializado. Prós, contras e como combinar os canais.",
  h1: "Onde anunciar carro elétrico no Brasil",
  publishedAt: "2026-09-17",
  updatedAt: "2026-09-17",
  category: "Compra e venda",
  readingMinutes: 6,
  keywords: [
    "onde anunciar carro elétrico",
    "anunciar carro híbrido",
    "site para vender carro elétrico",
    "classificados carro elétrico",
    "melhor portal para vender carro elétrico",
  ],
};

export default function Article() {
  return (
    <>
      <p className="lead">
        Vender um elétrico não é igual a vender um carro a combustão. O público é menor, mais
        técnico e faz perguntas que o formulário dos grandes portais nem prevê. Abaixo, como cada
        tipo de canal se comporta e como combiná-los.
      </p>

      <h2>Portais generalistas de veículos</h2>
      <p>
        São os canais de maior tráfego do país e continuam valendo a pena pelo volume. O ponto fraco
        é a ficha do anúncio: campos pensados para motor, câmbio e combustível, sem espaço nativo
        para capacidade de bateria, padrão de conector, potência aceita em AC/DC ou saúde da
        bateria. Resultado: muita visita curiosa e muita pergunta repetida no chat.
      </p>
      <ul>
        <li><strong>Bom para:</strong> alcance amplo e rápido.</li>
        <li><strong>Ruim para:</strong> qualificar comprador e destacar dados de EV.</li>
      </ul>

      <h2>Grupos e redes sociais</h2>
      <p>
        Grupos de proprietários de elétricos trazem público muito qualificado e feedback rápido de
        preço. Em compensação, o anúncio some do feed em poucas horas e não é encontrável por busca
        no Google meses depois.
      </p>

      <h2>Hub especializado em elétricos</h2>
      <p>
        Um hub dedicado mostra a ficha do jeito que o comprador de EV lê: bateria, autonomia,
        conector, garantia. E o anúncio entra em páginas de busca específicas — por modelo e por
        cidade — que continuam atraindo tráfego orgânico depois da publicação.
      </p>
      <p>
        Na VoltiCar, o mesmo anúncio aparece nos{" "}
        <Link to="/classificados">classificados</Link>, nas páginas por cidade em{" "}
        <Link to="/comprar-carro-eletrico">comprar carro elétrico</Link> e nas páginas por modelo em{" "}
        <Link to="/carro-eletrico">carro elétrico por marca e modelo</Link>, além do site principal em{" "}
        <a href="https://volticar.com.br/listings/" target="_blank" rel="noopener">volticar.com.br</a>.
      </p>

      <h2>Como combinar os canais</h2>
      <ol>
        <li>Publique primeiro no canal especializado, com ficha completa e laudo de bateria.</li>
        <li>Replique em um portal generalista com o mesmo preço e as mesmas fotos.</li>
        <li>Divulgue em grupos de proprietários apontando para o anúncio completo.</li>
        <li>Mantenha o preço igual em todos — divergência derruba a confiança na hora da negociação.</li>
      </ol>

      <h2>O que faz o anúncio de EV funcionar em qualquer canal</h2>
      <ul>
        <li>SOH da bateria informado.</li>
        <li>Garantia de bateria restante e se é transferível.</li>
        <li>Padrão de conector e potência aceita em AC e DC.</li>
        <li>Autonomia real observada no uso, não só a oficial.</li>
        <li>Acessórios inclusos: cabo de emergência, Tipo 2, wallbox.</li>
      </ul>

      <h2>Perguntas frequentes</h2>
      <dl>
        <dt>Anunciar em vários lugares atrapalha?</dt>
        <dd>Não, desde que preço, fotos e descrição sejam idênticos em todos.</dd>
        <dt>Anunciar na VoltiCar tem custo?</dt>
        <dd>
          Publicar veículo nos classificados é gratuito. Serviços e oficinas têm planos próprios de
          divulgação.
        </dd>
        <dt>Quanto tempo o anúncio fica no ar?</dt>
        <dd>Fica ativo enquanto o veículo estiver disponível; você pode encerrar quando vender.</dd>
      </dl>

      <h2>Próximos passos</h2>
      <p>
        Veja o guia de <Link to="/guia/$slug" params={{ slug: "como-vender-carro-eletrico-rapido" }}>como vender seu elétrico pelo preço justo</Link>{" "}
        e o <Link to="/guia/$slug" params={{ slug: "comprar-carro-eletrico-usado-checklist" }}>checklist de compra de elétrico usado</Link>.
      </p>
    </>
  );
}
