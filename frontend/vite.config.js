import { defineConfig } from 'vite'

const proxy = { '/api': 'http://localhost:8080' }
export default defineConfig({ server: { proxy }, preview: { proxy } })
