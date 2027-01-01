<script setup lang="ts">
// The whole book compared with itself, when the owner asks. What clashes is solved here, one at a time; nothing is
// written before the last one.
const props = defineProps<{ projectId: string }>()
const emit = defineEmits<{ changed: [] }>()
const { t } = useI18n()

interface Checked { conflicts: Contradiction[], complete: boolean, more: boolean, decisions: number }
const busy = ref(false)
const error = ref('')
const checked = ref<Checked | null>(null)
const solved = ref(false)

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
const check = () => {
  checked.value = null
  solved.value = false
  return act(async () => {
    checked.value = await api<Checked>(`/api/projects/${props.projectId}/check`, { method: 'POST', body: {} })
  })
}
const solve = ({ texts, changed, held }: Solved) => act(async () => {
  const before = new Map(checked.value!.conflicts.flatMap(c => c.parties.map(p => [p.id, p.text])))
  const changes = Object.entries(changed).filter(([id]) => texts[id] !== before.get(id)).map(([id, why]) => ({ n: Number(id.slice(1)), was: before.get(id)!, text: texts[id]!, why }))
  await api(`/api/projects/${props.projectId}/check`, { method: 'PUT', body: { changes, held } })
  checked.value = { ...checked.value!, conflicts: [] }
  solved.value = true
  projectChanged()
  emit('changed')
})
</script>

<template>
  <section data-testid="book-check">
    <UButton
      size="sm"
      color="neutral"
      variant="outline"
      icon="i-heroicons-scale"
      :disabled="busy"
      @click="check"
    >
      {{ t('check.start') }}
    </UButton>
    <p class="mt-2 max-w-[66ch] text-sm text-muted">
      {{ t('check.help') }}
    </p>
    <UAlert
      v-if="error"
      class="mt-4"
      role="alert"
      color="error"
      :title="error"
    />
    <p
      v-if="busy && !checked"
      class="mt-6 flex items-center justify-center gap-2 text-muted"
      role="status"
      data-testid="check-working"
    >
      <UIcon
        name="i-heroicons-arrow-path"
        class="size-5 shrink-0 animate-spin motion-reduce:animate-none"
        aria-hidden="true"
      />
      {{ t('check.working') }}
    </p>
    <template v-if="checked">
      <ContradictionCard
        v-if="checked.conflicts.length"
        class="mt-4"
        :contradictions="checked.conflicts"
        owner
        :leave-label="t('check.stop')"
        @solved="solve"
        @back="checked = null"
      />
      <p
        v-else
        class="mt-4"
        role="status"
        data-testid="check-result"
      >
        {{ solved ? (checked.more ? t('check.more') : t('check.solved')) : checked.complete ? t('check.none', { count: checked.decisions }, checked.decisions) : t('check.noneSeen') }}
      </p>
      <p
        v-if="!checked.complete"
        class="mt-2 text-sm text-muted"
        data-testid="check-incomplete"
      >
        {{ t('check.incomplete') }}
      </p>
    </template>
  </section>
</template>
