<script setup lang="ts">
export interface DecisionRow { id: string, section: string, text: string, status: string }

defineProps<{ decisions: DecisionRow[], label: string }>()

const { t, te } = useI18n()
const statusLabel = (status: string) => te(`status.${status}`) ? t(`status.${status}`) : status
</script>

<template>
  <ul
    class="space-y-3"
    :aria-label="label"
  >
    <li
      v-for="decision in decisions"
      :key="decision.id"
      data-testid="decision"
      class="border-t border-default pt-3"
    >
      <span class="font-serif font-semibold">{{ decision.id }}</span>
      <UBadge
        class="mx-2"
        color="neutral"
        :variant="decision.status === 'approved' ? 'solid' : 'outline'"
      >
        {{ statusLabel(decision.status) }}
      </UBadge>
      <span class="text-muted">{{ decision.section }}{{ t('colon') }}</span> <BrandText :text="decision.text" />
    </li>
  </ul>
</template>
