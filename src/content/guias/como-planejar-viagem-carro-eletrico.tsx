import { Link } from "@tanstack/react-router";
import type { GuideMeta } from "./_types";

export const meta: GuideMeta = {
  slug: "como-planejar-viagem-carro-eletrico",
  title: "Como planejar viagem longa de carro elétrico no Brasil",
  description: "Passo a passo para rodovia com EV: estratégia 20-80, escolha de eletropostos, plano B, apps e cuidados por região no Brasil.",
  h1: "Viagem longa de carro elétrico: como planejar sem surpresa",
  publishedAt: "2026-07-23",
  updatedAt: "2026-07-23",
  category: "Uso diário",
  readingMinutes: 8,
  keywords: ["viagem carro elétrico Brasil", "planejar viagem EV", "rota elétrica", "corredor elétrico BR-101"],
};

export default function Article() {
  return (
    <>
      <p className="lead">
        Rodovia com EV no Brasil funciona — cada vez melhor. Com plano correto e ferramentas certas, viajar
        1.000 km em elétrico já é rotina para milhares de donos. Este guia traz o método usado pelos veteranos.
      </p>

      <h2>Estratégia 20-80</h2>
      <p>
        A regra de ouro: <strong>chegue com 20% de bateria e saia com 80%</strong>. Motivos:
      </p>
      <ul>
        <li>Entre 20% e 80% a recarga DC é sempre rápida (curva de potência plena).</li>
        <li>De 80% a 100% o carregador reduz drasticamente a potência — leva mais tempo que ir de 20% a 80%.</li>
        <li>Chegar com menos de 10% é arriscado — trânsito, desvio ou eletroposto ocupado podem te deixar na mão.</li>
      </ul>

      <h2>Planejamento antes de sair</h2>
      <ol>
        <li>Trace a rota no <Link to="/mapa-recarga">mapa VoltiCar</Link> filtrando por CCS2 e potência mínima de 50 kW.</li>
        <li>Identifique 2 pontos de recarga em cada trecho (principal + alternativo a até 30 km).</li>
        <li>Confirme status recente do eletroposto (avaliações e checkins de outros usuários).</li>
        <li>Baixe o app do operador (Tupinambá, EZVolt, Raízen Power, Ipiranga, Shell Recharge).</li>
        <li>Cadastre cartão de crédito antes — no meio da estrada e sem sinal é péssima hora para descobrir.</li>
      </ol>

      <h2>Corredores elétricos consolidados no Brasil</h2>
      <ul>
        <li><strong>BR-116 (SP-RJ):</strong> vários pontos DC. Recomendado sair com 90% e recarregar em Guaratinguetá ou Resende.</li>
        <li><strong>BR-101 SC-RS:</strong> corredor consolidado com pontos a cada 60-100 km.</li>
        <li><strong>BR-381 SP-MG-BH:</strong> pontos ativos em concessionárias e postos Ipiranga eletrizados.</li>
        <li><strong>Rota do Sol (SP-RJ litoral):</strong> lento, poucas opções DC. Considere PHEV se for frequente.</li>
        <li><strong>Nordeste (Sertão):</strong> ainda em expansão. Planejamento com margem grande é essencial.</li>
      </ul>

      <h2>Durante a viagem</h2>
      <ul>
        <li>Dirija entre 90-110 km/h para máxima autonomia. A cada 10 km/h acima, consumo cresce ~15%.</li>
        <li>Use modo Eco e ar-condicionado moderado.</li>
        <li>Antes de sair do ponto, sempre confirme quantos kWh entraram e o custo real.</li>
        <li>Deixe uma folga de 15% na estimativa do carro — computador de bordo é otimista.</li>
        <li>Em subida de serra, o consumo dobra. Em descida, a regeneração devolve boa parte.</li>
      </ul>

      <h2>Plano B para eletroposto ocupado</h2>
      <p>
        Chegou e está ocupado? Três opções: (1) esperar (tempo médio 25-40 min), (2) recarregar em AC próximo
        para adicionar 30-40 km e seguir para o próximo DC, (3) usar o segundo ponto que você já mapeou.
        Ter sempre um plano B evita frustração. O mapa da VoltiCar exibe status em tempo real quando disponível.
      </p>

      <h2>Custo típico de viagem</h2>
      <p>
        Rota SP → RJ (430 km) em um EV eficiente:
      </p>
      <ul>
        <li>Consumo médio: 18 kWh/100 km = 77 kWh totais.</li>
        <li>~30% dessa energia sai de casa antes de partir (R$ 8-10).</li>
        <li>Restante em DC rodoviário (R$ 3,50/kWh): <strong>~R$ 190</strong>.</li>
        <li>Total: <strong>R$ 200</strong> — a gasolina custaria ~R$ 320.</li>
      </ul>

      <h2>Aplicativos úteis</h2>
      <ul>
        <li><strong>VoltiCar:</strong> mapa colaborativo, avaliações e status de pontos.</li>
        <li><strong>Apps dos operadores:</strong> essencial para iniciar recarga e pagar.</li>
        <li><strong>ABRAVEi:</strong> mapa oficial da associação com pontos verificados.</li>
        <li><strong>Waze/Google Maps:</strong> tempo de trajeto, alertas e paradas de restaurante próximas aos eletropostos.</li>
      </ul>

      <h2>Perguntas frequentes</h2>
      <dl>
        <dt>E se eu ficar sem bateria na estrada?</dt>
        <dd>Chame o guincho da concessionária ou do seguro — reboque de EV é seguro (rodas de tração para cima). Nunca empurre.</dd>
        <dt>Chove muito, tem risco recarregar?</dt>
        <dd>Não. Conector e carro têm isolamento IP54+ e travamento eletrônico. É seguro sob chuva.</dd>
        <dt>Faz sentido viajar de PHEV?</dt>
        <dd>Sim, e é o cenário onde ele brilha: você não depende de eletroposto e ainda economiza no urbano.</dd>
      </dl>

      <h2>Próximos passos</h2>
      <p>
        Planeje sua próxima rota no <Link to="/mapa-recarga">mapa de recarga</Link>, leia sobre{" "}
        <Link to="/guia/$slug" params={{ slug: "autonomia-real-carro-eletrico-brasil" }}>autonomia real de EV no Brasil</Link>{" "}
        e agende revisão pré-viagem em uma <Link to="/oficinas">oficina certificada</Link>.
      </p>
    </>
  );
}