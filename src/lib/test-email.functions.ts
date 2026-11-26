import { createServerFn } from '@tanstack/react-start'
import { sendTemplateEmail } from './email-templates/send-email'

export const sendTestEmail = createServerFn({ method: 'POST' })
  .inputValidator((data: { to: string; name?: string }) => data)
  .handler(async ({ data }) => {
    const result = await sendTemplateEmail('test-email', data.to, {
      templateData: { recipientName: data.name },
      idempotencyKey: `test-email-${data.to}-${Date.now()}`,
    })
    return result
  })