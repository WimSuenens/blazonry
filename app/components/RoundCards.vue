<script setup lang="ts">
// The cards of one round, one at a time. Nothing leaves the page before the last card: then all answers go together.
const props = defineProps<{ projectId: string, cards: Card[], last: string }>()
// `preview`: the answer as it stands on the card in hand, for the drawing next to it.
const emit = defineEmits<{ answers: [RoundAnswer[]], preview: [{ card: Card, text: string, choice: number | null }] }>()
const { t, te } = useI18n()

const OWN = -1
const fields = reactive(props.cards.map((card) => {
  const start = card.answer ?? card.recommendation
  const choice = card.options.findIndex(o => valueOf(o) === start || o.label === start)
  return { choice: choice >= 0 ? choice : start || !card.options.length ? OWN : null as number | null, text: choice >= 0 ? '' : start, skipped: false, hints: 0 }
}))
const at = ref(0)
const card = computed(() => props.cards[at.value]!)
const field = computed(() => fields[at.value]!)
const recommended = (o: Option) => o.label === card.value.recommendation
// A palette is answered with its colours and a pair with its typefaces, so the choice can be read without the picture.
function valueOf(o: Option) {
  if (o.fonts?.some(f => !o.label.includes(f.family))) return `${o.label} (${o.fonts.map(f => `${f.role} ${f.family}`).join(', ')})`
  return o.colours?.length && !o.label.includes(o.colours[0]!.hex) ? `${o.label} (${o.colours.map(c => `${c.role} ${c.name} ${c.hex}`).join(', ')})` : o.label
}
const answerAt = (i: number) => {
  const { choice, text } = fields[i]!
  return choice === null ? '' : choice === OWN ? text.trim() : valueOf(props.cards[i]!.options[choice]!)
}
watch([at, () => field.value.choice, () => field.value.text], () => emit('preview', { card: card.value, text: answerAt(at.value), choice: field.value.choice }), { immediate: true })
// A choice made on the drawing itself.
defineExpose({ choose: (i: number) => field.value.choice = i })
const origin = computed(() => [
  !card.value.options.length && t('round.recommended'),
  card.value.from.length && t('round.from', { source: card.value.from.map(f => (f === 'context' ? t('round.context') : f)).join(', ') })
].filter(Boolean).join(' '))
const { stack } = useBrandFonts(() => props.projectId, () => card.value.options.flatMap(o => (o.fonts?.length ? [o.fonts] : [])))
const contrast = (o: Option) => {
  const [background, text] = ['background', 'text'].map(role => o.colours?.find(c => c.role === role)?.hex)
  return background && text ? shownRatio(contrastRatio(background, text)) : ''
}

const HINTS = ['a', 'b', 'c', 'example']
const hints = computed(() => HINTS.filter(k => te(`hints.${card.value.id}.${k}`, 'en')))

const heading = useTemplateRef<HTMLElement>('heading')
async function go(step: number) {
  at.value += step
  await nextTick()
  heading.value?.focus()
}
function next(skipped = false) {
  field.value.skipped = skipped
  if (at.value < props.cards.length - 1) return go(1)
  emit('answers', props.cards.map((c, i) => (fields[i]!.skipped ? { id: c.id, skipped: true } : { id: c.id, answer: answerAt(i) })))
}
</script>

<template>
  <UCard
    data-testid="question-card"
    :data-need="card.id"
  >
    <template #header>
      <p class="flex justify-between gap-4 text-sm text-muted">
        <span>{{ t(`sections.${card.id.split('.')[0]}`) }}</span>
        <span
          v-if="cards.length > 1"
          data-testid="card-count"
        >{{ t('round.count', { n: at + 1, total: cards.length }) }}</span>
      </p>
      <h2
        ref="heading"
        tabindex="-1"
        class="font-serif text-h3 outline-none"
      >
        {{ typeset(card.title) }}
      </h2>
    </template>
    <form
      id="round-form"
      @submit.prevent="answerAt(at) && next()"
    >
      <p>{{ typeset(card.body) }}</p>
      <fieldset
        v-if="card.options.length"
        class="mt-4 space-y-2"
      >
        <legend class="sr-only">
          {{ typeset(card.title) }}
        </legend>
        <label
          v-for="(option, i) in card.options"
          :key="`${card.id}-${i}`"
          class="flex cursor-pointer gap-3 rounded-sm border border-default p-3 has-checked:border-inverted"
          data-testid="option"
        >
          <input
            v-model="field.choice"
            type="radio"
            :name="card.id"
            :value="i"
            class="mt-1 size-4 shrink-0 accent-primary"
          >
          <span class="min-w-0">
            <BrandText :text="option.label" />
            <span
              v-if="recommended(option)"
              class="block text-sm text-muted"
            >{{ t('card.recommended') }}</span>
            <FontPair
              v-if="option.fonts?.length"
              class="mt-2"
              :fonts="option.fonts"
              :stack="stack"
            />
            <span
              v-if="option.colours?.length"
              class="mt-2 block"
            >
              <span class="flex h-8 w-56 max-w-full">
                <span
                  v-for="c in option.colours"
                  :key="c.role"
                  class="flex-1 border border-default"
                  :style="{ background: c.hex }"
                  :title="`${c.name} ${c.hex}`"
                />
              </span>
              <span
                v-if="contrast(option)"
                class="text-sm text-muted"
              >{{ t('round.contrast', { ratio: contrast(option) }) }}</span>
            </span>
          </span>
        </label>
        <label class="flex cursor-pointer gap-3 rounded-sm border border-default p-3 has-checked:border-inverted">
          <input
            v-model="field.choice"
            type="radio"
            :name="card.id"
            :value="OWN"
            class="mt-1 size-4 shrink-0 accent-primary"
          >
          {{ t('round.own') }}
        </label>
      </fieldset>
      <UFormField
        v-if="field.choice === OWN"
        :key="card.id"
        :label="t('card.yourAnswer')"
        class="mt-4"
      >
        <UTextarea
          v-model="field.text"
          autoresize
          :rows="card.id === 'purpose.values' ? 4 : 3"
          class="w-full"
        />
      </UFormField>
      <p
        v-if="card.recommendation && (!card.options.length || card.from.length)"
        class="mt-2 text-sm text-muted"
        data-testid="recommended"
      >
        {{ origin }}
      </p>
    </form>
    <div
      v-if="hints.length"
      class="mt-4"
    >
      <ul
        v-if="field.hints"
        class="mb-3 space-y-2 border-l-2 border-inverted pl-4"
        aria-live="polite"
      >
        <li
          v-for="k in hints.slice(0, field.hints)"
          :key="k"
          data-testid="hint"
        >
          {{ t(`hints.${card.id}.${k}`) }}
        </li>
      </ul>
      <UButton
        v-if="field.hints < hints.length"
        size="sm"
        color="neutral"
        variant="outline"
        icon="i-heroicons-light-bulb"
        @click="field.hints++"
      >
        {{ hints[field.hints] === 'example' ? t('round.example') : field.hints ? t('round.nextHint') : t('round.hint') }}
      </UButton>
    </div>
    <details
      v-if="card.why"
      :key="card.id"
      class="group mt-4 border-t border-default pt-3 text-sm"
    >
      <summary class="flex cursor-pointer list-none items-center gap-1 font-medium [&::-webkit-details-marker]:hidden">
        <UIcon
          name="i-heroicons-chevron-down"
          class="size-4 shrink-0 transition-transform motion-reduce:transition-none group-open:rotate-180"
        />
        {{ t('card.why') }}
      </summary>
      <p
        class="mt-2"
        data-testid="why"
      >
        {{ typeset(card.why) }}
      </p>
    </details>
    <template #footer>
      <div class="flex flex-wrap gap-2">
        <UButton
          type="submit"
          form="round-form"
          :disabled="!answerAt(at)"
        >
          {{ at < cards.length - 1 ? t('round.next') : last }}
        </UButton>
        <UButton
          v-if="at > 0"
          color="neutral"
          variant="outline"
          @click="go(-1)"
        >
          {{ t('round.previous') }}
        </UButton>
        <UButton
          color="neutral"
          variant="ghost"
          @click="next(true)"
        >
          {{ t('card.skip') }}
        </UButton>
      </div>
    </template>
  </UCard>
</template>
