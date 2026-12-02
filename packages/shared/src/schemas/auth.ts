import { z } from 'zod';

export const LoginBodySchema = z.object({
  password: z.string().min(1).max(256),
});
export type LoginBody = z.infer<typeof LoginBodySchema>;

export const MeResponseSchema = z.object({ authenticated: z.literal(true) });
export type MeResponse = z.infer<typeof MeResponseSchema>;
