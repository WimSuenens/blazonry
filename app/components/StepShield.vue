<script setup lang="ts">
import type { StepState } from '~~/server/interview/journey'

// The state of a step, drawn as heraldry draws a tincture without colour: an outline, lines, or a full field. It has no
// chevron, so it is never a version of the logo (brand.md D34).
defineProps<{ state: StepState }>()
const SHIELD = 'M2 2 H24 V14 C24 22 18 26 13 28 C8 26 2 22 2 14 Z'
</script>

<template>
  <svg
    viewBox="0 0 26 30"
    aria-hidden="true"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
  >
    <path
      :d="SHIELD"
      :fill="state === 'done' ? 'currentColor' : 'none'"
    />
    <path
      v-if="state === 'started'"
      d="M3 7 H23 M3 11.5 H23 M4 16 H22 M6 20.5 H20"
      stroke-width="1.5"
    />
  </svg>
</template>
