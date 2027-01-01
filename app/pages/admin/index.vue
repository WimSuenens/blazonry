<script setup lang="ts">
definePageMeta({ auth: 'admin' })
const { t } = useI18n()
const { user } = useAuth()

interface Person { id: string, email: string, name: string, role: string, disabled: boolean, passkeys: number, hasKey: boolean }
interface Invitation { id: string, kind: string, email: string, status: string, expiresAt: string }
interface Link { email: string, link: string }
// Where the link shows: under the invitation form, or under the person it lets back in.

const people = ref<Person[]>([])
const invitations = ref<Invitation[]>([])
// Unknown until it is loaded: a switch must not show a position nobody chose.
const fallback = ref<boolean | null>(null)
const keys = reactive<Record<string, string>>({})
const email = ref('')
const link = ref<Link & { person: string | null } | null>(null)
const editing = ref<string | null>(null)
const error = ref('')
const ready = useReady()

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
  link.value = { ...await api<Link>('/api/invitations', { method: 'POST', body: { email: email.value } }), person: null }
  email.value = ''
})
const recover = (id: string) => act(async () => {
  link.value = { ...await api<Link>(`/api/admin/users/${id}/recovery`, { method: 'POST', body: {} }), person: id }
})
const revoke = (id: string) => act(() => api(`/api/invitations/${id}`, { method: 'DELETE' }))
const disable = (person: Person) => act(() => api(`/api/admin/users/${person.id}/disabled`, { method: 'PUT', body: { disabled: !person.disabled } }))
const setKey = (person: Person) => act(async () => {
  await api(`/api/admin/users/${person.id}/key`, { method: 'PUT', body: { key: keys[person.id] } })
  keys[person.id] = ''
  editing.value = null
})
const removeKey = (person: Person) => act(() => api(`/api/admin/users/${person.id}/key`, { method: 'DELETE' }))
const toggleFallback = (value: boolean) => act(() => api('/api/admin/settings', { method: 'PUT', body: { fallbackToInstallationKey: value } }))
const open = computed(() => invitations.value.filter(i => i.status === 'open'))
const closed = computed(() => invitations.value.filter(i => i.status !== 'open'))
const kind = (i: Invitation) => i.kind === 'recovery' ? t('admin.recoveryKind') : t('admin.inviteKind')
function edit(person: Person) {
  editing.value = editing.value === person.id ? null : person.id
  keys[person.id] = ''
}
</script>

<template>
  <UContainer class="py-12">
    <h1 class="font-serif text-h2">
      {{ t('admin.title') }}
    </h1>
    <p class="mt-2 max-w-[60ch]">
      {{ t('admin.text') }}
    </p>
    <UAlert
      v-if="error"
      class="mt-4"
      role="alert"
      color="error"
      :title="error"
    />

    <div class="mt-10 grid items-start gap-12 lg:grid-cols-[1fr_20rem]">
      <!-- First on a phone and for a screen reader: on a new installation, inviting is the one thing to do. -->
      <div class="grid gap-10 lg:order-2">
        <section>
          <h2 class="font-serif text-h3">
            {{ t('admin.invite') }}
          </h2>
          <form
            class="mt-3 grid gap-3"
            @submit.prevent="invite"
          >
            <fieldset
              class="contents"
              :disabled="!ready"
            >
              <UFormField :label="t('admin.email')">
                <UInput
                  v-model="email"
                  type="email"
                  class="w-full"
                  required
                />
              </UFormField>
              <UButton
                type="submit"
                class="justify-self-start"
              >
                {{ t('admin.createLink') }}
              </UButton>
            </fieldset>
          </form>
          <OneTimeLink
            v-if="link && !link.person"
            :email="link.email"
            :link="link.link"
          />
          <ul
            v-if="open.length"
            class="mt-5 border-b border-default"
            :aria-label="t('admin.invitations')"
          >
            <li
              v-for="invitation in open"
              :key="invitation.id"
              class="flex items-center justify-between gap-3 border-t border-default py-2 text-sm"
              data-testid="open-invitation"
            >
              <span class="min-w-0 break-words">{{ invitation.email }}<span class="block text-muted">{{ kind(invitation) }}, {{ t(`status.${invitation.status}`) }}</span></span>
              <UButton
                size="sm"
                color="neutral"
                variant="outline"
                @click="revoke(invitation.id)"
              >
                {{ t('admin.revoke') }}
              </UButton>
            </li>
          </ul>
          <details
            v-if="closed.length"
            class="mt-4 text-sm"
          >
            <summary class="cursor-pointer">
              {{ t('admin.closed', { n: closed.length }) }}
            </summary>
            <ul class="mt-2 space-y-1 text-muted">
              <li
                v-for="invitation in closed"
                :key="invitation.id"
                class="break-words"
              >
                {{ invitation.email }}, {{ kind(invitation) }}, {{ t(`status.${invitation.status}`) }}
              </li>
            </ul>
          </details>
        </section>

        <section>
          <h2 class="font-serif text-h3">
            {{ t('admin.fallbackTitle') }}
          </h2>
          <p class="mt-2 text-sm">
            {{ t('admin.fallbackText') }}
          </p>
          <USwitch
            v-if="fallback !== null"
            class="mt-3"
            :model-value="fallback"
            :label="t('admin.fallbackToggle')"
            @update:model-value="toggleFallback"
          />
          <StillLoading v-if="!ready" />
        </section>
      </div>

      <section>
        <h2 class="font-serif text-h3">
          {{ t('admin.people') }}
        </h2>
        <ul class="mt-3 border-b border-default">
          <li
            v-for="person in people"
            :key="person.id"
            class="border-t border-default py-5"
            data-testid="person"
          >
            <div class="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
              <div class="min-w-0">
                <h3 class="font-serif text-lg font-semibold">
                  {{ person.name }}
                  <UBadge
                    v-if="person.disabled"
                    class="ml-2 font-sans"
                    color="neutral"
                    variant="outline"
                  >
                    {{ t('admin.disabled') }}
                  </UBadge>
                </h3>
                <p class="break-words">
                  {{ person.email }}
                </p>
                <p class="text-sm text-muted">
                  {{ t(`roles.${person.role}`) }} · {{ t('admin.passkeys', { n: person.passkeys }, person.passkeys) }} · {{ person.hasKey ? t('admin.keySet') : t('admin.keyNone') }}
                </p>
              </div>
              <div class="flex flex-wrap gap-2">
                <UButton
                  size="sm"
                  color="neutral"
                  variant="outline"
                  :aria-expanded="editing === person.id"
                  @click="edit(person)"
                >
                  {{ person.hasKey ? t('admin.changeKey') : t('admin.addKey') }}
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
                  variant="ghost"
                  @click="disable(person)"
                >
                  {{ person.disabled ? t('admin.enable') : t('admin.disable') }}
                </UButton>
              </div>
            </div>
            <form
              v-if="editing === person.id"
              class="mt-4 rounded-sm border border-default p-4"
              data-testid="key-form"
              @submit.prevent="setKey(person)"
            >
              <UFormField :label="t('admin.keyLabel', { name: person.name })">
                <UInput
                  v-model="keys[person.id]"
                  type="password"
                  class="w-full max-w-md"
                  autocomplete="off"
                />
              </UFormField>
              <p class="mt-2 max-w-[60ch] text-sm text-muted">
                {{ t('admin.keyText') }}
              </p>
              <div class="mt-3 flex flex-wrap gap-2">
                <UButton
                  type="submit"
                  size="sm"
                  :disabled="!keys[person.id]"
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
              </div>
            </form>
            <OneTimeLink
              v-if="link?.person === person.id"
              :email="link.email"
              :link="link.link"
            />
          </li>
        </ul>
      </section>
    </div>
  </UContainer>
</template>
