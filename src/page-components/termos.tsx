import { Layout } from "@/components/layout";

export default function TermosPage() {
  return (
    <Layout>
      <article className="max-w-3xl mx-auto px-4 py-10 prose prose-slate">
        <h1 className="text-3xl font-bold mb-2">Termos de Uso – VoltiCar</h1>
        <p className="text-sm text-gray-500 mb-8">Última atualização: 21 de junho de 2026</p>

        <p>Bem-vindo à VoltiCar. Estes Termos de Uso (“Termos”) regulam o acesso e a utilização do site
          <a href="https://hub.volticar.com.br" className="text-primary underline"> hub.volticar.com.br</a> e do
          aplicativo VoltiCar distribuído na <strong>Google Play Store</strong> e na <strong>Apple App Store</strong>.
          Ao criar uma conta, instalar ou usar o app, você declara que leu, entendeu e concorda com estes Termos e com a
          <a href="/privacidade" className="text-primary underline"> Política de Privacidade</a>.</p>

        <h2 className="text-xl font-bold mt-8 mb-2">1. Sobre a VoltiCar</h2>
        <p>A VoltiCar é uma plataforma digital especializada em mobilidade elétrica, oferecendo classificados de
          veículos elétricos e híbridos, mapa de eletropostos, busca de oficinas especializadas, garagem digital,
          loja de acessórios e comunidade. A VoltiCar atua como <strong>intermediadora digital</strong> e não é
          proprietária, vendedora ou compradora dos veículos anunciados, nem prestadora dos serviços oferecidos
          por oficinas e eletropostos cadastrados.</p>

        <h2 className="text-xl font-bold mt-8 mb-2">2. Elegibilidade</h2>
        <p>Para usar a VoltiCar, você deve ter pelo menos <strong>13 anos</strong> (ou a idade mínima exigida em seu
          país). Menores de 18 anos devem ter consentimento de pais ou responsáveis. Não permitimos cadastro de
          menores de 13 anos. O usuário compromete-se a fornecer informações verdadeiras e mantê-las atualizadas
          e a preservar a confidencialidade de suas credenciais.</p>

        <h2 className="text-xl font-bold mt-8 mb-2">3. Conta e segurança</h2>
        <p>Você é responsável por todas as atividades realizadas em sua conta. Em caso de uso não autorizado,
          informe imediatamente em <a href="mailto:contato@volticar.com.br" className="text-primary underline">contato@volticar.com.br</a>.
          A VoltiCar pode suspender ou encerrar contas que violem estes Termos, a legislação aplicável ou as
          políticas da Google Play e da Apple App Store.</p>

        <h2 className="text-xl font-bold mt-8 mb-2">4. Conduta do usuário</h2>
        <p>Você concorda em <strong>não</strong>:</p>
        <ul className="list-disc pl-6 space-y-1">
          <li>Publicar informações falsas, enganosas ou fraudulentas.</li>
          <li>Publicar conteúdo ilegal, ofensivo, discriminatório, violento, sexual, de ódio ou que viole direitos
            de terceiros (inclusive propriedade intelectual).</li>
          <li>Praticar spam, phishing, engenharia social ou qualquer tentativa de obter dados de outros usuários.</li>
          <li>Anunciar veículos roubados, clonados, sem documentação regular ou com informações falsas
            (quilometragem, ano, sinistros).</li>
          <li>Tentar acessar áreas restritas, fazer engenharia reversa, descompilar, modificar ou interferir no
            funcionamento do app.</li>
          <li>Usar bots, scrapers ou automações não autorizadas.</li>
        </ul>
        <p>O descumprimento poderá resultar em remoção de conteúdo, suspensão ou banimento, sem prejuízo de
          medidas legais cabíveis.</p>

        <h2 className="text-xl font-bold mt-8 mb-2">5. Conteúdo gerado pelo usuário (UGC)</h2>
        <p>Você é o único responsável pelo conteúdo que publica (anúncios, fotos, mensagens, avaliações). Ao
          publicar, concede à VoltiCar uma licença não exclusiva, mundial e gratuita para hospedar, exibir,
          reproduzir e distribuir esse conteúdo no contexto da plataforma.</p>
        <p>A VoltiCar adota mecanismos para moderar conteúdo abusivo. Em conformidade com as políticas das lojas
          (Google Play e Apple), você pode <strong>denunciar conteúdo ou bloquear usuários</strong> diretamente no app.
          Denúncias são analisadas em até 48 horas úteis.</p>

        <h2 className="text-xl font-bold mt-8 mb-2">6. Anúncios de veículos, oficinas e eletropostos</h2>
        <p>A negociação de veículos, agendamento de serviços e uso de eletropostos ocorrem diretamente entre as
          partes envolvidas. A VoltiCar não garante a veracidade, qualidade, disponibilidade ou condições dos
          itens anunciados, nem participa de pagamentos ou entregas entre usuários.</p>

        <h2 className="text-xl font-bold mt-8 mb-2">7. Pagamentos e assinaturas</h2>
        <p>Planos pagos (ex.: destaque de oficinas) e produtos da Loja são processados por provedores externos
          (Mercado Pago, Stripe). Compras realizadas <strong>dentro do app iOS/Android</strong> que se enquadrem em
          conteúdo digital seguem as regras de cobrança da respectiva loja (Apple In-App Purchase / Google Play
          Billing), incluindo políticas de reembolso da plataforma. Demais pagamentos seguem as condições do
          provedor escolhido.</p>

        <h2 className="text-xl font-bold mt-8 mb-2">8. Notificações</h2>
        <p>Ao ativar notificações push, você concorda em receber alertas sobre mensagens, ofertas, recalls,
          agendamentos e novidades. Você pode desativá-las a qualquer momento nas configurações do dispositivo.</p>

        <h2 className="text-xl font-bold mt-8 mb-2">9. Propriedade intelectual</h2>
        <p>Marca, logotipo, layout, código-fonte, textos e elementos visuais da VoltiCar são protegidos por
          direitos de propriedade intelectual. É proibida a reprodução ou uso não autorizado.</p>

        <h2 className="text-xl font-bold mt-8 mb-2">10. Lojas de aplicativos (Google Play e Apple App Store)</h2>
        <p>O aplicativo VoltiCar é distribuído pela Google Play Store e pela Apple App Store. Você reconhece que:</p>
        <ul className="list-disc pl-6 space-y-1">
          <li>Estes Termos são celebrados entre você e a VoltiCar — Google e Apple <strong>não são partes</strong>.</li>
          <li>Google e Apple não têm obrigação de fornecer suporte ou manutenção ao app.</li>
          <li>No caso da Apple, Google e seus afiliados são <strong>beneficiários terceiros</strong> destes Termos e
            podem fazê-los cumprir contra você.</li>
          <li>Você concorda em cumprir os Termos de Serviço de cada loja (Google Play Terms / Apple Media Services
            Terms).</li>
        </ul>

        <h2 className="text-xl font-bold mt-8 mb-2">11. Limitação de responsabilidade</h2>
        <p>Na máxima extensão permitida em lei, a VoltiCar não se responsabiliza por: danos decorrentes de
          negociações entre usuários; informações fornecidas por terceiros (anunciantes, oficinas, eletropostos);
          indisponibilidades, falhas técnicas ou perdas de dados causadas por terceiros; conteúdo de sites
          externos acessados via links. O serviço é fornecido <em>“como está”</em> e <em>“conforme disponível”</em>.</p>

        <h2 className="text-xl font-bold mt-8 mb-2">12. Encerramento e exclusão de conta</h2>
        <p>Você pode encerrar sua conta a qualquer momento em <strong>Meu Painel → Configurações → Excluir conta</strong> ou
          enviando solicitação para <a href="mailto:contato@volticar.com.br" className="text-primary underline">contato@volticar.com.br</a>.
          A VoltiCar pode encerrar contas que violem estes Termos ou as políticas das lojas de aplicativos.</p>

        <h2 className="text-xl font-bold mt-8 mb-2">13. Alterações nos Termos</h2>
        <p>Podemos atualizar estes Termos a qualquer momento. Alterações relevantes serão comunicadas no app ou
          por e-mail. O uso contínuo após a alteração indica concordância com a nova versão.</p>

        <h2 className="text-xl font-bold mt-8 mb-2">14. Legislação e foro</h2>
        <p>Estes Termos são regidos pelas leis da República Federativa do Brasil. Fica eleito o foro do domicílio
          do usuário consumidor, quando aplicável, para dirimir controvérsias.</p>

        <h2 className="text-xl font-bold mt-8 mb-2">15. Contato</h2>
        <p>VoltiCar — Ribeirão Preto/SP, Brasil ·{" "}
          <a href="mailto:contato@volticar.com.br" className="text-primary underline">contato@volticar.com.br</a> ·{" "}
          <a href="tel:+5516999646345" className="text-primary underline">(16) 99964-6345</a>.</p>

        <p className="italic text-gray-500 mt-10">VoltiCar — Mobilidade elétrica com transparência, segurança e responsabilidade.</p>
      </article>
    </Layout>
  );
}
