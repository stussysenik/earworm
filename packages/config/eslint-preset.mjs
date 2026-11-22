import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist/**', '.next/**', 'node_modules/**', 'ios/**', 'android/**'] },
  ...tseslint.configs.recommended,
  {
    rules: {
      'no-debugger': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
);
