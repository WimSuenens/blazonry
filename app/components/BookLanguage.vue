<script setup lang="ts">
// The language of the brand book, and the way to another one. An empty book changes at once. A book with decisions is
// translated first: the owner reads old and new side by side, rewrites what reads wrong, and only then is it written.
const props = defineProps<{ projectId: string, language: string, decisions: number }>()
const emit = defineEmits<{ changed: [] }>()
const { t, locale } = useI18n()
const nameOf = useLanguageName()

interface Translated { n: number, section: string, text: string, translation: string | null }
const others = computed(() => ['en', 'nl', 'fr'].filter(l => l !== props.language))
const open = ref(false)
const wanted = ref('')
const busy = ref(false)
const error = ref('')
const lines = ref<{ n: number, section: string, was: string, text: string, missing: boolean }[] | null>(null)
const ready = computed(() => !!lines.value?.every(l => l.text.trim()))

function start() {
  wanted.value = others.value.includes(locale.value) ? locale.value : others.value[0]!
  error.value = ''
  lines.value = null
  open.value = true
}
async function act(work: () => Promise<unknown>) {
  busy.value = true
  error.value = ''
  try {
    await work()
  } catch (e) {
    error.value = (e as Error).message
  } finally {
    busy.value = false
  }
}
const write = () => act(async () => {
  await api(`/api/projects/${props.projectId}/language`, { method: 'PUT', body: { language: wanted.value, lines: (lines.value ?? []).map(({ n, was, text }) => ({ n, was, text })) } })
  open.value = false
  lines.value = null
  projectChanged()
  emit('changed')
})
const translate = () => act(async () => {
  const answer = await api<{ lines: Translated[] }>(`/api/projects/${props.projectId}/language/translate`, { method: 'POST', body: { language: wanted.value } })
  lines.value = answer.lines.map(l => ({ n: l.n, section: l.section, was: l.text, text: l.translation ?? '', missing: l.translation === null }))
})
</script>

<template>
  <div
    class="@container"
    data-testid="book-language"
  >
    <UButton
      v-if="!open"
      size="sm"
      color="neutral"
      variant="outline"
      icon="i-heroicons-language"
      @click="start"
    >
      {{ t('language.change') }}
    </UButton>
    <UCard v-else>
      <template #header>
        <h2 class="font-serif text-h3">
          {{ lines ? t('language.compare') : t('language.title') }}
        </h2>
      </template>
      <form
        id="book-language-form"
        @submit.prevent="lines || !decisions ? write() : translate()"
      >
        <fieldset
          v-if="!lines"
          :disabled="busy"
        >
          <legend class="text-sm font-medium">
            {{ t('language.to') }}
          </legend>
          <div class="mt-2 flex flex-wrap gap-5">
            <label
              v-for="code in others"
              :key="code"
              class="flex cursor-pointer items-center gap-2"
            >
              <input
                v-model="wanted"
                type="radio"
                name="book-language"
                :value="code"
                class="size-4 accent-primary"
              >
              <span class="first-letter:uppercase">{{ nameOf(code) }}</span>
            </label>
          </div>
          <p class="mt-3 max-w-[66ch] text-sm text-muted">
            {{ decisions ? t('language.help') : t('language.helpEmpty') }}
          </p>
        </fieldset>
        <template v-else>
          <p class="max-w-[66ch]">
            {{ t('language.compareHelp') }}
          </p>
          <ul class="mt-4">
            <li
              v-for="line in lines"
              :key="line.n"
              class="grid gap-x-6 gap-y-2 border-t border-default py-3 @lg:grid-cols-2"
              data-testid="translated"
            >
              <div>
                <p class="text-sm text-muted">
                  <b class="font-serif text-default">D{{ line.n }}</b> {{ t(`sections.${sectionKey(line.section)}`) }}
                </p>
                <BrandText
                  class="wrap-break-word"
                  :text="line.was"
                />
              </div>
              <div>
                <UTextarea
                  v-model="line.text"
                  autoresize
                  :rows="2"
                  :maxlength="600"
                  class="w-full"
                  :lang="wanted"
                  :disabled="busy"
                  :aria-label="t('language.line', { n: line.n })"
                />
                <p
                  v-if="line.missing && !line.text.trim()"
                  class="mt-1 text-sm text-error"
                >
                  {{ t('language.missing') }}
                </p>
              </div>
            </li>
          </ul>
        </template>
      </form>
      <UAlert
        v-if="error"
        class="mt-4"
        role="alert"
        color="error"
        :title="error"
      />
      <p
        v-if="busy && !lines && decisions"
        class="mt-4 text-sm"
        role="status"
      >
        {{ t('language.working') }}
      </p>
      <template #footer>
        <div class="flex flex-wrap gap-3">
          <UButton
            type="submit"
            form="book-language-form"
            :loading="busy"
            :disabled="busy || (!!lines && !ready)"
          >
            {{ lines ? t('language.accept') : decisions ? t('language.translate') : t('language.change') }}
          </UButton>
          <UButton
            color="neutral"
            variant="ghost"
            :disabled="busy"
            @click="open = false"
          >
            {{ t('language.cancel') }}
          </UButton>
        </div>
      </template>
    </UCard>
  </div>
</template>
