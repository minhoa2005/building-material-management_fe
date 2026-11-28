import { createDefaultEsmPreset, pathsToModuleNameMapper } from 'ts-jest';
import tsconfig from './tsconfig.json' with { type: 'json' };

export default {
  ...createDefaultEsmPreset({ tsconfig: { esModuleInterop: true } }),
  moduleNameMapper: pathsToModuleNameMapper(tsconfig.compilerOptions.paths, {
    prefix: '<rootDir>/',
  }),
  setupFilesAfterEnv: ['<rootDir>/test/jest/setup.ts'],
  testEnvironment: 'jsdom',
  testMatch: ['<rootDir>/test/jest/**/*.jest.{ts,tsx}'],
};
