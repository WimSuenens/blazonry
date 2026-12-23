<script setup lang="ts">
const { t } = useI18n()
const { busy, error, question, decisions, said, start, answer } = useInterview()
</script>

<template>
  <UContainer class="py-10">
    <h1 class="font-serif text-h2">
      {{ t('spike.title') }}
    </h1>
    <p class="mt-2 text-muted">
      {{ t('spike.text') }}
    </p>

    <UButton
      v-if="!question && !decisions.length"
      class="mt-6"
      :loading="busy"
      @click="start"
    >
      {{ t('spike.start') }}
    </UButton>

    <UAlert
      v-if="error"
      class="mt-6"
      role="alert"
      color="error"
      :title="t('spike.stopped')"
      :description="error"
    />

    <QuestionCard
      v-if="question"
      class="mt-6 max-w-[66ch]"
      :title="question.title"
      :body="question.body"
      :recommendation="question.recommendation"
      :busy="busy"
      @answer="answer(question, $event)"
    />

    <p
      v-if="said"
      class="mt-6"
      data-testid="agent-said"
    >
      {{ said }}
    </p>

    <DecisionList
      v-if="decisions.length"
      class="mt-4 max-w-[66ch]"
      :decisions="decisions"
      :label="t('spike.decisions')"
    />
  </UContainer>
</template>
