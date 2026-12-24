<script setup lang="ts">
import screens from '~/assets/screens.json'

// A picture of a component on the marketing page. Once the visitor has approved the example brand on screen, the component
// itself stands there (the slot), in the colours and typefaces of that brand.
const props = defineProps<{ name: string, caption: string, outcome: 'question' | 'decisions' | 'palette' }>()
const { t, locale } = useI18n()
const { outcome: made } = useExample()

type Size = { width: number, height: number }
const sizes = screens as Record<string, Record<string, Size | undefined> | undefined>
const screen = computed(() => ({ src: `/screens/${locale.value}/${props.name}.png`, ...sizes[locale.value]?.[props.name] }))
const dress = computed(() => made.value && {
  ...Object.fromEntries(Object.entries(made.value.colours).map(([role, hex]) => [`--brand-${role}`, hex])),
  '--brand-font-heading': `"${made.value.type.head}"`,
  '--brand-font-body': `"${made.value.type.body}"`
})
</script>

<template>
  <figure :data-testid="`figure-${outcome}`">
    <div
      v-if="made && dress"
      :key="made.slug"
      data-dress
      :style="dress"
      class="border border-default bg-default p-3 text-default sm:p-5"
    >
      <slot />
    </div>
    <img
      v-else
      v-bind="screen"
      :alt="caption"
      loading="lazy"
      class="h-auto w-full border border-default"
    >
    <figcaption class="mt-2 text-sm text-muted">
      {{ made ? t(`stage.outcome.${outcome}`, { name: made.name }) : caption }}
    </figcaption>
  </figure>
</template>

<style scoped>
[data-dress] { font-family: var(--brand-font-body); font-synthesis: none; animation: appear 0.3s; }
@keyframes appear { from { opacity: 0; } }
@media (prefers-reduced-motion: reduce) {
  [data-dress] { animation: none; }
}
</style>
