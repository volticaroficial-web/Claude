import { sendTemplateEmail } from './email-templates/send-email'

// Called only after requireAdmin has authenticated and authorized the request.
export async function moderateReview(sb: any, kind: 'workshop' | 'station', id: number, action: 'approve' | 'reject') {
  const table = kind === 'workshop' ? 'reviews' : 'charging_station_reviews'
  const values = kind === 'workshop' ? { pending: false } : { status: action === 'approve' ? 'approved' : 'rejected' }
  if (kind === 'workshop' && action !== 'approve') throw new Error('Ação inválida')
  const { data: review, error } = await sb.from(table).update(values).eq('id', id).select('*').maybeSingle()
  if (error) throw new Error(error.message)
  if (!review) throw new Error('Avaliação não encontrada')
  // Aggregate summaries are updated atomically by database triggers.
  if (action !== 'approve') return { ok: true, emailStatus: 'not_applicable' }

  let email: string | null = review.author_email ?? null
  let name: string | null = review.author_name ?? null
  let placeName: string | undefined
  let url = 'https://hub.volticar.com.br/mapa-recarga'
  if (kind === 'workshop') {
    const { data: place, error: placeError } = await sb.from('workshops').select('name, slug').eq('id', review.workshop_id).maybeSingle()
    if (placeError) throw new Error('Avaliação aprovada; não foi possível preparar o e-mail. Tente novamente.')
    placeName = place?.name
    if (place?.slug) url = `https://hub.volticar.com.br/oficina/${encodeURIComponent(place.slug)}`
  } else {
    const { data: place } = await sb.from('charging_stations').select('name').eq('id', review.station_id).maybeSingle()
    placeName = place?.name
    if (review.user_id) {
      const { data: author, error: authorError } = await sb.from('users').select('auth_user_id, name').eq('id', review.user_id).maybeSingle()
      if (authorError) throw new Error('Avaliação aprovada; não foi possível preparar o e-mail. Tente novamente.')
      name = author?.name
      if (author?.auth_user_id) {
        const { data: auth, error: authError } = await sb.auth.admin.getUserById(author.auth_user_id)
        if (authError) throw new Error('Avaliação aprovada; não foi possível preparar o e-mail. Tente novamente.')
        email = auth?.user?.email ?? null
      }
    }
  }
  if (!email) return { ok: true, emailStatus: 'no_author_email' }
  try {
    const result = await sendTemplateEmail('review-approved', email, {
      templateData: { name, placeName, rating: review.rating, url },
      idempotencyKey: `review-approved-${kind}-${id}`,
    })
    return { ok: true, emailStatus: result.sent ? 'sent' : 'recipient_suppressed' }
  } catch {
    // Approval remains committed; repeating approval safely retries the fixed event key.
    throw new Error('Avaliação aprovada, mas o e-mail não foi enviado. Tente aprovar novamente para reenviar.')
  }
}