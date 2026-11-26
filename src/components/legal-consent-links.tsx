import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

function InlineTrigger({ children }: { children: React.ReactNode }) {
  return (
    <DialogTrigger asChild>
      <button type="button" className="underline hover:text-foreground">
        {children}
      </button>
    </DialogTrigger>
  );
}

function LegalScroll({ children }: { children: React.ReactNode }) {
  return <div className="max-h-[68vh] overflow-y-auto pr-2 text-left text-sm leading-relaxed text-muted-foreground space-y-4">{children}</div>;
}

export function LegalConsentLinks() {
  return (
    <span>
      Ao criar uma conta você concorda com os{" "}
      <Dialog>
        <InlineTrigger>Termos de Uso</InlineTrigger>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Termos de Uso – VoltiCar</DialogTitle>
            <DialogDescription>Última atualização: 2025</DialogDescription>
          </DialogHeader>
          <LegalScroll>
            <p>Ao acessar ou utilizar a plataforma VoltiCar, o usuário declara que leu, compreendeu e concorda com estes Termos de Uso.</p>
            <p>A VoltiCar é uma plataforma digital especializada em veículos eletrificados, incluindo carros elétricos, híbridos e híbridos plug-in, que disponibiliza anúncios, informações e conteúdos relacionados à mobilidade elétrica.</p>
            <p>A VoltiCar atua como intermediadora digital, não sendo proprietária, vendedora ou compradora dos veículos anunciados.</p>
            <p>O usuário compromete-se a fornecer informações verdadeiras, completas e atualizadas, além de manter a confidencialidade de seus dados de acesso.</p>
            <p>É vedado inserir informações falsas, publicar conteúdos ilícitos ou fraudulentos, violar direitos de terceiros ou tentar acessar áreas restritas sem autorização.</p>
            <p>Os anúncios publicados são de responsabilidade exclusiva dos anunciantes. Negociação, pagamento, entrega e transferência ocorrem diretamente entre as partes envolvidas.</p>
            <p>Todo conteúdo da VoltiCar, incluindo textos, marcas, logotipos, layout e elementos visuais, é protegido por direitos de propriedade intelectual.</p>
            <p>A VoltiCar poderá atualizar estes Termos a qualquer momento. Para dúvidas, entre em contato pelo e-mail contato@volticar.com.br.</p>
          </LegalScroll>
        </DialogContent>
      </Dialog>{" "}
      e a{" "}
      <Dialog>
        <InlineTrigger>Política de Privacidade</InlineTrigger>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Política de Privacidade – VoltiCar</DialogTitle>
            <DialogDescription>Última atualização: 2025</DialogDescription>
          </DialogHeader>
          <LegalScroll>
            <p>Esta política descreve como a VoltiCar coleta, utiliza, armazena e protege dados pessoais em conformidade com a Lei Geral de Proteção de Dados.</p>
            <p>Podemos coletar dados informados no cadastro, anúncios, mensagens e interações com a plataforma, como nome, e-mail, telefone, cidade/UF, localização aproximada quando autorizada e dados dos veículos anunciados.</p>
            <p>Também coletamos endereço IP, dados de navegador e cookies para segurança, sessão, prevenção a fraudes e melhoria da experiência.</p>
            <p>Mensagens, comentários e avaliações podem ser armazenados para operação da plataforma, prevenção de spam, segurança e cumprimento de obrigações legais.</p>
            <p>Não vendemos dados pessoais. Compartilhamos somente dados necessários com prestadores que viabilizam hospedagem, envio de e-mails, pagamentos e análise de funcionamento.</p>
            <p>Você pode solicitar acesso, correção, exclusão, anonimização, portabilidade, informações sobre compartilhamento e revogação de consentimento.</p>
            <p>Adotamos medidas técnicas e administrativas para proteger seus dados contra acessos não autorizados, perda, alteração ou destruição.</p>
            <p>Para exercer seus direitos ou tirar dúvidas, entre em contato pelo e-mail contato@volticar.com.br.</p>
          </LegalScroll>
        </DialogContent>
      </Dialog>{" "}
      da VoltiCar.
    </span>
  );
}