import { createFileRoute } from '@tanstack/react-router'
import { sendTemplateEmail } from '@/lib/email-templates/send-email'

export const Route = createFileRoute('/api/public/send-test-email')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url)
        const to = url.searchParams.get('to') || ''
        const name = url.searchParams.get('name') || undefined
        if (!to) return Response.json({ error: 'missing to' }, { status: 400 })
        try {
          const result = await sendTemplateEmail('test-email', to, {
            templateData: { recipientName: name },
            idempotencyKey: `test-email-${to}-${Date.now()}`,
          })
          return Response.json(result)
        } catch (err: any) {
          return Response.json(
            { error: err?.message, code: err?.code, status: err?.status },
            { status: 500 }
          )
        }
      },
    },
  },
})