<script setup lang="ts">
definePageMeta({ layout: 'workshop' })
const { t, locale } = useI18n()
const nameOf = useLanguageName()
const localePath = useLocalePath()
const id = String(useRoute().params.id)

// The drawing next to the interview. It is read again after every change to the project.
const scene = ref<Scene | null>(null)
const draw = async () => {
  scene.value = await api<Scene>(`/api/projects/${id}/scene`).catch(() => scene.value)
}
onProjectChanged(draw)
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
    await Promise.all([refresh(), draw()])
    first.value = Math.max(0, ...state.value!.decisions.map(d => d.n))
  } catch {
    failed.value = true
  }
})

const begin = async () => {
  started.value = true
  const decided = state.value?.decisions.some(d => d.section === 'Personality and tone')
  await directed(!!decided, start)
}
const sectionName = (heading: string) => t(`sections.${sectionKey(heading)}`)
const inWords = useServerText()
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
  else await write(p, { approved: true, decisions: lines })
}
const write = (p: Proposal & { key: string }, given: ProposalAnswer) =>
  directed(p.decisions.some(d => d.settles.some(need => need.startsWith('personality.'))), () => answer(p.key, given))
async function solve(p: Proposal & { key: string }, { texts, changed, leave, held }: Solved) {
  const decisions = clash.value!.lines.map((l, i) => ({ ...l, text: texts[`L${i + 1}`] ?? l.text }))
  const changes = Object.entries(changed).filter(([n]) => n.startsWith('D')).map(([n, why]) => ({ n: Number(n.slice(1)), text: texts[n]!, why }))
  clash.value = null
  await write(p, { approved: true, decisions, changes, leave, held })
}

// Once the tone is decided the owner chooses how the company looks and sounds, from three drawings in grey. What comes
// after that waits for the choice, so the next questions can rest on it.
const direction = ref<{ value: Direction | null, then: () => unknown } | null>(null)
async function directed(due: boolean, then: () => unknown) {
  if (due && scene.value && !scene.value.direction && state.value?.access === 'owner') direction.value = { value: null, then }
  else await then()
}
const redirect = () => direction.value = { value: scene.value?.direction ?? null, then: () => {} }
async function direct(chosen: Direction | null) {
  const { then } = direction.value!
  if (chosen) {
    const saved = await api(`/api/projects/${id}/direction`, { method: 'PUT', body: { direction: chosen } }).then(() => true, () => false)
    unsaved.value = !saved
    if (!saved) return
    await draw()
  }
  unsaved.value = false
  direction.value = null
  await then()
}
const unsaved = ref(false)

// What is on the table, for the drawing: the answer on a card, or the lines of a proposal.
const preview = ref<{ card: Card, text: string, choice: number | null } | null>(null)
const clashing = ref<string[]>([])
const cards = useTemplateRef<{ choose: (i: number) => void }>('cards')
watch(round, () => preview.value = null, { flush: 'pre' })
const asking = computed(() => (!direction.value && round.value ? preview.value : null))
const pending = computed<Pending[]>(() => {
  if (asking.value) return [{ settles: [asking.value.card.id], text: asking.value.text }]
  return proposal.value ? proposal.value.decisions.map((d, i) => ({ settles: d.settles, text: clash.value?.lines[i]?.text ?? d.text })) : []
})
// The answers you have to see: a palette, or a pair of typefaces.
const seen = computed(() => (asking.value?.card.options ?? []).filter(o => o.colours?.length || o.fonts?.length))
// Under a drawing the main colour says enough, unless two palettes share it.
const mainOf = (o: Option) => o.colours?.find(c => c.role === 'primary')?.name
const called = (o: Option) => {
  if (o.fonts?.length) return [...new Set(o.fonts.map(f => f.family))].join(', ')
  return mainOf(o) && seen.value.filter(p => mainOf(p) === mainOf(o)).length === 1 ? mainOf(o)! : o.label
}
const variants = computed(() => {
  if (direction.value) return DIRECTION_KEYS.map(key => ({ label: t(`scene.direction.${key}.name`), direction: key }))
  return seen.value.length > 1 ? seen.value.map(o => ({ label: called(o), colours: o.colours, fonts: o.fonts })) : []
})
const chosen = computed(() => {
  if (direction.value) return direction.value.value ? DIRECTION_KEYS.indexOf(direction.value.value) : null
  const at = seen.value.indexOf(asking.value?.card.options[asking.value.choice ?? -1] as Option)
  return at < 0 ? null : at
})
function pick(i: number) {
  if (direction.value) direction.value.value = DIRECTION_KEYS[i]!
  else cards.value?.choose(asking.value!.card.options.indexOf(seen.value[i]!))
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
  <div class="flex flex-col xl:grid xl:grid-cols-[minmax(24rem,30rem)_minmax(0,1fr)]">
    <UContainer class="max-w-3xl py-10 xl:mx-0">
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
        <div
          v-if="!started && ['ask', 'revisit'].includes(state.phase) && state.brand.language !== locale"
          class="mt-6 space-y-3"
          data-testid="language-differs"
        >
          <p>{{ t('language.differs', { language: nameOf(state.brand.language), screen: nameOf(locale) }) }}</p>
          <BookLanguage
            v-if="state.access === 'owner'"
            :project-id="id"
            :language="state.brand.language"
            :decisions="state.decisions.length"
            @changed="refresh"
          />
        </div>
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
        :description="stop.kind === 'key' ? t('interview.keyRefused') : inWords(stop.text)"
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
      <template v-if="direction">
        <UAlert
          v-if="unsaved"
          class="mt-6"
          role="alert"
          color="error"
          :title="t('scene.direction.unsaved')"
        />
        <DirectionCard
          v-model="direction.value"
          class="mt-6"
          :current="scene?.direction ?? null"
          @choose="direct"
          @later="direct(null)"
        />
      </template>
      <ReviewCard
        v-else-if="reviews.length"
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
          {{ typeset(said) }}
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
        ref="cards"
        :key="round.key"
        class="mt-4"
        :project-id="id"
        :cards="round.cards"
        :last="t('round.send')"
        @answers="answer(round.key, { answers: $event })"
        @preview="preview = $event"
      />
      <RoundCards
        v-else-if="proposal && back"
        class="mt-4"
        :project-id="id"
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
          @show="clashing = $event"
        />
        <TopicProposal
          v-show="!clash"
          :key="proposal.key"
          class="mt-4"
          :checking="checking"
          :project-id="id"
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
    <aside
      v-if="scene && state && !failed"
      class="order-first border-b border-default bg-muted px-4 py-5 sm:px-6 xl:sticky xl:top-0 xl:order-none xl:h-screen xl:overflow-y-auto xl:border-b-0 xl:border-l xl:pt-10 xl:pb-24"
    >
      <BrandScene
        class="mx-auto max-w-2xl"
        :project-id="id"
        :scene="scene"
        :pending="pending"
        :pending-colours="proposal?.colours ?? []"
        :pending-fonts="proposal?.fonts ?? []"
        :conflict="clash ? clashing : []"
        :variants="variants"
        :chosen="chosen"
        :finished="state.phase === 'done'"
        :owner="state.access === 'owner'"
        @pick="pick"
        @direction="redirect"
      />
    </aside>
  </div>
</template>
