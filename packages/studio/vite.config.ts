import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ mode }) => {
  const isMcp = mode === 'mcp' || process.env.VITE_BUILD_TARGET === 'mcp';
  return {
    plugins: isMcp ? [react(), viteSingleFile()] : [react()],
    base: './',
    build: {
      outDir: isMcp
        ? path.resolve(__dirname, '../../plugin/mcp-server/dist')
        : path.resolve(__dirname, 'dist-web'),
      emptyOutDir: !isMcp,
      assetsInlineLimit: isMcp ? 100_000_000 : 4096,
      rollupOptions: isMcp
        ? {
            output: {
              entryFileNames: 'studio-bundle.js',
            },
          }
        : undefined,
    },
  };
});
