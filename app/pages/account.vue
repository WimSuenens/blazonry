<script setup lang="ts">
const { t, locale } = useI18n()
const { user, register } = useAuth()
interface Passkey { id: string, label: string | null, createdAt: string }
const passkeys = ref<Passkey[]>([])
const label = ref('')
const error = ref('')
const busy = ref(false)
const ready = useReady()

async function load() {
  passkeys.value = await api<Passkey[]>('/api/account/passkeys')
}
onMounted(load)
const day = (iso: string) => new Date(iso).toLocaleDateString(locale.value, { dateStyle: 'long' })

async function add() {
  error.value = ''
  busy.value = true
  try {
    await register('/api/account/passkeys/options', {}, '/api/account/passkeys/verify', { label: label.value || undefined })
    label.value = ''
    await load()
  } catch (e) {
    error.value = (e as Error).message
  } finally {
    busy.value = false
  }
}

async function remove(id: string) {
  error.value = ''
  try {
    await api(`/api/account/passkeys/${encodeURIComponent(id)}`, { method: 'DELETE' })
    await load()
  } catch (e) {
    error.value = (e as Error).message
  }
}
</script>

<template>
  <UContainer class="max-w-2xl py-12">
    <h1 class="font-serif text-h2">
      {{ t('account.title') }}
    </h1>
    <p class="mt-2 text-muted">
      {{ user?.name }} · {{ user?.email }} · {{ user ? t(`roles.${user.role}`) : '' }}
    </p>
    <h2 class="mt-8 font-serif text-h3">
      {{ t('account.passkeys') }}
    </h2>
    <p class="mt-2">
      {{ passkeys.length === 1 ? t('account.onlyOne') : t('account.text') }}
    </p>
    <ul class="mt-4 border-b border-default">
      <li
        v-for="passkey in passkeys"
        :key="passkey.id"
        class="flex items-center justify-between gap-4 border-t border-default py-3"
      >
        <span>
          <span class="font-medium">{{ passkey.label || t('account.unnamed') }}</span>
          <span class="block text-sm text-muted">{{ t('account.made', { date: day(passkey.createdAt) }) }}</span>
        </span>
        <UButton
          color="neutral"
          variant="outline"
          size="sm"
          @click="remove(passkey.id)"
        >
          {{ t('account.remove') }}
        </UButton>
      </li>
    </ul>
    <form
      class="mt-5 flex flex-wrap items-end gap-3"
      @submit.prevent="add"
    >
      <fieldset
        class="contents"
        :disabled="!ready"
      >
        <UFormField :label="t('account.label')">
          <UInput v-model="label" />
        </UFormField>
        <UButton
          type="submit"
          :loading="busy"
        >
          {{ t('account.add') }}
        </UButton>
      </fieldset>
    </form>
    <StillLoading v-if="!ready" />
    <UAlert
      v-if="error"
      class="mt-4"
      role="alert"
      color="error"
      :title="error"
    />
  </UContainer>
</template>
