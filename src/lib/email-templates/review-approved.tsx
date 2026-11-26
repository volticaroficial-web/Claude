import { Body, Container, Head, Heading, Html, Preview, Text, Button } from '@react-email/components'
import type { TemplateEntry } from './registry'

interface Props { name?: string; placeName?: string; rating?: number; url?: string }
function ReviewApproved({ name, placeName, rating, url }: Props) {
  return <Html lang="pt-BR"><Head /><Preview>Sua avaliação foi aprovada pela VoltiCar.</Preview>
    <Body style={{ backgroundColor: '#ffffff', fontFamily: 'Arial, sans-serif', color: '#202822' }}>
      <Container style={{ padding: '32px 24px', maxWidth: '560px' }}>
        <Text>VoltiCar</Text><Heading>Sua avaliação foi publicada</Heading>
        <Text>Olá{name ? `, ${name}` : ''}!</Text>
        <Text>A equipe da VoltiCar validou sua avaliação de {placeName || 'um estabelecimento'}. Ela já pode ser vista por outros motoristas.</Text>
        {rating != null && <Text>Nota: {rating} de 5 estrelas.</Text>}
        {url && <Button href={url} style={{ backgroundColor: '#00c96a', color: '#10271a', padding: '12px 20px', borderRadius: '4px' }}>Ver avaliação</Button>}
        <Text>Obrigado por compartilhar sua experiência com a VoltiCar.</Text>
      </Container>
    </Body></Html>
}
export const template = {
  component: ReviewApproved,
  subject: 'VoltiCar — Sua avaliação foi aprovada',
  displayName: 'Avaliação aprovada',
  previewData: { name: 'Motorista', placeName: 'Estabelecimento', rating: 5, url: 'https://hub.volticar.com.br/oficinas' },
} satisfies TemplateEntry