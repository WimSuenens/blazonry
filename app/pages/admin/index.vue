<script setup lang="ts">
definePageMeta({ auth: 'admin' })
const { t } = useI18n()
const { user } = useAuth()

interface Person { id: string, email: string, name: string, role: string, disabled: boolean, passkeys: number, hasKey: boolean }
interface Invitation { id: string, kind: string, email: string, status: string, expiresAt: string }
interface Link { email: string, link: string }

const people = ref<Person[]>([])
const invitations = ref<Invitation[]>([])
const fallback = ref(true)
const keys = reactive<Record<string, string>>({})
const email = ref('')
const link = ref<Link | null>(null)
const error = ref('')

async function load() {
  people.value = await api<Person[]>('/api/admin/users')
  invitations.value = await api<Invitation[]>('/api/invitations')
  fallback.value = (await api<{ fallbackToInstallationKey: boolean }>('/api/admin/settings')).fallbackToInstallationKey
}
onMounted(load)

// Run an action; show the server's sentence when it fails and reload when it worked.
async function act(work: () => Promise<unknown>) {
  error.value = ''
  try {
    await work()
    await load()
  } catch (e) {
    error.value = (e as Error).message
  }
}

const invite = () => act(async () => {
  link.value = await api<Link>('/api/invitations', { method: 'POST', body: { email: email.value } })
  email.value = ''
})
const recover = (id: string) => act(async () => {
  link.value = await api<Link>(`/api/admin/users/${id}/recovery`, { method: 'POST', body: {} })
})
const revoke = (id: string) => act(() => api(`/api/invitations/${id}`, { method: 'DELETE' }))
const disable = (person: Person) => act(() => api(`/api/admin/users/${person.id}/disabled`, { method: 'PUT', body: { disabled: !person.disabled } }))
const setKey = (person: Person) => act(async () => {
  await api(`/api/admin/users/${person.id}/key`, { method: 'PUT', body: { key: keys[person.id] } })
  keys[person.id] = ''
})
const removeKey = (person: Person) => act(() => api(`/api/admin/users/${person.id}/key`, { method: 'DELETE' }))
const toggleFallback = (value: boolean) => act(() => api('/api/admin/settings', { method: 'PUT', body: { fallbackToInstallationKey: value } }))
const copy = (text: string) => navigator.clipboard?.writeText(text)
</script>

<template>
  <UContainer class="py-12">
    <h1 class="font-serif text-h2">
      {{ t('admin.title') }}
    </h1>
    <UAlert
      v-if="error"
      class="mt-4"
      role="alert"
      color="error"
      :title="error"
    />

    <section class="mt-10">
      <h2 class="font-serif text-h3">
        {{ t('admin.invite') }}
      </h2>
      <form
        class="mt-3 flex flex-wrap items-end gap-3"
        @submit.prevent="invite"
      >
        <UFormField :label="t('admin.email')">
          <UInput
            v-model="email"
            type="email"
            required
          />
        </UFormField>
        <UButton type="submit">
          {{ t('admin.createLink') }}
        </UButton>
      </form>
      <div
        v-if="link"
        class="mt-4 border border-default p-4"
        data-testid="invitation-link"
      >
        <p class="font-medium">
          {{ t('admin.linkTitle', { email: link.email }) }}
        </p>
        <p class="text-sm text-muted">
          {{ t('admin.linkText') }}
        </p>
        <div class="mt-2 flex gap-2">
          <UInput
            :model-value="link.link"
            readonly
            class="flex-1"
            :aria-label="t('admin.linkTitle', { email: link.email })"
          />
          <UButton
            color="neutral"
            variant="outline"
            @click="copy(link.link)"
          >
            {{ t('admin.copy') }}
          </UButton>
        </div>
      </div>
    </section>

    <section class="mt-10">
      <h2 class="font-serif text-h3">
        {{ t('admin.people') }}
      </h2>
      <ul class="mt-3 space-y-4">
        <li
          v-for="person in people"
          :key="person.id"
          class="border-t border-default pt-3"
          data-testid="person"
        >
          <p>
            <span class="font-medium">{{ person.name }}</span> · {{ person.email }} · {{ t(`roles.${person.role}`) }}
            <UBadge
              v-if="person.disabled"
              class="ml-2"
              color="neutral"
              variant="outline"
            >
              {{ t('admin.disabled') }}
            </UBadge>
          </p>
          <p class="text-sm text-muted">
            {{ t('admin.passkeys', { n: person.passkeys }, person.passkeys) }} · {{ person.hasKey ? t('admin.keySet') : t('admin.keyNone') }}
          </p>
          <div class="mt-2 flex flex-wrap items-end gap-2">
            <UFormField :label="t('admin.keyLabel', { name: person.name })">
              <UInput
                v-model="keys[person.id]"
                type="password"
                autocomplete="off"
              />
            </UFormField>
            <UButton
              size="sm"
              :disabled="!keys[person.id]"
              @click="setKey(person)"
            >
              {{ t('admin.setKey') }}
            </UButton>
            <UButton
              v-if="person.hasKey"
              size="sm"
              color="neutral"
              variant="outline"
              @click="removeKey(person)"
            >
              {{ t('admin.removeKey') }}
            </UButton>
            <UButton
              size="sm"
              color="neutral"
              variant="outline"
              @click="recover(person.id)"
            >
              {{ t('admin.recovery') }}
            </UButton>
            <UButton
              v-if="person.id !== user?.id"
              size="sm"
              color="neutral"
              variant="outline"
              @click="disable(person)"
            >
              {{ person.disabled ? t('admin.enable') : t('admin.disable') }}
            </UButton>
          </div>
        </li>
      </ul>
      <p class="mt-3 max-w-[66ch] text-sm text-muted">
        {{ t('admin.keyText') }}
      </p>
    </section>

    <section class="mt-10">
      <h2 class="font-serif text-h3">
        {{ t('admin.fallbackTitle') }}
      </h2>
      <p class="mt-2 max-w-[66ch]">
        {{ t('admin.fallbackText') }}
      </p>
      <USwitch
        class="mt-3"
        :model-value="fallback"
        :label="t('admin.fallbackToggle')"
        @update:model-value="toggleFallback"
      />
    </section>

    <section class="mt-10">
      <h2 class="font-serif text-h3">
        {{ t('admin.invitations') }}
      </h2>
      <ul class="mt-3 space-y-2">
        <li
          v-for="invitation in invitations"
          :key="invitation.id"
          class="flex flex-wrap items-center justify-between gap-2 border-t border-default pt-2"
        >
          <span>{{ invitation.email }} · {{ invitation.kind === 'recovery' ? t('admin.recoveryKind') : t('admin.inviteKind') }} · {{ t(`status.${invitation.status}`) }}</span>
          <UButton
            v-if="invitation.status === 'open'"
            size="sm"
            color="neutral"
            variant="outline"
            @click="revoke(invitation.id)"
          >
            {{ t('admin.revoke') }}
          </UButton>
        </li>
      </ul>
    </section>
  </UContainer>
</template>
