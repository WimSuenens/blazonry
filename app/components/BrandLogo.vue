<script setup lang="ts">
// The logo of branding/assets: a shield blazoned "Azure, a chevron reversed Or" and the name. Colours come from the
// brand variables. On Argent use primary or mono; on Sable only mono-argent (Azure on Sable is colour on colour, D33).
const props = withDefaults(defineProps<{ variant?: 'primary' | 'mono' | 'mono-argent' | 'icon' }>(), { variant: 'primary' })

const id = useId()
const SHIELD = 'M10 6 H90 V50 C90 76 70 90 50 98 C30 90 10 76 10 50 Z'
const CHEVRON = 'M0 8 L50 58 L100 8 V28 L50 78 L0 28 Z'

const colours = computed(() => {
  if (props.variant === 'mono') return { shield: 'var(--brand-text)', band: 'var(--brand-background)', word: 'var(--brand-text)' }
  if (props.variant === 'mono-argent') return { shield: 'var(--brand-background)', band: 'var(--brand-text)', word: 'var(--brand-background)' }
  return { shield: 'var(--brand-primary)', band: 'var(--brand-secondary)', word: 'var(--brand-text)' }
})
const icon = computed(() => props.variant === 'icon')
</script>

<template>
  <svg
    :viewBox="icon ? '0 0 100 104' : '0 0 350 100'"
    role="img"
    aria-label="Blazonry"
    data-testid="logo"
  >
    <title>Blazonry</title>
    <clipPath :id="`shield-${id}`">
      <path :d="SHIELD" />
    </clipPath>
    <path
      :d="SHIELD"
      :style="{ fill: colours.shield }"
    />
    <g :clip-path="`url(#shield-${id})`">
      <path
        :d="CHEVRON"
        :style="{ fill: colours.band }"
      />
    </g>
    <text
      v-if="!icon"
      x="116"
      y="66"
      font-size="56"
      font-weight="600"
      textLength="218"
      lengthAdjust="spacingAndGlyphs"
      :style="{ fill: colours.word, fontFamily: 'var(--brand-font-heading)' }"
    >Blazonry</text>
  </svg>
</template>
