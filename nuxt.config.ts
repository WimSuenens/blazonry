// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: [
    '@nuxt/eslint',
    '@nuxt/ui',
    '@nuxtjs/i18n'
  ],

  devtools: {
    enabled: true
  },

  app: {
    head: {
      // The shield of the brand's icon (branding/assets/logo-icon.svg): vector first, .ico for older browsers.
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico', sizes: '16x16 32x32 48x48' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' }
      ]
    }
  },

  css: ['~/assets/css/main.css'],

  ui: {
    // Light only: Azure on Sable would be colour on colour (brand.md D28), so a dark theme needs its own decisions.
    colorMode: false,
    eslint: {
      rules: {
        'no-unknown-classes': 'error',
        'no-conflicting-classes': 'error',
        'no-palette-colors': 'error'
      }
    }
  },

  runtimeConfig: {
    public: {
      // Where this installation's source is offered, as the AGPL-3.0 asks of every hosted copy. A modified installation
      // sets NUXT_PUBLIC_SOURCE_URL to its own source.
      sourceUrl: 'https://github.com/WimSuenens/blazonry',
      // Whether / is the marketing page. Only blazonry.dev needs one: any other installation opens the app there.
      // NUXT_PUBLIC_MARKETING=true turns it on when the server starts, so one image serves both.
      marketing: false
    }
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
  },

  i18n: {
    defaultLocale: 'en',
    strategy: 'prefix_except_default',
    detectBrowserLanguage: false,
    locales: [
      { code: 'en', language: 'en', name: 'English', file: 'en.json' },
      { code: 'nl', language: 'nl', name: 'Nederlands', file: 'nl.json' },
      { code: 'fr', language: 'fr', name: 'Français', file: 'fr.json' }
    ]
  }
})
