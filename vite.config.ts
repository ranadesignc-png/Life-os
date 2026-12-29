import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'serve-root-static-raw',
        apply: 'serve',
        configureServer(server) {
          const mimeMap: Record<string, string> = {
            '/styles.css': 'text/css; charset=utf-8',
            '/app.js': 'application/javascript; charset=utf-8',
            '/sw.js': 'application/javascript; charset=utf-8',
            '/manifest.json': 'application/manifest+json; charset=utf-8',
          };
          server.middlewares.use((req, res, next) => {
            const urlPath = (req.url || '').split('?')[0];
            const mime = mimeMap[urlPath];
            if (!mime) return next();
            const filePath = path.resolve(__dirname, urlPath.slice(1));
            if (fs.existsSync(filePath)) {
              res.setHeader('Content-Type', mime);
              res.setHeader('Cache-Control', 'no-cache');
              fs.createReadStream(filePath).pipe(res);
              return;
            }
            next();
          });
        },
      },
      // Copies src/assets and root pure HTML/CSS/JS/PWA files into dist/
      // so the app works identically both standalone (root index.html / GitHub Pages)
      // and in Vite production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
          const staticFiles = [
            'styles.css',
            'app.js',
            'manifest.json',
            'sw.js',
            '.nojekyll',
            'apple-touch-icon.png',
            'pwa-192x192.png',
            'pwa-512x512.png',
            'pwa-maskable-512x512.png',
          ];
          for (const file of staticFiles) {
            const srcFile = path.resolve(__dirname, file);
            if (fs.existsSync(distDir) && fs.existsSync(srcFile)) {
              fs.copyFileSync(srcFile, path.resolve(distDir, file));
            }
          }
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
