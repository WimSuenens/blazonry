<script setup lang="ts">
definePageMeta({ auth: 'public', layout: 'door', door: 'empty' })
const { t } = useI18n()
const { register, signedIn, homeFor, state, refresh } = useAuth()
const localePath = useLocalePath()
const form = reactive({ name: '', email: '', token: '' })
const error = ref('')
const busy = ref(false)
const ready = useReady()

// A finished installation has nothing to set up.
onMounted(async () => {
  await refresh()
  if (!state.value.setupNeeded) await navigateTo(localePath('/login'))
})

async function submit() {
  error.value = ''
  busy.value = true
  try {
    const user = await register<SessionUser>('/api/setup/options', { ...form }, '/api/setup/verify')
    signedIn(user)
    await navigateTo(homeFor(user))
  } catch (e) {
    error.value = (e as Error).message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div>
    <h1 class="font-serif text-h2">
      {{ t('setup.title') }}
    </h1>
    <p class="mt-3">
      {{ t('setup.text') }}
    </p>
    <form
      class="mt-6"
      @submit.prevent="submit"
    >
      <fieldset
        class="space-y-4"
        :disabled="!ready"
      >
        <UFormField :label="t('setup.name')">
          <UInput
            v-model="form.name"
            class="w-full"
            autocomplete="name"
            required
          />
        </UFormField>
        <UFormField :label="t('setup.email')">
          <UInput
            v-model="form.email"
            type="email"
            class="w-full"
            autocomplete="email"
            required
          />
        </UFormField>
        <UFormField :label="t('setup.token')">
          <UInput
            v-model="form.token"
            class="w-full"
            autocomplete="off"
            required
          />
        </UFormField>
        <UAlert
          v-if="error"
          role="alert"
          color="error"
          :title="t('setup.failed')"
          :description="error"
        />
        <UButton
          type="submit"
          size="lg"
          :loading="busy"
        >
          {{ t('setup.button') }}
        </UButton>
      </fieldset>
      <StillLoading v-if="!ready" />
    </form>
  </div>
</template>
