<script setup lang="ts">
const { busy, error, question, decisions, said, start, answer } = useInterview()
const edited = ref('')
const editing = ref(false)

watch(question, (card) => {
  edited.value = card?.recommendation ?? ''
  editing.value = false
})
</script>

<template>
  <UContainer class="py-10">
    <h1 class="text-2xl font-semibold">
      Interview spike
    </h1>
    <p class="mt-2 text-muted">
      One question card, answered by the owner, written down as a draft decision.
    </p>

    <UButton
      v-if="!question && !decisions.length"
      class="mt-6"
      :loading="busy"
      @click="start"
    >
      Start the interview
    </UButton>

    <UAlert
      v-if="error"
      class="mt-6"
      color="error"
      title="The interview stopped"
      :description="error"
    />

    <UCard
      v-if="question"
      class="mt-6"
      data-testid="question-card"
    >
      <template #header>
        <h2 class="text-lg font-semibold">
          {{ question.title }}
        </h2>
      </template>
      <p>{{ question.body }}</p>
      <p class="mt-4 text-sm text-muted">
        Recommended answer
      </p>
      <p class="font-medium">
        {{ question.recommendation }}
      </p>
      <UFormField
        v-if="editing"
        label="Your answer"
        class="mt-4"
      >
        <UTextarea
          v-model="edited"
          class="w-full"
        />
      </UFormField>
      <template #footer>
        <div class="flex gap-2">
          <UButton
            v-if="!editing"
            :loading="busy"
            @click="answer(question, { answer: question.recommendation })"
          >
            Accept recommendation
          </UButton>
          <UButton
            v-if="!editing"
            color="neutral"
            variant="outline"
            @click="editing = true"
          >
            Edit
          </UButton>
          <UButton
            v-if="editing"
            :loading="busy"
            :disabled="!edited.trim()"
            @click="answer(question, { answer: edited.trim() })"
          >
            Use my answer
          </UButton>
          <UButton
            color="neutral"
            variant="ghost"
            @click="answer(question, { skipped: true })"
          >
            Skip
          </UButton>
        </div>
      </template>
    </UCard>

    <p
      v-if="said"
      class="mt-6"
      data-testid="agent-said"
    >
      {{ said }}
    </p>

    <ul
      v-if="decisions.length"
      class="mt-4 space-y-2"
      aria-label="Decisions"
    >
      <li
        v-for="decision in decisions"
        :key="decision.id"
        data-testid="decision"
      >
        <strong>{{ decision.id }}</strong>
        <UBadge
          class="mx-2"
          color="neutral"
          variant="subtle"
        >
          {{ decision.status }}
        </UBadge>
        <span class="text-muted">{{ decision.section }}:</span> {{ decision.text }}
      </li>
    </ul>
  </UContainer>
</template>
