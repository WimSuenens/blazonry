<script setup lang="ts">
const { t } = useI18n()
const { signOut } = useAuth()
const ready = useReady()
</script>

<template>
  <button
    type="button"
    class="underline-offset-4 enabled:cursor-pointer enabled:hover:underline disabled:opacity-75"
    :disabled="!ready"
    @click="signOut"
  >
    {{ t('nav.signOut') }}
  </button>
</template>
