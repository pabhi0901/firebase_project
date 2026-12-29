import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

function devApiPlugin() {
  return {
    name: 'dev-api-leetcode',
    configureServer(server) {
      server.middlewares.use('/api/leetcode', async (req, res) => {
        try {
          const url = new URL(req.url, 'http://localhost');
          const username = url.searchParams.get('username') || '';
          const { default: handler } = await import('./api/leetcode.js');
          const mockReq = { method: req.method, query: { username } };
          const mockRes = {
            status(code) {
              res.statusCode = code;
              return this;
            },
            json(data) {
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify(data));
            },
          };
          await handler(mockReq, mockRes);
        } catch (err) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: err?.message || 'Local API error' }));
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [
    devApiPlugin(),
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png'],
      devOptions: {
        enabled: true,
      },
      manifest: {
        name: 'Bloom — Personal Growth',
        short_name: 'Bloom',
        description: 'Habits, daily targets, goals, insights, and an encrypted private diary.',
        theme_color: '#121118',
        background_color: '#121118',
        display: 'standalone',
        scope: '/',
        start_url: '/',
        icons: [
          {
            src: '/icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        navigateFallbackDenylist: [/^\/__\//],
      },
    }),
  ],
});
