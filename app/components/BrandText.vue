<script setup lang="ts">
// A line of the brand book as people read it: a colour is shown, not spelled. Its hex value stays there for who points at
// it, copies the line or has it read aloud.
const props = defineProps<{ text: string }>()
const parts = computed(() => colourParts(typeset(props.text)))
</script>

<template>
  <span>
    <template
      v-for="(part, i) in parts"
      :key="i"
    >
      <span
        v-if="part.hex"
        class="inline-block size-4 rounded-sm border border-accented align-[-0.15em]"
        :style="{ background: part.hex }"
        :title="part.hex"
        data-testid="colour"
      ><span class="sr-only">{{ part.hex }}</span></span>
      <template v-else>{{ part.text }}</template>
    </template>
  </span>
</template>
