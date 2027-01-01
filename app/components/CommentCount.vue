<script setup lang="ts">
// How many comments are open, and how many this person has not seen: in the rail, on a project card and at "approve".
// The mark is in the colour of the text, because Or may not stand on Argent (brand.md D28).
defineProps<{ open: number, unseen: number }>()
const { t } = useI18n()
</script>

<template>
  <span
    v-if="open || unseen"
    data-testid="comment-count"
  >
    <template v-if="open">{{ t('comments.openCount', { count: open }, open) }}{{ unseen ? ', ' : '' }}</template>
    <span
      v-if="unseen"
      class="whitespace-nowrap"
    ><NewMark class="mr-1" />{{ t(open ? 'comments.newCount' : 'comments.newOnly', { count: unseen }, unseen) }}</span>
  </span>
</template>
