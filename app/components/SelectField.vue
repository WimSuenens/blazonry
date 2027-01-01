<script setup lang="ts">
// The browser's own select, with the arrow of the icon set at the same distance from the edge in every browser: the
// arrow that a browser draws itself ignores the padding. The options go in the slot, attributes go to the select.
defineOptions({ inheritAttrs: false })
const value = defineModel<string>()
</script>

<template>
  <span class="relative block">
    <select
      v-bind="$attrs"
      v-model="value"
      class="h-8 w-full appearance-none rounded-md border border-accented bg-default pr-9 pl-2 text-sm disabled:opacity-75"
    >
      <slot />
    </select>
    <UIcon
      name="i-heroicons-chevron-down"
      class="pointer-events-none absolute top-2 right-2.5 size-4"
      aria-hidden="true"
    />
  </span>
</template>
