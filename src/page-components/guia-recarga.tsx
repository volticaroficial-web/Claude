import { Layout } from "@/components/layout";
import { Link } from "@tanstack/react-router";
import { BatteryCharging, Zap, MapPin, Home, Clock, DollarSign, Plug } from "lucide-react";

export default function GuiaRecargaPage() {
  return (
    <Layout>
      <article className="container mx-auto px-4 py-8 max-w-3xl prose prose-invert">
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight mb-3">
          Guia Completo: Como Carregar seu Carro Elétrico (Residencial vs Eletroposto)
        </h1>
        <p className="text-muted-foreground text-lg mb-6">
          Tudo o que você precisa saber para carregar um veículo elétrico no Brasil:
          diferenças entre wallbox residencial e eletroposto público, tipos de conector,
          potência, tempo e custo por kWh.
        </p>

        <h2 className="text-2xl font-semibold mt-8 mb-3 flex items-center gap-2">
          <Home className="h-5 w-5 text-primary" /> Recarga Residencial (Wallbox)
        </h2>
        <p>
          A recarga em casa (wallbox AC de 3,7 a 22 kW) é a mais barata e prática para o
          uso diário. A maioria dos motoristas de carro elétrico no Brasil faz mais de 80%
          das recargas em casa, durante a noite, aproveitando tarifas menores da concessionária.
          Um wallbox de 7 kW carrega um veículo comum de 60 kWh em cerca de 8 a 10 horas.
        </p>
        <ul>
          <li><strong>Potência típica:</strong> 3,7 kW (tomada reforçada) a 22 kW (trifásico).</li>
          <li><strong>Conector:</strong> Tipo 2 (padrão europeu adotado no Brasil).</li>
          <li><strong>Custo médio:</strong> R$ 0,70 a R$ 1,00 por kWh (tarifa residencial).</li>
          <li><strong>Instalação:</strong> requer eletricista qualificado e projeto elétrico.</li>
        </ul>

        <h2 className="text-2xl font-semibold mt-8 mb-3 flex items-center gap-2">
          <Zap className="h-5 w-5 text-primary" /> Eletroposto Público (DC Fast Charging)
        </h2>
        <p>
          Eletropostos públicos oferecem recarga rápida em corrente contínua (DC), ideais
          para viagens longas. Redes como EDP, Raízen, Shell Recharge, Zletric e Neocharge
          expandem a cobertura pelo Brasil. Um carregador de 50 kW recarrega de 20% a 80%
          em cerca de 30 minutos; ultrarrápidos de 150–350 kW reduzem para menos de 20 minutos.
        </p>
        <ul>
          <li><strong>Potência típica:</strong> 50 kW, 150 kW ou 350 kW (ultrarrápido).</li>
          <li><strong>Conector:</strong> CCS Combo 2 (padrão brasileiro) e CHAdeMO (Nissan Leaf).</li>
          <li><strong>Custo médio:</strong> R$ 1,50 a R$ 2,50 por kWh no Brasil.</li>
          <li><strong>Pagamento:</strong> aplicativo da rede, cartão RFID ou QR Code.</li>
        </ul>

        <h2 className="text-2xl font-semibold mt-8 mb-3 flex items-center gap-2">
          <Plug className="h-5 w-5 text-primary" /> Tipos de Conector Usados no Brasil
        </h2>
        <ul>
          <li><strong>Tipo 2 (Mennekes):</strong> AC até 22 kW. Padrão para wallbox residencial.</li>
          <li><strong>CCS Combo 2:</strong> DC rápido até 350 kW. Padrão da maioria dos EVs vendidos hoje (BYD, GWM, VW, Volvo, BMW, Chevrolet).</li>
          <li><strong>CHAdeMO:</strong> DC até 62,5 kW. Presente em Nissan Leaf e algumas frotas antigas.</li>
          <li><strong>GB/T:</strong> padrão chinês, em desuso no Brasil.</li>
        </ul>

        <h2 className="text-2xl font-semibold mt-8 mb-3 flex items-center gap-2">
          <Clock className="h-5 w-5 text-primary" /> Quanto Tempo Leva para Carregar?
        </h2>
        <p>
          O tempo depende da bateria do veículo e da potência do carregador:
        </p>
        <ul>
          <li><strong>Tomada comum (2 kW):</strong> 24 a 30 horas para bateria de 60 kWh — só emergência.</li>
          <li><strong>Wallbox 7 kW:</strong> 8 a 10 horas — recarga completa da noite.</li>
          <li><strong>Eletroposto DC 50 kW:</strong> 30 a 40 min (20% → 80%).</li>
          <li><strong>Ultrarrápido 150+ kW:</strong> 15 a 20 min (20% → 80%).</li>
        </ul>

        <h2 className="text-2xl font-semibold mt-8 mb-3 flex items-center gap-2">
          <DollarSign className="h-5 w-5 text-primary" /> Quanto Custa Recarregar um Carro Elétrico?
        </h2>
        <p>
          Uma recarga completa de um EV com bateria de 60 kWh custa entre <strong>R$ 42 e
          R$ 60 em casa</strong>, e entre <strong>R$ 90 e R$ 150 em eletroposto rápido</strong>.
          O custo por km rodado gira em torno de R$ 0,10–R$ 0,15 em casa e R$ 0,25–R$ 0,40
          no público — ainda assim, muito abaixo de um veículo a combustão equivalente.
        </p>

        <h2 className="text-2xl font-semibold mt-8 mb-3 flex items-center gap-2">
          <MapPin className="h-5 w-5 text-primary" /> Onde Encontrar Eletropostos
        </h2>
        <p>
          Use o{" "}
          <Link to="/mapa-recarga" className="text-primary underline">
            Mapa de Eletropostos da VoltiCar
          </Link>{" "}
          para localizar mais de 1.400 pontos de recarga públicos no Brasil, com filtros
          por potência, tipo de conector, rede e status em tempo real.
        </p>

        <div className="mt-10 p-5 rounded-xl border bg-card flex items-start gap-3">
          <BatteryCharging className="h-6 w-6 text-primary shrink-0 mt-0.5" />
          <div>
            <h3 className="font-semibold text-base mb-1">Precisa de manutenção do seu EV?</h3>
            <p className="text-sm text-muted-foreground">
              Encontre oficinas especializadas em carros elétricos e híbridos no{" "}
              <Link to="/oficinas" className="text-primary underline">
                diretório de oficinas VoltiCar
              </Link>
              .
            </p>
          </div>
        </div>
      </article>
    </Layout>
  );
}