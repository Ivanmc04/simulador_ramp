import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Build estático: genera /dist con index.html + assets/ listos para
// AWS S3, Azure Blob, Google Cloud Storage, Netlify o Vercel.
// base: './' produce rutas relativas para que funcione en cualquier
// subcarpeta/CDN sin reconfigurar.
export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    outDir: 'dist',
    sourcemap: false,
    // Las librerías de terceros (recharts, xlsx) se separan a propósito en
    // vendor chunks; el aviso por defecto de 500 kB no aplica a ese caso.
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        // Separa las librerías pesadas en chunks propios: mejor cacheo
        // (no se reinvalidan al cambiar el código de la app) y carga paralela.
        manualChunks: {
          react: ['react', 'react-dom'],
          recharts: ['recharts'],
          xlsx: ['xlsx-js-style'],
        },
      },
    },
  },
});
