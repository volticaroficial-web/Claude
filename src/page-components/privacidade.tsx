import { Layout } from "@/components/layout";

export default function PrivacidadePage() {
  return (
    <Layout>
      <article className="max-w-3xl mx-auto px-4 py-10 prose prose-slate">
        <h1 className="text-3xl font-bold mb-2">Política de Privacidade – VoltiCar</h1>
        <p className="text-sm text-gray-500 mb-8">Última atualização: 21 de junho de 2026</p>

        <p>
          Esta Política de Privacidade descreve como a <strong>VoltiCar</strong> (“nós”, “nosso”) coleta, usa, armazena,
          compartilha e protege as informações dos usuários do site <a href="https://hub.volticar.com.br" className="text-primary underline">hub.volticar.com.br</a> e
          do aplicativo móvel VoltiCar disponível na <strong>Google Play Store</strong> e na <strong>Apple App Store</strong>, em conformidade com a
          Lei Geral de Proteção de Dados (LGPD – Lei 13.709/2018), o Regulamento Geral de Proteção de Dados (GDPR), a
          California Consumer Privacy Act (CCPA), o Google Play Data Safety e o Apple App Store App Privacy
          (Nutrition Labels).
        </p>

        <h2 className="text-xl font-bold mt-8 mb-2">1. Controlador dos dados</h2>
        <p>
          O controlador dos dados pessoais é a VoltiCar, com sede em Ribeirão Preto/SP – Brasil.
          Contato do Encarregado (DPO): <a href="mailto:contato@volticar.com.br" className="text-primary underline">contato@volticar.com.br</a> ·{" "}
          <a href="tel:+5516999646345" className="text-primary underline">(16) 99964-6345</a>.
        </p>

        <h2 className="text-xl font-bold mt-8 mb-2">2. Dados que coletamos</h2>
        <p>Coletamos os seguintes tipos de dados, conforme exigido pelos formulários Data Safety (Google) e App Privacy (Apple):</p>
        <ul className="list-disc pl-6 space-y-1">
          <li><strong>Identidade e contato:</strong> nome, e-mail, telefone (opcional).</li>
          <li><strong>Credenciais de acesso:</strong> senha criptografada e tokens de sessão.</li>
          <li><strong>Localização aproximada e precisa:</strong> usada apenas quando o usuário autoriza, para
            mostrar veículos, oficinas e eletropostos próximos. A localização precisa é coletada somente
            enquanto o app está em uso.</li>
          <li><strong>Fotos e arquivos:</strong> imagens e documentos que o usuário envia ao cadastrar veículos,
            anúncios, oficinas ou ao abrir um chamado.</li>
          <li><strong>Conteúdo gerado pelo usuário:</strong> anúncios, mensagens de chat, avaliações,
            comentários e dados de manutenção do veículo.</li>
          <li><strong>Dados do dispositivo:</strong> modelo, sistema operacional, idioma, identificadores de
            instalação e <em>push token</em> para envio de notificações.</li>
          <li><strong>Dados de uso e diagnóstico:</strong> páginas visitadas, cliques, eventos de erro e logs de
            crash, usados para melhorar estabilidade e desempenho.</li>
          <li><strong>Dados financeiros:</strong> quando aplicável (planos de oficina e Loja), processados
            diretamente pelos provedores de pagamento (Mercado Pago / Stripe). Não armazenamos o número
            completo do cartão.</li>
        </ul>
        <p>Não coletamos intencionalmente dados sensíveis (saúde, biometria, religião, orientação sexual etc.).</p>

        <h2 className="text-xl font-bold mt-8 mb-2">3. Como usamos seus dados (finalidades)</h2>
        <ul className="list-disc pl-6 space-y-1">
          <li>Criar e gerenciar sua conta e autenticação.</li>
          <li>Publicar e exibir anúncios de veículos elétricos e híbridos.</li>
          <li>Conectar compradores, vendedores, oficinas e usuários de eletropostos.</li>
          <li>Mostrar conteúdo e resultados próximos da sua localização.</li>
          <li>Enviar notificações push, e-mails transacionais e alertas de mensagens, ofertas, recalls e
            agendamentos. Você pode desativar as notificações nas configurações do dispositivo.</li>
          <li>Processar pagamentos de planos e produtos da Loja.</li>
          <li>Prevenção a fraudes, abusos, spam e segurança da plataforma.</li>
          <li>Cumprimento de obrigações legais, regulatórias e judiciais.</li>
          <li>Melhoria do app, análises agregadas de uso e correção de bugs.</li>
        </ul>

        <h2 className="text-xl font-bold mt-8 mb-2">4. Base legal (LGPD / GDPR)</h2>
        <p>Tratamos dados pessoais com base em: execução de contrato, consentimento (notificações, localização,
          marketing), legítimo interesse (segurança, prevenção a fraudes, melhoria do produto) e cumprimento de
          obrigação legal.</p>

        <h2 className="text-xl font-bold mt-8 mb-2">5. Compartilhamento de dados</h2>
        <p>Não vendemos dados pessoais. Compartilhamos apenas o necessário com provedores que viabilizam o serviço:</p>
        <ul className="list-disc pl-6 space-y-1">
          <li><strong>Infraestrutura e banco de dados:</strong> Supabase (hospedagem dos dados da aplicação).</li>
          <li><strong>Hospedagem e CDN:</strong> Cloudflare / Lovable.</li>
          <li><strong>Envio de e-mails:</strong> Resend.</li>
          <li><strong>Notificações push:</strong> Firebase Cloud Messaging (Android) e Apple Push Notification
            service (iOS).</li>
          <li><strong>Pagamentos:</strong> Mercado Pago e/ou Stripe.</li>
          <li><strong>Mapas e localização:</strong> Google Maps / OpenStreetMap.</li>
          <li><strong>Análise e prevenção a falhas:</strong> ferramentas internas de logs e métricas anônimas.</li>
          <li><strong>Autoridades:</strong> quando exigido por lei ou ordem judicial.</li>
        </ul>
        <p>Outros usuários da plataforma podem visualizar o conteúdo que você publica (anúncios, avaliações,
          nome de exibição e cidade).</p>

        <h2 className="text-xl font-bold mt-8 mb-2">6. Transferência internacional</h2>
        <p>Alguns provedores podem processar dados fora do Brasil (EUA, União Europeia). Adotamos cláusulas
          contratuais padrão e medidas técnicas para garantir nível adequado de proteção.</p>

        <h2 className="text-xl font-bold mt-8 mb-2">7. Retenção de dados</h2>
        <p>Mantemos seus dados pelo tempo necessário às finalidades descritas ou conforme exigido por lei.
          Ao excluir sua conta, removemos ou anonimizamos seus dados pessoais em até 30 dias, salvo obrigações
          legais de retenção (ex.: registros fiscais).</p>

        <h2 className="text-xl font-bold mt-8 mb-2">8. Privacidade de crianças</h2>
        <p>A VoltiCar <strong>não é direcionado a menores de 13 anos</strong> e não coleta intencionalmente dados de
          crianças. Se identificarmos cadastro de menor, a conta será removida. Pais ou responsáveis podem
          solicitar exclusão pelo e-mail <a href="mailto:contato@volticar.com.br" className="text-primary underline">contato@volticar.com.br</a>.</p>

        <h2 className="text-xl font-bold mt-8 mb-2">9. Segurança</h2>
        <p>Adotamos medidas técnicas e administrativas como criptografia em trânsito (HTTPS/TLS), criptografia
          de senhas, controle de acesso por função (RLS), logs de auditoria e backups. Nenhum sistema é 100%
          imune, mas trabalhamos continuamente para protegê-lo.</p>

        <h2 className="text-xl font-bold mt-8 mb-2">10. Seus direitos</h2>
        <p>Você pode, a qualquer momento, solicitar: confirmação de tratamento, acesso, correção, anonimização,
          portabilidade, exclusão, informações sobre compartilhamento e revogação de consentimento. Usuários da
          UE (GDPR) e da Califórnia (CCPA) possuem direitos equivalentes, incluindo o direito de objeção e de
          não sofrer decisões automatizadas.</p>
        <p>Para exercer seus direitos, escreva para
          <a href="mailto:contato@volticar.com.br" className="text-primary underline"> contato@volticar.com.br</a>.</p>

        <h2 className="text-xl font-bold mt-8 mb-2">11. Exclusão de conta</h2>
        <p>Você pode excluir sua conta diretamente no app em <strong>Meu Painel → Configurações → Excluir conta</strong>,
          ou solicitar a exclusão pelo e-mail
          <a href="mailto:contato@volticar.com.br" className="text-primary underline"> contato@volticar.com.br</a>.
          Atendemos requisitos do Google Play e do Apple App Store para exclusão de conta e dados associados.
        </p>

        <h2 className="text-xl font-bold mt-8 mb-2">12. Cookies e tecnologias similares</h2>
        <p>Usamos cookies essenciais para login e preferências, e cookies analíticos para entender o uso da
          plataforma. Você pode gerenciá-los nas configurações do navegador.</p>

        <h2 className="text-xl font-bold mt-8 mb-2">13. Alterações nesta Política</h2>
        <p>Podemos atualizar esta Política a qualquer momento. Mudanças relevantes serão comunicadas no app ou
          por e-mail. A data da última atualização está no topo desta página.</p>

        <h2 className="text-xl font-bold mt-8 mb-2">14. Contato</h2>
        <p>VoltiCar — Ribeirão Preto/SP, Brasil ·{" "}
          <a href="mailto:contato@volticar.com.br" className="text-primary underline">contato@volticar.com.br</a> ·{" "}
          <a href="tel:+5516999646345" className="text-primary underline">(16) 99964-6345</a>.</p>
      </article>
    </Layout>
  );
}
