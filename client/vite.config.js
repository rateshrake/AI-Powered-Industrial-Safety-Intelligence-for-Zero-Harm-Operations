// vite.config.js
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
        secure: false,
      },
      '/override': {
        target: 'http://localhost:8000',
        changeOrigin: true,
        secure: false,
      },
      '/clear_overrides': {
        target: 'http://localhost:8000',
        changeOrigin: true,
        secure: false,
      },
      '/scenario': {
        target: 'http://localhost:8000',
        changeOrigin: true,
        secure: false,
      },
      '/run_eval': {
        target: 'http://localhost:8000',
        changeOrigin: true,
        secure: false,
      },
      '/ws': {
        target: 'ws://localhost:8000',
        ws: true,
      },
    },
  },
  build: {
    // Raise the chunk warning threshold (Three.js is large by nature)
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      output: {
        // Split vendor chunks so browsers can cache them independently
        manualChunks: {
          'three-core': ['three'],
          'r3f': ['@react-three/fiber', '@react-three/drei'],
          'react-core': ['react', 'react-dom'],
        },
      },
    },
    // Enable minification with terser for smaller bundles
    minify: 'esbuild',
    target: 'esnext',
    sourcemap: false,
  },
  // Optimise pre-bundling so cold starts are faster
  optimizeDeps: {
    include: ['three', '@react-three/fiber', '@react-three/drei', 'react', 'react-dom', 'axios'],
    exclude: ['@react-three/postprocessing'],
  },
});