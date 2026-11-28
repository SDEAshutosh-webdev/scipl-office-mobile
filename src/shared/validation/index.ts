import { z } from 'zod';

export const taskCreateSchema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters').max(200),
  description: z.string().max(2000).optional(),
  priority: z.enum(['Low', 'Normal', 'High', 'Urgent']),
  dueAtUtc: z.string().datetime(),
  recipientEmployeeId: z.string().min(1, 'Recipient is required'),
});

export const phoneSchema = z.string().regex(/^[0-9]{10}$/, 'Must be a 10-digit Indian mobile number');

export const otpSchema = z.string().regex(/^[0-9]{4,6}$/, 'Must be a 4 to 6 digit code');
