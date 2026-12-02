import type { z } from 'zod';
import { badRequest } from './errors.js';

/** Parses input with a zod schema or throws a 400 VALIDATION_ERROR with the issues. */
export function parse<S extends z.ZodType>(schema: S, data: unknown): z.output<S> {
  const result = schema.safeParse(data);
  if (!result.success) {
    const first = result.error.issues[0];
    const where = first && first.path.length > 0 ? `${first.path.join('.')}: ` : '';
    throw badRequest(
      `${where}${first?.message ?? 'Invalid input'}`,
      result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    );
  }
  return result.data;
}
