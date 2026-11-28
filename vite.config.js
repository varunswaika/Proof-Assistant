import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'path'

export default defineConfig({
  plugins: [vue()],

  // Relative paths, so one build works at any path: GitHub Pages, a
  // subpath behind nginx, or the root of the Flask server.
  base: './',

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
