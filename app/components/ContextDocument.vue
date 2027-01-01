<script setup lang="ts">
// A document as context. It is read here, in the browser; the model makes a summary of its text; the owner checks that
// beside the text and only then is it added.
const props = defineProps<{ projectId: string }>()
const emit = defineEmits<{ added: [] }>()
const { t } = useI18n()

const chooser = ref(0)
const busy = ref<'reading' | 'summary' | 'adding' | null>(null)
const error = ref('')
const source = ref<{ name: string, text: string, cut: boolean } | null>(null)
const summary = ref<string | null>(null)
const stray = ref<string[]>([])

async function act(kind: NonNullable<typeof busy.value>, work: () => Promise<unknown>) {
  busy.value = kind
  error.value = ''
  try {
    await work()
  } catch (e) {
    error.value = e instanceof DocumentError ? t(`document.problem.${e.problem}`) : (e as Error).message
  } finally {
    busy.value = null
  }
}
function clear() {
  source.value = null
  summary.value = null
  stray.value = []
  error.value = ''
  chooser.value++
}
function pick(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  source.value = null
  error.value = ''
  if (!file) return
  return act('reading', async () => {
    source.value = { name: file.name, ...await readDocument(file) }
  })
}
const summarise = () => act('summary', async () => {
  const { name, text } = source.value!
  const found = await api<{ summary: string, stray: string[] }>(`/api/projects/${props.projectId}/context/summary`, { method: 'POST', body: { name: name.slice(0, 200), text } })
  summary.value = found.summary
  stray.value = found.stray
})
const add = () => act('adding', async () => {
  await api(`/api/projects/${props.projectId}/context`, { method: 'POST', body: { kind: 'text', file: source.value!.name.slice(0, 200), text: summary.value } })
  clear()
  emit('added')
})
</script>

<template>
  <form
    class="mt-8 border-t border-default pt-6"
    data-testid="context-document"
    @submit.prevent="summary === null ? summarise() : add()"
  >
    <h2 class="font-serif text-h3">
      {{ t('document.title') }}
    </h2>
    <p class="mt-2 max-w-[66ch] text-sm text-muted">
      {{ t('document.help') }}
    </p>
    <FileButton
      v-if="summary === null"
      :key="chooser"
      class="mt-3"
      :label="t('document.label')"
      accept=".docx,.pdf,.txt,.md,application/pdf,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      :disabled="!!busy"
      named
      @change="pick"
    />
    <p
      v-if="source?.cut"
      class="mt-3 max-w-[66ch] text-sm"
      data-testid="document-cut"
    >
      {{ t('document.cut') }}
    </p>
    <template v-if="source && summary !== null">
      <p class="mt-3 font-medium wrap-anywhere">
        {{ source.name }}
      </p>
      <p
        v-if="stray.length"
        class="mt-2 max-w-[66ch] border-l-2 border-error pl-3 text-sm"
        data-testid="document-stray"
      >
        {{ t('document.stray', { numbers: stray.join(', ') }) }}
      </p>
      <label class="mt-3 grid gap-1 text-sm font-medium">
        {{ t('document.summary') }}
        <span class="font-normal text-muted">{{ t('document.check') }}</span>
        <UTextarea
          v-model="summary"
          autoresize
          :rows="8"
          :maxlength="20000"
          class="w-full font-normal"
          :disabled="!!busy"
          data-testid="document-summary"
        />
      </label>
      <details class="mt-3 text-sm">
        <summary class="cursor-pointer font-medium">
          {{ t('document.source') }}
        </summary>
        <div
          class="mt-2 max-h-96 overflow-y-auto border border-default p-3 whitespace-pre-line wrap-anywhere"
          tabindex="0"
          role="region"
          :aria-label="t('document.source')"
          data-testid="document-text"
        >
          {{ source.text }}
        </div>
      </details>
    </template>
    <UAlert
      v-if="error"
      class="mt-3"
      role="alert"
      color="error"
      :title="error"
    />
    <p
      v-if="busy === 'summary' || busy === 'reading'"
      class="mt-6 flex items-center justify-center gap-2 text-muted"
      role="status"
      data-testid="document-working"
    >
      <UIcon
        name="i-heroicons-arrow-path"
        class="size-5 shrink-0 animate-spin motion-reduce:animate-none"
        aria-hidden="true"
      />
      {{ busy === 'reading' ? t('document.reading') : t('document.working') }}
    </p>
    <div class="mt-3 flex flex-wrap gap-3">
      <UButton
        type="submit"
        :disabled="!source || !!busy || (summary !== null && !summary.trim())"
      >
        {{ summary === null ? t('document.summarise') : t('document.add') }}
      </UButton>
      <UButton
        v-if="summary !== null"
        color="neutral"
        variant="ghost"
        :disabled="!!busy"
        @click="clear"
      >
        {{ t('document.discard') }}
      </UButton>
    </div>
  </form>
</template>
