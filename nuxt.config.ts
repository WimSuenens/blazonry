// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: [
    '@nuxt/eslint',
    '@nuxt/ui'
  ],

  devtools: {
    enabled: true
  },

  css: ['~/assets/css/main.css'],

  ui: {
    eslint: {
      rules: {
        'no-unknown-classes': 'error',
        'no-conflicting-classes': 'error',
        'no-palette-colors': 'error'
      }
    }
  },

  routeRules: {
    '/': { prerender: true }
  },

  compatibilityDate: '2026-06-30',

  nitro: {
    // Mastra imports its AI SDK packages under npm aliases (such as @ai-sdk/provider-utils-v6). Nitro's file tracing
    // copies packages into .output under their real names, so a traced server cannot find those aliases and fails on
    // the first agent call. Bundling is no way out either: Mastra needs optional packages that are not installed.
    // So nothing is copied: the server loads its packages from the project's own node_modules (pnpm install --prod).
    externals: { trace: false }
  },

  eslint: {
    config: {
      stylistic: {
        commaDangle: 'never',
        braceStyle: '1tbs'
      }
    }
  }
})
