<script setup lang="ts">
// The topics with something left to settle, each with its gaps by name.
defineProps<{ topics: { section: string, open: string[], skipped: string[] }[] }>()
const { t } = useI18n()
const { gapsOf } = useGaps()
</script>

<template>
  <dl
    class="border-b border-default text-sm"
    data-testid="topic-gaps"
  >
    <div
      v-for="topic in topics"
      :key="topic.section"
      class="gap-4 border-t border-default py-2 sm:flex"
      :data-testid="`gaps-${sectionKey(topic.section)}`"
    >
      <dt class="font-medium sm:w-48 sm:shrink-0">
        {{ t(`sections.${sectionKey(topic.section)}`) }}
      </dt>
      <dd class="text-muted">
        {{ gapsOf(topic) }}
      </dd>
    </div>
  </dl>
</template>
