<script setup lang="ts">
definePageMeta({ layout: 'workshop' })
const { t } = useI18n()
const inWords = useServerText()
const route = useRoute()
const id = String(route.params.id)

interface Proposal { name: string, text: string, original: string, state: 'new' | 'stale' | 'applied' }
interface DecisionFeedback {
  id: string
  section: string
  status: string
  current: string
  proposals: Proposal[]
  conflict: boolean
  comments: { name: string, text: string, earlierText?: string }[]
  agree: string[]
  remove: string[]
  earlier: { name: string, said: 'agree' | 'remove', original: string }[]
}
interface Report {
  files: { id: string, name: string, saved: string }[]
  skipped: { id: string, reason: string }[]
  decisions: DecisionFeedback[]
  slides: { id: string, title: string, comments: { name: string, text: string }[] }[]
  general: { name: string, text: string }[]
  gone: { id: string, name: string, original: string, proposal: string | null, comment: string, agree: boolean, remove: boolean }[]
}
interface Book { access: 'owner' | 'member' | 'admin-read', name: string, status: string, version: number, sections: { decisions: { n: number, status: string }[] }[] }

const { journey } = useJourney(id)
const book = ref<Book | null>(null)
const missing = ref(false)
const error = ref('')
const report = ref<Report | null>(null)
const picked = ref('')
// What went wrong with a file is said beside its button. A new key gives an empty button.
const fileError = ref('')
const chooser = ref(0)
const added = ref('')
const frame = ref(0)

const isOwner = computed(() => book.value?.access === 'owner')
const drafts = computed(() => book.value?.sections.flatMap(s => s.decisions.filter(d => d.status === 'draft')).length ?? 0)

async function load() {
  try {
    book.value = await api<Book>(`/api/projects/${id}/brand`)
    if (book.value.access === 'owner') report.value = await api<Report>(`/api/projects/${id}/feedback`)
  } catch {
    missing.value = true
  }
}
onMounted(async () => {
  await load()
  // A link from the brand book names a decision that is only on the page now.
  await nextTick()
  if (route.hash) document.getElementById(route.hash.slice(1))?.scrollIntoView()
})
onProjectChanged(async () => {
  await load()
  frame.value++
})

async function act(work: () => Promise<unknown>) {
  error.value = ''
  added.value = ''
  try {
    await work()
    await load()
  } catch (e) {
    error.value = (e as Error).message
  }
}

const approveAll = () => act(() => api(`/api/projects/${id}/approve`, { method: 'POST', body: { decisions: 'all' } }))
const useText = (decision: DecisionFeedback, text: string) => act(() => api(`/api/projects/${id}/decisions/${decision.id.slice(1)}`, { method: 'PUT', body: { text } }))
const removeFile = (fileId: string) => act(() => api(`/api/projects/${id}/feedback/${fileId}`, { method: 'DELETE' }))

async function pick(event: Event) {
  const chosen = (event.target as HTMLInputElement).files?.[0]
  fileError.value = ''
  picked.value = chosen ? await chosen.text() : ''
}
const addFile = () => act(async () => {
  fileError.value = ''
  try {
    const result = await api<{ name: string }>(`/api/projects/${id}/feedback`, { method: 'POST', body: { text: picked.value } })
    added.value = result.name
  } catch (e) {
    fileError.value = (e as Error).message
  }
  picked.value = ''
  chooser.value++
})
const stateLabel = (state: Proposal['state']) => t(`presentation.state.${state}`)
</script>

<template>
  <UContainer class="max-w-5xl py-10">
    <UAlert
      v-if="missing"
      class="mt-6"
      role="alert"
      color="error"
      :title="t('projects.notFound')"
    />
    <template v-else-if="book">
      <h1 class="font-serif text-h2">
        {{ t('presentation.title', { name: book.name }) }}
      </h1>
      <p
        class="mt-2 max-w-[66ch] text-muted"
        data-testid="presentation-facts"
      >
        {{ t('presentation.facts', { status: t(`status.${book.status}`), version: book.version }) }}
      </p>
      <div class="mt-4 flex flex-wrap gap-3">
        <UButton
          :href="`/api/projects/${id}/presentation.html?download=1`"
          download="presentation.html"
          external
          icon="i-heroicons-arrow-down-tray"
          data-testid="download-presentation"
        >
          {{ t('presentation.download') }}
        </UButton>
        <UButton
          v-if="isOwner && drafts"
          color="neutral"
          variant="outline"
          icon="i-heroicons-check-circle"
          data-testid="approve-all"
          @click="approveAll"
        >
          {{ t('book.approveAll', { count: drafts }, drafts) }}
        </UButton>
      </div>
      <OpenComments
        v-if="isOwner && drafts && journey"
        :project-id="id"
        :count="journey.comments"
      />
      <p class="mt-2 max-w-[66ch] text-sm text-muted">
        {{ t('presentation.downloadText') }}
      </p>
      <UAlert
        v-if="error"
        class="mt-4"
        role="alert"
        color="error"
        :title="error"
      />

      <iframe
        :key="frame"
        class="mt-6 h-[70vh] w-full border border-default"
        :src="`/api/projects/${id}/presentation.html`"
        :title="t('presentation.frame')"
        sandbox="allow-scripts allow-downloads allow-modals"
        data-testid="presentation-frame"
      />

      <section
        v-if="isOwner"
        class="mt-12 border-t border-default pt-6"
        data-testid="feedback"
      >
        <h2 class="font-serif text-h3">
          {{ t('presentation.feedback') }}
        </h2>
        <p class="mt-2 max-w-[66ch]">
          {{ t('presentation.feedbackText') }}
        </p>
        <form
          class="mt-3 flex flex-wrap items-center gap-3"
          @submit.prevent="addFile"
        >
          <FileButton
            :key="chooser"
            :label="t('presentation.feedbackFile')"
            accept=".json,application/json"
            named
            @change="pick"
          />
          <UButton
            type="submit"
            icon="i-heroicons-arrow-up-tray"
            :disabled="!picked"
          >
            {{ t('presentation.feedbackAdd') }}
          </UButton>
        </form>
        <UAlert
          v-if="fileError"
          class="mt-3"
          role="alert"
          color="error"
          :title="fileError"
        />
        <p
          v-if="added"
          class="mt-2"
          data-testid="feedback-added"
        >
          {{ t('presentation.feedbackAdded', { name: added }) }}
        </p>

        <template v-if="report">
          <p
            v-if="!report.files.length && !report.skipped.length"
            class="mt-4 text-muted"
          >
            {{ t('presentation.feedbackNone') }}
          </p>
          <ul
            v-if="report.files.length || report.skipped.length"
            class="mt-4 space-y-1 text-sm"
          >
            <li
              v-for="file in report.files"
              :key="file.id"
              class="flex items-center gap-2"
            >
              <span>{{ file.name }}, {{ t('presentation.saved', { date: file.saved.slice(0, 10) }) }}</span>
              <UButton
                size="xs"
                color="neutral"
                variant="ghost"
                icon="i-heroicons-trash"
                @click="removeFile(file.id)"
              >
                {{ t('book.remove') }}
              </UButton>
            </li>
            <li
              v-for="file in report.skipped"
              :key="file.id"
              class="flex items-center gap-2 text-muted"
            >
              <span>{{ t('presentation.skipped', { reason: inWords(file.reason) }) }}</span>
              <UButton
                size="xs"
                color="neutral"
                variant="ghost"
                icon="i-heroicons-trash"
                @click="removeFile(file.id)"
              >
                {{ t('book.remove') }}
              </UButton>
            </li>
          </ul>

          <ul class="mt-6 space-y-6">
            <li
              v-for="decision in report.decisions"
              :id="`feedback-${decision.id}`"
              :key="decision.id"
              class="border-t border-default pt-4"
              data-testid="feedback-decision"
            >
              <p>
                <span class="font-serif font-semibold">{{ decision.id }}</span>
                <UBadge
                  class="mx-2"
                  color="neutral"
                  :icon="decision.status === 'approved' ? 'i-heroicons-check-circle' : 'i-heroicons-pencil-square'"
                  :variant="decision.status === 'approved' ? 'solid' : 'outline'"
                >
                  {{ t(`status.${decision.status}`) }}
                </UBadge>
                {{ decision.current }}
              </p>
              <p
                v-if="decision.conflict"
                class="mt-1 text-sm font-medium"
              >
                {{ t('presentation.conflict') }}
              </p>
              <ul
                v-if="decision.proposals.length"
                class="mt-2 space-y-2"
              >
                <li
                  v-for="proposal in decision.proposals"
                  :key="proposal.name + proposal.text"
                  class="text-sm"
                >
                  <span class="font-medium">{{ proposal.name }}</span>, {{ stateLabel(proposal.state) }}{{ t('colon') }}
                  “{{ proposal.text }}”
                  <span
                    v-if="proposal.state === 'stale'"
                    class="block text-muted"
                  >{{ t('presentation.stale', { text: proposal.original }) }}</span>
                  <UButton
                    v-if="proposal.state !== 'applied' && decision.status === 'draft'"
                    class="ml-2"
                    size="xs"
                    color="neutral"
                    variant="outline"
                    icon="i-heroicons-pencil"
                    @click="useText(decision, proposal.text)"
                  >
                    {{ t('presentation.useText') }}
                  </UButton>
                </li>
              </ul>
              <p
                v-if="decision.proposals.some(p => p.state !== 'applied') && decision.status === 'approved'"
                class="mt-1 text-sm text-muted"
              >
                {{ t('presentation.approvedNote') }}
              </p>
              <ul
                v-if="decision.comments.length"
                class="mt-2 space-y-1 text-sm"
              >
                <li
                  v-for="comment in decision.comments"
                  :key="comment.name + comment.text"
                >
                  <span class="font-medium">{{ comment.name }}</span>{{ t('colon') }} {{ comment.text }}
                  <span
                    v-if="comment.earlierText"
                    class="block text-muted"
                  >{{ t('presentation.stale', { text: comment.earlierText }) }}</span>
                </li>
              </ul>
              <p
                v-if="decision.agree.length"
                class="mt-1 text-sm"
              >
                {{ t('presentation.agree', { names: decision.agree.join(', ') }) }}
              </p>
              <p
                v-if="decision.remove.length"
                class="mt-1 text-sm"
              >
                {{ t('presentation.removeWish', { names: decision.remove.join(', ') }) }}
              </p>
              <p
                v-for="old in decision.earlier"
                :key="old.name + old.said"
                class="mt-1 text-sm text-muted"
              >
                {{ t(`presentation.earlier.${old.said}`, { name: old.name, text: old.original }) }}
              </p>
            </li>
          </ul>

          <template v-if="report.slides.length || report.general.length">
            <h3 class="mt-8 font-serif text-h3">
              {{ t('presentation.otherComments') }}
            </h3>
            <ul class="mt-2 space-y-1 text-sm">
              <li
                v-for="comment in report.general"
                :key="comment.name + comment.text"
              >
                <span class="font-medium">{{ comment.name }}</span>{{ t('colon') }} {{ comment.text }}
              </li>
              <template
                v-for="slide in report.slides"
                :key="slide.id"
              >
                <li
                  v-for="comment in slide.comments"
                  :key="slide.id + comment.name + comment.text"
                >
                  <span class="font-medium">{{ comment.name }}</span> ({{ slide.title || slide.id }}): {{ comment.text }}
                </li>
              </template>
            </ul>
          </template>

          <template v-if="report.gone.length">
            <h3 class="mt-8 font-serif text-h3">
              {{ t('presentation.gone') }}
            </h3>
            <ul class="mt-2 space-y-1 text-sm">
              <li
                v-for="entry in report.gone"
                :key="entry.id + entry.name"
              >
                <span class="font-medium">{{ entry.name }}</span>, {{ entry.id }}{{ t('colon') }} {{ entry.proposal ?? entry.comment ?? entry.original }}
              </li>
            </ul>
          </template>
        </template>
      </section>
    </template>
  </UContainer>
</template>
