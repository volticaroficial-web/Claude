import * as React from 'react'

import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Link,
  Preview,
  Section,
  Text,
} from '@react-email/components'

interface EmailChangeEmailProps {
  siteName: string
  // oldEmail is the user's current address (HookData.OldEmail). For the
  // NEW-recipient half of a secure email_change fanout, `email` equals the
  // recipient (NEW), so the "from" line must render oldEmail to read
  // "from OLD to NEW" instead of "from NEW to NEW".
  oldEmail: string
  email: string
  newEmail: string
  confirmationUrl: string
}

export const EmailChangeEmail = ({
  siteName,
  oldEmail,
  newEmail,
  confirmationUrl,
}: EmailChangeEmailProps) => (
  <Html lang="pt-BR" dir="ltr">
    <Head />
    <Preview>Confirme a alteração do seu e-mail no {siteName}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={brandBar}>
          <Text style={brandText}>⚡ {siteName}</Text>
        </Section>
        <Heading style={h1}>Confirmar troca de e-mail</Heading>
        <Text style={text}>
          Você solicitou alterar o e-mail da sua conta no {siteName} de{' '}
          <Link href={`mailto:${oldEmail}`} style={link}>
            {oldEmail}
          </Link>{' '}
          para{' '}
          <Link href={`mailto:${newEmail}`} style={link}>
            {newEmail}
          </Link>
          .
        </Text>
        <Text style={text}>Clique no botão abaixo para confirmar a alteração:</Text>
        <Section style={buttonSection}>
          <Button style={button} href={confirmationUrl}>
            Confirmar novo e-mail
          </Button>
        </Section>
        <Text style={smallText}>
          Se o botão não funcionar, copie e cole este link no navegador:
          <br />
          <Link href={confirmationUrl} style={linkMuted}>
            {confirmationUrl}
          </Link>
        </Text>
        <Hr style={hr} />
        <Text style={footer}>
          Se você não solicitou esta alteração, proteja sua conta imediatamente alterando a senha.
        </Text>
      </Container>
    </Body>
  </Html>
)

export default EmailChangeEmail

const main = { backgroundColor: '#ffffff', fontFamily: 'Inter, Arial, sans-serif' }
const container = { padding: '32px 28px', maxWidth: '560px', margin: '0 auto' }
const brandBar = { marginBottom: '28px' }
const brandText = { fontSize: '18px', fontWeight: 700 as const, color: '#0F1621', margin: 0, letterSpacing: '-0.02em' }
const h1 = { fontSize: '24px', fontWeight: 700 as const, color: '#0F1621', margin: '0 0 20px', letterSpacing: '-0.02em' }
const text = { fontSize: '15px', color: '#334155', lineHeight: '1.6', margin: '0 0 16px' }
const smallText = { fontSize: '12px', color: '#64748B', lineHeight: '1.6', margin: '20px 0 0', wordBreak: 'break-all' as const }
const link = { color: '#00A34A', textDecoration: 'underline', fontWeight: 500 as const }
const linkMuted = { color: '#64748B', textDecoration: 'underline' }
const buttonSection = { margin: '28px 0 8px' }
const button = {
  backgroundColor: '#00E668', color: '#0F1621', fontSize: '15px', fontWeight: 600 as const,
  borderRadius: '10px', padding: '14px 28px', textDecoration: 'none', display: 'inline-block',
}
const hr = { borderColor: '#E2E8F0', margin: '32px 0 16px' }
const footer = { fontSize: '12px', color: '#94A3B8', margin: 0, lineHeight: '1.5' }
