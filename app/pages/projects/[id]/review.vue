<script setup lang="ts">
definePageMeta({ layout: 'workshop' })
const { t } = useI18n()
const id = String(useRoute().params.id)

type Severity = 'blocker' | 'major' | 'minor' | 'polish'
interface Finding { decisions: number[], section: string, draft: boolean, severity: Severity, how: string, problem: string, evidence: string, fix: string }
interface Report {
  title: string
  date: string
  bookStatus: string
  bookVersion: number
  piece: { kind: string, name: string, chars: number }
  modelUsed: boolean
  findings: Finding[]
  decisions: { n: number, section: string, draft: boolean, verdict: string, reasons: string[] }[]
  coverage: { section: string, decisions: number, findings: number, passed: number, notTested: number, reasons: string[] }[]
  beyond: { n: number, text: string }[]
  notes: string[]
}
interface Listed { ref: string, title: string, date: string, findings: number, blockers: number, modelUsed: boolean }

const MAX = 200_000
const canEdit = ref(false)
const reviews = ref<Listed[]>([])
const missing = ref(false)
const loaded = ref(false)
const error = ref('')
const busy = ref(false)
const report = ref<Report | null>(null)
const title = ref('')
const text = ref('')
const fileName = ref('')
const kind = ref<'text' | 'html' | 'svg' | 'css'>('text')
const asLogo = ref(false)

async function load() {
  try {
    const list = await api<{ canEdit: boolean, reviews: Listed[] }>(`/api/projects/${id}/review`)
    canEdit.value = list.canEdit
    reviews.value = list.reviews
    loaded.value = true
  } catch {
    missing.value = true
  }
}
onMounted(load)

const kindOf = (name: string) => (/\.html?$/i.test(name) ? 'html' : /\.svg$/i.test(name) ? 'svg' : /\.css$/i.test(name) ? 'css' : 'text')

// A new key gives an empty button.
const chooser = ref(0)
const fileError = ref('')
async function pick(event: Event) {
  fileError.value = ''
  const input = event.target as HTMLInputElement
  const chosen = input.files?.[0]
  if (!chosen) return
  if (chosen.size > MAX) {
    fileError.value = t('review.tooBig')
    chooser.value++
    return
  }
  text.value = await chosen.text()
  fileName.value = chosen.name
  kind.value = kindOf(chosen.name)
  if (!title.value) title.value = chosen.name.replace(/\.[^.]+$/, '')
}
function typed() {
  if (fileName.value) chooser.value++
  fileName.value = ''
  kind.value = 'text'
  asLogo.value = false
}

async function run() {
  error.value = ''
  busy.value = true
  try {
    const result = await api<{ ref: string, report: Report }>(`/api/projects/${id}/review/run`, { method: 'POST', body: { title: title.value, kind: kind.value, name: fileName.value, text: text.value, asLogo: asLogo.value && kind.value === 'svg' } })
    report.value = result.report
    await load()
  } catch (e) {
    error.value = (e as Error).message
  } finally {
    busy.value = false
  }
}
async function open(ref: string) {
  error.value = ''
  try {
    report.value = await api<Report>(`/api/projects/${id}/review/${ref}`)
  } catch (e) {
    error.value = (e as Error).message
  }
}
async function remove(ref: string) {
  await api(`/api/projects/${id}/review/${ref}`, { method: 'DELETE' })
  report.value = null
  await load()
}
const dn = (list: number[]) => list.map(n => `D${n}`).join(', ')
const counts = computed(() => (['blocker', 'major', 'minor', 'polish'] as Severity[]).map(s => ({ s, n: report.value?.findings.filter(f => f.severity === s).length ?? 0 })).filter(x => x.n))
const tested = computed(() => report.value?.decisions.filter(d => d.verdict !== 'not-testable').length ?? 0)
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
    <template v-else-if="loaded">
      <h1 class="font-serif text-h2">
        {{ t('review.title') }}
      </h1>
      <p class="mt-2 max-w-[66ch]">
        {{ t('review.intro') }}
      </p>
      <UAlert
        v-if="error"
        class="mt-4"
        role="alert"
        color="error"
        :title="error"
        data-testid="review-error"
      />

      <form
        v-if="canEdit"
        class="mt-6 grid max-w-[66ch] gap-4"
        @submit.prevent="run"
      >
        <label class="grid gap-1 text-sm">
          <span class="font-medium">{{ t('review.name') }}</span>
          <input
            v-model="title"
            maxlength="80"
            class="border border-default bg-default p-2"
            data-testid="review-title"
          >
        </label>
        <label class="grid gap-1 text-sm">
          <span class="font-medium">{{ t('review.text') }}</span>
          <textarea
            v-model="text"
            rows="8"
            class="border border-default bg-default p-2"
            data-testid="review-text"
            @input="typed"
          />
        </label>
        <div class="grid gap-1 text-sm">
          <span
            class="font-medium"
            aria-hidden="true"
          >{{ t('review.file') }}</span>
          <FileButton
            :key="chooser"
            :label="t('review.file')"
            accept=".html,.htm,.svg,.css,.txt,.md,text/*,image/svg+xml"
            data-testid="review-file"
            named
            @change="pick"
          />
          <span class="text-muted">{{ t('review.fileHelp') }}</span>
          <UAlert
            v-if="fileError"
            role="alert"
            color="error"
            :title="fileError"
          />
        </div>
        <label
          v-if="kind === 'svg'"
          class="flex items-center gap-2 text-sm"
        >
          <input
            v-model="asLogo"
            type="checkbox"
            data-testid="review-as-logo"
          >
          {{ t('review.asLogo') }}
        </label>
        <div>
          <UButton
            type="submit"
            icon="i-heroicons-magnifying-glass"
            :loading="busy"
            :disabled="busy || !text.trim()"
            data-testid="review-run"
          >
            {{ t('review.run') }}
          </UButton>
          <span
            v-if="busy"
            class="ml-3 text-sm"
            role="status"
          >{{ t('review.running') }}</span>
        </div>
      </form>

      <section
        v-if="report"
        class="mt-10 border-t border-default pt-6"
        data-testid="review-result"
      >
        <h2 class="font-serif text-h3">
          {{ report.title }}
        </h2>
        <p
          class="mt-1 text-sm text-muted"
          data-testid="review-summary"
        >
          {{ t('review.summary', { counts: counts.map(c => `${c.n} ${t(`review.severity.${c.s}`)}`).join(', ') || '0', tested, total: report.decisions.length }) }}
        </p>
        <p
          v-for="note in report.notes"
          :key="note"
          class="mt-1 text-sm"
          data-testid="review-note"
        >
          {{ typeset(note) }}
        </p>

        <h3 class="mt-6 font-medium">
          {{ t('review.findings') }}
        </h3>
        <p
          v-if="!report.findings.length"
          class="mt-2"
          data-testid="review-none"
        >
          {{ t('review.none') }}
        </p>
        <ul class="mt-2 divide-y divide-default border-y border-default">
          <li
            v-for="(finding, i) in report.findings"
            :key="i"
            class="py-3"
            data-testid="review-finding"
            :data-severity="finding.severity"
          >
            <p class="font-medium">
              <span class="uppercase tracking-wide">{{ t(`review.severity.${finding.severity}`) }}</span>
              · {{ dn(finding.decisions) }}
              <span v-if="finding.draft">({{ t('review.draftDecision') }})</span>
              — {{ typeset(finding.problem) }}
            </p>
            <p
              v-if="finding.evidence"
              class="mt-1 text-sm"
            >
              <span class="text-muted">{{ t('review.evidence') }}{{ t('colon') }}</span> {{ finding.evidence }}
            </p>
            <p
              v-if="finding.fix"
              class="mt-1 text-sm"
            >
              <span class="text-muted">{{ t('review.fix') }}{{ t('colon') }}</span> {{ typeset(finding.fix) }}
            </p>
          </li>
        </ul>

        <h3 class="mt-6 font-medium">
          {{ t('review.coverage') }}
        </h3>
        <ul
          class="mt-2 text-sm"
          data-testid="review-coverage"
        >
          <li
            v-for="row in report.coverage"
            :key="row.section"
            class="py-1"
          >
            {{ t('review.sectionLine', { section: row.section, found: row.findings, passed: row.passed, notTested: row.notTested }) }}
            <span
              v-if="row.reasons.length"
              class="text-muted"
            >({{ typeset(row.reasons.join('; ')) }})</span>
          </li>
        </ul>

        <template v-if="report.beyond.length">
          <h3 class="mt-6 font-medium">
            {{ t('review.beyond') }}
          </h3>
          <ul class="mt-2 list-disc pl-5 text-sm">
            <li
              v-for="b in report.beyond"
              :key="b.n + b.text"
            >
              D{{ b.n }}{{ t('colon') }} <BrandText :text="b.text" />
            </li>
          </ul>
        </template>
      </section>

      <section
        v-if="reviews.length"
        class="mt-10 border-t border-default pt-6"
      >
        <h2 class="font-serif text-h3">
          {{ t('review.kept') }}
        </h2>
        <ul class="mt-2 divide-y divide-default border-y border-default">
          <li
            v-for="r in reviews"
            :key="r.ref"
            class="flex flex-wrap items-center justify-between gap-3 py-2 text-sm"
            data-testid="review-kept"
          >
            <span>{{ r.date }} · {{ r.title }} · {{ t('review.counts', { findings: r.findings, blockers: r.blockers }) }}</span>
            <span class="flex gap-3">
              <button
                type="button"
                class="text-primary underline underline-offset-4"
                :data-testid="`review-open-${r.ref}`"
                @click="open(r.ref)"
              >{{ t('review.open') }}</button>
              <a
                class="text-primary underline underline-offset-4"
                :href="`/api/projects/${id}/review/${r.ref}?format=md`"
                :download="`${r.ref}.md`"
              >{{ t('export.download') }}</a>
              <button
                v-if="canEdit"
                type="button"
                class="text-primary underline underline-offset-4"
                :data-testid="`review-remove-${r.ref}`"
                @click="remove(r.ref)"
              >{{ t('review.remove') }}</button>
            </span>
          </li>
        </ul>
      </section>
    </template>
  </UContainer>
</template>
