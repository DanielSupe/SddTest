import { Router } from 'express';

import { credentialsRateLimiter } from '../../shared/http/index.js';

import { authController } from './auth.controller.js';
import { requireSession } from './auth.middleware.js';

/**
 * Rutas de credenciales y sesión.
 *
 * Las tres primeras son públicas por necesidad: quien se registra o accede todavía no tiene
 * sesión. Por eso son también las únicas con límite de peticiones por origen, y por eso el límite
 * se declara aquí y no en la composición: quien conoce estas rutas es este archivo.
 *
 * Las demás exigen sesión, y llevan el intermediario delante.
 */
export const authRoutes = Router();

authRoutes.post('/register', credentialsRateLimiter, authController.register);
authRoutes.post('/login', credentialsRateLimiter, authController.login);
authRoutes.post('/password/reset', credentialsRateLimiter, authController.resetPassword);

authRoutes.get('/me', requireSession, authController.me);
authRoutes.post('/password', requireSession, authController.changePassword);
authRoutes.post('/logout', requireSession, authController.logout);
