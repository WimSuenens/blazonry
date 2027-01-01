<script setup lang="ts">
const { t } = useI18n()
const localePath = useLocalePath()
const install = useInstallUrl()

const { user, signOut, homeFor } = useAuth()
const ready = useReady()
const anchors = ['how', 'why', 'files', 'open'] as const
</script>

<template>
  <header class="border-b border-default">
    <UContainer class="flex max-w-none flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4 lg:px-12">
      <NuxtLink
        :to="localePath('/')"
        class="block w-40"
        aria-label="Blazonry"
      >
        <BrandLogo />
      </NuxtLink>
      <nav
        :aria-label="t('nav.label')"
        class="hidden gap-x-5 text-sm md:flex"
      >
        <NuxtLink
          v-for="anchor in anchors"
          :key="anchor"
          :to="`${localePath('/')}#${anchor}`"
          class="text-muted hover:text-default"
        >
          {{ t(`nav.${anchor}`) }}
        </NuxtLink>
      </nav>
      <div class="flex flex-wrap items-center gap-2 md:gap-4">
        <LanguageLinks />
        <template v-if="user">
          <NuxtLink
            :to="homeFor(user)"
            class="text-sm text-muted hover:text-default"
          >
            {{ user.role === 'admin' ? t('nav.admin') : t('nav.projects') }}
          </NuxtLink>
          <NuxtLink
            :to="localePath('/account')"
            class="text-sm text-muted hover:text-default"
          >
            {{ t('nav.account') }}
          </NuxtLink>
          <UButton
            color="neutral"
            variant="outline"
            :disabled="!ready"
            @click="signOut"
          >
            {{ t('nav.signOut') }}
          </UButton>
        </template>
        <template v-else>
          <UButton
            color="neutral"
            variant="ghost"
            :to="localePath('/login')"
          >
            {{ t('nav.signIn') }}
          </UButton>
          <UButton
            :to="install"
            class="hidden sm:inline-flex"
          >
            {{ t('nav.install') }}
          </UButton>
        </template>
      </div>
    </UContainer>
  </header>
</template>
