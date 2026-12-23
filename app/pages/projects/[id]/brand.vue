<script setup lang="ts">
const { t } = useI18n()
const localePath = useLocalePath()
const { user } = useAuth()
const id = String(useRoute().params.id)

interface Decision { n: number, status: string, text: string }
interface Book {
  access: 'owner' | 'member' | 'admin-read'
  name: string
  language: string
  status: string
  version: number
  colours: { role: string, name: string, hex: string }[]
  fonts: { role: string, family: string, licence: string, fallback?: string }[]
  progress: { section: string, total: number, answered: number, skipped: number }[]
  sections: { heading: string, decisions: Decision[], assignee: { id: string, name: string } | null }[]
  changes: string[]
  members: { id: string, name: string }[]
}

const book = ref<Book | null>(null)
const missing = ref(false)
const error = ref('')
const editing = ref<number | null>(null)
const draft = ref('')
const delegate = reactive<Record<string, string>>({})
const file = ref('')
const replace = ref(false)
const issues = ref<{ line: number, message: string }[]>([])
const imported = ref(false)

async function load() {
  try {
    book.value = await api<Book>(`/api/projects/${id}/brand`)
  } catch {
    missing.value = true
  }
}
onMounted(load)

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

const edit = (decision: Decision) => {
  editing.value = decision.n
  draft.value = decision.text
}
const save = (n: number) => act(async () => {
  await api(`/api/projects/${id}/decisions/${n}`, { method: 'PUT', body: { text: draft.value } })
  editing.value = null
})
const remove = (n: number) => act(() => api(`/api/projects/${id}/decisions/${n}`, { method: 'DELETE' }))
const hand = (heading: string) => act(() => api(`/api/projects/${id}/sections/${encodeURIComponent(heading)}`, { method: 'PUT', body: { userId: delegate[heading] } }))
const takeBack = (heading: string) => act(() => api(`/api/projects/${id}/sections/${encodeURIComponent(heading)}`, { method: 'DELETE' }))

async function pick(event: Event) {
  const chosen = (event.target as HTMLInputElement).files?.[0]
  file.value = chosen ? await chosen.text() : ''
  issues.value = []
  imported.value = false
}
async function importFile() {
  error.value = ''
  issues.value = []
  imported.value = false
  try {
    await $fetch(`/api/projects/${id}/brand`, { method: 'POST', body: { text: file.value, replace: replace.value } })
    imported.value = true
    file.value = ''
    await load()
  } catch (e) {
    const failure = e as { data?: { statusMessage?: string, data?: { issues?: { line: number, message: string }[] } } }
    issues.value = failure.data?.data?.issues ?? []
    error.value = failure.data?.statusMessage ?? t('book.importFailed')
  }
}
</script>

<template>
  <UContainer class="max-w-4xl py-10">
    <NuxtLink
      :to="localePath(`/projects/${id}`)"
      class="text-sm text-primary underline underline-offset-4"
    >
      {{ t('projects.back') }}
    </NuxtLink>
    <UAlert
      v-if="missing"
      class="mt-6"
      role="alert"
      color="error"
      :title="t('projects.notFound')"
    />
    <template v-else-if="book">
      <h1 class="mt-4 font-serif text-h2">
        {{ t('book.title', { name: book.name }) }}
      </h1>
      <p
        class="mt-2 text-muted"
        data-testid="book-facts"
      >
        {{ t('book.facts', { status: t(`status.${book.status}`), version: book.version, language: book.language }) }}
      </p>
      <div class="mt-4 flex flex-wrap gap-3">
        <UButton
          :href="`/api/projects/${id}/brand.md`"
          download="brand.md"
          external
        >
          {{ t('book.export') }}
        </UButton>
        <UButton
          v-if="book.access !== 'admin-read'"
          color="neutral"
          variant="outline"
          :to="localePath(`/projects/${id}/interview`)"
        >
          {{ t('projects.interview') }}
        </UButton>
      </div>
      <p class="mt-2 max-w-[66ch] text-sm text-muted">
        {{ t('book.exportText') }}
      </p>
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
          {{ t('book.fonts') }}: {{ book.fonts.map(f => `${f.role} ${f.family}`).join(', ') }}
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
          v-if="progressOf(section.heading)?.total"
          class="text-sm text-muted"
        >
          {{ t('book.sectionProgress', { answered: progressOf(section.heading)!.answered, total: progressOf(section.heading)!.total, skipped: progressOf(section.heading)!.skipped }) }}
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
          v-else-if="isOwner && book.members.length && progressOf(section.heading)?.total"
          class="mt-2 flex flex-wrap items-end gap-2"
          @submit.prevent="hand(section.heading)"
        >
          <label class="grid gap-1 text-sm font-medium">
            {{ t('book.handTo', { section: sectionName(section.heading) }) }}
            <select
              v-model="delegate[section.heading]"
              class="h-8 border border-default bg-default px-2 text-sm"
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
            </select>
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
            :key="decision.n"
            class="border-t border-default pt-3"
            data-testid="decision"
          >
            <template v-if="editing === decision.n">
              <UTextarea
                v-model="draft"
                class="w-full"
                :aria-label="t('book.edit')"
              />
              <div class="mt-2 flex gap-2">
                <UButton
                  size="sm"
                  :disabled="!draft.trim()"
                  @click="save(decision.n)"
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
                :variant="decision.status === 'approved' ? 'solid' : 'outline'"
              >
                {{ t(`status.${decision.status}`) }}
              </UBadge>
              {{ decision.text }}
              <span
                v-if="isOwner && decision.status === 'draft'"
                class="ml-2 whitespace-nowrap"
              >
                <UButton
                  size="xs"
                  color="neutral"
                  variant="ghost"
                  @click="edit(decision)"
                >{{ t('book.edit') }}</UButton>
                <UButton
                  size="xs"
                  color="neutral"
                  variant="ghost"
                  @click="remove(decision.n)"
                >{{ t('book.remove') }}</UButton>
              </span>
            </template>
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
            {{ line.replace(/^- /, '') }}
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
          <input
            type="file"
            accept=".md,text/markdown,text/plain"
            :aria-label="t('book.importFile')"
            @change="pick"
          >
          <UCheckbox
            v-if="hasDecisions"
            v-model="replace"
            :label="t('book.importReplace')"
          />
          <UButton
            type="submit"
            :disabled="!file"
          >
            {{ t('book.importButton') }}
          </UButton>
        </form>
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
            {{ t('book.line', { line: issue.line }) }}: {{ issue.message }}
          </li>
        </ul>
      </section>
    </template>
  </UContainer>
</template>
