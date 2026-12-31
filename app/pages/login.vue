<script setup lang="ts">
definePageMeta({ auth: 'public', layout: 'door', door: 'approved' })
const { t } = useI18n()
const { signIn, arrival, state } = useAuth()
const route = useRoute()
const localePath = useLocalePath()
const error = ref('')
const busy = ref(false)
const ready = useReady()

async function submit() {
  error.value = ''
  busy.value = true
  try {
    const user = await signIn()
    const next = typeof route.query.next === 'string' && route.query.next.startsWith('/') && !route.query.next.startsWith('//') ? route.query.next : null
    await navigateTo(next ?? await arrival(user))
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
      {{ t('login.title') }}
    </h1>
    <p class="mt-3">
      {{ t('login.text') }}
    </p>
    <UAlert
      v-if="error"
      class="mt-6"
      role="alert"
      color="error"
      :title="t('login.failed')"
      :description="error"
    />
    <UButton
      class="mt-6"
      size="lg"
      :loading="busy"
      :disabled="!ready"
      @click="submit"
    >
      {{ t('login.button') }}
    </UButton>
    <StillLoading v-if="!ready" />
    <p
      v-if="state.setupNeeded"
      class="mt-6 text-sm"
    >
      {{ t('login.noAdmin') }}
      <NuxtLink
        :to="localePath('/setup')"
        class="text-primary underline underline-offset-4"
      >
        {{ t('login.setupLink') }}
      </NuxtLink>
    </p>
  </div>
</template>
