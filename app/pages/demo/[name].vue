<script setup lang="ts">
// A component in demo mode: fixed data, no state, no header. `pnpm screenshots` photographs it for the marketing page.
definePageMeta({ layout: 'bare', auth: 'public' })
useHead({ meta: [{ name: 'robots', content: 'noindex' }] })

const route = useRoute()
const { t } = useI18n()
const name = String(route.params.name)
if (!DEMOS.includes(name as (typeof DEMOS)[number])) throw createError({ statusCode: 404, statusMessage: 'Not found', fatal: true })

const decisions = ['d16', 'd24', 'd30'].map(key => ({
  id: key.toUpperCase(),
  section: t(`demo.decisions.${key}.section`),
  text: t(`demo.decisions.${key}.text`),
  status: key === 'd30' ? 'draft' : 'approved'
}))
</script>

<template>
  <div
    data-demo
    class="w-[640px] bg-default p-6"
  >
    <QuestionCard
      v-if="name === 'question-card'"
      :title="t('demo.question.title')"
      :body="t('demo.question.body')"
      :recommendation="t('demo.question.recommendation')"
      :why="{ principle: t('demo.question.principle'), grade: t('demo.question.grade'), text: t('demo.question.why') }"
      why-open
    />
    <DecisionList
      v-else-if="name === 'decision-list'"
      :decisions="decisions"
      :label="t('decisions.caption')"
    />
    <PaletteCard v-else />
  </div>
</template>
