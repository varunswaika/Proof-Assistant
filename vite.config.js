import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'path'

export default defineConfig({
  plugins: [vue()],

  // Base path for deployment (e.g., /proof-assistant/)
  // This MUST match the BASE_PATH in .env and nginx proxy path
  base: process.env.BASE_PATH || '/',

  resolve: {
    alias: {
      '@': resolve(__dirname, 'src')
    }
  },

  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    minify: 'terser',

    rollupOptions: {
      output: {
        manualChunks: {
          'vendor': ['vue'],
          'fontawesome': [
            '@fortawesome/fontawesome-svg-core',
            '@fortawesome/free-regular-svg-icons',
            '@fortawesome/vue-fontawesome'
          ]
        }
      }
    }
  },

  server: {
    port: 3000,
    open: true,
    watch: {
      usePolling: true
    },
    cors: true
  }
})
