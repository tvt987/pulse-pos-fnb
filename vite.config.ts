import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('three')) {
              return 'three';
            }
            if (id.includes('lucide-react')) {
              return 'icons-vendor';
            }
            if (id.includes('qrcode')) {
              return 'qrcode-vendor';
            }
            if (
              id.includes('node_modules/react/') ||
              id.includes('node_modules\\react\\') ||
              id.includes('react-dom') ||
              id.includes('scheduler')
            ) {
              return 'react-vendor';
            }
          }
          if (
            id.includes('/src/graphics/') ||
            id.includes('\\src\\graphics\\') ||
            id.includes('roasterySceneBuilder')
          ) {
            return 'graphics-aaa';
          }
          if (
            id.includes('/src/data/') ||
            id.includes('\\src\\data\\') ||
            id.includes('/src/engines/') ||
            id.includes('\\src\\engines\\')
          ) {
            return 'workbench-core';
          }
        },
      },
    },
  },
});
