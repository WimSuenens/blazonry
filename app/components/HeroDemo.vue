<script setup lang="ts">
import type { Shield } from '~~/server/interview/shield'
import type { SpokesPick } from '~/utils/spokes'

// The top of the marketing page: the visitor decides the last three parts of an example brand and sees its files follow.
// Fixed options, in the browser only: nothing is sent and nothing is kept.
const { t } = useI18n()
const install = useInstallUrl()
const sourceUrl = useSourceUrl()

const READY = ['Purpose', 'Audience', 'Positioning', 'Personality and tone', 'Rules', 'Naming', 'Logo', 'Imagery']
const QUESTIONS = [
  { key: 'line', section: 'Core message' },
  { key: 'palette', section: 'Colour' },
  { key: 'type', section: 'Type' }
] as const

const pick = reactive<SpokesPick>({ line: null, palette: null, type: null })
const step = ref(0)
const approved = ref(false)
const sealed = ref<string[]>([])
const opening = ref(true)
const copied = ref<'yes' | 'no' | null>(null)

const question = computed(() => QUESTIONS[step.value]!)
const chosen = computed(() => pick[question.value.key])
const shield = computed<Shield>(() => ({
  fields: [
    ...READY.map(section => ({ section, status: 'approved' as const, share: 1 })),
    ...QUESTIONS.map(q => ({ section: q.section, status: sealed.value.includes(q.section) ? 'approved' as const : pick[q.key] === null ? 'empty' as const : 'draft' as const, share: 1 }))
  ],
  palette: approved.value ? SPOKES_PALETTES[pick.palette!]!.colours : null
}))
const contrast = (i: number) => shownRatio(contrastRatio(SPOKES_PALETTES[i]!.colours.text, SPOKES_PALETTES[i]!.colours.background))
const decided = computed(() => approved.value
  ? [
      t(`stage.lines.${SPOKES_LINES[pick.line!]}.a`) + ' ' + t(`stage.lines.${SPOKES_LINES[pick.line!]}.b`),
      t('stage.decided.palette', { name: t(`stage.palettes.${SPOKES_PALETTES[pick.palette!]!.key}`) }),
      t('stage.decided.type', { name: t(`stage.types.${SPOKES_TYPES[pick.type!]!.key}`) })
    ]
  : [])

const timers: ReturnType<typeof setTimeout>[] = []
const later = (ms: number, run: () => void) => timers.push(setTimeout(run, ms))
onMounted(() => later(3000, () => {
  opening.value = false
}))
onBeforeUnmount(() => timers.forEach(clearTimeout))

// The button that was pressed is gone or stands under another question: the reader goes to the new heading.
const heading = useTemplateRef<HTMLElement>('heading')
const toHeading = () => nextTick(() => heading.value?.focus({ preventScroll: true }))

function choose(i: number) {
  opening.value = false
  pick[question.value.key] = i
}
function go(by: 1 | -1) {
  step.value += by
  void toHeading()
}
function approve() {
  approved.value = true
  QUESTIONS.forEach((q, i) => later(i * 160, () => {
    if (approved.value) sealed.value = [...sealed.value, q.section]
  }))
  void toHeading()
}
function again() {
  Object.assign(pick, { line: null, palette: null, type: null })
  step.value = 0
  approved.value = false
  sealed.value = []
  copied.value = null
  void toHeading()
}
const message = computed(() => t('stage.message', { url: sourceUrl }))
async function copy() {
  try {
    await navigator.clipboard.writeText(message.value)
    copied.value = 'yes'
  } catch {
    copied.value = 'no'
  }
}
</script>

<template>
  <section
    data-part="hero"
    data-testid="hero-demo"
  >
    <div
      data-part="field"
      class="bg-azure"
    />
    <div
      data-part="intro"
      class="px-5 pt-10 text-argent lg:px-12"
    >
      <h1 class="max-w-[12ch] font-serif text-h1">
        {{ t('hero.title') }}
      </h1>
      <p class="mt-4 max-w-[42ch]">
        {{ t('hero.lead') }}
      </p>
    </div>

    <div
      data-part="show"
      class="bg-default px-5 py-8 lg:px-10"
    >
      <SpokesFiles
        data-part="files"
        :pick="pick"
        :shield="shield"
        :approved="approved"
        :opening="opening"
        :caption="approved ? t('stage.after') : t('stage.before')"
      />
    </div>

    <div
      data-part="ask"
      class="px-5 pt-6 pb-12 lg:px-12"
    >
      <div
        class="rounded-sm bg-default p-6"
        data-testid="hero-ask"
      >
        <template v-if="!approved">
          <p class="flex justify-between gap-4 text-sm text-muted">
            <span>{{ t('stage.try') }}</span>
            <span class="whitespace-nowrap">{{ t('stage.count', { n: step + 1 }) }}</span>
          </p>
          <h2
            id="hero-question"
            ref="heading"
            tabindex="-1"
            class="mt-1 font-serif text-h3 outline-none"
          >
            {{ t(`stage.questions.${question.key}`) }}
          </h2>
          <div
            role="group"
            aria-labelledby="hero-question"
            class="mt-4 grid gap-2"
          >
            <button
              v-for="i in [0, 1, 2]"
              :key="`${question.key}-${i}`"
              type="button"
              :aria-pressed="chosen === i"
              class="flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-sm border px-4 py-2 text-left leading-snug hover:border-inverted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              :class="chosen === i ? 'border-inverted ring-1 ring-inverted' : 'border-default'"
              :data-testid="`option-${i}`"
              @click="choose(i)"
            >
              <span v-if="question.key === 'line'">{{ t(`stage.lines.${SPOKES_LINES[i]}.a`) }} {{ t(`stage.lines.${SPOKES_LINES[i]}.b`) }}</span>
              <template v-else-if="question.key === 'palette'">
                <span class="flex flex-none border border-default">
                  <span
                    v-for="role in SPOKES_ROLES"
                    :key="role"
                    class="h-8 w-5"
                    :style="{ background: SPOKES_PALETTES[i]!.colours[role] }"
                  />
                </span>
                <span>
                  {{ t(`stage.palettes.${SPOKES_PALETTES[i]!.key}`) }}
                  <span class="block text-sm text-muted">{{ t('stage.contrast', { ratio: contrast(i) }) }}</span>
                </span>
              </template>
              <span v-else>
                <span
                  class="block text-xl leading-tight"
                  :style="{ fontFamily: SPOKES_TYPES[i]!.head, fontWeight: SPOKES_TYPES[i]!.weight }"
                >{{ t('stage.sample') }}</span>
                <span
                  class="block text-sm"
                  :style="{ fontFamily: SPOKES_TYPES[i]!.body }"
                >{{ t(`stage.types.${SPOKES_TYPES[i]!.key}`) }}</span>
              </span>
              <span
                v-if="i === 0"
                class="ml-auto text-sm text-muted"
              >{{ t('stage.recommended') }}</span>
            </button>
          </div>
          <div class="mt-5 flex flex-wrap gap-2">
            <UButton
              size="lg"
              :disabled="chosen === null"
              @click="step < 2 ? go(1) : approve()"
            >
              {{ step < 2 ? t('stage.next') : t('stage.approve') }}
            </UButton>
            <UButton
              v-if="step"
              size="lg"
              color="neutral"
              variant="ghost"
              @click="go(-1)"
            >
              {{ t('stage.back') }}
            </UButton>
          </div>
        </template>

        <template v-else>
          <h2
            ref="heading"
            tabindex="-1"
            class="font-serif text-h3 outline-none"
          >
            {{ t('stage.done') }}
          </h2>
          <ul
            class="mt-4 border-t border-default"
            data-testid="hero-decided"
          >
            <li
              v-for="(text, i) in decided"
              :key="i"
              class="flex gap-3 border-b border-default py-2"
            >
              <span class="font-serif font-semibold">D{{ 34 + i }}</span>
              {{ text }}
            </li>
          </ul>
          <div class="mt-5 flex flex-wrap gap-2">
            <UButton
              size="lg"
              :to="install"
            >
              {{ t('nav.install') }}
            </UButton>
            <UButton
              size="lg"
              color="neutral"
              variant="outline"
              @click="copy"
            >
              {{ t('stage.copy') }}
            </UButton>
            <UButton
              size="lg"
              color="neutral"
              variant="ghost"
              @click="again"
            >
              {{ t('stage.again') }}
            </UButton>
          </div>
          <p
            role="status"
            class="mt-3 text-sm text-muted"
            data-testid="hero-copied"
          >
            {{ copied === 'yes' ? t('stage.copied') : copied === 'no' ? t('stage.notCopied') : t('stage.own') }}
          </p>
          <p
            v-if="copied === 'no'"
            class="mt-2 border border-default p-3 text-sm select-all"
          >
            {{ message }}
          </p>
        </template>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* On a phone: the line, the files, the question. From 1024 px the files stand next to the other two. */
[data-part="hero"] { position: relative; }
[data-part="field"] { position: absolute; inset: 0; }
[data-part="intro"], [data-part="show"], [data-part="ask"] { position: relative; }
[data-part="show"] { margin-top: 1.5rem; }
[data-part="files"] { max-width: 35rem; margin-inline: auto; }
@media (min-width: 1024px) {
  [data-part="hero"] { display: grid; grid-template: "intro show" auto "ask show" 1fr / minmax(27rem, 41%) 1fr; min-height: calc(100vh - 5rem); }
  [data-part="field"] { position: static; grid-row: 1 / 3; grid-column: 1; }
  [data-part="intro"] { grid-area: intro; }
  [data-part="ask"] { grid-area: ask; }
  [data-part="show"] { grid-area: show; margin-top: 0; display: grid; align-items: center; }
  [data-part="files"] { width: min(100%, calc((100vh - 11rem) * 800 / 790)); min-width: 28rem; max-width: none; }
}
</style>
