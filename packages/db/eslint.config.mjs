import baseConfig from '@bzybees/config/eslint';

export default [
  ...baseConfig,
  {
    rules: {
      // Mongoose Schema constructor takes plain object literals typed as SchemaTypeOptions class
      '@typescript-eslint/no-unsafe-class-instance-assignment': 'off',
    },
  },
];
