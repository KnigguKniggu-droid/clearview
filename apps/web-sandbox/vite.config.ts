import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
  plugins: [react(), {
    name: 'clearview-review-index',
    configureServer(server) {
      server.middlewares.use((request, _response, next) => {
        // Match the production static-directory route before Vite's SPA fallback.
        if (request.url?.split('?')[0] === '/review/') {
          request.url = '/review/index.html' + request.url.slice('/review/'.length);
        }
        next();
      });
    }
  }],
  server: { host: '127.0.0.1' }
});
