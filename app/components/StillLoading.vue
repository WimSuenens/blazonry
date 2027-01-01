<script setup lang="ts">
// Shown only when loading takes long. The wait and the movement are CSS, because there is no script yet. Until it shows it
// takes no room, so a page that loads fast does not jump.
// `text`: the person asked for something that takes a while, so it shows at once and says what is happening.
defineProps<{ text?: string }>()
const { t } = useI18n()
const uid = useId()
// The outline of BrandShield, without its fields.
const OUTLINE = 'M20 16 H280 V165 C280 255 215 305 150 332 C85 305 20 255 20 165 Z'
</script>

<template>
  <div
    :data-slow="text ? undefined : true"
    :role="text ? 'status' : undefined"
    :data-testid="text ? 'working' : 'still-loading'"
  >
    <div class="flex flex-col items-center gap-4 py-8 text-center">
      <svg
        viewBox="10 6 280 336"
        class="w-12"
        aria-hidden="true"
      >
        <clipPath :id="uid"><path :d="OUTLINE" /></clipPath>
        <g :clip-path="`url(#${uid})`">
          <path
            data-part="enamel"
            d="M-20 16 q42.5 -16 85 0 t85 0 t85 0 t85 0 V350 H-20 Z"
          />
        </g>
        <path
          data-part="rim"
          :d="OUTLINE"
        />
      </svg>
      <p class="text-sm text-balance text-muted">
        {{ text ?? t('door.loading') }}
      </p>
    </div>
  </div>
</template>

<style scoped>
[data-slow] { overflow: hidden; animation: appear 0s linear 1s backwards; }
[data-part="rim"] { fill: none; stroke: var(--brand-text); stroke-width: 12; }
[data-part="enamel"] { fill: var(--brand-primary); animation: fill 2.8s 1s ease-in-out infinite backwards; }
@keyframes appear { from { height: 0; visibility: hidden; } }
/* The enamel rises, stays a moment, and sinks again. */
@keyframes fill {
  0%, 100% { transform: translateY(330px); }
  55%, 70% { transform: translateY(-12px); }
}
@media (prefers-reduced-motion: reduce) {
  [data-part="enamel"] { animation: none; transform: translateY(150px); }
}
</style>
