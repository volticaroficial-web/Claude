import React from 'react'
import { Body, Container, Head, Heading, Html, Preview, Text, Section } from '@react-email/components'
import type { TemplateEntry } from './registry'

interface Props {
  recipientName?: string
}

const TestEmail = ({ recipientName }: Props) => (
  <Html lang="pt-BR" dir="ltr">
    <Head />
    <Preview>Teste de envio VoltiCar — se você recebeu este e-mail, tudo está funcionando</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={header}>
          <Heading style={h1}>⚡ VoltiCar</Heading>
        </Section>
        <Section>
          <Heading style={h2}>Teste de envio</Heading>
          <Text style={text}>Olá{recipientName ? `, ${recipientName}` : ''}!</Text>
          <Text style={text}>
            Este é um e-mail de teste do sistema de notificações da VoltiCar.
            Se você o recebeu, significa que a infraestrutura de envio
            (domínio <b>notify.volticar.com.br</b>) está funcionando corretamente.
          </Text>
          <Text style={muted}>
            Enviado em {new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}
          </Text>
        </Section>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: TestEmail,
  subject: 'Teste de envio — VoltiCar',
  displayName: 'Teste de envio',
  previewData: { recipientName: 'Romário' },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Arial, sans-serif' }
const container = { padding: '24px', maxWidth: '560px', margin: '0 auto' }
const header = { borderBottom: '2px solid #10b981', paddingBottom: '12px', marginBottom: '20px' }
const h1 = { color: '#10b981', margin: 0, fontSize: '22px' }
const h2 = { color: '#111', fontSize: '18px', margin: '0 0 12px' }
const text = { color: '#333', fontSize: '15px', lineHeight: '22px' }
const muted = { color: '#888', fontSize: '13px', marginTop: '20px' }