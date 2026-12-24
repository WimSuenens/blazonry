<script setup lang="ts">
// The bar of the app outside a project. It is Sable, so nobody takes it for the marketing page.
const { t } = useI18n()
const localePath = useLocalePath()
const { user, signOut } = useAuth()
const links = computed(() => [
  ...(user.value?.role === 'admin' ? [{ to: '/admin', label: t('nav.admin') }] : []),
  { to: '/projects', label: t('nav.projects') },
  { to: '/account', label: t('nav.account') }
])
</script>

<template>
  <header
    data-ground="sable"
    class="bg-inverted text-inverted"
  >
    <UContainer class="flex flex-wrap items-center gap-x-6 gap-y-2 py-3">
      <NuxtLink
        :to="localePath(user ? (user.role === 'admin' ? '/admin' : '/projects') : '/')"
        class="mr-auto block w-36"
        aria-label="Blazonry"
      >
        <BrandLogo variant="mono-argent" />
      </NuxtLink>
      <nav
        v-if="user"
        :aria-label="t('nav.label')"
        class="flex flex-wrap items-center gap-x-5 text-sm"
      >
        <NuxtLink
          v-for="link in links"
          :key="link.to"
          :to="localePath(link.to)"
          class="py-2 underline-offset-4 hover:underline"
          active-class="text-or font-semibold"
        >
          {{ link.label }}
        </NuxtLink>
        <button
          type="button"
          class="cursor-pointer py-2 underline-offset-4 hover:underline"
          @click="signOut"
        >
          {{ t('nav.signOut') }}
        </button>
      </nav>
      <LanguageLinks />
    </UContainer>
  </header>
</template>
