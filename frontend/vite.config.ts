import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
// O manifesto é lido e apagado por scripts/prerender.mjs, que também cria robots.txt, sitemap.xml e llms.txt.
export default defineConfig({ plugins: [react()], build: { manifest: true } })
