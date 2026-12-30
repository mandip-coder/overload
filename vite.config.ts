import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'serve-card-images',
      configureServer(server) {
        server.middlewares.use('/images', (req, res, next) => {
          const safePath = (req.url || '').split('?')[0].replace(/^\/+/, '');
          const filePath = path.join(process.cwd(), 'images', safePath);
          if (filePath.startsWith(path.join(process.cwd(), 'images')) && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
            res.setHeader('Content-Type', 'image/png');
            res.setHeader('Cache-Control', 'public, max-age=86400');
            fs.createReadStream(filePath).pipe(res);
            return;
          }
          next();
        });
      }
    }
  ],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://127.0.0.1:8080',
      '/ws': {
        target: 'ws://127.0.0.1:8080',
        ws: true
      }
    }
  }
});
