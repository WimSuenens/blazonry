<script setup lang="ts">
definePageMeta({ layout: 'workshop' })
const { t } = useI18n()
const id = String(useRoute().params.id)

type Severity = 'blocker' | 'major' | 'minor' | 'polish'
interface Swatch { hex: string, uses: number, nearest: { hex: string, name: string } }
interface Finding { decisions: number[], section: string, draft: boolean, severity: Severity, how: string, problem: string, evidence: string, fix: string, swatches?: Swatch[] }
interface Report {
  title: string
  date: string
  bookStatus: string
  bookVersion: number
  piece: { kind: string, name: string, chars: number }
  page?: { cut: boolean }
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
const how = ref<'text' | 'file' | 'page'>('text')
const text = ref('')
const address = ref('')
const addressField = ref<HTMLInputElement | null>(null)
// The address of a report had a part that is not kept: the person adds it.
const cut = ref(false)
const file = ref<{ name: string, text: string, kind: 'text' | 'html' | 'svg' | 'css' } | null>(null)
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
  file.value = null
  asLogo.value = false
  if (!chosen) return
  if (chosen.size > MAX) {
    fileError.value = t('review.tooBig')
    chooser.value++
    return
  }
  file.value = { name: chosen.name, text: await chosen.text(), kind: kindOf(chosen.name) }
}
const ready = computed(() => ({ text: text.value, file: file.value?.text ?? '', page: address.value })[how.value].trim() !== '')

const piece = () => {
  if (how.value === 'page') return { kind: 'page', title: title.value, address: address.value }
  if (how.value === 'text') return { kind: 'text', title: title.value, text: text.value }
  const { name, text: inside, kind } = file.value!
  return { kind, title: title.value || name.replace(/\.[^.]+$/, ''), name, text: inside, asLogo: asLogo.value && kind === 'svg' }
}
async function run() {
  error.value = ''
  busy.value = true
  cut.value = false
  report.value = null
  try {
    const result = await api<{ ref: string, report: Report }>(`/api/projects/${id}/review/run`, { method: 'POST', body: piece() })
    report.value = result.report
    await load()
  } catch (e) {
    error.value = (e as Error).message
  } finally {
    busy.value = false
  }
}
// The same page once more. Part of its address may be missing; then the person completes it first.
async function again(old: Report) {
  how.value = 'page'
  title.value = old.title
  address.value = old.piece.name
  if (!old.page?.cut) return run()
  cut.value = true
  await nextTick()
  addressField.value?.focus()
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
        <fieldset class="flex flex-wrap gap-x-5 gap-y-1 text-sm">
          <legend class="mb-1 font-medium">
            {{ t('review.how') }}
          </legend>
          <label
            v-for="option in (['text', 'file', 'page'] as const)"
            :key="option"
            class="flex items-center gap-2"
          >
            <input
              v-model="how"
              type="radio"
              name="how"
              :value="option"
              class="size-4 accent-primary"
              :data-testid="`review-how-${option}`"
            >
            {{ t(`review.hows.${option}`) }}
          </label>
        </fieldset>
        <label
          v-if="how === 'text'"
          class="grid gap-1 text-sm"
        >
          <span class="font-medium">{{ t('review.text') }}</span>
          <textarea
            v-model="text"
            rows="8"
            class="border border-default bg-default p-2"
            data-testid="review-text"
          />
        </label>
        <div
          v-else-if="how === 'file'"
          class="grid gap-1 text-sm"
        >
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
        <div
          v-else
          class="grid gap-1 text-sm"
        >
          <label
            for="review-address"
            class="font-medium"
          >{{ t('review.address') }}</label>
          <input
            id="review-address"
            ref="addressField"
            v-model="address"
            inputmode="url"
            autocomplete="url"
            spellcheck="false"
            maxlength="2000"
            placeholder="https://"
            class="border border-default bg-default p-2"
            aria-describedby="review-address-help"
            data-testid="review-address"
          >
          <span
            id="review-address-help"
            class="text-muted"
          >{{ t('review.addressHelp') }}</span>
          <span
            v-if="cut"
            class="font-medium"
            role="status"
            data-testid="review-cut"
          >{{ t('review.cut') }}</span>
        </div>
        <label
          v-if="how === 'file' && file?.kind === 'svg'"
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
            :disabled="busy || !ready"
            data-testid="review-run"
          >
            {{ how === 'page' ? t('review.runPage') : t('review.run') }}
          </UButton>
        </div>
      </form>
      <StillLoading
        v-if="busy"
        class="mt-6"
        :text="how === 'page' ? t('review.runningPage') : t('review.runningPiece')"
      />

      <section
        v-if="report"
        class="mt-10 border-t border-default pt-6"
        data-testid="review-result"
      >
        <h2 class="font-serif text-h3">
          {{ report.title }}
        </h2>
        <p
          v-if="report.page"
          class="mt-1 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm"
          data-testid="review-page"
        >
          <a
            :href="report.piece.name"
            target="_blank"
            rel="noopener noreferrer"
            class="text-primary underline underline-offset-4 wrap-anywhere"
          >{{ report.piece.name }}</a>
          <span class="text-muted">{{ report.date }}</span>
          <UButton
            v-if="canEdit"
            size="xs"
            color="neutral"
            variant="outline"
            icon="i-heroicons-arrow-path"
            :disabled="busy"
            data-testid="review-again-page"
            @click="again(report)"
          >
            {{ t('review.again') }}
          </UButton>
        </p>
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
            <ul
              v-if="finding.swatches?.length"
              class="mt-3 grid gap-3 text-sm sm:grid-cols-2"
              :aria-label="t('review.offPalette')"
            >
              <li
                v-for="swatch in finding.swatches"
                :key="swatch.hex"
                class="flex items-center gap-2"
                data-testid="review-swatch"
              >
                <span
                  class="size-8 shrink-0 rounded-sm border border-accented"
                  :style="{ backgroundColor: swatch.hex }"
                  :title="swatch.hex"
                  role="img"
                  :aria-label="swatch.hex"
                />
                <UIcon
                  name="i-heroicons-arrow-right"
                  class="size-4 shrink-0 text-muted"
                  aria-hidden="true"
                />
                <span
                  class="size-8 shrink-0 rounded-sm border border-accented"
                  :style="{ backgroundColor: swatch.nearest.hex }"
                  :title="swatch.nearest.hex"
                  aria-hidden="true"
                />
                <span class="leading-tight">
                  {{ t('review.nearest', { name: swatch.nearest.name }) }}
                  <span class="block text-muted">{{ t('review.uses', { count: swatch.uses }) }}</span>
                </span>
              </li>
            </ul>
            <p
              v-else-if="finding.evidence"
              class="mt-1 text-sm"
            >
              <span class="text-muted">{{ t('review.evidence') }}{{ t('colon') }}</span> {{ finding.evidence }}
            </p>
            <p
              v-if="finding.fix"
              :class="finding.swatches?.length ? 'mt-3' : 'mt-1'"
              class="text-sm"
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
            {{ t('review.sectionLine', { section: t(`sections.${sectionKey(row.section)}`), found: row.findings, passed: row.passed, notTested: row.notTested }) }}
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
