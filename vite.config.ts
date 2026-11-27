import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';

export default defineConfig({
  plugins: [svelte()],
  // Relative paths so the built app also works from a file:// URL or inside Tauri/Electron.
  base: './',
  worker: {
    // The emulator front end starts its worker with `new Worker(url)` (a classic worker),
    // so workers are bundled as plain scripts rather than ES modules.
    format: 'iife',
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // Skip the "._name" metadata files macOS writes on exFAT drives.
    exclude: ['**/node_modules/**', '**/._*'],
    testTimeout: 30_000,
  },
});
