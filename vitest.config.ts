import { createRequire } from 'node:module'
import { defineConfig } from 'vitest/config'

// Vue comes with Nuxt, so a test finds it where Nuxt does.
const vue = createRequire(createRequire(import.meta.url).resolve('nuxt/package.json')).resolve('vue')

export default defineConfig({ resolve: { alias: { vue } }, test: { include: ['tests/unit/**/*.test.ts'], environment: 'node' } })
