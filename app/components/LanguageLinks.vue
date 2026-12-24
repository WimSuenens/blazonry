<script setup lang="ts">
const { t, locale, locales } = useI18n()
const switchLocalePath = useSwitchLocalePath()
const options = computed(() => locales.value.map(l => (typeof l === 'string' ? { code: l, name: l } : { code: l.code, name: l.name ?? l.code })))
</script>

<template>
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
        class="px-1 uppercase underline-offset-4 hover:underline"
        :class="option.code === locale ? 'font-semibold underline' : ''"
      >
        {{ option.code }}
      </NuxtLink>
    </li>
  </ul>
</template>
