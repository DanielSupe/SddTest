import { z } from 'zod';

/**
 * Los dos únicos roles del sistema. Son parte del dominio y no cambian entre entornos, así que
 * viven en el código como constante nombrada y no en la configuración.
 */
export const ROLES = ['admin', 'member'] as const;

export const roleSchema = z.enum(ROLES);

export type Role = z.infer<typeof roleSchema>;
