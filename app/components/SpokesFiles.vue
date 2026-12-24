<script setup lang="ts">
import type { Shield } from '~~/server/interview/shield'
import type { SpokesPick } from '~/utils/spokes'

// The files of the example brand around its shield: one composition (brand.md D37). They follow each choice, and three
// more slide out of the shield when the visitor approves.
const props = defineProps<{ pick: SpokesPick, shield: Shield, approved: boolean, opening: boolean, caption: string }>()
const { t } = useI18n()

const line = computed(() => props.pick.line === null
  ? { a: t('stage.noLine.a'), b: t('stage.noLine.b') }
  : { a: t(`stage.lines.${SPOKES_LINES[props.pick.line]}.a`), b: t(`stage.lines.${SPOKES_LINES[props.pick.line]}.b`) })
const whole = computed(() => `${line.value.a} ${line.value.b}`)
const post = computed(() => Math.min(fitted(line.value.a, 27, 202), fitted(line.value.b, 27, 202)))
const palette = computed(() => SPOKES_PALETTES[props.pick.palette ?? 0]!.colours)

const dress = computed(() => {
  const style: Record<string, string> = {}
  if (props.pick.palette !== null) for (const role of SPOKES_ROLES) style[`--c-${role}`] = palette.value[role]
  if (props.pick.palette !== null) style['--h-text'] = palette.value.text
  const type = props.pick.type === null ? null : SPOKES_TYPES[props.pick.type]!
  if (type) Object.assign(style, { '--f-head': type.head, '--f-body': type.body, '--f-weight': String(type.weight) })
  return style
})
// Each choice redraws the three files, one after the other.
const turn = ref(0)
watch(() => [props.pick.line, props.pick.palette, props.pick.type], (now) => {
  turn.value = now.some(v => v !== null) ? turn.value + 1 : 0
})

const invoice = [['chain', '28.00'], ['pads', '19.50'], ['work', '36.00']] as const
const awning = Array.from({ length: 14 }, (_, i) => ({ tone: i % 2 ? 'background' as const : 'secondary' as const, d: `M${50 + i * 50} 126 h50 v46 a25 18 0 0 1 -50 0 Z` }))
const NOTE = 'M480 246 h38 M480 260 h38 M480 274 h38 M480 288 h22'
</script>

<template>
  <figure>
    <div
      data-part="stage"
      :data-approved="approved || undefined"
      :style="dress"
      data-testid="spokes-files"
    >
      <div data-file="front">
        <svg
          :key="turn"
          :data-swap="turn ? 0 : undefined"
          viewBox="-1 -1 802 422"
          aria-hidden="true"
        >
          <defs>
            <pattern
              id="spokes-primary"
              width="7"
              height="7"
              patternUnits="userSpaceOnUse"
            ><path
              d="M0 3 H7"
              stroke="var(--c-primary)"
              stroke-width="1.6"
            /></pattern>
            <pattern
              id="spokes-highlight"
              width="7"
              height="7"
              patternUnits="userSpaceOnUse"
            ><path
              d="M3 0 V7"
              stroke="var(--c-highlight)"
              stroke-width="1.6"
            /></pattern>
            <pattern
              id="spokes-text"
              width="7"
              height="7"
              patternUnits="userSpaceOnUse"
            ><path
              d="M0 3 H7 M3 0 V7"
              stroke="var(--h-text)"
              stroke-width="1.6"
            /></pattern>
            <pattern
              id="spokes-secondary"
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
          <SpokesShape
            tone="background"
            :d="rect(30, 14, 740, 396)"
          />
          <SpokesShape
            tone="primary"
            :d="rect(30, 14, 740, 112)"
          />
          <SpokesShape
            v-for="(strip, i) in awning"
            :key="i"
            v-bind="strip"
          />
          <SpokesShape
            tone="background"
            :d="rect(66, 210, 480, 180)"
          />
          <g
            transform="translate(200 322) scale(.98)"
            data-part="bike"
          >
            <template
              v-for="x in [0, 190]"
              :key="x"
            >
              <path :d="circle(x, 0, 58)" />
              <path
                :d="spokesOf(x, 0, 58, 8)"
                stroke-width="1.5"
              />
            </template>
            <path
              d="M0 0 L48 -72 H136 L82 0 Z M82 0 L40 -90 M190 0 L128 -100 M128 -100 q24 -14 34 6 M24 -92 h34"
              stroke-width="6"
            />
          </g>
          <SpokesShape
            tone="highlight"
            :d="rect(470, 226, 58, 84)"
          />
          <path
            :d="NOTE"
            stroke="var(--brand-background)"
            stroke-width="5"
          />
          <path
            :d="NOTE"
            stroke="var(--brand-text)"
            stroke-width="1.5"
          />
          <SpokesShape
            tone="text"
            :d="rect(590, 210, 136, 200)"
          />
          <SpokesShape
            tone="background"
            :d="rect(610, 230, 96, 100)"
          />
          <path
            d="M0 411 H800"
            stroke="var(--brand-text)"
            stroke-width="3"
          />
          <text
            x="58"
            y="94"
            font-size="74"
            data-type="head"
            data-halo
          >Spokes</text>
          <text
            x="744"
            y="82"
            :font-size="fitted(whole, 24, 390)"
            text-anchor="end"
            data-halo
          >{{ whole }}</text>
        </svg>
      </div>

      <div data-file="guide">
        <svg
          viewBox="-1 -1 368 242"
          aria-hidden="true"
        >
          <path
            :d="rect(0, 0, 366, 240)"
            fill="var(--brand-background)"
          />
          <SpokesShape
            tone="background"
            :d="rect(0, 0, 366, 240)"
          />
          <text
            x="20"
            y="40"
            font-size="22"
            data-type="head"
          >{{ t('stage.guide.title') }}</text>
          <text
            x="20"
            y="58"
            font-size="10"
          >{{ t('stage.guide.version') }}</text>
          <SpokesShape
            v-for="(role, i) in SPOKES_ROLES"
            :key="role"
            :tone="role"
            :d="rect(20 + i * 66, 76, 60, 62)"
          />
          <text
            x="20"
            y="200"
            font-size="52"
            data-type="head"
          >Aa</text>
          <text
            x="104"
            y="180"
            :font-size="fitted(whole, 13, 246)"
            data-type="head"
          >{{ whole }}</text>
          <text
            x="104"
            y="199"
            :font-size="fitted(t('stage.guide.body'), 10, 246)"
          >{{ t('stage.guide.body') }}</text>
        </svg>
      </div>

      <div data-file="card">
        <svg
          viewBox="-1 -1 308 182"
          aria-hidden="true"
        >
          <SpokesShape
            tone="text"
            :d="rect(0, 0, 306, 180)"
          />
          <SpokesShape
            tone="secondary"
            :d="circle(250, 130, 46)"
          />
          <g data-part="wheel">
            <path :d="circle(250, 130, 34)" />
            <path
              :d="spokesOf(250, 130, 34, 6)"
              stroke-width="1.5"
            />
          </g>
          <g data-on="text">
            <text
              x="22"
              y="54"
              font-size="32"
              data-type="head"
            >Spokes</text>
            <text
              x="22"
              y="76"
              font-size="11"
            >{{ whole }}</text>
            <text
              x="22"
              y="154"
              font-size="10"
            >{{ t('stage.shop') }}</text>
          </g>
        </svg>
      </div>

      <div data-file="tokens">
        <svg
          viewBox="-1 -1 476 194"
          aria-hidden="true"
        >
          <path
            :d="rect(0, 0, 474, 192)"
            fill="var(--brand-text)"
          />
          <g
            v-for="(role, i) in SPOKES_ROLES"
            :key="role"
          >
            <rect
              x="22"
              :y="27 + i * 30"
              width="15"
              height="15"
              :fill="palette[role]"
              stroke="var(--brand-background)"
              stroke-width=".7"
            />
            <text
              x="52"
              :y="40 + i * 30"
              font-size="14"
              data-type="code"
            >--brand-{{ role }}: {{ palette[role].toLowerCase() }};</text>
          </g>
        </svg>
      </div>

      <div data-file="invoice">
        <svg
          :key="turn"
          :data-swap="turn ? 1 : undefined"
          viewBox="-1 -1 214 302"
          aria-hidden="true"
        >
          <path
            :d="rect(0, 0, 212, 300)"
            fill="var(--brand-background)"
          />
          <SpokesShape
            tone="background"
            :d="rect(0, 0, 212, 300)"
          />
          <SpokesShape
            tone="primary"
            :d="rect(0, 0, 212, 14)"
          />
          <text
            x="18"
            y="50"
            font-size="24"
            data-type="head"
          >Spokes</text>
          <text
            x="18"
            y="72"
            font-size="9"
          >{{ t('stage.invoice.title') }}</text>
          <g
            v-for="([item, price], i) in invoice"
            :key="item"
          >
            <text
              x="18"
              :y="112 + i * 24"
              font-size="10"
            >{{ t(`stage.invoice.${item}`) }}</text>
            <text
              x="194"
              :y="112 + i * 24"
              font-size="10"
              text-anchor="end"
            >{{ price }}</text>
            <path
              :d="`M18 ${119 + i * 24} H194`"
              stroke="var(--brand-text)"
              stroke-width=".6"
            />
          </g>
          <SpokesShape
            tone="secondary"
            :d="rect(84, 186, 110, 28)"
          />
          <text
            x="92"
            y="205"
            font-size="12"
            data-type="head"
          >{{ t('stage.invoice.total') }}</text>
          <text
            x="188"
            y="205"
            font-size="12"
            text-anchor="end"
            data-type="head"
          >€ 83.50</text>
          <text
            x="18"
            y="262"
            :font-size="fitted(whole, 10, 176)"
          >{{ whole }}</text>
          <text
            x="18"
            y="279"
            :font-size="fitted(t('stage.invoice.paid'), 8, 180)"
          >{{ t('stage.invoice.paid') }}</text>
        </svg>
      </div>

      <div data-file="post">
        <svg
          :key="turn"
          :data-swap="turn ? 2 : undefined"
          viewBox="-1 -1 240 240"
          aria-hidden="true"
        >
          <clipPath id="spokes-square"><path :d="rect(0, 0, 238, 238)" /></clipPath>
          <SpokesShape
            tone="primary"
            :d="rect(0, 0, 238, 238)"
          />
          <g clip-path="url(#spokes-square)">
            <SpokesShape
              tone="secondary"
              :d="circle(200, 40, 84)"
            />
            <g data-part="bike">
              <path :d="circle(200, 40, 84)" />
              <path
                :d="spokesOf(200, 40, 84, 10)"
                stroke-width="1.5"
              />
            </g>
          </g>
          <text
            x="18"
            y="178"
            :font-size="post"
            data-type="head"
            data-halo
          >{{ line.a }}</text>
          <text
            x="18"
            y="210"
            :font-size="post"
            data-type="head"
            data-halo
          >{{ line.b }}</text>
        </svg>
      </div>

      <div data-file="shield">
        <BrandShield
          :shield="shield"
          :opening="opening"
        />
      </div>
    </div>
    <figcaption
      role="status"
      class="mt-3 text-sm text-muted"
      data-testid="spokes-caption"
    >
      {{ caption }}
    </figcaption>
  </figure>
</template>

<style scoped>
/* The place of a file is counted in the units of the drawing: the stage is 800 by 790. */
[data-part="stage"] {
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
[data-file] {
  position: absolute;
  left: calc(var(--x) / 8 * 1%);
  top: calc(var(--y) / 7.9 * 1%);
  width: calc(var(--w) / 8 * 1%);
  transition: left 0.75s var(--flow), top 0.75s var(--flow), width 0.75s var(--flow), scale 0.75s var(--flow), opacity 0.3s;
  transition-delay: var(--late, 0ms);
}
[data-file] svg { display: block; width: 100%; height: auto; }
[data-file="front"] { --x: 0; --y: 0; --w: 800; }
[data-file="shield"] { --x: 0; --y: 440; --w: 284; }
[data-file="invoice"] { --x: 330; --y: 446; --w: 212; }
[data-file="post"] { --x: 562; --y: 446; --w: 238; }
[data-file="guide"], [data-file="card"], [data-file="tokens"] { --x: 20; --y: 480; opacity: 0; scale: 0.15; }
[data-file="guide"] { --w: 366; }
[data-file="card"] { --w: 306; }
[data-file="tokens"] { --w: 474; }
[data-approved] [data-file="front"] { --w: 520; }
[data-approved] [data-file="post"] { --x: 540; --y: 0; --w: 260; --late: 60ms; }
[data-approved] [data-file="shield"] { --y: 300; --w: 210; }
[data-approved] [data-file="invoice"] { --x: 236; --y: 293; --w: 178; --late: 120ms; }
[data-approved] [data-file="guide"] { --x: 434; --y: 283; --late: 180ms; opacity: 1; scale: 1; }
[data-approved] [data-file="card"] { --x: 0; --y: 578; --late: 240ms; opacity: 1; scale: 1; }
[data-approved] [data-file="tokens"] { --x: 326; --y: 567; --late: 300ms; opacity: 1; scale: 1; }

text { fill: var(--c-text); font-family: var(--f-body); }
[data-type="head"] { font-family: var(--f-head); font-weight: var(--f-weight); }
[data-type="code"] { fill: var(--brand-background); font-family: ui-monospace, Menlo, Consolas, monospace; }
[data-on="text"] text { fill: var(--c-background); }
/* On lines a word needs a quiet edge. On the full colour it takes the light colour of the palette. */
[data-halo] { paint-order: stroke; stroke: var(--brand-background); stroke-width: 7; stroke-linejoin: round; transition: stroke-width 0.3s 0.2s, fill 0.4s; }
[data-approved] [data-halo] { stroke-width: 0; fill: var(--c-background); }
[data-part="bike"], [data-part="wheel"] { fill: none; stroke: var(--c-text); stroke-width: 4; stroke-linecap: round; stroke-linejoin: round; }

[data-swap] { animation: swap 0.45s var(--flow) backwards; }
[data-swap="1"] { animation-delay: 110ms; }
[data-swap="2"] { animation-delay: 220ms; }
@keyframes swap { from { opacity: 0; transform: translateY(8px); } }
@media (prefers-reduced-motion: reduce) {
  [data-file], [data-halo] { transition: none; }
  [data-swap] { animation: none; }
}
</style>
