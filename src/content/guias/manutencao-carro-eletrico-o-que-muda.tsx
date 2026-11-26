import { Link } from "@tanstack/react-router";
import type { GuideMeta } from "./_types";

export const meta: GuideMeta = {
  slug: "manutencao-carro-eletrico-o-que-muda",
  title: "Manutenção de carro elétrico: o que muda em relação a um combustão",
  description: "Revisão, itens de desgaste, custo e periodicidade da manutenção de EV. Compare com carro a combustão e saiba o que sua oficina precisa ter.",
  h1: "Manutenção de carro elétrico: o que muda de verdade",
  publishedAt: "2026-07-23",
  updatedAt: "2026-07-23",
  category: "Manutenção",
  readingMinutes: 8,
  keywords: ["manutenção carro elétrico", "revisão EV", "custo manutenção elétrico", "oficina carro elétrico"],
};

export default function Article() {
  return (
    <>
      <p className="lead">
        Um dos grandes atrativos do carro elétrico é a manutenção reduzida. Mas <em>reduzida</em> não é
        <em> inexistente</em>: itens que ninguém troca em combustão passam a ser críticos em EV. Este guia
        explica exatamente o que muda.
      </p>

      <h2>O que <strong>não existe mais</strong></h2>
      <ul>
        <li>Óleo de motor e filtro de óleo.</li>
        <li>Filtro de combustível e vela de ignição.</li>
        <li>Correia dentada e tensores.</li>
        <li>Escapamento, catalisador e sonda lambda.</li>
        <li>Bomba de combustível e injetores.</li>
        <li>Embreagem (a maioria dos EVs tem redutor de marcha única).</li>
      </ul>

      <h2>O que <strong>continua</strong> (com mudanças)</h2>
      <ul>
        <li><strong>Freios:</strong> duram 2-3 vezes mais graças à regeneração, mas discos oxidam se pouco usados. Manutenção do sistema hidráulico continua obrigatória.</li>
        <li><strong>Pneus:</strong> desgastam <em>mais rápido</em> (torque instantâneo + peso da bateria). Rotacione a cada 10.000 km.</li>
        <li><strong>Suspensão:</strong> mesma frequência; carga maior nos amortecedores pelo peso.</li>
        <li><strong>Ar-condicionado:</strong> igual — filtro de cabine a cada 15.000-20.000 km. Compressor elétrico.</li>
      </ul>

      <h2>O que é <strong>novo</strong> em EV</h2>
      <ul>
        <li><strong>Fluido do redutor:</strong> troca a cada 60.000-100.000 km conforme fabricante.</li>
        <li><strong>Fluido de arrefecimento da bateria:</strong> alguns modelos exigem troca a cada 5-10 anos.</li>
        <li><strong>Atualização de software (OTA):</strong> parte da manutenção. Alguns fabricantes atualizam gratuitamente pela concessionária.</li>
        <li><strong>Diagnóstico OBD da bateria (SoH):</strong> recomendado anualmente para monitorar saúde.</li>
        <li><strong>Verificação de isolamento HV:</strong> teste elétrico obrigatório em revisão especializada.</li>
      </ul>

      <h2>Periodicidade típica</h2>
      <ul>
        <li>Revisão programada: 15.000 km ou 12 meses (o que ocorrer primeiro).</li>
        <li>Alinhamento e balanceamento: 10.000 km.</li>
        <li>Rotação de pneus: 10.000 km.</li>
        <li>Filtro de cabine: 15.000-20.000 km.</li>
        <li>Fluido de freio: 2 anos.</li>
        <li>Fluido do redutor: conforme manual (60-100 mil km).</li>
      </ul>

      <h2>Quanto custa em média</h2>
      <p>
        Manutenção de EV custa <strong>30% a 50% menos</strong> que combustão. Estimativas para BYD Dolphin,
        GWM Ora e similares:
      </p>
      <ul>
        <li>Revisão 15.000 km: <strong>R$ 400 a R$ 900</strong>.</li>
        <li>Revisão 30.000 km: <strong>R$ 700 a R$ 1.400</strong>.</li>
        <li>Diagnóstico completo com laudo SoH: <strong>R$ 150 a R$ 400</strong>.</li>
      </ul>

      <h2>Por que oficina certificada importa</h2>
      <p>
        Trabalhar em EV exige treinamento em alta tensão (400 a 800V), ferramentas isoladas, scanner de fábrica
        e certificação <strong>NR-10 SEP</strong>. Um erro em cabo laranja pode ser fatal e queimar o inversor
        (peça de R$ 20-60 mil). Toda oficina listada na <Link to="/oficinas">VoltiCar</Link> tem
        infraestrutura verificada para EV e híbridos.
      </p>

      <h2>O que perguntar antes de escolher a oficina</h2>
      <ul>
        <li>Os técnicos têm NR-10 SEP e treinamento do fabricante do meu carro?</li>
        <li>Vocês têm scanner OEM ou multimarca compatível com meu modelo?</li>
        <li>Fazem laudo de SoH da bateria?</li>
        <li>Têm ferramentas isoladas para trabalho em alta tensão?</li>
        <li>Manutenção mantém garantia de fábrica?</li>
      </ul>

      <h2>Perguntas frequentes</h2>
      <dl>
        <dt>Posso levar meu EV em oficina de bairro?</dt>
        <dd>Para itens não-elétricos (freio, suspensão, pneus), sim. Para tudo que envolve alta tensão, só oficina certificada.</dd>
        <dt>Precisa ir à concessionária para manter garantia?</dt>
        <dd>Não. Lei brasileira permite manutenção em oficinas independentes qualificadas usando peças originais ou equivalentes homologadas.</dd>
        <dt>Qual o item mais caro fora da garantia?</dt>
        <dd>Bateria de tração. Depois disso, inversor e motor elétrico. Freios, suspensão e pneus são iguais a qualquer carro.</dd>
      </dl>

      <h2>Próximos passos</h2>
      <p>
        Cadastre seu veículo na <Link to="/">VoltiCar</Link> para acompanhar histórico de manutenção,
        encontre <Link to="/oficinas">oficinas certificadas</Link> perto de você ou meça a saúde da bateria
        pelo diagnóstico OBD. Também vale conferir os{" "}
        <Link to="/classificados">classificados de EV usados</Link> com laudo completo.
      </p>
    </>
  );
}