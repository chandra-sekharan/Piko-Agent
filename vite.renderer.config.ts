import { defineConfig } from 'vite';

// https://vitejs.dev/config
export default defineConfig(async () => {
  const { default: tailwindcss } = await import('@tailwindcss/vite');

  return {
    plugins: [tailwindcss()],
    resolve: {
      alias: {
        // @langchain/anthropic imports this without the extension, but the SDK only exports it with one.
        '@anthropic-ai/sdk/lib/transform-json-schema': '@anthropic-ai/sdk/lib/transform-json-schema.mjs',
      },
    },
  };
});
