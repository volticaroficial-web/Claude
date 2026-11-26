import { Link } from "@tanstack/react-router";
import type { GuideMeta } from "./_types";

export const meta: GuideMeta = {
  slug: "como-vender-carro-eletrico-rapido",
  title: "Como vender seu carro elétrico ou híbrido rápido e pelo preço justo",
  description:
    "Guia para vender carro elétrico ou híbrido no Brasil: como precificar, quais fotos tirar, o que escrever no anúncio e quais dados o comprador de EV sempre pede.",
  h1: "Como vender seu carro elétrico ou híbrido pelo preço justo",
  publishedAt: "2026-09-17",
  updatedAt: "2026-09-17",
  category: "Compra e venda",
  readingMinutes: 7,
  keywords: [
    "vender carro elétrico",
    "anunciar carro elétrico",
    "vender carro híbrido",
    "preço carro elétrico usado",
    "anúncio de carro elétrico",
  ],
};

export default function Article() {
  return (
    <>
      <p className="lead">
        Quem procura um elétrico usado pesquisa diferente de quem procura um carro a combustão: em
        vez de perguntar sobre consumo e revisão, pergunta sobre bateria, tipo de recarga e garantia.
        Um anúncio que já responde isso vende mais rápido e sofre menos desconto.
      </p>

      <h2>1. Defina o preço com referência real</h2>
      <ul>
        <li>Parta da tabela de referência da versão exata (elétrico e híbrido da mesma família têm preços bem distintos).</li>
        <li>Compare com anúncios ativos do mesmo modelo, ano e faixa de quilometragem.</li>
        <li>Ajuste por garantia remanescente de bateria: ela vale dinheiro no anúncio.</li>
      </ul>

      <h2>2. Tenha o laudo da bateria em mãos</h2>
      <p>
        Informar a saúde da bateria (SOH) é o maior diferencial competitivo hoje. Poucos anúncios
        trazem esse número, e ele elimina a principal insegurança do comprador. Você pode gerar a
        leitura pelo <Link to="/garagem">painel da garagem VoltiCar</Link> com um adaptador OBD2 e
        anexar o resultado ao anúncio.
      </p>

      <h2>3. Fotografe o que o comprador de EV quer ver</h2>
      <ul>
        <li>Painel ligado mostrando autonomia com carga alta.</li>
        <li>Porta de recarga aberta, mostrando o padrão de conector.</li>
        <li>Cabos e acessórios que acompanham o carro (cabo de emergência, Tipo 2, wallbox).</li>
        <li>Pneus e discos de freio de perto.</li>
        <li>Exterior em luz natural, 4 ângulos, sem filtro pesado.</li>
      </ul>

      <h2>4. Escreva a descrição que responde às perguntas</h2>
      <p>Um bom texto cobre, em ordem:</p>
      <ol>
        <li>Modelo, versão, ano/modelo e quilometragem.</li>
        <li>Capacidade de bateria e autonomia real que você observa na prática.</li>
        <li>Potência aceita em AC e DC e como o carro era carregado.</li>
        <li>Garantia de bateria: anos e km restantes, e se é transferível.</li>
        <li>Histórico de revisões e itens trocados.</li>
        <li>Acessórios incluídos e motivo da venda.</li>
      </ol>

      <h2>5. Publique onde o público é específico</h2>
      <p>
        Portais generalistas trazem volume, mas boa parte do contato é de quem nunca dirigiu um
        elétrico. Anunciar também em um canal dedicado a elétricos e híbridos filtra o público e
        reduz visita improdutiva. Na VoltiCar o anúncio aparece nos
        {" "}<Link to="/classificados">classificados do hub</Link> e nas páginas por cidade, como
        {" "}<Link to="/comprar-carro-eletrico">comprar carro elétrico</Link>.
      </p>

      <h2>6. Prepare o carro para a visita</h2>
      <ul>
        <li>Entregue com carga acima de 80% — permite teste real de aceleração e autonomia.</li>
        <li>Leve o cabo de recarga e mostre uma recarga iniciando.</li>
        <li>Tenha documento, laudo cautelar e comprovantes de revisão organizados.</li>
      </ul>

      <h2>Perguntas frequentes</h2>
      <dl>
        <dt>Vale a pena dar desconto por bateria degradada?</dt>
        <dd>
          Vale ser transparente: informar o SOH e ajustar o preço evita que o negócio caia na hora da
          inspeção, o que custa mais tempo do que o desconto.
        </dd>
        <dt>Preciso incluir o wallbox na venda?</dt>
        <dd>
          Não é obrigatório, mas incluir cabo Tipo 2 ou wallbox é um argumento forte e costuma
          sustentar o preço pedido.
        </dd>
        <dt>Quanto tempo leva para vender?</dt>
        <dd>
          Depende do modelo e do preço. Anúncios com fotos completas, SOH informado e preço alinhado
          ao mercado recebem contato muito mais cedo.
        </dd>
      </dl>

      <h2>Próximos passos</h2>
      <p>
        Publique seu veículo pelos <Link to="/classificados">classificados VoltiCar</Link>, veja
        como estão os preços na sua região em{" "}
        <Link to="/comprar-carro-eletrico">comprar carro elétrico</Link> e confira também o site
        principal em{" "}
        <a href="https://volticar.com.br/" target="_blank" rel="noopener">volticar.com.br</a>.
      </p>
    </>
  );
}
