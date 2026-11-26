import { Link } from "@tanstack/react-router";
import type { GuideMeta } from "./_types";

export const meta: GuideMeta = {
  slug: "comprar-carro-eletrico-usado-checklist",
  title: "Comprar carro elétrico usado: checklist completo antes de fechar negócio",
  description:
    "Checklist para comprar carro elétrico ou híbrido usado no Brasil: saúde da bateria (SOH), histórico de recarga rápida, garantia, documentação e teste de rodagem.",
  h1: "Comprar carro elétrico usado: o checklist antes de fechar negócio",
  publishedAt: "2026-09-17",
  updatedAt: "2026-09-17",
  category: "Compra e venda",
  readingMinutes: 8,
  keywords: [
    "comprar carro elétrico usado",
    "checklist carro elétrico seminovo",
    "saúde da bateria carro elétrico",
    "soh bateria usada",
    "carro híbrido usado vale a pena",
  ],
};

export default function Article() {
  return (
    <>
      <p className="lead">
        Um elétrico usado tem muito menos peças de desgaste do que um carro a combustão, mas
        concentra quase todo o risco em um único item: a bateria. Este checklist cobre o que
        verificar antes de pagar, na ordem em que faz sentido verificar.
      </p>

      <h2>1. Saúde da bateria (SOH)</h2>
      <p>
        O <strong>SOH</strong> (State of Health) indica quanta capacidade original a bateria ainda
        entrega. Um carro com 4 anos e uso normal costuma ficar entre 90% e 95%. Abaixo de 85% em
        pouca quilometragem é sinal de investigação.
      </p>
      <ul>
        <li>Peça a leitura pelo diagnóstico do veículo, não o número do painel.</li>
        <li>Compare a autonomia indicada com 100% de carga contra a autonomia oficial do modelo.</li>
        <li>Desconfie de vendedor que entrega o carro com 40% de carga e não deixa carregar.</li>
      </ul>
      <p>
        Na VoltiCar você pode rodar a leitura você mesmo com um adaptador OBD2 pelo
        {" "}<Link to="/garagem">painel da sua garagem</Link>, inclusive gerando um laudo antes da compra.
      </p>

      <h2>2. Histórico de recarga</h2>
      <p>
        Uso constante de recarga rápida em corrente contínua acelera a degradação em algumas
        químicas de bateria. Pergunte como o carro era carregado no dia a dia: wallbox em casa
        (melhor cenário) ou eletroposto DC quase todos os dias (pior cenário).
      </p>

      <h2>3. Garantia de bateria transferível</h2>
      <p>
        Quase todas as montadoras oferecem garantia específica de bateria, normalmente de 8 anos,
        com limite de quilometragem e piso de capacidade. Confirme três pontos:
      </p>
      <ul>
        <li>A garantia é transferível para o segundo dono?</li>
        <li>Quantos anos e quilômetros restam?</li>
        <li>As revisões foram feitas na rede autorizada (algumas marcas exigem)?</li>
      </ul>

      <h2>4. Itens mecânicos que ainda existem</h2>
      <ul>
        <li><strong>Pneus:</strong> elétricos são pesados e comem pneu mais rápido. Verifique desgaste irregular.</li>
        <li><strong>Freios:</strong> com freio regenerativo, os discos trabalham pouco e podem oxidar por falta de uso.</li>
        <li><strong>Suspensão:</strong> peso extra da bateria castiga buchas e amortecedores.</li>
        <li><strong>Fluido de arrefecimento da bateria:</strong> muitos modelos têm circuito próprio com troca programada.</li>
      </ul>

      <h2>5. Software e recalls</h2>
      <p>
        Confira se as atualizações de software estão em dia e se não há
        {" "}<Link to="/garagem">recall pendente</Link> pelo chassi. Em elétricos, recall de bateria e de
        sistema de gestão é mais comum do que recall mecânico.
      </p>

      <h2>6. Teste de rodagem específico de EV</h2>
      <ul>
        <li>Acelere forte com bateria acima de 50% e confirme que não há corte de potência.</li>
        <li>Teste o freio regenerativo em todos os níveis.</li>
        <li>Ligue o ar-condicionado e observe a queda de autonomia estimada.</li>
        <li>Faça uma recarga curta em AC e outra em DC, se possível, e veja se as duas iniciam normalmente.</li>
      </ul>

      <h2>7. Documentação e preço</h2>
      <p>
        Além do básico (débitos, multas, laudo cautelar), compare o valor pedido com a tabela de
        referência do modelo. Elétricos desvalorizam de forma diferente dos carros a combustão, e a
        diferença entre versões da mesma família pode ser grande.
      </p>

      <h2>Perguntas frequentes</h2>
      <dl>
        <dt>Vale a pena comprar elétrico usado no Brasil?</dt>
        <dd>
          Vale quando a bateria está saudável e há garantia remanescente. A economia de combustível e
          manutenção costuma compensar rápido em quem roda mais de 1.000 km por mês.
        </dd>
        <dt>Qual SOH é aceitável?</dt>
        <dd>Acima de 90% é confortável; entre 85% e 90% exige negociação de preço; abaixo disso, investigue a fundo.</dd>
        <dt>Trocar a bateria é inviável?</dt>
        <dd>
          É caro, mas hoje há reparo por módulos em oficinas especializadas, o que reduz muito o custo
          em relação à troca do pacote inteiro.
        </dd>
      </dl>

      <h2>Próximos passos</h2>
      <p>
        Veja os <Link to="/classificados">classificados de elétricos e híbridos</Link>, compare ofertas
        por cidade em <Link to="/comprar-carro-eletrico">comprar carro elétrico</Link> e encontre uma
        {" "}<Link to="/oficinas">oficina especializada</Link> para a inspeção pré-compra. Anúncios do site
        principal da VoltiCar estão em{" "}
        <a href="https://volticar.com.br/listings/" target="_blank" rel="noopener">volticar.com.br</a>.
      </p>
    </>
  );
}
