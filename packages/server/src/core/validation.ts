import type { ZodTypeAny, z } from 'zod';
import { ValidationError } from './errors';

/** Parses untrusted input with a zod schema and raises a 400 with a readable message. */
export function parseInput<S extends ZodTypeAny>(schema: S, input: unknown): z.output<S> {
  const result = schema.safeParse(input ?? {});
  if (result.success) return result.data;
  const message = result.error.issues
    .map((issue) =>
      issue.path.length ? `${issue.path.join('.')}: ${issue.message}` : issue.message,
    )
    .join('; ');
  throw new ValidationError(message || 'Invalid request.');
}
