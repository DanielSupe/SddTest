import { z } from 'zod';

/**
 * Las direcciones se recortan y se pasan a minúsculas antes de validarse. Sin esa normalización la
 * misma persona podría acabar con dos autorizaciones distintas por haber escrito su correo de otra
 * forma, y la autorización es la única barrera que protege el calendario compartido.
 */
export const emailSchema = z.string().trim().toLowerCase().pipe(z.email());

export type Email = z.infer<typeof emailSchema>;
