import { z } from 'zod'

export const ProfileSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  timezone: z.string().min(1, 'Please select a timezone'),
})

export type ProfileFormValues = z.infer<typeof ProfileSchema>
