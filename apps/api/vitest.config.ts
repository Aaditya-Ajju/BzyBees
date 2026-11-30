import baseConfig from '@bzybees/config/vitest';
import { mergeConfig } from 'vitest/config';

export default mergeConfig(baseConfig, {
  test: {
    fileParallelism: false,
    testTimeout: 15_000,
    hookTimeout: 20_000,
  },
});
