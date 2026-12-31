<script setup lang="ts">
// Shown only when loading takes long. The wait is counted in CSS, because there is no script yet.
const { t } = useI18n()
</script>

<template>
  <p
    data-slow
    class="mt-4 text-sm text-muted"
    data-testid="still-loading"
  >
    {{ t('door.loading') }}
  </p>
</template>

<style scoped>
[data-slow] { animation: appear 0s linear 1s both; }
@keyframes appear { from { visibility: hidden; } to { visibility: visible; } }
</style>
