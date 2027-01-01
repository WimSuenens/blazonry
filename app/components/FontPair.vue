<script setup lang="ts">
import type { FontChoice } from '~~/server/interview/scene'

// Two typefaces as letters to look at: each name is set in its own typeface, with a few letters and figures that tell
// typefaces apart.
const props = defineProps<{ fonts: FontChoice[], stack: (fonts: FontChoice[], slot: 'heading' | 'body') => string | undefined }>()
const named = (slot: 'heading' | 'body') => (props.fonts.find(f => f.role === slot) ?? props.fonts[slot === 'heading' ? 0 : 1] ?? props.fonts[0])!.family
</script>

<template>
  <span class="block">
    <span
      class="block text-2xl font-semibold"
      :style="{ fontFamily: stack(fonts, 'heading') }"
      data-testid="letters-heading"
    >{{ named('heading') }} <span aria-hidden="true">Aa Gg Rr</span></span>
    <span
      class="block"
      :style="{ fontFamily: stack(fonts, 'body') }"
      data-testid="letters-body"
    >{{ named('body') }} <span aria-hidden="true">Aa Gg Rr 0123456789</span></span>
  </span>
</template>
