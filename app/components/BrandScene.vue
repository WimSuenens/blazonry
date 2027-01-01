<script setup lang="ts">
import '~/assets/css/example-fonts.css'
import type { VNode } from 'vue'

// The first encounter of a customer with the brand, next to the interview. It starts hatched and grows with every
// decision; under it stands which decision changed what.
export interface Variant { label: string, direction?: Direction, colours?: Scene['colours'], fonts?: Scene['fonts'] }
const props = defineProps<{
  projectId: string
  scene: Scene
  // What is on the table and not written yet.
  pending: Pending[]
  pendingColours: Scene['colours']
  pendingFonts: Scene['fonts']
  // The decisions and lines that contradict each other.
  conflict: string[]
  // The variants of a question you have to see, next to each other, and the one that is chosen.
  variants: Variant[]
  chosen: number | null
  // The interview is over: the owner can look back.
  finished: boolean
  owner: boolean
}>()
const emit = defineEmits<{ pick: [number], direction: [] }>()
const { t } = useI18n()
const localePath = useLocalePath()

// Back in time, one decision at a time.
const steps = computed(() => stepsOf(props.scene))
const at = ref<number | null>(null)
const step = computed({ get: () => at.value ?? steps.value.length, set: v => at.value = Number(v) >= steps.value.length ? null : Number(v) })
const playing = ref<ReturnType<typeof setInterval> | null>(null)
const stop = () => {
  if (playing.value) clearInterval(playing.value)
  playing.value = null
}
function play() {
  if (playing.value) return stop()
  step.value = 0
  playing.value = setInterval(() => {
    step.value++
    if (at.value === null) stop()
  }, 900)
}
onBeforeUnmount(stop)

const sheet = computed<Sheet>(() => (at.value !== null ? rewound(props.scene, at.value) : withPending(props.scene, props.pending, props.pendingColours, props.pendingFonts)))
const conflict = computed(() => (at.value === null ? clashing(sheet.value, props.conflict, props.pending) : []))
const guessed = computed(() => placeOf(sheet.value.parts.meet?.text))
const picked = ref<Place | null>(null)
const place = computed(() => picked.value ?? guessed.value)

const compared = computed(() => (at.value === null ? props.variants : []).map(v => ({
  ...v, sheet: { ...sheet.value, direction: v.direction ?? sheet.value.direction, colours: v.colours?.length ? v.colours : sheet.value.colours, fonts: v.fonts?.length ? v.fonts : sheet.value.fonts }
})))
const sets = computed(() => (compared.value.length ? compared.value.map(v => v.sheet.fonts) : [sheet.value.fonts]))
const { ready, stack, missing } = useBrandFonts(() => props.projectId, () => sets.value)
// The drawing says so when it stands in other letters than the ones that are named.
const without = computed(() => [...new Set(sets.value.flatMap(missing))])
const decided = computed(() => props.scene.fonts.some(f => without.value.includes(f.family)))

// Letters are measured to fit, so the drawing is made again when a font arrives.
const fonts = ref(0)
onMounted(() => {
  for (const type of Object.values(DIRECTION_TYPE)) {
    Promise.all([document.fonts.load(`${type.weight} 20px ${type.heading}`), document.fonts.load(`400 20px ${type.body}`)]).then(() => fonts.value++).catch(() => {})
  }
})
const logo = computed(() => (sheet.value.logo ? `/api/projects/${props.projectId}/logo/logo/primary?v=${props.scene.last}` : null))
const penFor = (s: Sheet, tags: boolean): Pen => {
  const type = s.direction ? DIRECTION_TYPE[s.direction] : { heading: 'Inter, sans-serif', weight: 600, body: 'Inter, sans-serif' }
  const own = s.fonts.length ? { heading: stack(s.fonts, 'heading')!, weight: 600, body: stack(s.fonts, 'body')! } : type
  return { ...own, logo: logo.value, conflict: conflict.value, tags, say: key => t(`scene.say.${key}`), open: part => selected.value = selected.value === part ? null : part }
}
const Surface = (p: { place: Place, sheet: Sheet, tags: boolean, count: number }): VNode[] => surface(p.place, p.sheet, penFor(p.sheet, p.tags))
Surface.props = { place: String, sheet: Object, tags: Boolean, count: Number }
const Paper = (p: { kind: Slip, sheet: Sheet, count: number }): VNode[] => slip(p.kind, p.sheet, penFor(p.sheet, false))
Paper.props = { kind: String, sheet: Object, count: Number }
const count = computed(() => fonts.value + ready.value)
const SLIPS: Slip[] = ['message', 'card', 'bill']

const dressed = computed(() => sheet.value.colours.length > 0 && !!sheet.value.parts.colour)
const others = computed(() => PLACES.filter(p => p !== place.value))

// Which decision did it. The first time the page opens nothing changed yet.
const latest = ref<{ part: Part, n: number }[]>([])
const turned = ref(false)
watch(() => props.scene, (now, before) => {
  const found = changed(before, now)
  if (found.length || before.direction !== now.direction) {
    latest.value = found
    turned.value = before.direction !== now.direction
  }
  if (now !== before) at.value = null
})
const naming = (part: Part) => t(`scene.parts.${part}`)
const cause = computed(() => {
  if (at.value !== null) {
    const n = steps.value[at.value - 1]
    const part = (Object.keys(props.scene.parts) as Part[]).find(p => props.scene.parts[p]!.n === n)
    return part ? t('scene.changed', { list: `${naming(part)} (D${n})` }) : t('scene.empty')
  }
  const list = [...(turned.value ? [t('scene.direction.what')] : []), ...latest.value.map(l => `${naming(l.part)} (D${l.n})`)]
  return list.length ? t('scene.changed', { list: list.join(', ') }) : ''
})
const DRAWN: Part[] = ['name', 'line', 'purpose', 'proof', 'values']
const legend = computed(() => {
  if (conflict.value.length) return t('scene.legend.conflict')
  const has = (status: string) => DRAWN.some(p => sheet.value.parts[p]?.status === status && !sheet.value.parts[p]!.merged)
  if (has('review')) return t('scene.legend.review')
  if (has('draft')) return t('scene.legend.draft')
  return DRAWN.some(p => !sheet.value.parts[p]) ? t('scene.legend.open') : ''
})

const selected = ref<Part | null>(null)
const shown = computed(() => (selected.value && sheet.value.parts[selected.value]) || null)
const listed = computed(() => (Object.entries(props.scene.parts) as [Part, NonNullable<Scene['parts'][Part]>][]).filter(([, p]) => !p.merged).sort((a, b) => a[1].n - b[1].n))
</script>

<template>
  <figure
    data-testid="scene"
    :data-place="place"
    :data-direction="sheet.direction ?? undefined"
    :data-dressed="dressed || undefined"
    :aria-label="t('scene.title')"
  >
    <svg
      data-scene="patterns"
      aria-hidden="true"
    >
      <defs>
        <pattern
          id="scene-hatch"
          width="8"
          height="8"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        ><path
          d="M0 0 V8"
          stroke="#1a1b22"
          stroke-opacity=".32"
          stroke-width="1.4"
        /></pattern>
      </defs>
    </svg>
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h2 class="font-serif text-h3">
        {{ t('scene.title') }}
      </h2>
      <fieldset
        v-if="!compared.length"
        class="flex gap-1 text-sm"
      >
        <legend class="sr-only">
          {{ t('scene.place') }}
        </legend>
        <label
          v-for="p in PLACES"
          :key="p"
          class="cursor-pointer rounded-sm border border-default bg-default px-2 py-1 has-checked:border-inverted has-focus-visible:outline-2"
        >
          <input
            type="radio"
            name="scene-place"
            class="sr-only"
            :value="p"
            :checked="place === p"
            @change="picked = p"
          >
          {{ t(`scene.places.${p}`) }}
        </label>
      </fieldset>
    </div>

    <div
      class="mt-3 border border-inverted p-3 sm:p-4"
      data-scene="sheet"
    >
      <div
        class="border-b pb-2 text-sm"
        :class="sheet.parts.moment ? 'border-inverted' : 'border-dashed border-accented'"
        data-testid="scene-moment"
        :data-wrong="conflict.includes('moment') || conflict.includes('who') || undefined"
      >
        <p :class="sheet.parts.moment ? 'font-medium' : 'text-muted'">
          {{ typeset(sheet.parts.moment?.text ?? t('scene.noMoment')) }}
        </p>
        <p
          v-if="sheet.parts.who && !sheet.parts.who.merged"
          class="text-muted"
        >
          {{ typeset(sheet.parts.who.text) }}
        </p>
      </div>

      <div
        v-if="compared.length"
        class="mt-3 grid grid-cols-2 gap-3"
        data-testid="scene-variants"
      >
        <button
          v-for="(v, i) in compared"
          :key="i"
          type="button"
          class="cursor-pointer text-left text-sm"
          :class="{ 'col-span-2': chosen === i, 'order-first': chosen === i }"
          :aria-pressed="chosen === i"
          data-testid="scene-variant"
          @click="emit('pick', i)"
        >
          <svg
            :viewBox="SURFACE"
            class="w-full"
            aria-hidden="true"
          ><Surface
            :place="place"
            :sheet="v.sheet"
            :tags="false"
            :count="count"
          /></svg>
          <span :class="chosen === i ? 'font-semibold' : ''">{{ v.label }}</span>
        </button>
      </div>
      <template v-else>
        <svg
          :viewBox="SURFACE"
          class="mt-3 w-full"
          aria-hidden="true"
          data-testid="scene-drawing"
        ><Surface
          :place="place"
          :sheet="sheet"
          tags
          :count="count"
        /></svg>
        <div
          v-if="dressed"
          class="mt-3 grid grid-cols-2 gap-3"
          data-testid="scene-more"
        >
          <svg
            v-for="p in others"
            :key="p"
            :viewBox="SURFACE"
            class="w-full"
            aria-hidden="true"
          ><Surface
            :place="p"
            :sheet="sheet"
            :tags="false"
            :count="count"
          /></svg>
          <div class="col-span-2 grid grid-cols-3 gap-3">
            <svg
              v-for="kind in SLIPS"
              :key="kind"
              :viewBox="SLIP"
              class="w-full"
              aria-hidden="true"
            ><Paper
              :kind="kind"
              :sheet="sheet"
              :count="count"
            /></svg>
          </div>
        </div>
        <svg
          v-else-if="sheet.parts.complaint"
          :viewBox="SLIP"
          class="mt-3 w-1/2"
          aria-hidden="true"
        ><Paper
          kind="message"
          :sheet="sheet"
          :count="count"
        /></svg>
        <p
          v-if="sheet.parts.alternatives && !dressed"
          class="mt-3 flex gap-3 border border-default bg-muted px-3 py-2 text-sm text-muted"
          :data-wrong="conflict.includes('alternatives') || undefined"
          data-testid="scene-alternatives"
        >
          <span class="font-medium">{{ t('scene.or') }}</span>
          <span>{{ typeset(sheet.parts.alternatives.text) }}</span>
        </p>
      </template>
    </div>

    <figcaption class="mt-3 space-y-1 text-sm">
      <p
        v-if="cause"
        role="status"
        class="font-medium"
        data-testid="scene-cause"
      >
        {{ cause }}
      </p>
      <p
        v-if="legend"
        class="text-muted"
        data-testid="scene-legend"
      >
        {{ legend }}
      </p>
      <p
        v-if="without.length"
        class="text-muted"
        data-testid="scene-letters"
      >
        {{ t('scene.letters', { families: without.join(', ') }) }}
        <NuxtLink
          v-if="owner && decided"
          :to="localePath(`/projects/${projectId}/fonts`)"
          class="text-primary underline underline-offset-4"
        >{{ t('scene.addFonts') }}</NuxtLink>
      </p>
    </figcaption>

    <div
      v-if="shown && !compared.length"
      class="mt-3 border-l-2 border-inverted pl-4 text-sm"
      data-testid="scene-decision"
    >
      <p class="font-medium">
        {{ shown.n ? `D${shown.n}, ` : '' }}{{ naming(selected!) }}
      </p>
      <p>{{ typeset(shown.text) }}</p>
      <NuxtLink
        :to="localePath(`/projects/${projectId}/brand`)"
        class="text-primary underline underline-offset-4"
      >{{ t('shield.openBook') }}</NuxtLink>
    </div>

    <div
      v-if="finished && steps.length > 1"
      class="mt-4 flex flex-wrap items-center gap-3 text-sm"
    >
      <UButton
        size="sm"
        color="neutral"
        variant="outline"
        :icon="playing ? 'i-heroicons-pause' : 'i-heroicons-play'"
        @click="play"
      >
        {{ playing ? t('scene.pause') : t('scene.play') }}
      </UButton>
      <label class="flex min-w-48 flex-1 items-center gap-3">
        <span>{{ t('scene.back') }}</span>
        <input
          v-model="step"
          type="range"
          min="0"
          :max="steps.length"
          class="min-w-0 flex-1 accent-(--brand-text)"
          :aria-valuetext="step ? `D${steps[step - 1]}` : t('scene.empty')"
          data-testid="scene-rewind"
          @input="stop"
        >
      </label>
    </div>

    <div class="mt-4 flex flex-wrap items-start justify-between gap-3 text-sm">
      <details
        v-if="listed.length"
        class="min-w-0 flex-1"
        data-testid="scene-list"
      >
        <summary class="cursor-pointer font-medium">
          {{ t('scene.list', { count: listed.length }) }}
        </summary>
        <ul class="mt-2">
          <li
            v-for="[part, p] in listed"
            :key="part"
            class="border-t border-default py-2 wrap-break-word"
          >
            <span class="font-medium">D{{ p.n }}, {{ naming(part) }}{{ t('colon') }}</span> <BrandText :text="p.text" />
          </li>
        </ul>
      </details>
      <UButton
        v-if="owner && scene.direction && !variants.length"
        size="sm"
        color="neutral"
        variant="outline"
        data-testid="scene-direction"
        @click="emit('direction')"
      >
        {{ t('scene.direction.change') }}
      </UButton>
    </div>
  </figure>
</template>

<style scoped>
[data-scene="patterns"] { position: absolute; width: 0; height: 0; }
[data-scene="sheet"] { background: #fff; }
[data-wrong] { outline: 2px dashed var(--brand-highlight); outline-offset: 4px; }
svg :deep([data-tag]) { cursor: pointer; }
@media (prefers-reduced-motion: no-preference) {
  svg :deep([data-slot]) { animation: settle 0.5s ease-out; }
}
@keyframes settle { from { opacity: 0; } }
</style>
