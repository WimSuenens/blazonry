<script setup lang="ts">
// Choosing a file, as a button of the app and in its language. The input itself is there for the keyboard and for who
// has the page read aloud; the label around it opens the file window.
defineOptions({ inheritAttrs: false })
defineProps<{ label: string, accept: string, disabled?: boolean, named?: boolean }>()
const emit = defineEmits<{ change: [Event] }>()
const { t } = useI18n()
const name = ref('')

function changed(event: Event) {
  name.value = (event.target as HTMLInputElement).files?.[0]?.name ?? ''
  emit('change', event)
}
</script>

<template>
  <label
    :class="$attrs.class"
    class="relative flex w-fit max-w-full flex-wrap items-center gap-x-3 gap-y-1 text-sm"
  >
    <input
      type="file"
      class="peer sr-only"
      :accept="accept"
      :disabled="disabled"
      v-bind="{ ...$attrs, class: undefined }"
      @change="changed"
    >
    <span class="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-accented bg-default px-2.5 py-1.5 font-medium hover:bg-elevated peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary peer-disabled:cursor-not-allowed peer-disabled:opacity-75">
      <UIcon
        name="i-heroicons-document-plus"
        class="size-4 shrink-0"
      />
      {{ t('file.choose') }}
    </span>
    <span class="sr-only">{{ label }}</span>
    <span
      v-if="named"
      class="min-w-0 wrap-anywhere text-muted"
      data-testid="file-name"
    >{{ name || t('file.none') }}</span>
  </label>
</template>
