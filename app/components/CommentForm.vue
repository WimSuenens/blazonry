<script setup lang="ts">
// One field and one button: for a new comment, an answer, and another wording of either. `send` says what went wrong by
// throwing; then what was written stays in the field.
const props = defineProps<{ label: string, button: string, initial?: string, max?: number, send: (text: string) => Promise<unknown> }>()
const emit = defineEmits<{ done: [], cancel: [] }>()
const { t } = useI18n()
const text = ref(props.initial ?? '')
const error = ref('')
const busy = ref(false)

async function submit() {
  if (busy.value || !text.value.trim()) return
  busy.value = true
  error.value = ''
  try {
    await props.send(text.value)
    emit('done')
  } catch (e) {
    error.value = (e as Error).message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <form
    class="grid gap-2"
    data-testid="comment-form"
    @submit.prevent="submit"
  >
    <UFormField :label="label">
      <UTextarea
        v-model="text"
        autofocus
        autoresize
        :rows="2"
        :maxlength="max ?? 2000"
        class="w-full"
      />
    </UFormField>
    <UAlert
      v-if="error"
      role="alert"
      color="error"
      :title="error"
    />
    <div class="flex gap-2">
      <UButton
        type="submit"
        size="sm"
        :loading="busy"
        :disabled="!text.trim()"
      >
        {{ button }}
      </UButton>
      <UButton
        size="sm"
        color="neutral"
        variant="outline"
        @click="emit('cancel')"
      >
        {{ t('book.cancel') }}
      </UButton>
    </div>
  </form>
</template>
