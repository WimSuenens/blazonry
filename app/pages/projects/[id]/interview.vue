<script setup lang="ts">
definePageMeta({ layout: 'workshop' })
const { t } = useI18n()
const localePath = useLocalePath()
const id = String(useRoute().params.id)
const { busy, error, state, question, decisions, said, refresh, start, answer, retry } = useInterview(id)
const { journey } = useJourney(id)
// A decision approved in the brand panel is approved here too.
const written = computed(() => decisions.value.map(d => ({ ...d, section: sectionName(d.section), status: journey.value?.approved.includes(Number(d.id.slice(1))) ? 'approved' : d.status })))
const started = ref(false)
const failed = ref(false)

onMounted(async () => {
  try {
    await refresh()
  } catch {
    failed.value = true
  }
})

const begin = async () => {
  started.value = true
  await start()
}
const sectionName = (heading: string) => t(`sections.${sectionKey(heading)}`)
const stop = computed(() => (error.value ? explainStop(error.value) : null))
const hasProgress = computed(() => state.value?.mine.touched ?? false)
// The topics this person answers. During the interview only the one in hand is shown.
const { user } = useAuth()
const mine = computed(() => state.value?.progress.filter(p => (state.value!.access === 'owner' ? !p.assigneeId : p.assigneeId === user.value?.id)) ?? [])
const gaps = computed(() => (started.value ? mine.value.filter(p => p.section === state.value?.next?.section) : mine.value).filter(p => p.open.length + p.skipped.length))
</script>

<template>
  <UContainer class="max-w-3xl py-10">
    <h1 class="font-serif text-h2">
      {{ t('interview.title') }}
    </h1>
    <UAlert
      v-if="failed"
      class="mt-6"
      role="alert"
      color="error"
      :title="t('interview.noAccess')"
    />
    <template v-else-if="state">
      <p
        class="mt-2 text-muted"
        data-testid="progress"
      >
        {{ t('interview.progress', { ...state.mine }) }}
      </p>

      <TopicGaps
        v-if="started && gaps.length"
        class="mt-4"
        :topics="gaps"
      />

      <p
        v-if="!state.hasContext && !hasProgress && state.access === 'owner'"
        class="mt-6 text-sm"
        data-testid="no-context"
      >
        {{ t('interview.noContext') }}
        <NuxtLink
          :to="localePath(`/projects/${id}/context`)"
          class="text-primary underline underline-offset-4"
        >{{ t('interview.addContext') }}</NuxtLink>
      </p>
      <p
        v-if="state.phase === 'waiting'"
        class="mt-6"
        data-testid="phase"
      >
        {{ t('interview.waiting', { sections: [...new Set(state.waiting.flatMap(w => w.for))].map(sectionName).join(', ') }) }}
      </p>
      <p
        v-else-if="state.phase === 'done'"
        class="mt-6"
        data-testid="phase"
      >
        {{ t('interview.done') }}
      </p>
      <p
        v-else-if="state.phase === 'nothing'"
        class="mt-6"
        data-testid="phase"
      >
        {{ t('interview.nothing') }}
      </p>
      <UButton
        v-else-if="!started"
        class="mt-6"
        size="lg"
        @click="begin"
      >
        {{ hasProgress ? t('interview.continue') : t('interview.start') }}
      </UButton>
      <TopicGaps
        v-if="!started && gaps.length"
        class="mt-8"
        :topics="gaps"
      />
    </template>

    <UAlert
      v-if="stop"
      class="mt-6"
      role="alert"
      color="error"
      :title="t('interview.stopped')"
      :description="stop.kind === 'key' ? t('interview.keyRefused') : stop.text"
    />
    <UButton
      v-if="stop && !busy"
      class="mr-3 mt-4"
      color="neutral"
      variant="outline"
      @click="retry"
    >
      {{ t('interview.retry') }}
    </UButton>
    <p
      v-if="said"
      class="mt-6 text-sm text-muted"
      data-testid="agent-said"
    >
      {{ said }}
    </p>
    <QuestionCard
      v-if="question"
      :key="question.toolCallId"
      class="mt-4"
      :section="sectionName(question.section)"
      :title="question.title"
      :body="question.body"
      :recommendation="question.recommendation"
      :why="question.why"
      :busy="busy"
      @answer="answer(question, $event)"
    />
    <p
      v-else-if="busy"
      class="mt-6 flex items-center gap-2 text-muted"
      role="status"
      data-testid="interview-working"
    >
      <UIcon
        name="i-heroicons-arrow-path"
        class="size-5 shrink-0 animate-spin motion-reduce:animate-none"
        aria-hidden="true"
      />
      {{ t('interview.working') }}
    </p>

    <section
      v-if="decisions.length"
      class="mt-10"
    >
      <h2 class="font-serif text-h3">
        {{ t('interview.written') }}
      </h2>
      <DecisionList
        class="mt-3"
        :decisions="written"
        :label="t('interview.written')"
      />
    </section>
    <UButton
      v-if="started"
      class="mt-8"
      color="neutral"
      variant="outline"
      :to="localePath(`/projects/${id}`)"
    >
      {{ t('interview.stop') }}
    </UButton>
  </UContainer>
</template>
