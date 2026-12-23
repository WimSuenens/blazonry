<script setup lang="ts">
const { t, locale, locales } = useI18n()
const localePath = useLocalePath()
const switchLocalePath = useSwitchLocalePath()

const { user, signOut, homeFor } = useAuth()
const anchors = ['how', 'why', 'files', 'open'] as const
const options = computed(() => locales.value.map(l => (typeof l === 'string' ? { code: l, name: l } : { code: l.code, name: l.name ?? l.code })))
</script>

<template>
  <header class="border-b border-default">
    <UContainer class="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4">
      <NuxtLink
        :to="localePath('/')"
        class="block w-40"
        aria-label="Blazonry"
      >
        <BrandLogo />
      </NuxtLink>
      <nav
        :aria-label="t('nav.label')"
        class="order-3 flex w-full flex-wrap gap-x-5 gap-y-1 text-sm md:order-none md:w-auto"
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
      <div class="flex items-center gap-4">
        <ul
          class="flex gap-2 text-sm"
          :aria-label="t('nav.language')"
        >
          <li
            v-for="option in options"
            :key="option.code"
          >
            <NuxtLink
              :to="switchLocalePath(option.code)"
              :lang="option.code"
              :hreflang="option.code"
              :aria-label="option.name"
              :aria-current="option.code === locale ? 'true' : undefined"
              class="px-1 uppercase"
              :class="option.code === locale ? 'font-semibold underline underline-offset-4' : 'text-muted hover:text-default'"
            >
              {{ option.code }}
            </NuxtLink>
          </li>
        </ul>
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
            @click="signOut"
          >
            {{ t('nav.signOut') }}
          </UButton>
        </template>
        <template v-else>
          <UButton
            color="neutral"
            variant="outline"
            :to="localePath('/login')"
          >
            {{ t('nav.signIn') }}
          </UButton>
          <UButton :to="localePath('/projects')">
            {{ t('nav.interview') }}
          </UButton>
        </template>
      </div>
    </UContainer>
  </header>
</template>
