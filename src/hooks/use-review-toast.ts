import { toast as notify } from 'sonner'

export function useReviewToast() {
  return { toast: ({ title, description, variant }: { title: string; description?: string; variant?: string }) => {
    if (variant === 'destructive') notify.error(title, { description })
    else notify(title, { description })
  } }
}