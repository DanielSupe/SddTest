import { createEslintConfig } from '@app/eslint-config';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

/**
 * La configuración compartida asume Node. Aquí el código corre en un navegador, así que se
 * cambian los globales y se añaden las reglas de los hooks de React, que detectan dependencias
 * olvidadas: el fallo más común y más difícil de ver a ojo.
 */
export default [
  ...createEslintConfig({ tsconfigRootDir: import.meta.dirname }),
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: {
      globals: globals.browser,
    },
    plugins: { 'react-hooks': reactHooks },
    rules: reactHooks.configs.recommended.rules,
  },
];
