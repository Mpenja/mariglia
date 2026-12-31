import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
// where the app is served from: '/mariglia/' on GitHub Pages, '/' locally
const base = (process.env.BASE_PATH ?? '/').replace(/\/?$/, '/');
export default defineConfig({
  base,
  define: { __BUILT__: JSON.stringify(process.env.BUILT ?? new Date().toISOString()) },
  build: { target: 'es2020' }, worker: { format: 'es' },
  server: { host: '127.0.0.1' }, preview: { host: '127.0.0.1', port: 4173 },
  plugins: [VitePWA({
    registerType: 'autoUpdate', injectRegister: null,
    manifest: {
      name: 'Mariglia', short_name: 'Mariglia', description: 'Sardinia’s partnership card game, offline.',
      start_url: base, scope: base, display: 'standalone', orientation: 'portrait', background_color: '#4a121b', theme_color: '#4a121b',
      icons: [{ src: `${base}icons/mariglia-192.png`, sizes: '192x192', type: 'image/png' }, { src: `${base}icons/mariglia-512.png`, sizes: '512x512', type: 'image/png' }, { src: `${base}icons/mariglia-512.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
    },
    workbox: { globPatterns: ['**/*.{js,css,html,png,webp,svg,woff2,webmanifest,wav}'], navigateFallback: `${base}index.html` },
  })],
});
