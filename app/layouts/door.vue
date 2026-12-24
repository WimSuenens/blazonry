<script setup lang="ts">
import { SECTIONS } from '~~/server/interview/brand'
import type { FieldStatus, Shield } from '~~/server/interview/shield'

// The way in: setting up, an invitation, signing in. The shield says how far a person is: empty on a new installation,
// hatched for an invitation that waits, full for somebody who comes back.
declare module '#app' {
  interface PageMeta { door?: FieldStatus }
}
const { t } = useI18n()
const sourceUrl = useSourceUrl()
const localePath = useLocalePath()
const route = useRoute()
const shield = computed<Shield>(() => ({ fields: SECTIONS.map(section => ({ section, status: route.meta.door ?? 'approved', share: 1 })), palette: null }))
</script>

<template>
  <div class="flex min-h-screen flex-col lg:grid lg:grid-cols-[2fr_3fr]">
    <header
      data-ground="sable"
      class="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 bg-inverted px-5 py-3 text-inverted lg:flex-col lg:items-start lg:p-12"
    >
      <NuxtLink
        :to="localePath('/')"
        class="block w-36 lg:w-44"
        aria-label="Blazonry"
      >
        <BrandLogo variant="mono-argent" />
      </NuxtLink>
      <div
        aria-hidden="true"
        class="hidden w-full max-w-72 self-center lg:block"
      >
        <BrandShield :shield="shield" />
      </div>
      <LanguageLinks />
    </header>
    <div class="flex flex-1 flex-col px-5 lg:px-16">
      <main class="flex w-full max-w-xl flex-1 flex-col py-12 lg:justify-center">
        <slot />
      </main>
      <footer class="py-6 text-sm text-muted">
        {{ t('footer.licence') }}
        <a
          :href="sourceUrl"
          class="text-primary underline underline-offset-4"
        >{{ t('footer.source') }}</a>
      </footer>
    </div>
  </div>
</template>
