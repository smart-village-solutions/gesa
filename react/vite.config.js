import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      // @mui/icons-material v5 ships CommonJS at "@mui/icons-material/Foo". Vite 8 hands
      // those default imports back as { default: Icon }, which crashes React, so point
      // them at the package's ESM build instead.
      {
        find: /^@mui\/icons-material\/(?!esm\/)([A-Za-z0-9]+)(?:\.js)?$/,
        replacement: '@mui/icons-material/esm/$1',
      },
    ],
  },
  server: {
    host: true,
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://fastapi:3001',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
      // Same as /matomo/ in react/nginx.conf, so the admin link works in development.
      '^/matomo/': {
        target: 'http://matomo:80',
        rewrite: (path) => path.replace(/^\/matomo/, ''),
        headers: { 'X-Forwarded-Uri': '/matomo' },
      },
    },
  }
})
