import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'APP_');

  return {
    plugins: [react()],
    define: {
      'import.meta.env.APP_API_URL': JSON.stringify(env.APP_API_URL || '')
    },
    server: {
      proxy: {
        '/api': {
          // Keep local API traffic pointed at Express. APP_API_URL is only for
          // client builds and must not redirect the dev proxy to a deployment.
          target: 'http://127.0.0.1:5000',
          changeOrigin: true,
          secure: false
        }
      }
    }
  };
});
