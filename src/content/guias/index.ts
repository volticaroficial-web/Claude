import type { ComponentType } from "react";
import type { GuideMeta } from "./_types";

import Autonomia, { meta as autonomia } from "./autonomia-real-carro-eletrico-brasil";
import Regenerativo, { meta as regenerativo } from "./como-funciona-freio-regenerativo";
import Conectores, { meta as conectores } from "./ccs2-vs-chademo-conector-carro-eletrico";
import Custo, { meta as custo } from "./custo-recarga-carro-eletrico-conta-luz";
import Bateria, { meta as bateria } from "./bateria-carro-eletrico-vida-util";
import HibridoEletrico, { meta as hibridoEletrico } from "./carro-hibrido-vs-eletrico-brasil";
import Wallbox, { meta as wallbox } from "./wallbox-carregador-residencial-instalacao";
import Manutencao, { meta as manutencao } from "./manutencao-carro-eletrico-o-que-muda";
import Viagem, { meta as viagem } from "./como-planejar-viagem-carro-eletrico";
import Incentivos, { meta as incentivos } from "./incentivos-fiscais-carro-eletrico-brasil";
import CarregadorDolphinMini, { meta as carregadorDolphinMini } from "./carregador-byd-dolphin-mini";
import ComprarUsado, { meta as comprarUsado } from "./comprar-carro-eletrico-usado-checklist";
import ComoVender, { meta as comoVender } from "./como-vender-carro-eletrico-rapido";
import OndeAnunciar, { meta as ondeAnunciar } from "./onde-anunciar-carro-eletrico-brasil";

export type Guide = {
  meta: GuideMeta;
  Component: ComponentType;
};

export const guides: Guide[] = [
  { meta: autonomia, Component: Autonomia },
  { meta: regenerativo, Component: Regenerativo },
  { meta: conectores, Component: Conectores },
  { meta: custo, Component: Custo },
  { meta: bateria, Component: Bateria },
  { meta: hibridoEletrico, Component: HibridoEletrico },
  { meta: wallbox, Component: Wallbox },
  { meta: manutencao, Component: Manutencao },
  { meta: viagem, Component: Viagem },
  { meta: incentivos, Component: Incentivos },
  { meta: carregadorDolphinMini, Component: CarregadorDolphinMini },
  { meta: comprarUsado, Component: ComprarUsado },
  { meta: comoVender, Component: ComoVender },
  { meta: ondeAnunciar, Component: OndeAnunciar },
];

export function getGuideBySlug(slug: string): Guide | undefined {
  return guides.find((g) => g.meta.slug === slug);
}

export function getRelatedGuides(slug: string, limit = 3): Guide[] {
  return guides.filter((g) => g.meta.slug !== slug).slice(0, limit);
}