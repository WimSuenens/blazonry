<script setup lang="ts">
import type { Comments, Thread } from '~~/server/comments/comments'
import type { FeedbackReport } from '~~/server/presentation/feedback'

definePageMeta({ layout: 'workshop' })
const { t } = useI18n()
const { user } = useAuth()
const nameOf = useLanguageName()
const localePath = useLocalePath()
const id = String(useRoute().params.id)

interface Decision { n: number, status: string, text: string, restsOn: number[], assumption: boolean, review: { because: number, why: string }[] }
interface Book {
  access: 'owner' | 'member' | 'admin-read'
  name: string
  language: string
  status: string
  version: number
  colours: { role: string, name: string, hex: string }[]
  fonts: { role: string, family: string, licence: string, fallback?: string }[]
  progress: { section: string, open: string[], skipped: string[] }[]
  sections: { heading: string, decisions: Decision[], assignee: { id: string, name: string } | null }[]
  changes: string[]
  members: { id: string, name: string }[]
}

const book = ref<Book | null>(null)
const comments = ref<Comments>({ book: [], decisions: {}, gone: [], latest: null })
const missing = ref(false)
const error = ref('')
const editing = ref<number | null>(null)
const draft = ref('')
const why = ref('')
const delegate = reactive<Record<string, string>>({})
const file = ref('')
const replace = ref(false)
// What went wrong with a file is said beside its button. A new key gives an empty button.
const inWords = useServerText()
const importError = ref('')
const chooser = ref(0)
const issues = ref<{ line: number, message: string }[]>([])
const imported = ref(false)

async function load() {
  try {
    const [now, said] = await Promise.all([api<Book>(`/api/projects/${id}/brand`), api<Comments>(`/api/projects/${id}/comments`)])
    book.value = now
    see(said)
    comments.value = said
    if (now.access === 'owner') feedback.value = await api<FeedbackReport>(`/api/projects/${id}/feedback`).catch(() => null)
  } catch {
    missing.value = true
  }
}

// What is new stays marked as long as this page is open, also after the server knows that it was seen.
const fresh = new Set<string>()
const threadsIn = (c: Comments) => [...Object.values(c.decisions).flat(), ...c.book, ...c.gone]
function see(said: Comments) {
  const all = threadsIn(said).flatMap(thread => [thread, ...thread.replies])
  const unseen = all.filter(c => c.unseen)
  for (const c of unseen) fresh.add(c.id)
  for (const c of all) c.unseen = fresh.has(c.id)
  // Without this mark they are new once more at the next visit, which does no harm.
  if (unseen.length && said.latest) api(`/api/projects/${id}/comments/seen`, { method: 'PUT', body: { until: said.latest } }).catch(() => {})
}
// Where the open and the new comments are, in the order of the page.
const talk = computed(() => {
  const marked = (c: Thread) => c.unseen || c.replies.some(r => r.unseen)
  const place = (key: string, label: string, threads: Thread[]) => ({ key, label, open: threads.filter(c => !c.closed).length, unseen: threads.flatMap(c => [c, ...c.replies]).filter(c => c.unseen).length, some: threads.some(c => !c.closed || marked(c)) })
  const places = [
    ...(book.value?.sections.flatMap(s => s.decisions) ?? []).map(d => place(`D${d.n}`, `D${d.n}`, comments.value.decisions[d.n] ?? [])),
    place('comments-book', t('comments.bookTitle'), comments.value.book),
    place('comments-gone', t('comments.gone'), comments.value.gone)
  ].filter(p => p.some)
  return { places, open: places.reduce((sum, p) => sum + p.open, 0), unseen: places.reduce((sum, p) => sum + p.unseen, 0) }
})

// What readers without an account said stays on the presentation page. Here only how many of them, for the owner.
const feedback = ref<FeedbackReport | null>(null)
const readersOf = (n: number) => {
  const said = feedback.value?.decisions.find(d => d.id === `D${n}`)
  return said ? new Set([...said.proposals.filter(p => p.state !== 'applied'), ...said.comments].map(x => x.name).concat(said.remove)).size : 0
}
onMounted(load)
onProjectChanged(load)

async function act(work: () => Promise<unknown>) {
  error.value = ''
  try {
    await work()
    await load()
  } catch (e) {
    error.value = (e as Error).message
  }
}

const isOwner = computed(() => book.value?.access === 'owner')
const sectionName = (heading: string) => t(`sections.${sectionKey(heading)}`)
const progressOf = (heading: string) => book.value?.progress.find(p => p.section === heading)
const hasDecisions = computed(() => book.value?.sections.some(s => s.decisions.length) ?? false)

const removing = ref<number | null>(null)
// `taking` is the proposal whose text the owner is about to use: saving closes it.
const taking = ref<Thread | null>(null)
const edit = (decision: Decision, proposal: Thread | null = null) => {
  removing.value = null
  editing.value = decision.n
  taking.value = proposal
  draft.value = proposal?.text ?? decision.text
  why.value = ''
}
const writes = computed(() => !!book.value && book.value.access !== 'admin-read')
const save = (decision: Decision) => act(async () => {
  await api(`/api/projects/${id}/decisions/${decision.n}`, { method: 'PUT', body: { text: draft.value, why: decision.status === 'approved' ? why.value : undefined, proposal: taking.value?.id } })
  editing.value = null
})
// A draft goes at once. An approved decision asks why first: the reason goes under Changes in the file.
const ask = (decision: Decision) => {
  if (decision.status === 'draft') return act(() => api(`/api/projects/${id}/decisions/${decision.n}`, { method: 'DELETE', body: {} }))
  editing.value = null
  removing.value = decision.n
  why.value = ''
}
const confirmRemove = (n: number) => act(async () => {
  await api(`/api/projects/${id}/decisions/${n}`, { method: 'DELETE', body: { why: why.value } })
  removing.value = null
})
const approve = (decisions: number[] | 'all') => act(() => api(`/api/projects/${id}/approve`, { method: 'POST', body: { decisions } }))
const drafts = computed(() => book.value?.sections.flatMap(s => s.decisions.filter(d => d.status === 'draft')) ?? [])
const statusIcon = (status: string) => status === 'approved' ? 'i-heroicons-check-circle' : 'i-heroicons-pencil-square'
const done = (heading: string) => {
  const p = progressOf(heading)
  return !!p && !p.open.length && !p.skipped.length
}
const { gapsOf } = useGaps()
const hand = (heading: string) => act(() => api(`/api/projects/${id}/sections/${encodeURIComponent(heading)}`, { method: 'PUT', body: { userId: delegate[heading] } }))
const takeBack = (heading: string) => act(() => api(`/api/projects/${id}/sections/${encodeURIComponent(heading)}`, { method: 'DELETE' }))

async function pick(event: Event) {
  const chosen = (event.target as HTMLInputElement).files?.[0]
  file.value = chosen ? await chosen.text() : ''
  importError.value = ''
  issues.value = []
  imported.value = false
}
async function importFile() {
  importError.value = ''
  issues.value = []
  imported.value = false
  try {
    await $fetch(`/api/projects/${id}/brand`, { method: 'POST', body: { text: file.value, replace: replace.value } })
    projectChanged()
    imported.value = true
    file.value = ''
    chooser.value++
    await load()
  } catch (e) {
    const failure = e as { data?: { statusMessage?: string, data?: { issues?: { line: number, message: string }[] } } }
    issues.value = failure.data?.data?.issues ?? []
    importError.value = failure.data?.statusMessage ? inWords(failure.data.statusMessage) : t('book.importFailed')
  }
}
</script>

<template>
  <UContainer class="max-w-4xl py-10">
    <UAlert
      v-if="missing"
      class="mt-6"
      role="alert"
      color="error"
      :title="t('projects.notFound')"
    />
    <template v-else-if="book">
      <h1 class="font-serif text-h2">
        {{ t('book.title', { name: book.name }) }}
      </h1>
      <p
        class="mt-2 text-muted"
        data-testid="book-facts"
      >
        {{ t('book.facts', { status: t(`status.${book.status}`), version: book.version, language: nameOf(book.language) }) }}
      </p>
      <div class="mt-4 flex flex-wrap gap-3">
        <UButton
          :href="`/api/projects/${id}/brand.md`"
          download="brand.md"
          external
          icon="i-heroicons-arrow-down-tray"
        >
          {{ t('book.export') }}
        </UButton>
        <UButton
          v-if="isOwner && drafts.length"
          icon="i-heroicons-check-circle"
          data-testid="approve-all"
          @click="approve('all')"
        >
          {{ t('book.approveAll', { count: drafts.length }, drafts.length) }}
        </UButton>
      </div>
      <div
        v-if="talk.places.length"
        class="mt-3 max-w-[66ch] text-sm"
        data-testid="open-comments"
      >
        <p>
          <CommentCount
            class="font-medium"
            :open="talk.open"
            :unseen="talk.unseen"
          />{{ t('colon') }}
          <template
            v-for="(place, i) in talk.places"
            :key="place.key"
          >
            <span
              v-if="place.unseen"
              class="sr-only"
            >{{ t('comments.new') }}{{ t('colon') }} </span><NewMark
              v-if="place.unseen"
              class="mr-1"
            /><a
              :href="`#${place.key}`"
              class="text-primary underline underline-offset-4"
            >{{ place.label }}</a>{{ i < talk.places.length - 1 ? ', ' : '' }}
          </template>
        </p>
        <p
          v-if="isOwner && drafts.length && talk.open"
          class="mt-1 text-muted"
        >
          {{ t('comments.mayApprove') }}
        </p>
      </div>
      <p class="mt-2 max-w-[66ch] text-sm text-muted">
        {{ t('book.exportText') }}
      </p>
      <BookLanguage
        v-if="isOwner"
        class="mt-4"
        :project-id="id"
        :language="book.language"
        :decisions="book.sections.reduce((sum, s) => sum + s.decisions.length, 0)"
      />
      <BookCheck
        v-if="isOwner && book.sections.reduce((sum, s) => sum + s.decisions.length, 0) > 1"
        class="mt-4"
        :project-id="id"
        @changed="load"
      />
      <UAlert
        v-if="error"
        class="mt-4"
        role="alert"
        color="error"
        :title="error"
      />

      <section
        v-if="book.colours.length || book.fonts.length"
        class="mt-8"
      >
        <ul
          v-if="book.colours.length"
          class="flex flex-wrap gap-4"
          :aria-label="t('book.colours')"
        >
          <li
            v-for="colour in book.colours"
            :key="colour.role"
            class="flex items-center gap-2"
          >
            <span
              class="inline-block size-6 border border-default"
              :style="{ backgroundColor: colour.hex }"
            />
            <span>{{ colour.role }} · {{ colour.name }} · {{ colour.hex }}</span>
          </li>
        </ul>
        <p
          v-if="book.fonts.length"
          class="mt-3"
        >
          {{ t('book.fonts') }}{{ t('colon') }} {{ book.fonts.map(f => `${f.role} ${f.family}`).join(', ') }}
        </p>
      </section>

      <section
        v-for="section in book.sections"
        :key="section.heading"
        class="mt-8"
        :data-testid="`section-${sectionKey(section.heading)}`"
      >
        <h2 class="font-serif text-h3">
          {{ sectionName(section.heading) }}
        </h2>
        <p
          v-if="progressOf(section.heading)"
          class="flex items-center gap-1 text-sm text-muted"
        >
          <UIcon
            v-if="done(section.heading)"
            name="i-heroicons-check"
            class="size-4"
            data-testid="section-done"
          />
          {{ gapsOf(progressOf(section.heading)!) }}
        </p>
        <p
          v-if="section.assignee"
          class="mt-1 text-sm"
          data-testid="assignee"
        >
          {{ t('book.heldBy', { name: section.assignee.name }) }}
          <UButton
            v-if="isOwner || section.assignee.id === user?.id"
            size="xs"
            color="neutral"
            variant="outline"
            class="ml-2"
            @click="takeBack(section.heading)"
          >
            {{ isOwner ? t('book.takeBack') : t('book.handBack') }}
          </UButton>
        </p>
        <form
          v-else-if="isOwner && book.members.length && progressOf(section.heading)"
          class="mt-2 flex flex-wrap items-end gap-2"
          @submit.prevent="hand(section.heading)"
        >
          <label class="grid gap-1 text-sm font-medium">
            {{ t('book.handTo', { section: sectionName(section.heading) }) }}
            <SelectField
              v-model="delegate[section.heading]"
              required
            >
              <option value="" />
              <option
                v-for="member in book.members"
                :key="member.id"
                :value="member.id"
              >
                {{ member.name }}
              </option>
            </SelectField>
          </label>
          <UButton
            type="submit"
            size="sm"
            color="neutral"
            variant="outline"
          >
            {{ t('book.hand') }}
          </UButton>
        </form>

        <p
          v-if="!section.decisions.length"
          class="mt-2 text-muted"
        >
          {{ t('book.noDecisions') }}
        </p>
        <ul class="mt-2 space-y-3">
          <li
            v-for="decision in section.decisions"
            :id="`D${decision.n}`"
            :key="decision.n"
            class="border-t border-default pt-3"
            data-testid="decision"
          >
            <template v-if="editing === decision.n">
              <p
                v-if="taking"
                class="mb-2 text-sm text-muted"
                data-testid="taking"
              >
                {{ t('comments.taking', { name: taking.author }) }}
              </p>
              <UTextarea
                v-model="draft"
                class="w-full"
                :aria-label="t('book.edit')"
              />
              <label
                v-if="decision.status === 'approved'"
                class="mt-2 grid gap-1 text-sm font-medium"
              >
                {{ t('book.why') }}
                <input
                  v-model="why"
                  maxlength="300"
                  class="h-9 border border-default bg-default px-2 font-normal"
                >
              </label>
              <p
                v-if="decision.status === 'approved'"
                class="mt-1 max-w-[66ch] text-sm text-muted"
              >
                {{ t('book.whyText') }}
              </p>
              <div class="mt-2 flex gap-2">
                <UButton
                  size="sm"
                  :disabled="!draft.trim() || (decision.status === 'approved' && !why.trim())"
                  @click="save(decision)"
                >
                  {{ t('book.save') }}
                </UButton>
                <UButton
                  size="sm"
                  color="neutral"
                  variant="outline"
                  @click="editing = null"
                >
                  {{ t('book.cancel') }}
                </UButton>
              </div>
            </template>
            <template v-else>
              <span class="font-serif font-semibold">D{{ decision.n }}</span>
              <UBadge
                class="mx-2"
                color="neutral"
                :icon="statusIcon(decision.status)"
                :variant="decision.status === 'approved' ? 'solid' : 'outline'"
              >
                {{ t(`status.${decision.status}`) }}
              </UBadge>
              <BrandText :text="decision.text" />
              <span
                v-if="decision.review.length"
                class="mt-1 flex flex-wrap items-center gap-2 text-sm"
                data-testid="review-again"
              >
                <span
                  v-for="r in decision.review"
                  :key="r.because"
                >{{ t('again.tag') }} {{ r.why ? t('again.against', { n: `D${r.because}`, why: r.why }) : t('again.because', { n: `D${r.because}` }) }}</span>
                <UButton
                  v-if="isOwner"
                  size="xs"
                  color="neutral"
                  variant="outline"
                  :aria-label="t('again.holdsOne', { n: `D${decision.n}` })"
                  @click="act(() => api(`/api/projects/${id}/decisions/${decision.n}/review`, { method: 'PUT', body: {} }))"
                >
                  {{ t('again.holds') }}
                </UButton>
              </span>
              <span
                v-if="decision.assumption"
                class="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted"
                data-testid="assumption"
              >
                {{ t('book.assumption') }}
                <UButton
                  v-if="isOwner"
                  size="xs"
                  color="neutral"
                  variant="outline"
                  :aria-label="t('book.askedOne', { number: `D${decision.n}` })"
                  @click="act(() => api(`/api/projects/${id}/decisions/${decision.n}/assumption`, { method: 'DELETE' }))"
                >
                  {{ t('book.asked') }}
                </UButton>
              </span>
              <span
                v-if="decision.restsOn.length"
                class="mt-1 block text-sm text-muted"
                data-testid="rests-on"
              >
                {{ t('book.restsOn') }}
                <template
                  v-for="(n, i) in decision.restsOn"
                  :key="n"
                ><a
                  :href="`#D${n}`"
                  class="underline underline-offset-4"
                >D{{ n }}</a>{{ i < decision.restsOn.length - 1 ? ', ' : '' }}</template>
              </span>
              <span
                v-if="isOwner"
                class="ml-2 inline-flex flex-wrap gap-1"
              >
                <UButton
                  v-if="decision.status === 'draft'"
                  size="xs"
                  color="neutral"
                  variant="ghost"
                  icon="i-heroicons-check"
                  @click="approve([decision.n])"
                >{{ t('book.approve') }}</UButton>
                <UButton
                  size="xs"
                  color="neutral"
                  variant="ghost"
                  icon="i-heroicons-pencil"
                  @click="edit(decision)"
                >{{ t('book.edit') }}</UButton>
                <UButton
                  size="xs"
                  color="neutral"
                  variant="ghost"
                  icon="i-heroicons-trash"
                  @click="ask(decision)"
                >{{ t('book.remove') }}</UButton>
              </span>
              <div
                v-if="removing === decision.n"
                class="mt-2"
              >
                <label class="grid gap-1 text-sm font-medium">
                  {{ t('book.why') }}
                  <input
                    v-model="why"
                    maxlength="300"
                    class="h-9 border border-default bg-default px-2 font-normal"
                  >
                </label>
                <p class="mt-1 max-w-[66ch] text-sm text-muted">
                  {{ t('book.whyText') }}
                </p>
                <div class="mt-2 flex gap-2">
                  <UButton
                    size="sm"
                    :disabled="!why.trim()"
                    @click="confirmRemove(decision.n)"
                  >
                    {{ t('book.remove') }}
                  </UButton>
                  <UButton
                    size="sm"
                    color="neutral"
                    variant="outline"
                    @click="removing = null"
                  >
                    {{ t('book.cancel') }}
                  </UButton>
                </div>
              </div>
            </template>
            <p
              v-if="readersOf(decision.n)"
              class="mt-2 text-sm text-muted"
              data-testid="reader-feedback"
            >
              {{ t('comments.readers', { count: readersOf(decision.n) }, readersOf(decision.n)) }}
              <NuxtLink
                :to="localePath(`/projects/${id}/presentation`) + `#feedback-D${decision.n}`"
                class="text-primary underline underline-offset-4"
              >
                {{ t('comments.readersLink') }}
              </NuxtLink>
            </p>
            <CommentThreads
              :project-id="id"
              :threads="comments.decisions[decision.n] ?? []"
              :decision="decision"
              :writes="writes"
              @take="edit(decision, $event)"
            />
          </li>
        </ul>
      </section>

      <section
        v-if="writes || comments.book.length"
        id="comments-book"
        class="mt-8"
        data-testid="comments-book"
      >
        <h2 class="font-serif text-h3">
          {{ t('comments.bookTitle') }}
        </h2>
        <p class="mt-1 max-w-[66ch] text-sm text-muted">
          {{ t('comments.bookText') }}
        </p>
        <CommentThreads
          :project-id="id"
          :threads="comments.book"
          :writes="writes"
        />
      </section>

      <section
        v-if="comments.gone.length"
        id="comments-gone"
        class="mt-8"
        data-testid="comments-gone"
      >
        <h2 class="font-serif text-h3">
          {{ t('comments.gone') }}
        </h2>
        <p class="mt-1 max-w-[66ch] text-sm text-muted">
          {{ t('comments.goneText') }}
        </p>
        <ul class="mt-3 space-y-4">
          <li
            v-for="thread in comments.gone"
            :key="thread.id"
          >
            <span class="font-serif font-semibold">D{{ thread.decision }}</span>
            <CommentThread
              class="mt-1"
              :project-id="id"
              :thread="thread"
            />
          </li>
        </ul>
      </section>

      <section
        v-if="book.changes.length"
        class="mt-8"
      >
        <h2 class="font-serif text-h3">
          {{ t('book.changes') }}
        </h2>
        <ul class="mt-2 space-y-1 text-sm">
          <li
            v-for="line in book.changes"
            :key="line"
          >
            {{ typeset(line.replace(/^- /, '')) }}
          </li>
        </ul>
      </section>

      <section
        v-if="isOwner"
        class="mt-12 border-t border-default pt-6"
      >
        <h2 class="font-serif text-h3">
          {{ t('book.import') }}
        </h2>
        <p class="mt-2 max-w-[66ch]">
          {{ t('book.importText') }}
        </p>
        <form
          class="mt-3 space-y-3"
          @submit.prevent="importFile"
        >
          <FileButton
            :key="chooser"
            :label="t('book.importFile')"
            accept=".md,text/markdown,text/plain"
            named
            @change="pick"
          />
          <UCheckbox
            v-if="hasDecisions"
            v-model="replace"
            :label="t('book.importReplace')"
          />
          <UButton
            type="submit"
            icon="i-heroicons-arrow-up-tray"
            :disabled="!file"
          >
            {{ t('book.importButton') }}
          </UButton>
        </form>
        <UAlert
          v-if="importError"
          class="mt-3"
          role="alert"
          color="error"
          :title="importError"
        />
        <p
          v-if="imported"
          class="mt-3"
          data-testid="imported"
        >
          {{ t('book.imported') }}
        </p>
        <ul
          v-if="issues.length"
          class="mt-3 space-y-1 text-sm"
          data-testid="import-issues"
        >
          <li
            v-for="issue in issues"
            :key="`${issue.line}-${issue.message}`"
          >
            {{ t('book.line', { line: issue.line }) }}{{ t('colon') }} {{ inWords(issue.message) }}
          </li>
        </ul>
      </section>
    </template>
  </UContainer>
</template>
