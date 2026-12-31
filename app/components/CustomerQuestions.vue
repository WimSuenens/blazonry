<script setup lang="ts">
// What the book assumes about customers, and what to ask a few of them to find out.
defineProps<{ assumptions: { n: number, text: string }[] }>()
const { t } = useI18n()
</script>

<template>
  <section data-testid="customer-questions">
    <h2 class="font-serif text-h3">
      {{ t('customers.title') }}
    </h2>
    <p class="mt-2">
      {{ t('customers.text', { decisions: assumptions.map(a => `D${a.n}`).join(', ') }) }}
    </p>
    <ol class="mt-3">
      <li
        v-for="k in ['a', 'b', 'c', 'd', 'e']"
        :key="k"
        class="border-t border-default py-2"
      >
        {{ t(`customers.questions.${k}`) }}
      </li>
    </ol>
  </section>
</template>
