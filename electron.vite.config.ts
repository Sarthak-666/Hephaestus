import react from '@vitejs/plugin-react'
import { defineConfig } from 'electron-vite'
import type { Plugin } from 'vite'
import { developmentCsp, productionCsp } from './src/main/csp'

function contentSecurityPolicy(): Plugin {
  let command: 'build' | 'serve' = 'build'
  return {
    name: 'hephaestus-csp',
    configResolved(config) {
      command = config.command
    },
    transformIndexHtml() {
      return [
        {
          tag: 'meta',
          attrs: {
            'http-equiv': 'Content-Security-Policy',
            content: command === 'serve' ? developmentCsp : productionCsp
          },
          injectTo: 'head-prepend'
        }
      ]
    }
  }
}

export default defineConfig({
  main: {
    // GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET from .env are compiled into main only. The
    // preload and renderer keep their own prefixes and never see them.
    envPrefix: ['MAIN_VITE_', 'GOOGLE_'],
    build: { sourcemap: false }
  },
  preload: {
    // Sandboxed preloads cannot require node_modules, so bundle zod into the preload.
    build: { externalizeDeps: false, sourcemap: false }
  },
  renderer: {
    plugins: [contentSecurityPolicy(), react()],
    build: { sourcemap: false }
  }
})
