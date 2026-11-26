import { Link } from "@tanstack/react-router";
import type { GuideMeta } from "./_types";

export const meta: GuideMeta = {
  slug: "incentivos-fiscais-carro-eletrico-brasil",
  title: "Incentivos fiscais para carro elétrico no Brasil: IPVA, IPI e mais",
  description: "Panorama atualizado dos incentivos para EV e híbrido no Brasil por estado — IPVA, IPI, rodízio, isenções municipais e programas federais.",
  h1: "Incentivos fiscais para carro elétrico no Brasil",
  publishedAt: "2026-07-23",
  updatedAt: "2026-07-23",
  category: "Economia",
  readingMinutes: 8,
  keywords: ["IPVA carro elétrico", "IPI EV", "incentivo carro elétrico Brasil", "isenção IPVA híbrido"],
};

export default function Article() {
  return (
    <>
      <p className="lead">
        Adotar carro elétrico ou híbrido no Brasil ainda envolve subsídios importantes que reduzem custo
        total. Como as regras mudam com frequência, este guia traz o panorama <strong>2026</strong> por
        esfera de governo. Sempre confirme na Sefaz do seu estado antes de fechar a compra.
      </p>

      <h2>IPVA por estado (BEV / PHEV / HEV)</h2>
      <ul>
        <li><strong>São Paulo:</strong> BEV isento; PHEV alíquota reduzida; HEV integral.</li>
        <li><strong>Rio de Janeiro:</strong> BEV isento; PHEV isento.</li>
        <li><strong>Minas Gerais:</strong> BEV com forte redução; PHEV parcial.</li>
        <li><strong>Distrito Federal:</strong> BEV isento.</li>
        <li><strong>Rio Grande do Sul:</strong> alíquota reduzida em BEV.</li>
        <li><strong>Paraná:</strong> desconto significativo em BEV/PHEV.</li>
        <li><strong>Santa Catarina:</strong> BEV com redução na alíquota.</li>
        <li><strong>Ceará, Pernambuco, Bahia:</strong> incentivos parciais — consulte a Sefaz.</li>
      </ul>
      <p className="text-xs opacity-70">
        Regras mudam por decreto estadual todo início de ano. Confirme sempre no site da Secretaria da Fazenda antes de comprar.
      </p>

      <h2>IPI federal</h2>
      <p>
        O IPI para veículos elétricos e híbridos importados voltou a ser progressivo em 2024 conforme conteúdo
        local. Modelos com CKD (montagem no Brasil) ou CBU com alto índice de nacionalização pagam menos.
        BYD com produção em Camaçari (BA) a partir de 2025 tem tratamento diferenciado. Veja a versão atual
        do MDIC antes de comprar importado.
      </p>

      <h2>Rodízio e restrições municipais</h2>
      <ul>
        <li><strong>São Paulo capital:</strong> BEV e PHEV isentos do rodízio municipal.</li>
        <li><strong>Curitiba:</strong> descontos em zona azul para EV.</li>
        <li><strong>Belo Horizonte:</strong> vagas exclusivas de recarga e IPVA reduzido.</li>
        <li><strong>Salvador, Recife, Fortaleza:</strong> programas municipais em avaliação.</li>
      </ul>

      <h2>Programa Rota 2030 e Mover</h2>
      <p>
        Substituto do Rota 2030, o programa <strong>Mover</strong> (2024-2028) incentiva descarbonização com
        crédito tributário para fabricantes que investem em EV, híbrido e biocombustível avançado. Reflexo
        para o consumidor: preços mais baixos e maior variedade de modelos nacionais nos próximos anos.
      </p>

      <h2>Financiamento e leasing</h2>
      <p>
        BNDES tem linhas específicas para frota corporativa elétrica (transporte e last-mile). Alguns bancos
        privados oferecem juros reduzidos em financiamento de EV como parte de programa ESG. Consulte também
        consórcios que já aceitam EV.
      </p>

      <h2>Empresas: benefícios adicionais</h2>
      <ul>
        <li>Depreciação acelerada para veículo comercial elétrico.</li>
        <li>Crédito de PIS/COFINS na aquisição em algumas modalidades.</li>
        <li>Redução de custo com Ecofrota e programa RenovaBio para transporte.</li>
        <li>Isenção de rodízio corporativo em cidades com restrição.</li>
      </ul>

      <h2>Como calcular o benefício total</h2>
      <p>
        Exemplo: BEV de R$ 200.000 em SP:
      </p>
      <ul>
        <li>IPVA isento: <strong>R$ 8.000/ano economizados</strong>.</li>
        <li>Combustível: <strong>R$ 8.000/ano economizados</strong> vs equivalente flex.</li>
        <li>Manutenção: <strong>R$ 2.000/ano economizados</strong>.</li>
        <li><strong>Total: R$ 18.000/ano — R$ 90.000 em 5 anos</strong>.</li>
      </ul>
      <p>
        Isso costuma compensar a diferença de preço em relação ao equivalente flex em 4-5 anos.
      </p>

      <h2>Perguntas frequentes</h2>
      <dl>
        <dt>PHEV recebe os mesmos incentivos que BEV?</dt>
        <dd>Nem sempre. Vários estados diferenciam — BEV costuma ter isenção total, PHEV apenas parcial.</dd>
        <dt>Se eu mudar de estado perco o benefício?</dt>
        <dd>O IPVA é pago no estado onde o carro é emplacado. Ao transferir, passa a valer a regra do novo estado.</dd>
        <dt>Incentivos valem para EV usado?</dt>
        <dd>IPVA sim (mesmo tratamento do modelo, independentemente do ano). IPI só na primeira compra.</dd>
      </dl>

      <h2>Próximos passos</h2>
      <p>
        Avalie modelos disponíveis nos <Link to="/classificados">classificados de EV</Link>, consulte o{" "}
        <Link to="/mapa-recarga">mapa de recarga</Link> da sua cidade e encontre{" "}
        <Link to="/oficinas">oficinas certificadas</Link> para manutenção e wallbox.
      </p>
    </>
  );
}