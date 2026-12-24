<script setup lang="ts">
import '~/assets/css/example-fonts.css'
import type { Shield } from '~~/server/interview/shield'
import type { ExampleBrand, Pick } from '~/examples/brands'
import { EXAMPLES, ROLES, exampleOf, newPick } from '~/examples/brands'

// The top of the marketing page: the visitor decides the last three parts of an example brand and sees its files follow.
// Three brands, each with its own options. All of it runs in the browser: nothing is sent, and a reload forgets it.
const { t } = useI18n()
const route = useRoute()
const install = useInstallUrl()
const sourceUrl = useSourceUrl()

const READY = ['Purpose', 'Audience', 'Positioning', 'Personality and tone', 'Rules', 'Naming', 'Logo', 'Imagery']
const QUESTIONS = [
  { key: 'line', section: 'Core message' },
  { key: 'palette', section: 'Colour' },
  { key: 'type', section: 'Type' }
] as const

// The first brand differs per visit; /?brand=<slug> fixes it. The server chooses, and the browser takes that over.
const slug = useState('example-brand', () => (exampleOf(route.query.brand) ?? EXAMPLES[Math.floor(Math.random() * EXAMPLES.length)]!).slug)
// Kept outside this component, so that another language does not lose the choices.
const picks = useState<Record<string, Pick>>('example-picks', () => Object.fromEntries(EXAMPLES.map(b => [b.slug, newPick()])))
const brand = computed(() => exampleOf(slug.value)!)
const pick = computed(() => picks.value[slug.value]!)

const opening = ref(true)
const busy = ref(false)
const folding = ref(false)
const ended = ref(false)
const turn = ref(0)
const fresh = ref(false)
// While the shield of an approved brand fills: the sections that are full already.
const sealing = ref<string[] | null>(null)
const copied = ref<'yes' | 'no' | null>(null)

const question = computed(() => QUESTIONS[pick.value.step]!)
const chosen = computed(() => pick.value[question.value.key])
const left = computed(() => EXAMPLES.filter(b => !picks.value[b.slug]!.approved))
const EMPTY: Shield = { fields: [...READY, ...QUESTIONS.map(q => q.section)].map(section => ({ section, status: 'empty', share: 1 })), palette: null }
function shieldOf(b: ExampleBrand, filling: string[] | null = null): Shield {
  const p = picks.value[b.slug]!
  return {
    fields: [
      ...READY.map(section => ({ section, status: 'approved' as const, share: 1 })),
      ...QUESTIONS.map(q => ({ section: q.section, status: p.approved && (!filling || filling.includes(q.section)) ? 'approved' as const : p[q.key] === null ? 'empty' as const : 'draft' as const, share: 1 }))
    ],
    palette: p.approved ? b.palettes[p.palette!]!.colours : null
  }
}
const shield = computed(() => folding.value ? EMPTY : shieldOf(brand.value, sealing.value))
const approvedParts = (b: ExampleBrand) => shieldOf(b).fields.filter(f => f.status === 'approved').length

const words = (key: string) => t(`stage.brands.${brand.value.key}.${key}`)
const lineOf = (i: number) => `${words(`lines.l${i + 1}.a`)} ${words(`lines.l${i + 1}.b`)}`
const pair = (i: number) => t('stage.pair', { head: brand.value.types[i]!.head, body: brand.value.types[i]!.body })
const contrast = (i: number) => shownRatio(contrastRatio(brand.value.palettes[i]!.colours.text, brand.value.palettes[i]!.colours.background))
const decisions = computed(() => pick.value.approved
  ? [lineOf(pick.value.line!), t('stage.decided.palette', { name: words(`palettes.${brand.value.palettes[pick.value.palette!]!.key}`) }), t('stage.decided.type', { pair: pair(pick.value.type!) })]
  : [])

const timers = new Set<ReturnType<typeof setTimeout>>()
function later(ms: number, run: () => void) {
  const timer = setTimeout(() => {
    timers.delete(timer)
    run()
  }, still() ? 0 : ms)
  timers.add(timer)
  return timer
}
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const pause = (ms: number) => new Promise<void>(done => later(ms, done))
onMounted(() => later(3000, () => {
  opening.value = false
}))
onBeforeUnmount(() => timers.forEach(clearTimeout))
let ending: ReturnType<typeof setTimeout> | undefined

// The button that was pressed is gone or stands under another question: the reader goes to the new heading.
const panel = useTemplateRef<HTMLElement>('panel')
const toHeading = () => nextTick(() => panel.value?.querySelector('h2')?.focus({ preventScroll: true }))
// The address names the brand on screen, so that it can be shared.
const share = () => {
  const url = new URL(location.href)
  url.searchParams.set('brand', slug.value)
  history.replaceState(history.state, '', url)
}

async function show(next: ExampleBrand, focus = false) {
  if (busy.value || (next.slug === slug.value && !ended.value)) return
  clearTimeout(ending)
  opening.value = false
  fresh.value = false
  sealing.value = null
  copied.value = null
  turn.value = 0
  if (ended.value) {
    ended.value = false
    slug.value = next.slug
  } else {
    busy.value = true
    folding.value = true
    await pause(430)
    slug.value = next.slug
    await nextTick()
    // The new files must first stand folded, or they appear instead of coming out.
    void panel.value?.getBoundingClientRect()
    folding.value = false
    later(650, () => {
      busy.value = false
    })
  }
  share()
  if (focus) void toHeading()
}
function choose(i: number) {
  if (busy.value) return
  opening.value = false
  fresh.value = question.value.key === 'line'
  pick.value[question.value.key] = i
  turn.value++
  share()
}
function go(by: 1 | -1) {
  pick.value.step += by
  void toHeading()
}
function approve() {
  if (busy.value) return
  fresh.value = false
  sealing.value = []
  pick.value.approved = true
  QUESTIONS.forEach((q, i) => later(i * 160, () => {
    if (sealing.value) sealing.value = [...sealing.value, q.section]
  }))
  // After the last brand there is time to see its files. Then the three shields stand together.
  if (!left.value.length) ending = later(3200, together)
  void toHeading()
}
function together() {
  clearTimeout(ending)
  const reading = panel.value?.contains(document.activeElement)
  sealing.value = null
  ended.value = true
  if (reading) void toHeading()
}
function again() {
  clearTimeout(ending)
  picks.value[slug.value] = newPick()
  sealing.value = null
  copied.value = null
  turn.value = 0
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
      class="px-5 pt-8 text-argent lg:px-12 lg:pt-5"
    >
      <h1 class="max-w-[12ch] font-serif text-h1">
        {{ t('hero.title') }}
      </h1>
      <p class="mt-3 max-w-[42ch]">
        {{ t('hero.lead') }}
      </p>
    </div>

    <div data-part="show">
      <div
        data-part="ground"
        :data-night="(brand.night && !ended) || undefined"
        class="px-5 py-8 lg:px-10"
      >
        <ExampleStage
          v-if="!ended"
          data-part="files"
          :brand="brand"
          :pick="pick"
          :shield="shield"
          :opening="opening"
          :folding="folding"
          :quiet="busy"
          :turn="turn"
          :fresh="fresh"
        />
        <div
          v-else
          data-part="together"
          data-testid="hero-together"
        >
          <ul class="grid grid-cols-3 gap-[6%]">
            <li
              v-for="b in EXAMPLES"
              :key="b.slug"
            >
              <button
                type="button"
                class="block w-full cursor-pointer rounded-sm font-medium hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
                @click="show(b, true)"
              >
                <span
                  aria-hidden="true"
                  class="mb-2 block"
                ><BrandShield :shield="shieldOf(b)" /></span>
                {{ b.name }}
              </button>
            </li>
          </ul>
          <div
            aria-hidden="true"
            class="mx-auto mt-8 w-[38%]"
          >
            <BrandShield :shield="EMPTY" />
          </div>
          <p class="mt-4 text-center font-serif text-h3 font-semibold lg:text-h2">
            {{ t('stage.together.fourth') }}
          </p>
        </div>
      </div>
    </div>

    <div
      data-part="ask"
      class="px-5 pt-5 pb-12 lg:px-12 lg:pt-4 lg:pb-8"
    >
      <div class="rounded-sm bg-default p-5 lg:p-4">
        <div
          role="group"
          :aria-label="t('stage.choose')"
          class="grid grid-cols-3 gap-2"
        >
          <button
            v-for="b in EXAMPLES"
            :key="b.slug"
            type="button"
            :aria-pressed="!ended && b.slug === slug"
            class="flex min-w-0 cursor-pointer flex-col items-center gap-x-1.5 rounded-sm border px-1 py-2 leading-tight lg:flex-row lg:py-1.5 lg:text-left hover:border-inverted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            :class="!ended && b.slug === slug ? 'border-inverted ring-1 ring-inverted' : 'border-default'"
            :data-testid="`example-${b.slug}`"
            @click="show(b)"
          >
            <span
              data-part="mini"
              aria-hidden="true"
              class="mb-1 block w-9 flex-none lg:mb-0 lg:w-6"
            ><BrandShield
              :shield="shieldOf(b)"
              quiet
            /></span>
            <span class="min-w-0">
              <span class="block text-sm font-semibold">{{ b.name }}</span>
              <span class="block text-xs text-muted">{{ t(`stage.brands.${b.key}.sector`) }}</span>
            </span>
            <span class="sr-only">{{ t('shield.count', { count: approvedParts(b) }) }}</span>
          </button>
        </div>

        <div
          ref="panel"
          class="mt-4 lg:mt-3"
          data-testid="hero-ask"
        >
          <template v-if="!ended && !pick.approved">
            <p class="flex justify-between gap-4 text-sm text-muted">
              <span>{{ t('stage.try', { name: brand.name, what: words('what') }) }}</span>
              <span class="whitespace-nowrap">{{ t('stage.count', { n: pick.step + 1 }) }}</span>
            </p>
            <h2
              id="hero-question"
              tabindex="-1"
              class="mt-1 font-serif text-h3 outline-none"
            >
              {{ t(`stage.questions.${question.key}`) }}
            </h2>
            <div
              role="group"
              aria-labelledby="hero-question"
              class="mt-3 grid gap-2 lg:mt-2 lg:gap-1.5"
            >
              <button
                v-for="i in [0, 1, 2]"
                :key="`${slug}-${question.key}-${i}`"
                type="button"
                :aria-pressed="chosen === i"
                class="flex min-h-14 w-full lg:min-h-12 cursor-pointer items-center gap-3 rounded-sm border px-4 py-2 text-left leading-snug lg:gap-2 lg:px-3 lg:py-1.5 hover:border-inverted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                :class="chosen === i ? 'border-inverted ring-1 ring-inverted' : 'border-default'"
                :data-testid="`option-${i}`"
                @click="choose(i)"
              >
                <span v-if="question.key === 'line'">{{ lineOf(i) }}</span>
                <template v-else-if="question.key === 'palette'">
                  <span class="flex flex-none border border-default">
                    <span
                      v-for="role in ROLES"
                      :key="role"
                      class="h-8 w-5 lg:w-4"
                      :style="{ background: brand.palettes[i]!.colours[role] }"
                    />
                  </span>
                  <span>
                    {{ words(`palettes.${brand.palettes[i]!.key}`) }}
                    <span class="block text-sm text-muted">{{ t('stage.contrast', { ratio: contrast(i) }) }}</span>
                  </span>
                </template>
                <span v-else>
                  <span
                    class="block text-xl leading-tight"
                    :style="{ fontFamily: `'${brand.types[i]!.head}'`, fontWeight: brand.types[i]!.weight }"
                  >{{ words('sample') }}</span>
                  <span
                    class="block text-sm"
                    :style="{ fontFamily: `'${brand.types[i]!.body}'` }"
                  >{{ pair(i) }}</span>
                </span>
                <span
                  v-if="i === 0"
                  class="ml-auto text-sm text-muted"
                >{{ t('stage.recommended') }}</span>
              </button>
            </div>
            <div class="mt-4 flex flex-wrap gap-2 lg:mt-3">
              <UButton
                size="lg"
                :disabled="chosen === null"
                @click="pick.step < 2 ? go(1) : approve()"
              >
                {{ pick.step < 2 ? t('stage.next') : t('stage.approve') }}
              </UButton>
              <UButton
                v-if="pick.step"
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
              tabindex="-1"
              class="font-serif text-h3 outline-none"
            >
              {{ ended ? t('stage.together.title') : t('stage.done') }}
            </h2>
            <p
              v-if="ended"
              class="mt-3"
            >
              {{ t('stage.together.text') }}
            </p>
            <ul
              v-else
              class="mt-3 border-t border-default"
              data-testid="hero-decided"
            >
              <li
                v-for="(text, i) in decisions"
                :key="i"
                class="flex gap-3 border-b border-default py-2"
              >
                <span class="font-serif font-semibold">D{{ 34 + i }}</span>
                {{ text }}
              </li>
            </ul>
            <div class="mt-4 flex flex-wrap gap-2">
              <UButton
                v-if="left[0]"
                size="lg"
                @click="show(left[0], true)"
              >
                {{ t('stage.onward', { name: left[0].name }) }}
              </UButton>
              <UButton
                size="lg"
                :color="left.length ? 'neutral' : 'primary'"
                :variant="left.length ? 'outline' : 'solid'"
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
              <template v-if="!ended">
                <UButton
                  v-if="!left.length"
                  size="lg"
                  color="neutral"
                  variant="ghost"
                  @click="together"
                >
                  {{ t('stage.together.show') }}
                </UButton>
                <UButton
                  size="lg"
                  color="neutral"
                  variant="ghost"
                  @click="again"
                >
                  {{ t('stage.again') }}
                </UButton>
              </template>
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
    </div>
  </section>
</template>

<style scoped>
/* On a phone: the line, the files, the question. From 1024 px the files stand next to the other two. */
[data-part="hero"] { position: relative; }
[data-part="field"] { position: absolute; inset: 0; }
[data-part="intro"], [data-part="show"], [data-part="ask"] { position: relative; }
[data-part="show"] { margin-top: 1.5rem; --day: var(--brand-background); --night: var(--brand-text); }
[data-part="ground"] { height: 100%; background: var(--brand-background); color: var(--brand-text); transition: background 0.6s; }
/* Night: Argent and Sable change places on the stage, so every outline and the shield turn with them. */
[data-part="ground"][data-night] { --brand-background: var(--night); --brand-text: var(--day); }
[data-part="files"], [data-part="together"] { max-width: 35rem; margin-inline: auto; }
[data-part="together"] > * { animation: rise 0.7s cubic-bezier(0.3, 0.7, 0.2, 1) backwards; }
[data-part="together"] > :not(:first-child) { animation-delay: 0.4s; }
@keyframes rise { from { opacity: 0; transform: translateY(24px); } }
/* A shield of 36 px needs bolder lines. */
[data-part="mini"] :deep([data-part="hair"]) { stroke-width: 6; }
[data-part="mini"] :deep([data-part="cut"]), [data-part="mini"] :deep([data-part="rim"]) { stroke-width: 12; }
[data-part="mini"] :deep([data-part="line"]) { stroke-width: 3; }
@media (min-width: 1024px) {
  [data-part="hero"] { display: grid; grid-template: "intro show" auto "ask show" 1fr / minmax(27rem, 41%) 1fr; min-height: calc(100vh - 5rem); }
  [data-part="field"] { position: static; grid-row: 1 / 3; grid-column: 1; }
  [data-part="intro"] { grid-area: intro; }
  [data-part="ask"] { grid-area: ask; }
  [data-part="show"] { grid-area: show; margin-top: 0; }
  [data-part="files"], [data-part="together"] { width: min(100%, calc((100vh - 11rem) * 800 / 790)); min-width: 28rem; max-width: none; position: sticky; top: 1.5rem; }
}
@media (prefers-reduced-motion: reduce) {
  [data-part="ground"] { transition: none; }
  [data-part="together"] > * { animation: none; }
}
</style>
