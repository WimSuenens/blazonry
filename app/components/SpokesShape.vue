<script setup lang="ts">
import type { SpokesRole } from '~/utils/spokes'

// One shape of an example file, drawn as the shield is: an outline, lines in the chosen colour while it is a draft, and
// the colour itself once it is approved. The colours are the variables `--c-<role>` of the stage around it.
const props = withDefaults(defineProps<{ tone: SpokesRole, d: string, outline?: boolean }>(), { outline: true })
</script>

<template>
  <g>
    <path
      v-if="props.tone !== 'background'"
      :d="d"
      :fill="`url(#spokes-${tone})`"
    />
    <path
      data-shape="solid"
      :d="d"
      :style="{ fill: `var(--c-${tone})` }"
    />
    <path
      v-if="outline"
      :d="d"
      fill="none"
      stroke="var(--brand-text)"
      stroke-width="1.5"
    />
  </g>
</template>

<style scoped>
[data-shape="solid"] { clip-path: inset(100% 0 0 0); transition: clip-path 0.75s cubic-bezier(0.3, 0.7, 0.2, 1), fill 0.4s; }
[data-approved] [data-shape="solid"] { clip-path: inset(0); }
@media (prefers-reduced-motion: reduce) { [data-shape="solid"] { transition: none; } }
</style>
