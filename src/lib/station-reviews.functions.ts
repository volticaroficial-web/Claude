import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware'

export const submitStationReview = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({
    stationId: z.number().int().positive(), rating: z.number().int().min(1).max(5),
    comment: z.string().max(3000).optional(), hasDefect: z.boolean(), defectType: z.string().max(100).optional(),
  }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: userId, error: userError } = await context.supabase.rpc('current_app_user_id')
    if (userError || !userId) throw new Error('Entre na sua conta para avaliar')
    const { data: row, error } = await context.supabase.from('charging_station_reviews').insert({
      station_id: data.stationId, user_id: userId, session_id: context.userId,
      rating: data.rating, comment: data.comment || null, has_defect: data.hasDefect,
      defect_type: data.hasDefect ? data.defectType || null : null, status: 'pending',
    }).select('id').single()
    if (error) throw new Error(error.message)
    return { id: row.id, status: 'pending' }
  })