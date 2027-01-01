<script setup lang="ts">
interface Why { principle: string, grade: string, text: string }

// `answer`: the question is answered, so the card only shows it and has no buttons.
// `why` is a reason in plain words, or, in the marketing demo, a principle with its evidence grade.
const props = defineProps<{ title: string, body: string, recommendation: string, why?: Why | string, section?: string, busy?: boolean, whyOpen?: boolean, answer?: string }>()
const emit = defineEmits<{ answer: [payload: { answer: string } | { skipped: true }] }>()

const { t } = useI18n()
const edited = ref(props.recommendation)
// Without a recommendation there is nothing to accept: the owner writes the answer.
const editing = ref(!props.recommendation)

watch(() => props.recommendation, (value) => {
  edited.value = value
  editing.value = !value
})
</script>

<template>
  <UCard data-testid="question-card">
    <template #header>
      <p
        v-if="section"
        class="text-sm text-muted"
      >
        {{ section }}
      </p>
      <h2 class="font-serif text-h3">
        {{ typeset(title) }}
      </h2>
    </template>
    <p>{{ typeset(body) }}</p>
    <template v-if="recommendation">
      <p class="mt-4 text-sm text-muted">
        {{ t('card.recommended') }}
      </p>
      <p class="font-medium">
        <BrandText :text="recommendation" />
      </p>
    </template>
    <template v-if="answer">
      <p class="mt-4 text-sm text-muted">
        {{ t('card.yourAnswer') }}
      </p>
      <p
        class="font-medium"
        data-testid="given-answer"
      >
        <BrandText :text="answer" />
      </p>
    </template>
    <UFormField
      v-else-if="editing"
      :label="t('card.yourAnswer')"
      class="mt-4"
    >
      <UTextarea
        v-model="edited"
        class="w-full"
      />
    </UFormField>
    <details
      v-if="why"
      class="group mt-4 border-t border-default pt-3 text-sm"
      :open="whyOpen"
    >
      <summary class="flex cursor-pointer list-none items-center gap-1 font-medium [&::-webkit-details-marker]:hidden">
        <UIcon
          name="i-heroicons-chevron-down"
          class="size-4 shrink-0 transition-transform motion-reduce:transition-none group-open:rotate-180"
        />
        {{ t('card.why') }}
      </summary>
      <p
        v-if="typeof why === 'string'"
        class="mt-2"
        data-testid="why"
      >
        {{ typeset(why) }}
      </p>
      <template v-else>
        <p class="mt-2">
          <span class="text-muted">{{ t('card.principle') }}{{ t('colon') }}</span> {{ why.principle }}.
          <span class="text-muted">{{ t('card.grade') }}{{ t('colon') }}</span> {{ t(`grades.${why.grade}`) }}.
        </p>
        <p class="mt-1">
          {{ typeset(why.text) }}
        </p>
      </template>
    </details>
    <template
      v-if="!answer"
      #footer
    >
      <div class="flex flex-wrap gap-2">
        <UButton
          v-if="!editing && recommendation"
          :loading="busy"
          @click="emit('answer', { answer: recommendation })"
        >
          {{ t('card.accept') }}
        </UButton>
        <UButton
          v-if="!editing"
          color="neutral"
          variant="outline"
          @click="editing = true"
        >
          {{ t('card.edit') }}
        </UButton>
        <UButton
          v-if="editing"
          :loading="busy"
          :disabled="!edited.trim()"
          @click="emit('answer', { answer: edited.trim() })"
        >
          {{ t('card.use') }}
        </UButton>
        <UButton
          color="neutral"
          variant="ghost"
          @click="emit('answer', { skipped: true })"
        >
          {{ t('card.skip') }}
        </UButton>
      </div>
    </template>
  </UCard>
</template>
