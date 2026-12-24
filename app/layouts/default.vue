<script setup lang="ts">
const { t } = useI18n()
const sourceUrl = useSourceUrl()
</script>

<template>
  <div class="flex min-h-screen flex-col">
    <AppHeader />
    <main class="flex-1">
      <slot />
    </main>
    <footer>
      <UContainer class="py-6 text-sm text-muted">
        {{ t('footer.licence') }}
        <a
          :href="sourceUrl"
          class="text-primary underline underline-offset-4"
        >{{ t('footer.source') }}</a>
      </UContainer>
    </footer>
  </div>
</template>
