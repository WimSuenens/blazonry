<script setup lang="ts">
// A one-time link that the inviter sends: an invitation or a recovery. Blazonry sends no email.
const props = defineProps<{ email: string, link: string }>()
const { t } = useI18n()
const copied = ref<'yes' | 'no' | null>(null)
watch(() => props.link, () => {
  copied.value = null
})
async function copy() {
  try {
    await navigator.clipboard.writeText(props.link)
    copied.value = 'yes'
  } catch {
    copied.value = 'no'
  }
}
</script>

<template>
  <div
    class="mt-4 rounded-sm border border-inverted p-4"
    data-testid="invitation-link"
  >
    <p class="font-medium">
      {{ t('admin.linkTitle', { email }) }}
    </p>
    <p class="text-sm text-muted">
      {{ t('admin.linkText') }}
    </p>
    <div class="mt-2 flex gap-2">
      <UInput
        :model-value="link"
        readonly
        class="flex-1"
        :aria-label="t('admin.linkTitle', { email })"
      />
      <UButton
        color="neutral"
        variant="outline"
        @click="copy"
      >
        {{ t('admin.copy') }}
      </UButton>
    </div>
    <p
      role="status"
      class="text-sm"
    >
      {{ copied === 'yes' ? t('admin.copied') : copied === 'no' ? t('admin.notCopied') : '' }}
    </p>
  </div>
</template>
