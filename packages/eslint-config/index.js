import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/**
 * Único lugar donde se permite leer el entorno. Todo lo demás importa `config` desde ahí.
 * Ver la sección «Configuración centralizada» de CLAUDE.md.
 */
const CONFIG_MODULE_GLOB = '**/src/config/**';

const ENVIRONMENT_ACCESS_MESSAGE =
  'No leas variables de entorno aquí: importa `config` desde el módulo de configuración de la ' +
  'aplicación (src/config). Solo ese módulo puede tocar el entorno.';

/**
 * Selectores que cubren las tres formas de llegar al entorno: acceso directo, acceso con índice
 * y la variante del navegador que expone el empaquetador.
 */
const environmentAccessRules = [
  {
    selector: "MemberExpression[object.name='process'][property.name='env']",
    message: ENVIRONMENT_ACCESS_MESSAGE,
  },
  {
    selector: "MemberExpression[object.name='process'][property.value='env']",
    message: ENVIRONMENT_ACCESS_MESSAGE,
  },
  {
    selector: "MemberExpression[object.type='MetaProperty'][property.name='env']",
    message: ENVIRONMENT_ACCESS_MESSAGE,
  },
];

/**
 * Construye la configuración de ESLint del monorepo.
 *
 * @param {{ tsconfigRootDir: string }} options Raíz desde la que se resuelven los `tsconfig.json`
 *   de cada paquete. El consumidor pasa `import.meta.dirname`.
 * @returns {import('typescript-eslint').ConfigArray}
 */
export function createEslintConfig({ tsconfigRootDir }) {
  return tseslint.config(
    {
      ignores: [
        '**/node_modules/**',
        '**/dist/**',
        '**/build/**',
        '**/.turbo/**',
        '**/coverage/**',
        // Cliente de Prisma: código generado, no lo escribimos nosotros.
        '**/src/generated/**',
      ],
    },

    js.configs.recommended,
    ...tseslint.configs.recommendedTypeChecked,

    {
      languageOptions: {
        ecmaVersion: 'latest',
        sourceType: 'module',
        globals: globals.node,
        parserOptions: {
          projectService: true,
          tsconfigRootDir,
        },
      },
      rules: {
        'no-restricted-syntax': ['error', ...environmentAccessRules],

        // Para trazas se usa el logger del proyecto, con su nivel tomado de la configuración.
        'no-console': 'error',

        '@typescript-eslint/no-unused-vars': [
          'error',
          { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
        ],
        '@typescript-eslint/consistent-type-imports': [
          'error',
          { prefer: 'type-imports', fixStyle: 'inline-type-imports' },
        ],
      },
    },

    // La excepción es deliberadamente estrecha: solo el módulo de configuración.
    {
      files: [CONFIG_MODULE_GLOB],
      rules: {
        'no-restricted-syntax': 'off',
      },
    },

    // Los scripts de mantenimiento escriben en la salida estándar por diseño: no tienen logger.
    {
      files: ['**/scripts/**'],
      rules: {
        'no-console': 'off',
      },
    },

    // Los archivos de configuración en JavaScript quedan fuera del análisis con tipos: no
    // pertenecen a ningún `tsconfig.json` y activarlo obligaría a inventarle uno a cada paquete.
    {
      files: ['**/*.{js,mjs,cjs}'],
      extends: [tseslint.configs.disableTypeChecked],
    },

    // Va al final: apaga las reglas de estilo que se solapan con Prettier.
    prettier,
  );
}
