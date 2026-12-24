<script setup lang="ts">
import type { Shield } from '~~/server/interview/shield'

// The shield that fills: an open field is an outline, a draft is hatched as heraldry hatches a tincture without colour,
// an approved field is enamelled. It is no version of the logo: it has eleven fields and no chevron (brand.md D34).
const props = defineProps<{ shield: Shield, interactive?: boolean, selected?: string | null, opening?: boolean, quiet?: boolean }>()
const emit = defineEmits<{ select: [section: string] }>()
const { t } = useI18n()
const uid = useId()

type Role = 'text' | 'primary' | 'secondary' | 'highlight'
interface Field { section: string, role: Role, box: [number, number, number, number], path?: string }
const OUTLINE = 'M20 16 H280 V165 C280 255 215 305 150 332 C85 305 20 255 20 165 Z'
const PARTITION = 'M20 88 H280 M107 16 V88 M193 16 V88 M20 162 H280 M150 88 V234 M20 234 H280 M107 234 V332 M193 234 V332'
const CORE = 'M110 114 H190 V162 C190 187 171 202 150 212 C129 202 110 187 110 162 Z'
const FIELDS: Field[] = [
  { section: 'Purpose', role: 'primary', box: [20, 16, 87, 72] },
  { section: 'Audience', role: 'secondary', box: [107, 16, 86, 72] },
  { section: 'Positioning', role: 'primary', box: [193, 16, 87, 72] },
  { section: 'Personality and tone', role: 'text', box: [20, 88, 130, 74] },
  { section: 'Rules', role: 'highlight', box: [150, 88, 130, 74] },
  { section: 'Naming', role: 'highlight', box: [20, 162, 130, 72] },
  { section: 'Logo', role: 'text', box: [150, 162, 130, 72] },
  { section: 'Colour', role: 'primary', box: [20, 234, 87, 98] },
  { section: 'Type', role: 'secondary', box: [107, 234, 86, 98] },
  { section: 'Imagery', role: 'primary', box: [193, 234, 87, 98] },
  { section: 'Core message', role: 'primary', box: [110, 114, 80, 98], path: CORE }
]
const pathOf = (f: Field) => f.path ?? `M${f.box[0]} ${f.box[1]} h${f.box[2]} v${f.box[3]} h${-f.box[2]} Z`

// Horizontal, vertical, crossed or dotted: the marks of a draft.
type Mark = { d: string } | { x: number, y: number }
function marksOf({ role, box: [x, y, w, h] }: Field): Mark[] {
  const marks: Mark[] = []
  if (role === 'secondary') for (let j = y + 6, row = 0; j < y + h; j += 9, row++) for (let i = x + 5 + (row % 2) * 4.5; i < x + w; i += 9) marks.push({ x: i, y: j })
  if (role === 'primary' || role === 'text') for (let j = y + 6; j < y + h; j += 7) marks.push({ d: `M${x} ${j} h${w}` })
  if (role === 'highlight' || role === 'text') for (let i = x + 6; i < x + w; i += 7) marks.push({ d: `M${i} ${y + h} v${-h}` })
  return marks
}
// The enamel: a full field with a waving top, that rises from below.
const enamelOf = ({ box: [x, y, w, h] }: Field) => {
  const s = (w + 40) / 4
  return `M${x - 20} ${y - 4} q${s / 2} -8 ${s} 0 t${s} 0 t${s} 0 t${s} 0 V${y + h + 6} H${x - 20} Z`
}

const DRAWN = FIELDS.map(f => ({ ...f, path: pathOf(f), marks: marksOf(f), enamel: enamelOf(f) }))
const stateOf = (section: string) => props.shield.fields.find(f => f.section === section) ?? { section, status: 'empty' as const, share: 1 }
// The marks of a half-answered section lie spread over the field: a lighter field, not half a field.
const drawn = (section: string, index: number) => {
  const { status, share } = stateOf(section)
  return status !== 'empty' && ((index * 7) % 10) / 10 < share
}
// A brand may have fewer than five roles: a role it lacks takes its first colour that is not the background.
const colour = (role: Role) => {
  const p = props.shield.palette
  if (!p) return 'var(--brand-text)'
  return p[role] ?? Object.entries(p).find(([key]) => key !== 'background')?.[1] ?? 'var(--brand-text)'
}
const approved = computed(() => props.shield.fields.filter(f => f.status === 'approved').length)
const label = (section: string) => `${t(`sections.${sectionKey(section)}`)}: ${t(`shield.state.${stateOf(section).status}`)}`

// The first drawing is still. After that, what changes moves, and a field that was just finished lights up once.
const still = ref(true)
const lit = ref<string[]>([])
onMounted(() => setTimeout(() => {
  still.value = false
}, 60))
watch(() => Object.fromEntries(props.shield.fields.map(f => [f.section, f.status])), (now, before) => {
  // `quiet`: the shield shows another brand, nothing was finished.
  lit.value = props.quiet ? [] : Object.keys(now).filter(s => now[s] === 'approved' && before[s] && before[s] !== 'approved')
})
const choose = (section: string) => props.interactive && emit('select', section)
</script>

<template>
  <svg
    viewBox="14 10 272 328"
    :role="interactive ? 'group' : 'img'"
    :aria-label="t('shield.label', { count: approved })"
    :data-still="still || undefined"
    :data-opening="opening || undefined"
    data-testid="shield"
  >
    <defs>
      <clipPath :id="`${uid}-o`"><path :d="OUTLINE" /></clipPath>
      <clipPath
        v-for="(f, i) in DRAWN"
        :id="`${uid}-${i}`"
        :key="f.section"
      ><path :d="f.path" /></clipPath>
    </defs>
    <g :clip-path="`url(#${uid}-o)`">
      <template
        v-for="(f, i) in DRAWN"
        :key="f.section"
      >
        <!-- The lines between the fields go under the shield in the middle, which comes last. -->
        <template v-if="f.section === 'Core message'">
          <path
            data-part="cut"
            :d="PARTITION"
          />
          <path
            data-part="hair"
            pathLength="1"
            :d="PARTITION"
          />
          <path
            :d="CORE"
            fill="var(--brand-background)"
            stroke="var(--brand-background)"
            stroke-width="12"
          />
        </template>
        <g
          data-part="field"
          :data-section="f.section"
          :data-status="stateOf(f.section).status"
          :clip-path="`url(#${uid}-${i})`"
        >
          <!-- Only the field itself is the button: the hidden enamel below it must not widen what is clicked or read. -->
          <path
            data-part="ground"
            :d="f.path"
            :role="interactive ? 'button' : undefined"
            :tabindex="interactive ? 0 : undefined"
            :aria-label="interactive ? label(f.section) : undefined"
            :aria-pressed="interactive ? selected === f.section : undefined"
            @click="choose(f.section)"
            @keydown.enter.prevent="choose(f.section)"
            @keydown.space.prevent="choose(f.section)"
          >
            <title v-if="interactive">{{ label(f.section) }}</title>
          </path>
          <g data-part="paint">
            <template
              v-for="(mark, m) in f.marks"
              :key="m"
            >
              <path
                v-if="'d' in mark"
                data-part="line"
                pathLength="1"
                :d="mark.d"
                :data-on="drawn(f.section, m) || undefined"
                :style="{ stroke: colour(f.role), transitionDelay: `${Math.min(m * 6, 300)}ms` }"
              />
              <circle
                v-else
                data-part="dot"
                r="1.7"
                :cx="mark.x"
                :cy="mark.y"
                :data-on="drawn(f.section, m) || undefined"
                :style="{ fill: colour(f.role), transitionDelay: `${Math.min(m * 6, 300)}ms` }"
              />
            </template>
            <path
              data-part="enamel"
              :d="f.enamel"
              :style="{ fill: colour(f.role), transform: stateOf(f.section).status === 'approved' ? 'none' : `translate(12px, ${f.box[3] + 18}px)`, transitionDelay: `0ms, ${i * 45}ms`, animationDelay: `${900 + i * 110}ms` }"
            />
            <path
              data-part="edge"
              :d="f.path"
              :data-lit="lit.includes(f.section) || selected === f.section ? (lit.includes(f.section) ? 'once' : 'on') : undefined"
            />
          </g>
        </g>
      </template>
      <path
        data-part="hair"
        pathLength="1"
        :d="CORE"
        stroke-width="2"
      />
    </g>
    <path
      data-part="cut"
      :d="OUTLINE"
      style="stroke-width: 10"
    />
    <path
      data-part="rim"
      pathLength="1"
      :d="OUTLINE"
    />
  </svg>
</template>

<style scoped>
[data-part="paint"] { pointer-events: none; }
[data-part="cut"], [data-part="hair"], [data-part="rim"], [data-part="edge"] { fill: none; pointer-events: none; }
[data-part="cut"] { stroke: var(--brand-background); stroke-width: 6; }
[data-part="hair"] { stroke: var(--brand-text); stroke-width: 1.5; }
[data-part="rim"] { stroke: var(--brand-text); stroke-width: 4; }
[data-part="ground"] { fill: var(--brand-background); transition: fill 0.2s; }
[data-part="ground"][role="button"] { cursor: pointer; outline: none; }
[data-part="ground"][role="button"]:hover { fill: color-mix(in srgb, var(--brand-background) 86%, var(--brand-text)); }
[data-part="line"] { fill: none; stroke-width: 1.6; stroke-dasharray: 1; stroke-dashoffset: 1; transition: stroke-dashoffset 0.6s cubic-bezier(0.3, 0.7, 0.2, 1); }
[data-part="line"][data-on] { stroke-dashoffset: 0; }
[data-part="dot"] { opacity: 0; transition: opacity 0.35s; }
[data-part="dot"][data-on] { opacity: 1; }
[data-part="enamel"] { transition: transform 0.75s cubic-bezier(0.3, 0.7, 0.2, 1), fill 0.5s; }
[data-part="edge"] { stroke: var(--brand-secondary); stroke-width: 8; opacity: 0; }
[data-part="edge"][data-lit="on"], [data-part="ground"]:focus-visible + [data-part="paint"] [data-part="edge"] { opacity: 1; }
[data-part="edge"][data-lit="once"] { animation: light 0.8s 0.6s ease-out; }
@keyframes light { 30% { opacity: 1; } }
/* The opening of the marketing page, once and under three seconds: the outline, the fields, then the enamel. */
[data-opening] [data-part="rim"] { stroke-dasharray: 1; animation: draw 1.1s cubic-bezier(0.3, 0.7, 0.2, 1) backwards; }
[data-opening] [data-part="hair"] { stroke-dasharray: 1; animation: draw 0.7s 0.6s cubic-bezier(0.3, 0.7, 0.2, 1) backwards; }
[data-opening] [data-status="approved"] [data-part="enamel"] { animation: rise 0.75s cubic-bezier(0.3, 0.7, 0.2, 1) backwards; }
@keyframes draw { from { stroke-dashoffset: 1; } }
@keyframes rise { from { transform: translate(12px, 120px); } }
[data-still] * { transition: none !important; }
@media (prefers-reduced-motion: reduce) {
  svg * { transition: none !important; animation: none !important; }
}
</style>
