<script setup lang="ts">
definePageMeta({ auth: 'public', layout: 'door', door: 'draft' })
const { t } = useI18n()
const { register, signedIn, arrival } = useAuth()
const token = String(useRoute().params.token)
const name = ref('')
const error = ref('')
const busy = ref(false)

interface Invite { kind: 'invite' | 'recovery', email: string, role: string, name: string | null, project: string | null }
const invite = ref<Invite | null>(null)
const invalid = ref(false)
onMounted(async () => {
  try {
    invite.value = await api<Invite>(`/api/invite/${token}`)
  } catch {
    invalid.value = true
  }
})

async function submit() {
  error.value = ''
  busy.value = true
  try {
    const user = await register<SessionUser>(`/api/invite/${token}/options`, { name: invite.value?.kind === 'invite' ? name.value : undefined }, `/api/invite/${token}/verify`)
    signedIn(user)
    await navigateTo(await arrival(user))
  } catch (e) {
    error.value = (e as Error).message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div>
    <template v-if="invalid">
      <h1 class="font-serif text-h2">
        {{ t('invite.invalidTitle') }}
      </h1>
      <p
        role="alert"
        class="mt-3"
      >
        {{ t('invite.invalid') }}
      </p>
    </template>
    <template v-else-if="invite">
      <h1 class="font-serif text-h2">
        {{ invite.kind === 'recovery' ? t('invite.recoveryTitle') : t('invite.title') }}
      </h1>
      <p
        v-if="invite.kind === 'recovery'"
        class="mt-3"
      >
        {{ t('invite.recoveryText', { name: invite.name }) }}
      </p>
      <template v-else>
        <p
          v-if="invite.project"
          class="mt-3"
        >
          {{ t('invite.forProject', { project: invite.project }) }}
        </p>
        <p class="mt-3">
          {{ t('invite.asRole', { role: t(`roles.${invite.role}`) }) }}
        </p>
      </template>
      <form
        class="mt-6 space-y-4"
        @submit.prevent="submit"
      >
        <UFormField :label="t('invite.email')">
          <UInput
            :model-value="invite.email"
            class="w-full"
            disabled
          />
        </UFormField>
        <UFormField
          v-if="invite.kind === 'invite'"
          :label="t('invite.name')"
        >
          <UInput
            v-model="name"
            class="w-full"
            autocomplete="name"
            required
          />
        </UFormField>
        <UAlert
          v-if="error"
          role="alert"
          color="error"
          :title="t('invite.failed')"
          :description="error"
        />
        <UButton
          type="submit"
          size="lg"
          :loading="busy"
        >
          {{ invite.kind === 'recovery' ? t('invite.recoveryButton') : t('invite.button') }}
        </UButton>
      </form>
    </template>
    <StillLoading v-else />
  </div>
</template>
