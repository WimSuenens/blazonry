<script setup lang="ts">
// Beside a button that approves, outside the brand book: people are still talking about the text. It never blocks.
defineProps<{ projectId: string, count: { open: number, unseen: number } }>()
const { t } = useI18n()
const localePath = useLocalePath()
</script>

<template>
  <p
    v-if="count.open"
    class="mt-2 text-sm"
    data-testid="open-comments"
  >
    {{ t('comments.stillOpen') }}{{ t('colon') }}
    <NuxtLink
      :to="localePath(`/projects/${projectId}/brand`)"
      class="text-primary underline underline-offset-4"
    >
      <CommentCount v-bind="count" />
    </NuxtLink>
  </p>
</template>
