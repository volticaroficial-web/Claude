import { beforeEach, describe, expect, it, vi } from 'vitest'

const send = vi.hoisted(() => vi.fn())
vi.mock('./email-templates/send-email', () => ({ sendTemplateEmail: send }))
import { moderateReview } from './review-moderation.server'

function backend(kind: 'workshop' | 'station', pending = true) {
  const review = kind === 'workshop'
    ? { id: 7, workshop_id: 39, pending, rating: 5, author_email: 'author@example.test', author_name: 'Author' }
    : { id: 8, station_id: 2, user_id: 4, status: 'pending', rating: 4 }
  const update = vi.fn((values) => { Object.assign(review, values); return chain })
  let table = ''
  const chain: any = {
    update, eq: () => chain, select: () => chain,
    maybeSingle: async () => ({ data: table === 'reviews' || table === 'charging_station_reviews' ? review : table === 'users' ? { auth_user_id: 'auth-author', name: 'Author' } : { name: 'Real place', slug: 'real-place' } }),
  }
  const sb = { from: (name: string) => { table = name; return chain }, auth: { admin: { getUserById: vi.fn(async () => ({ data: { user: { email: 'author@example.test' } } })) } } }
  return { sb, review, update }
}

beforeEach(() => { send.mockReset(); send.mockResolvedValue({ sent: true }) })
describe('admin review moderation', () => {
  it('publishes workshop reviews only as approved and then emails their author', async () => {
    const { sb, review, update } = backend('workshop')
    send.mockImplementation(async () => { expect(review.pending).toBe(false); return { sent: true } })
    await moderateReview(sb, 'workshop', 7, 'approve')
    expect(update).toHaveBeenCalledWith({ pending: false })
    expect(send).toHaveBeenCalledWith('review-approved', 'author@example.test', expect.objectContaining({ idempotencyKey: 'review-approved-workshop-7', templateData: expect.objectContaining({ rating: 5 }) }))
  })
  it('does not email rejected station reviews', async () => {
    const { sb, update } = backend('station')
    await moderateReview(sb, 'station', 8, 'reject')
    expect(update).toHaveBeenCalledWith({ status: 'rejected' })
    expect(send).not.toHaveBeenCalled()
  })
  it('emails the authenticated station author only after approval', async () => {
    const { sb, review } = backend('station')
    send.mockImplementation(async () => { expect(review.status).toBe('approved'); return { sent: true } })
    await moderateReview(sb, 'station', 8, 'approve')
    expect(send).toHaveBeenCalledWith('review-approved', 'author@example.test', expect.objectContaining({ idempotencyKey: 'review-approved-station-8' }))
  })
  it('retries approval email using the same event key without rolling back approval', async () => {
    const { sb, review } = backend('workshop')
    send.mockRejectedValueOnce(new Error('temporary failure'))
    await expect(moderateReview(sb, 'workshop', 7, 'approve')).rejects.toThrow('e-mail não foi enviado')
    expect(review.pending).toBe(false)
    await moderateReview(sb, 'workshop', 7, 'approve')
    expect(send.mock.calls[0][2].idempotencyKey).toBe(send.mock.calls[1][2].idempotencyKey)
  })
  it('does not manufacture a recipient for old anonymous reviews', async () => {
    const { sb, review } = backend('workshop')
    Object.assign(review, { author_email: null })
    expect(await moderateReview(sb, 'workshop', 7, 'approve')).toEqual({ ok: true, emailStatus: 'no_author_email' })
    expect(send).not.toHaveBeenCalled()
  })
})