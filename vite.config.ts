import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
// GitHub Pages serves the site at /system-design/; set BASE=/ for other hosts.
export default defineConfig({
  base: process.env.BASE ?? '/system-design/',
  plugins: [react()],
})
