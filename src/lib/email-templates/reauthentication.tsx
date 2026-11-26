import * as React from 'react'

import {
  Body,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Preview,
  Section,
  Text,
} from '@react-email/components'

interface ReauthenticationEmailProps {
  token: string
}

export const ReauthenticationEmail = ({ token }: ReauthenticationEmailProps) => (
  <Html lang="pt-BR" dir="ltr">
    <Head />
    <Preview>Seu código de verificação VoltiCar</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={brandBar}>
          <Text style={brandText}>⚡ VoltiCar</Text>
        </Section>
        <Heading style={h1}>Confirmação de identidade</Heading>
        <Text style={text}>Use o código abaixo para confirmar sua identidade na VoltiCar:</Text>
        <Section style={codeBox}>
          <Text style={codeStyle}>{token}</Text>
        </Section>
        <Hr style={hr} />
        <Text style={footer}>
          Este código expira em poucos minutos. Se você não solicitou esta confirmação, pode ignorar este e-mail.
        </Text>
      </Container>
    </Body>
  </Html>
)

export default ReauthenticationEmail

const main = { backgroundColor: '#ffffff', fontFamily: 'Inter, Arial, sans-serif' }
const container = { padding: '32px 28px', maxWidth: '560px', margin: '0 auto' }
const brandBar = { marginBottom: '28px' }
const brandText = { fontSize: '18px', fontWeight: 700 as const, color: '#0F1621', margin: 0, letterSpacing: '-0.02em' }
const h1 = { fontSize: '24px', fontWeight: 700 as const, color: '#0F1621', margin: '0 0 20px', letterSpacing: '-0.02em' }
const text = { fontSize: '15px', color: '#334155', lineHeight: '1.6', margin: '0 0 20px' }
const codeBox = {
  backgroundColor: '#F1F5F9',
  border: '1px solid #E2E8F0',
  borderRadius: '10px',
  padding: '20px',
  textAlign: 'center' as const,
  margin: '0 0 24px',
}
const codeStyle = {
  fontFamily: 'JetBrains Mono, Menlo, monospace',
  fontSize: '32px',
  fontWeight: 700 as const,
  color: '#0F1621',
  letterSpacing: '0.3em',
  margin: 0,
}
const hr = { borderColor: '#E2E8F0', margin: '20px 0 16px' }
const footer = { fontSize: '12px', color: '#94A3B8', margin: 0, lineHeight: '1.5' }
