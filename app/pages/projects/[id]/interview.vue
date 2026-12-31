<script setup lang="ts">
definePageMeta({ layout: 'workshop' })
const { t } = useI18n()
const localePath = useLocalePath()
const id = String(useRoute().params.id)
const { busy, error, state, round, proposal, answered, said, refresh, start, answer, retry } = useInterview(id)
const { journey } = useJourney(id)
// What was written since this page opened. A decision approved in the brand panel is approved here too.
const first = ref(0)
const written = computed(() => (state.value?.decisions ?? []).filter(d => d.n > first.value).sort((a, b) => b.n - a.n)
  .map(d => ({ id: `D${d.n}`, text: d.text, section: sectionName(d.section), status: journey.value?.approved.includes(d.n) ? 'approved' : d.status })))
const assumptions = computed(() => (state.value?.decisions ?? []).filter(d => state.value!.assumptions.includes(d.n)))
const started = ref(false)
const failed = ref(false)

onMounted(async () => {
  try {
    await refresh()
    first.value = Math.max(0, ...state.value!.decisions.map(d => d.n))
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
const gaps = computed(() => (started.value ? mine.value.filter(p => state.value?.next?.sections.includes(p.section)) : mine.value).filter(p => p.open.length + p.skipped.length))

// Back from the proposal to the cards of this topic.
const back = ref(false)

// The owner's yes: first the lines are compared with each other and with the book, then they are written. A comparison
// that fails does not hold up the interview; the page says it is not complete.
const checking = ref(false)
const incomplete = ref(false)
const clash = ref<{ lines: Line[], found: Contradiction[] } | null>(null)
async function confirm(p: Proposal & { key: string }, lines: Line[]) {
  checking.value = true
  const { conflicts, complete } = await api<{ conflicts: Contradiction[], complete: boolean }>(`/api/projects/${id}/contradictions`, {
    method: 'POST',
    body: { lines: lines.map((l, i) => ({ text: l.text, settles: p.decisions[i]!.settles })), colours: p.colours }
  }).catch(() => ({ conflicts: [], complete: false }))
  checking.value = false
  incomplete.value = !complete
  if (conflicts.length) clash.value = { lines, found: conflicts }
  else await answer(p.key, { approved: true, decisions: lines })
}
async function solve(p: { key: string }, { texts, changed, leave }: Solved) {
  const decisions = clash.value!.lines.map((l, i) => ({ ...l, text: texts[`L${i + 1}`] ?? l.text }))
  const changes = Object.entries(changed).filter(([n]) => n.startsWith('D')).map(([n, why]) => ({ n: Number(n.slice(1)), text: texts[n]!, why }))
  clash.value = null
  await answer(p.key, { approved: true, decisions, changes, leave })
}
watch(proposal, () => {
  back.value = false
  clash.value = null
})
const reviews = computed(() => (busy.value ? [] : state.value?.reviews ?? []))
async function reviewed() {
  projectChanged()
  await refresh()
}
const stuck = computed(() => started.value && !busy.value && !stop.value && !round.value && !proposal.value && ['ask', 'revisit'].includes(state.value?.phase ?? ''))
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
    <ReviewCard
      v-if="reviews.length"
      class="mt-6"
      :project-id="id"
      :reviews="reviews"
      @done="reviewed"
    />
    <template v-else-if="stuck">
      <p
        v-if="said"
        class="mt-6"
        data-testid="agent-said"
      >
        {{ said }}
      </p>
      <UButton
        class="mt-4"
        @click="start"
      >
        {{ t('interview.continue') }}
      </UButton>
    </template>
    <RoundCards
      v-else-if="round"
      :key="round.key"
      class="mt-4"
      :cards="round.cards"
      :last="t('round.send')"
      @answers="answer(round.key, { answers: $event })"
    />
    <RoundCards
      v-else-if="proposal && back"
      class="mt-4"
      :cards="answered"
      :last="t('round.send')"
      @answers="answer(proposal.key, { answers: $event })"
    />
    <template v-else-if="proposal">
      <ContradictionCard
        v-if="clash"
        class="mt-4"
        :contradictions="clash.found"
        :owner="state?.access === 'owner'"
        @solved="solve(proposal, $event)"
        @back="clash = null"
      />
      <TopicProposal
        v-show="!clash"
        :key="proposal.key"
        class="mt-4"
        :checking="checking"
        :proposal="proposal"
        :sections="(state?.next?.sections ?? []).map(sectionName)"
        :owner="state?.access === 'owner'"
        :can-go-back="answered.length > 0"
        @approve="confirm(proposal, $event)"
        @back="back = true"
        @change="answer(proposal.key, { change: $event })"
      />
    </template>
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

    <p
      v-if="incomplete"
      class="mt-6 text-sm text-muted"
      role="status"
      data-testid="not-compared"
    >
      {{ t('contradiction.incomplete') }}
    </p>
    <CustomerQuestions
      v-if="state?.phase === 'done' && assumptions.length"
      class="mt-10"
      :assumptions="assumptions"
    />
    <section
      v-if="written.length"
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
