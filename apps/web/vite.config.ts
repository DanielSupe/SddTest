import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    /**
     * Si el puerto está ocupado, fallar en lugar de cambiarse a otro sin decir nada.
     *
     * La API solo admite peticiones desde el origen que declara `HTTP_CORS_ALLOWED_ORIGINS`. Con
     * el salto automático, el frontend abriría con normalidad en otro puerto y **todas** las
     * llamadas fallarían por CORS: un error confuso, lejos de su causa. Es preferible un mensaje
     * claro nada más arrancar.
     */
    strictPort: true,
  },
});
