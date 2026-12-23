<script setup lang="ts">
const { t } = useI18n()
const { user, register, signOut } = useAuth()
interface Passkey { id: string, label: string | null, createdAt: string }
const passkeys = ref<Passkey[]>([])
const label = ref('')
const error = ref('')
const busy = ref(false)

async function load() {
  passkeys.value = await api<Passkey[]>('/api/account/passkeys')
}
onMounted(load)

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
    <ul class="mt-3 space-y-2">
      <li
        v-for="passkey in passkeys"
        :key="passkey.id"
        class="flex items-center justify-between border-t border-default pt-2"
      >
        <span>{{ passkey.label || t('account.unnamed') }} <span class="text-sm text-muted">{{ passkey.createdAt.slice(0, 10) }}</span></span>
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
      <UFormField :label="t('account.label')">
        <UInput v-model="label" />
      </UFormField>
      <UButton
        type="submit"
        :loading="busy"
      >
        {{ t('account.add') }}
      </UButton>
    </form>
    <UAlert
      v-if="error"
      class="mt-4"
      role="alert"
      color="error"
      :title="error"
    />
    <UButton
      class="mt-10"
      color="neutral"
      variant="outline"
      @click="signOut"
    >
      {{ t('nav.signOut') }}
    </UButton>
  </UContainer>
</template>
