import { defineConfig } from 'vite';

// https://vitejs.dev/config
export default defineConfig({
  build: {
    rollupOptions: {
      // Loaded from node_modules at runtime instead of bundled: sherpa-onnx-node is a native
      // addon, and playwright-core loads its own files dynamically.
      external: ['sherpa-onnx-node', 'playwright-core'],
    },
  },
});
