<script setup lang="ts">
const { t } = useI18n()
const sourceUrl = useSourceUrl()
</script>

<template>
  <footer class="border-t border-default py-10">
    <UContainer class="flex flex-wrap items-center justify-between gap-6">
      <div class="w-36">
        <BrandLogo variant="mono" />
      </div>
      <p class="max-w-prose text-sm text-muted">
        {{ t('footer.licence') }}
      </p>
      <a
        :href="sourceUrl"
        class="text-sm text-primary underline underline-offset-4"
      >{{ t('footer.source') }}</a>
    </UContainer>
  </footer>
</template>
