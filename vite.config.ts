import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  base: '/bumper-swimming-ring/',
  plugins: [vue()],
  server: {
    port: process.env.PORT ? Number(process.env.PORT) : undefined,
  },
})
