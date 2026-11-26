import { Link } from "@tanstack/react-router";
import type { GuideMeta } from "./_types";

export const meta: GuideMeta = {
  slug: "ccs2-vs-chademo-conector-carro-eletrico",
  title: "CCS2 vs CHAdeMO vs Tipo 2: qual conector do meu carro elétrico",
  description: "Guia definitivo dos conectores de recarga no Brasil. Diferenças entre CCS2, CHAdeMO, Tipo 2, GB/T e adaptadores compatíveis com cada carro.",
  h1: "CCS2, CHAdeMO e Tipo 2: qual conector do seu carro elétrico",
  publishedAt: "2026-07-23",
  updatedAt: "2026-07-23",
  category: "Recarga",
  readingMinutes: 8,
  keywords: ["CCS2", "CHAdeMO", "conector carro elétrico", "tipo 2", "GB/T", "adaptador recarga EV"],
};

export default function Article() {
  return (
    <>
      <p className="lead">
        Cada carro elétrico chega com um formato específico de tomada. Entender qual é a do seu — e quais
        eletropostos aceitam — evita chegar sem conseguir recarregar. Este guia cobre os quatro padrões
        presentes no Brasil e como usar adaptadores.
      </p>

      <h2>Padrão brasileiro: CCS2 dominante</h2>
      <p>
        A ABNT adotou o <strong>Tipo 2</strong> como padrão para recarga AC (alternada) e o <strong>CCS2</strong>{" "}
        (Combined Charging System 2) para DC ultrarrápida. Praticamente todo EV novo vendido oficialmente no Brasil
        desde 2020 usa esse par: BYD, GWM, VW, Volvo, Audi, Mercedes, Porsche, Fiat, Peugeot e Renault mais novos.
      </p>

      <h2>CHAdeMO: o padrão japonês em extinção</h2>
      <p>
        Usado pelos <strong>Nissan Leaf</strong> importados até 2022 e alguns Mitsubishi/Peugeot iOn.
        O conector é grande, redondo e vem sempre além de um Tipo 1 ou Tipo 2 para AC. Ainda existem
        eletropostos com plug CHAdeMO nas capitais, mas novos operadores instalam só CCS2. Nissan já anunciou
        migração para CCS2 nos próximos modelos globais.
      </p>

      <h2>GB/T: padrão chinês em veículos usados</h2>
      <p>
        Alguns EVs importados diretamente da China antes de 2022 chegaram com <strong>GB/T</strong>. Não há
        eletroposto público no Brasil com plug GB/T; é obrigatório adaptador para Tipo 2 (AC) e não existe
        adaptador oficial GB/T → CCS2 (DC). Cuidado ao comprar EV usado sem homologação.
      </p>

      <h2>Tipo 2 (Mennekes) para recarga em corrente alternada</h2>
      <p>
        Todo eletroposto AC público e a maioria dos wallboxes residenciais no Brasil usam o Tipo 2. Potências
        típicas: <strong>7 kW (monofásico)</strong>, <strong>11 kW (trifásico)</strong> e <strong>22 kW</strong>{" "}
        em pontos comerciais. Recarga completa leva de 4 a 10 horas dependendo da bateria.
      </p>

      <h2>Adaptadores: quando funcionam</h2>
      <ul>
        <li><strong>Tipo 1 → Tipo 2:</strong> comum para Leaf e Kia Soul antigos. Só AC, funciona bem.</li>
        <li><strong>Tesla NACS → CCS2:</strong> Teslas importados usam adaptador para carregar em CCS2 público.</li>
        <li><strong>Schuko → Tipo 2 (cabo de emergência):</strong> tomada residencial 220V, 2 kW. Só para emergência — recarga completa demora 20 a 30 horas.</li>
        <li><strong>GB/T → CCS2 em DC:</strong> <em>não existe</em> adaptador seguro. Fuja de anúncios que prometem.</li>
      </ul>

      <h2>Como saber o conector do seu carro</h2>
      <p>
        Confira a etiqueta na tampinha de recarga, o manual do proprietário ou a ficha técnica no site do
        fabricante. No <Link to="/mapa-recarga">mapa de recarga da VoltiCar</Link>{" "}
        você filtra eletropostos por conector antes de sair de casa. Cada ponto detalha CCS2, CHAdeMO ou Tipo 2
        e a potência disponível.
      </p>

      <h2>Perguntas frequentes</h2>
      <dl>
        <dt>Posso usar CCS2 em um eletroposto CHAdeMO?</dt>
        <dd>Não. São conectores fisicamente incompatíveis. Eletropostos DC modernos geralmente oferecem os dois plugues.</dd>
        <dt>Meu wallbox residencial serve para qualquer carro elétrico?</dt>
        <dd>Se for Tipo 2 (padrão brasileiro), sim — todos os EVs vendidos oficialmente no Brasil aceitam. Nissan Leaf antigo precisa de adaptador Tipo 1 → Tipo 2.</dd>
        <dt>Existe padrão universal futuro?</dt>
        <dd>Sim: CCS2 é o padrão global emergente. Nissan, Tesla e fabricantes chineses estão migrando.</dd>
      </dl>

      <h2>Próximos passos</h2>
      <p>
        Vai comprar um EV? Confira nos <Link to="/classificados">classificados</Link> qual é o conector do
        modelo. Já tem um? Descubra pontos de recarga certificados no{" "}
        <Link to="/mapa-recarga">mapa VoltiCar</Link> e conheça as{" "}
        <Link to="/oficinas">oficinas especializadas</Link> para instalação de wallbox residencial.
      </p>
    </>
  );
}