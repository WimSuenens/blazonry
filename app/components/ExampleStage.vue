<script setup lang="ts">
import type { VNode } from 'vue'
import type { Shield } from '~~/server/interview/shield'
import type { ExampleBrand, Pick } from '~/examples/brands'
import type { Drawings, FileName, Scene } from '~/examples/draw'
import { decided } from '~/examples/brands'
import { tokens } from '~/examples/draw'
import { carryOne } from '~/examples/carry-one'
import { nightjar } from '~/examples/nightjar'
import { spokes } from '~/examples/spokes'

// The files of one example brand around its shield: one composition (brand.md D37). They follow each choice, three more
// slide out of the shield on approval, and everything folds into the shield when another brand comes.
const props = defineProps<{ brand: ExampleBrand, pick: Pick, shield: Shield, opening: boolean, folding: boolean, quiet: boolean, turn: number, fresh: boolean }>()
const { t, locale } = useI18n()
const DRAWINGS: Record<ExampleBrand['key'], Drawings> = { spokes, nightjar, carry: carryOne }

const words = (key: string) => t(`stage.brands.${props.brand.key}.${key}`)
const palette = computed(() => props.brand.palettes[props.pick.palette ?? 0]!.colours)
const scene = computed<Scene>(() => {
  const at = props.pick.line === null ? null : `lines.l${props.pick.line + 1}`
  const [a, b] = at ? [words(`${at}.a`), words(`${at}.b`)] : [t('stage.noLine.a'), t('stage.noLine.b')]
  return {
    a, b, whole: `${a} ${b}`,
    chosen: at !== null,
    count: 8 + decided(props.pick),
    approved: props.pick.approved,
    say: key => words(`files.${key}`),
    money: value => value.toLocaleString(locale.value, { minimumFractionDigits: 2 })
  }
})
const File = (p: { name: FileName }): VNode => DRAWINGS[props.brand.key][p.name](scene.value)
File.props = ['name']
const Tokens = () => tokens(palette.value)

const dress = computed(() => {
  const style: Record<string, string> = {}
  if (props.pick.palette !== null) {
    for (const [role, hex] of Object.entries(palette.value)) style[`--c-${role}`] = hex
    style['--h-text'] = palette.value.text
  }
  const type = props.pick.type === null ? null : props.brand.types[props.pick.type]!
  if (type) Object.assign(style, { '--f-head': `"${type.head}"`, '--f-body': `"${type.body}"`, '--f-weight': String(type.weight) })
  return style
})
// A file that takes a choice over is drawn again. The abacus and the night sky move by themselves.
const again = (name: FileName) => name === 'tall' || name === 'square' || (name === 'front' && props.brand.key === 'spokes')
const FILES: FileName[] = ['front', 'wide', 'card', 'tall', 'square']
const HATCH = [['primary', 'M0 3 H7', '--c-primary'], ['highlight', 'M3 0 V7', '--c-highlight'], ['text', 'M0 3 H7 M3 0 V7', '--h-text']] as const
</script>

<template>
  <figure>
    <div
      data-example="stage"
      :data-brand="brand.slug"
      :data-approved="pick.approved || undefined"
      :data-dressed="pick.palette !== null || undefined"
      :data-folding="folding || undefined"
      :data-fresh="fresh || undefined"
      :style="dress"
      data-testid="example-stage"
    >
      <svg
        data-example="patterns"
        aria-hidden="true"
      >
        <defs>
          <pattern
            v-for="[role, d, colour] in HATCH"
            :id="`example-${role}`"
            :key="role"
            width="7"
            height="7"
            patternUnits="userSpaceOnUse"
          ><path
            :d="d"
            :stroke="`var(${colour})`"
            stroke-width="1.6"
          /></pattern>
          <pattern
            id="example-secondary"
            width="7"
            height="7"
            patternUnits="userSpaceOnUse"
          ><circle
            cx="3"
            cy="3"
            r="1.7"
            fill="var(--c-secondary)"
          /></pattern>
        </defs>
      </svg>
      <div
        v-for="name in FILES"
        :key="name"
        :data-file="name"
      >
        <div
          :key="again(name) ? `${brand.key}-${turn}` : brand.key"
          :data-swap="again(name) && turn > 0 ? name : undefined"
        >
          <File :name="name" />
        </div>
      </div>
      <div data-file="tokens">
        <Tokens />
      </div>
      <div data-file="shield">
        <BrandShield
          :shield="shield"
          :opening="opening"
          :quiet="quiet"
        />
      </div>
    </div>
    <figcaption
      role="status"
      data-example="caption"
      class="mt-3 text-sm"
      data-testid="example-caption"
    >
      {{ pick.approved ? t('stage.after') : t('stage.before', { name: brand.name }) }}
    </figcaption>
  </figure>
</template>

<!-- Not scoped: the drawings are made by functions in app/examples. Every rule stands under the stage. -->
<style>
/* The place of a file is counted in the units of the drawing: the stage is 800 by 790. */
[data-example="stage"] {
  --ground: var(--brand-background);
  --c-background: var(--brand-background);
  --c-text: var(--brand-text);
  --c-primary: transparent;
  --c-secondary: transparent;
  --c-highlight: transparent;
  --h-text: transparent;
  --f-head: var(--brand-font-body);
  --f-body: var(--brand-font-body);
  --f-weight: 500;
  --flow: cubic-bezier(0.3, 0.7, 0.2, 1);
  position: relative;
  aspect-ratio: 800 / 790;
}
[data-example="stage"][data-approved] { --ground: var(--c-background); }
[data-example="patterns"] { position: absolute; width: 0; height: 0; }
[data-example="caption"] { color: color-mix(in srgb, var(--brand-text) 78%, var(--brand-background)); }
[data-example="stage"] [data-file] {
  position: absolute;
  left: calc(var(--x) / 8 * 1%);
  top: calc(var(--y) / 7.9 * 1%);
  width: calc(var(--w) / 8 * 1%);
  transition: left 0.7s var(--flow), top 0.7s var(--flow), width 0.7s var(--flow), scale 0.7s var(--flow), opacity 0.3s;
  transition-delay: var(--late, 0ms);
}
[data-example="stage"] [data-file] svg { display: block; width: 100%; height: auto; }
[data-example="stage"] [data-file="front"] { --x: 0; --y: 0; --w: 800; }
[data-example="stage"] [data-file="shield"] { --x: 0; --y: 440; --w: 284; }
[data-example="stage"] [data-file="tall"] { --x: 330; --y: 446; --w: 212; }
[data-example="stage"] [data-file="square"] { --x: 562; --y: 446; --w: 238; }
[data-example="stage"] :is([data-file="wide"], [data-file="card"], [data-file="tokens"]) { --x: 20; --y: 480; opacity: 0; scale: 0.15; }
[data-example="stage"] [data-file="wide"] { --w: 366; }
[data-example="stage"] [data-file="card"] { --w: 306; }
[data-example="stage"] [data-file="tokens"] { --w: 474; }
[data-example="stage"][data-approved] [data-file="front"] { --w: 520; }
[data-example="stage"][data-approved] [data-file="square"] { --x: 540; --y: 0; --w: 260; --late: 60ms; }
[data-example="stage"][data-approved] [data-file="shield"] { --y: 300; --w: 210; }
[data-example="stage"][data-approved] [data-file="tall"] { --x: 236; --y: 293; --w: 178; --late: 120ms; }
[data-example="stage"][data-approved] [data-file="wide"] { --x: 434; --y: 283; --late: 180ms; opacity: 1; scale: 1; }
[data-example="stage"][data-approved] [data-file="card"] { --x: 0; --y: 578; --late: 240ms; opacity: 1; scale: 1; }
[data-example="stage"][data-approved] [data-file="tokens"] { --x: 326; --y: 567; --late: 300ms; opacity: 1; scale: 1; }
/* Another brand: the files fold into the shield, which runs empty. */
[data-example="stage"][data-folding] [data-file]:not([data-file="shield"]) { --x: 60; --y: 470; --w: 160; --late: 0ms; opacity: 0; scale: 0.2; transition-duration: 0.42s; }
[data-example="stage"][data-folding] [data-file="shield"] { --x: 0; --y: 440; --w: 284; transition-duration: 0.42s; }
[data-example="stage"][data-folding] [data-part="enamel"] { transition-duration: 0.4s; }

[data-example="stage"] [data-ink] { fill-rule: evenodd; }
[data-example="stage"] [data-ink="line"] { fill: none; stroke: var(--brand-text); stroke-width: 1.5; }
[data-example="stage"][data-approved] [data-ink="line"] { stroke-opacity: 0.55; }
[data-example="stage"] [data-ink="thin"] { fill: none; stroke: var(--c-text); stroke-width: 0.7; opacity: 0.5; }
[data-example="stage"] [data-ink="pen"] { fill: none; stroke: var(--c-text); stroke-width: 4; stroke-linecap: round; stroke-linejoin: round; }
[data-example="stage"] [data-ink="mark"] { fill: var(--c-text); }
[data-example="stage"] [data-ink="sheet"] { fill: var(--brand-background); }
[data-example="stage"] path { fill-rule: evenodd; }
[data-example="stage"] [data-shape="solid"] { clip-path: inset(100% 0 0 0); transition: clip-path 0.75s var(--flow), fill 0.4s; }
[data-example="stage"][data-approved] [data-shape="solid"] { clip-path: inset(0); }

[data-example="stage"] text { fill: var(--c-text); font-family: var(--f-body); }
[data-example="stage"] [data-type="head"] { font-family: var(--f-head); font-weight: var(--f-weight); }
[data-example="stage"] [data-type="code"] { fill: var(--brand-background); font-family: ui-monospace, Menlo, Consolas, monospace; }
/* On lines a word needs a quiet edge. On the full colour it takes the background colour of the palette. */
[data-example="stage"] [data-on="lines"] { paint-order: stroke; stroke: var(--brand-background); stroke-width: 7; stroke-linejoin: round; transition: stroke-width 0.3s 0.2s, fill 0.4s; }
[data-example="stage"][data-approved] [data-on="lines"] { stroke-width: 0; fill: var(--c-background); }

/* Nightjar: the core line draws itself among the stars. On approval the lamps go out and the Milky Way appears. */
[data-example="stage"] [data-ink="speck"] { fill: none; stroke: var(--c-text); stroke-linecap: round; opacity: 0.75; }
[data-example="stage"] [data-ink="star"] { fill: none; stroke: var(--c-text); stroke-linecap: round; }
[data-example="stage"][data-dressed] [data-ink="star"] { stroke: var(--c-secondary); }
[data-example="stage"] [data-ink="trace"] { fill: none; stroke: var(--c-text); stroke-width: 1.1; opacity: 0.8; }
[data-example="stage"][data-approved] [data-part="sky"] [data-ink="trace"] { stroke-width: 2; opacity: 1; }
[data-example="stage"][data-fresh] [data-part="sky"] [data-ink="trace"] { stroke-dasharray: 1; animation: example-trace 0.4s var(--flow) both; }
[data-example="stage"][data-fresh] [data-part="sky"] [data-ink="star"] { animation: example-appear 0.3s both; }
[data-example="stage"] [data-part="milky"] { opacity: 0; transition: opacity 0.8s 0.6s; }
[data-example="stage"][data-approved] [data-part="milky"] { opacity: 0.45; }
[data-example="stage"] [data-part="hill"] [data-shape="solid"] { fill: color-mix(in srgb, var(--c-background) 82%, var(--c-text)) !important; }
[data-example="stage"] [data-part="hill"] [fill^="url"] { opacity: 0.35; }
[data-example="stage"] [data-ink="lamp"] { fill: var(--brand-text); transition: fill 0.5s 0.4s; }
[data-example="stage"][data-dressed] [data-ink="lamp"] { fill: var(--c-secondary); }
[data-example="stage"][data-approved] [data-ink="lamp"] { fill: color-mix(in srgb, var(--c-background) 70%, var(--color-sable)); }

/* Carry One: the beads slide, and the total jumps to eleven. */
[data-example="stage"] [data-part="bead"] { transition: transform 0.55s var(--flow); }
[data-example="stage"][data-approved] [data-part="total"] { animation: example-rise 0.5s 0.3s var(--flow) both; }

[data-example="stage"] [data-swap] { animation: example-swap 0.45s var(--flow) backwards; }
[data-example="stage"] [data-swap="tall"] { animation-delay: 110ms; }
[data-example="stage"] [data-swap="square"] { animation-delay: 220ms; }
@keyframes example-swap { from { opacity: 0; transform: translateY(8px); } }
@keyframes example-rise { from { opacity: 0; transform: translateY(26px); } }
@keyframes example-appear { from { opacity: 0; } }
@keyframes example-trace { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
@media (prefers-reduced-motion: reduce) {
  [data-example="stage"], [data-example="stage"] * { transition: none !important; animation: none !important; }
}
</style>
