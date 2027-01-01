<script setup lang="ts">
// Decisions that rest on one that changed. Nothing about them changed yet: the owner says per decision whether it holds.
const props = defineProps<{ projectId: string, reviews: ToReview[] }>()
const emit = defineEmits<{ done: [] }>()
const { t } = useI18n()
// What changed, said once: often one change touches several decisions.
const causes = computed(() => [...new Map(props.reviews.flatMap(r => r.because).filter(b => !b.why).map(b => [b.n, b])).values()])
const editing = ref<number | null>(null)
const text = ref('')
const saving = ref(false)
const error = ref('')

async function settle(decisions: { n: number, text?: string }[]) {
  saving.value = true
  error.value = ''
  try {
    for (const d of decisions) await api(`/api/projects/${props.projectId}/decisions/${d.n}/review`, { method: 'PUT', body: { text: d.text } })
    editing.value = null
  } catch (e) {
    error.value = (e as Error).message
  }
  saving.value = false
  emit('done')
}
function change(r: ToReview) {
  editing.value = r.n
  text.value = r.text
}
</script>

<template>
  <UCard data-testid="reviews">
    <template #header>
      <p class="text-sm text-muted">
        {{ t('again.label') }}
      </p>
      <h2 class="font-serif text-h3">
        {{ t('again.title') }}
      </h2>
    </template>
    <p
      v-for="b in causes"
      :key="b.n"
      class="mb-2 font-medium wrap-break-word"
      data-testid="cause"
    >
      {{ b.text ? t('again.changed', { n: `D${b.n}`, text: b.text }) : t('again.gone', { n: `D${b.n}` }) }}
    </p>
    <p>{{ t('again.text') }}</p>
    <ul class="mt-4">
      <li
        v-for="r in reviews"
        :key="r.n"
        class="border-t border-default py-3"
        data-testid="to-review"
      >
        <p class="wrap-break-word">
          <b class="font-serif">D{{ r.n }}</b> <span class="text-muted">{{ t(`sections.${sectionKey(r.section)}`) }}{{ t('colon') }}</span> <BrandText :text="r.text" />
        </p>
        <p
          v-for="b in r.because.filter(x => x.why || causes.length > 1)"
          :key="b.n"
          class="mt-1 text-sm text-muted wrap-break-word"
        >
          {{ b.why ? t('again.against', { n: `D${b.n}`, why: b.why }) : `${t('book.restsOn')} D${b.n}` }}
        </p>
        <form
          v-if="editing === r.n"
          class="mt-2"
          @submit.prevent="text.trim() && settle([{ n: r.n, text: text.trim() }])"
        >
          <UFormField :label="t('proposal.line')">
            <UTextarea
              v-model="text"
              autoresize
              class="w-full"
            />
          </UFormField>
          <div class="mt-2 flex gap-2">
            <UButton
              type="submit"
              size="sm"
              :disabled="saving || !text.trim() || text.trim() === r.text"
            >
              {{ t('again.save') }}
            </UButton>
            <UButton
              size="sm"
              color="neutral"
              variant="outline"
              @click="editing = null"
            >
              {{ t('book.cancel') }}
            </UButton>
          </div>
        </form>
        <div
          v-else
          class="mt-2 flex gap-2"
        >
          <UButton
            size="sm"
            color="neutral"
            variant="outline"
            :disabled="saving"
            :aria-label="t('again.holdsOne', { n: `D${r.n}` })"
            @click="settle([{ n: r.n }])"
          >
            {{ t('again.holds') }}
          </UButton>
          <UButton
            size="sm"
            color="neutral"
            variant="ghost"
            :disabled="saving"
            :aria-label="t('again.changeOne', { n: `D${r.n}` })"
            @click="change(r)"
          >
            {{ t('again.change') }}
          </UButton>
        </div>
      </li>
    </ul>
    <p
      v-if="error"
      role="alert"
      class="text-sm text-error"
    >
      {{ error }}
    </p>
    <template
      v-if="reviews.length > 1 && editing === null"
      #footer
    >
      <UButton
        :disabled="saving"
        @click="settle(reviews.map(r => ({ n: r.n })))"
      >
        {{ t('again.allHold') }}
      </UButton>
    </template>
  </UCard>
</template>
