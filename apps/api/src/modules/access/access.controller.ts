import { type Request, type Response } from 'express';

import { requireUser, validate } from '../../shared/http/index.js';

import { accessService } from './access.service.js';
import { authorizeBodySchema, grantParamsSchema } from './access.schemas.js';

const CREATED = 201;
const NO_CONTENT = 204;

/**
 * Traduce HTTP: valida la entrada, llama al servicio y da forma a la respuesta. Ninguna decisión
 * de negocio vive aquí, y no toca la base de datos.
 *
 * Los manejadores son funciones flecha y no métodos porque se entregan a Express por referencia,
 * separados de este objeto. Un método perdería su `this` por el camino.
 */
export const accessController = {
  list: async (_request: Request, response: Response): Promise<void> => {
    response.json({ entries: await accessService.list() });
  },

  authorize: async (request: Request, response: Response): Promise<void> => {
    const { email } = validate(authorizeBodySchema, request.body);
    const issued = await accessService.authorize(email, requireUser(request));

    // El código viaja aquí y solo aquí: no hay ninguna consulta que vuelva a devolverlo.
    response.status(CREATED).json(issued);
  },

  issueCode: async (request: Request, response: Response): Promise<void> => {
    const { id } = validate(grantParamsSchema, request.params);

    response.status(CREATED).json(await accessService.issueCode(id));
  },

  revoke: async (request: Request, response: Response): Promise<void> => {
    const { id } = validate(grantParamsSchema, request.params);
    await accessService.revoke(id, requireUser(request));

    response.status(NO_CONTENT).send();
  },
};
