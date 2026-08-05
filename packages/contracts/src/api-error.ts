import { z } from 'zod';

/**
 * Forma única del cuerpo de error de la API, para que el cliente pueda tratarlo sin conocer la
 * ruta que falló.
 *
 * `code` es estable y sirve para decidir comportamiento; `message` está pensado para leerse.
 * `details` solo acompaña a los fallos de validación de la entrada y nunca describe el estado
 * interno del sistema: varias operaciones exigen respuestas indistinguibles entre causas distintas.
 */
export const apiErrorBodySchema = z.object({
  error: z.object({
    code: z.string().min(1),
    message: z.string().min(1),
    details: z
      .array(
        z.object({
          path: z.string(),
          message: z.string(),
        }),
      )
      .optional(),
  }),
});

export type ApiErrorBody = z.infer<typeof apiErrorBodySchema>;
