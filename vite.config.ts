import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { nodePolyfills } from 'vite-plugin-node-polyfills';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const localApiUrl = env.VITE_LOCAL_API_URL || 'http://127.0.0.1:8000';
  const base = env.VITE_BASE_URL || './';

  return {
    plugins: [react(), nodePolyfills()],
    base,
    resolve: {
      alias: {
        '@': '/src',
      },
    },
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target: localApiUrl,
          changeOrigin: true,
        },
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            vendor: ['react', 'react-dom'],
            ui: ['@mui/material', '@emotion/react', '@emotion/styled'],
            ton: ['@tonconnect/ui-react', '@tonconnect/sdk'],
          },
        },
      },
    },
  };
});
