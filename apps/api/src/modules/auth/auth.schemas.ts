import { emailSchema } from '@app/contracts';
import { z } from 'zod';

/**
 * Validación de la entrada de las operaciones de credenciales.
 *
 * Aquí se comprueba la **forma** —que los campos estén y sean texto—, no la política de
 * contraseñas. La longitud mínima la exige el servicio, para que la garantía sea de la operación
 * y no del camino por el que se llega a ella; si se comprobara en los dos sitios, tarde o temprano
 * dirían cosas distintas.
 */

const requiredText = (field: string): z.ZodType<string> =>
  z.string({ error: `falta ${field}` }).min(1, { error: `falta ${field}` });

/**
 * El código es opcional **en el esquema**, no en la práctica: solo puede faltar si la dirección
 * está declarada como administradora en la configuración, y de eso decide el servicio.
 *
 * Se deja opcional aquí para que una petición sin código no se responda de forma distinta a una
 * con un código equivocado. Si el borde lo exigiera, la diferencia entre «falta el código» y
 * «código incorrecto» delataría qué direcciones son administradoras.
 */
export const registerBodySchema = z.object({
  email: emailSchema,
  code: z.string().optional(),
  password: requiredText('la contraseña'),
});

export const loginBodySchema = z.object({
  email: emailSchema,
  password: requiredText('la contraseña'),
});

export const resetPasswordBodySchema = z.object({
  email: emailSchema,
  code: requiredText('el código'),
  newPassword: requiredText('la contraseña nueva'),
});

export const changePasswordBodySchema = z.object({
  currentPassword: requiredText('la contraseña actual'),
  newPassword: requiredText('la contraseña nueva'),
});
