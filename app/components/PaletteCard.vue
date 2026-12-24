<script setup lang="ts">
import tokens from '../../branding/brand.tokens.json'

const { t } = useI18n()

// Without `colours`: the palette of Blazonry itself.
const props = defineProps<{ colours?: Record<string, string> }>()
const colours = computed(() => props.colours
  ? Object.entries(props.colours).map(([role, hex]) => ({ role, name: null, hex }))
  : Object.entries(tokens.color).map(([role, token]) => ({ role, name: token.$description, hex: token.$value.hex.toUpperCase() })))
const hexOf = (role: string) => colours.value.find(c => c.role === role)!.hex
const ratioOf = (a: string, b: string) => contrastRatio(hexOf(a), hexOf(b))
// Text on a colour is the one of background and text that reads best there.
const readable = (role: string) => ratioOf('background', role) > ratioOf('text', role) ? 'background' : 'text'
// The pairs that Blazonry allows (D28): text on background, primary on background, and Or on Sable or Azure.
const pairs = computed(() => props.colours
  ? [['text', 'background'], ...['primary', 'secondary', 'highlight'].map(role => [readable(role), role])] as [string, string][]
  : [['text', 'background'], ['primary', 'background'], ['secondary', 'text'], ['secondary', 'primary']] as [string, string][])
const rows = computed(() => pairs.value.map(([a, b]) => ({
  key: `${a}-${b}`,
  label: t('demo.palette.on', { a: t(`demo.palette.roles.${a}`), b: t(`demo.palette.roles.${b}`) }),
  a: hexOf(a),
  b: hexOf(b),
  ratio: shownRatio(ratioOf(a, b))
})))
const onColour = (role: string) => role === 'background' ? hexOf('text') : hexOf(readable(role))
</script>

<template>
  <UCard>
    <template #header>
      <h2 class="font-serif text-h3">
        {{ t('demo.palette.title') }}
      </h2>
    </template>
    <div class="@container">
      <ul
        class="grid grid-cols-3 gap-2 @sm:grid-cols-5"
        :aria-label="t('demo.palette.title')"
      >
        <li
          v-for="colour in colours"
          :key="colour.role"
          class="rounded-sm border border-default p-2 pt-10 text-xs leading-snug"
          :style="{ background: colour.hex, color: onColour(colour.role) }"
        >
          <span
            v-if="colour.name"
            class="block font-serif text-sm font-semibold"
          >{{ colour.name }}</span>
          {{ colour.hex }}<br>{{ t(`demo.palette.roles.${colour.role}`) }}
        </li>
      </ul>
    </div>
    <table class="mt-5 w-full text-sm">
      <caption class="sr-only">
        {{ t('demo.palette.ratio') }}
      </caption>
      <tbody>
        <tr
          v-for="row in rows"
          :key="row.key"
          class="border-t border-default"
        >
          <td class="py-2 pr-2">
            <span
              class="mr-2 inline-block size-4 rounded-sm border border-default align-middle"
              :style="{ background: row.a }"
            />
            <span
              class="mr-2 inline-block size-4 rounded-sm border border-default align-middle"
              :style="{ background: row.b }"
            />
            {{ row.label }}
          </td>
          <td class="py-2 text-right tabular-nums">
            {{ row.ratio }}
          </td>
        </tr>
      </tbody>
    </table>
  </UCard>
</template>
