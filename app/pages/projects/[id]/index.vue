<script setup lang="ts">
const { t } = useI18n()
const localePath = useLocalePath()
const id = String(useRoute().params.id)

interface Detail {
  id: string
  name: string
  access: 'owner' | 'member' | 'admin-read'
  owner: { name: string }
  members: { id: string, name: string, email?: string }[]
  adminGrant?: boolean
  invitations?: { id: string, email: string, status: string }[]
}
const project = ref<Detail | null>(null)
const state = ref<InterviewState | null>(null)
const missing = ref(false)
const email = ref('')
const link = ref<{ email: string, link: string } | null>(null)
const error = ref('')

async function load() {
  try {
    project.value = await api<Detail>(`/api/projects/${id}`)
    state.value = project.value.access === 'admin-read' ? null : await api<InterviewState>(`/api/projects/${id}/interview`)
  } catch {
    missing.value = true
  }
}
onMounted(load)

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
  link.value = await api('/api/invitations', { method: 'POST', body: { email: email.value, projectId: id } })
  email.value = ''
})
const remove = (userId: string) => act(() => api(`/api/projects/${id}/members/${userId}`, { method: 'DELETE' }))
const grant = () => act(() => api(`/api/projects/${id}/grant`, { method: 'POST', body: {} }))
const revokeGrant = () => act(() => api(`/api/projects/${id}/grant`, { method: 'DELETE' }))
const revoke = (invitationId: string) => act(() => api(`/api/invitations/${invitationId}`, { method: 'DELETE' }))
const copy = (text: string) => navigator.clipboard?.writeText(text)
</script>

<template>
  <UContainer class="max-w-3xl py-12">
    <NuxtLink
      :to="localePath('/projects')"
      class="text-sm text-primary underline underline-offset-4"
    >
      {{ t('projects.back') }}
    </NuxtLink>
    <UAlert
      v-if="missing"
      class="mt-6"
      role="alert"
      color="error"
      :title="t('projects.notFound')"
    />
    <template v-else-if="project">
      <h1 class="mt-4 font-serif text-h2">
        {{ project.name }}
      </h1>
      <p class="mt-2 text-muted">
        {{ t('projects.owner') }}: {{ project.owner.name }}
      </p>
      <UAlert
        v-if="project.access === 'admin-read'"
        class="mt-4"
        color="neutral"
        variant="outline"
        :title="t('projects.readOnly')"
        data-testid="read-only"
      />

      <section class="mt-8">
        <h2 class="font-serif text-h3">
          {{ t('projects.brand') }}
        </h2>
        <p
          v-if="state && state.mine.total"
          class="mt-2 text-muted"
          data-testid="progress"
        >
          {{ t('interview.progress', { answered: state.mine.answered, total: state.mine.total, skipped: state.mine.skipped }) }}
        </p>
        <div class="mt-3 flex flex-wrap gap-3">
          <UButton
            v-if="project.access !== 'admin-read'"
            :to="localePath(`/projects/${id}/interview`)"
          >
            {{ state && state.mine.answered + state.mine.skipped > 0 ? t('interview.continue') : t('interview.start') }}
          </UButton>
          <UButton
            color="neutral"
            variant="outline"
            :to="localePath(`/projects/${id}/context`)"
          >
            {{ t('projects.contextLink') }}
          </UButton>
          <UButton
            color="neutral"
            variant="outline"
            :to="localePath(`/projects/${id}/brand`)"
          >
            {{ t('projects.bookLink') }}
          </UButton>
          <UButton
            color="neutral"
            variant="outline"
            :to="localePath(`/projects/${id}/presentation`)"
          >
            {{ t('projects.presentation') }}
          </UButton>
          <UButton
            color="neutral"
            variant="outline"
            :to="localePath(`/projects/${id}/export`)"
          >
            {{ t('projects.export') }}
          </UButton>
        </div>
      </section>

      <section class="mt-8">
        <h2 class="font-serif text-h3">
          {{ t('projects.members') }}
        </h2>
        <p
          v-if="!project.members.length"
          class="mt-2 text-muted"
        >
          {{ t('projects.noMembers') }}
        </p>
        <ul class="mt-2 space-y-2">
          <li
            v-for="member in project.members"
            :key="member.id"
            class="flex items-center justify-between border-t border-default pt-2"
          >
            <span>{{ member.name }}<span
              v-if="member.email"
              class="text-muted"
            > · {{ member.email }}</span></span>
            <UButton
              v-if="project.access === 'owner'"
              size="sm"
              color="neutral"
              variant="outline"
              @click="remove(member.id)"
            >
              {{ t('projects.removeMember') }}
            </UButton>
          </li>
        </ul>
      </section>

      <template v-if="project.access === 'owner'">
        <section class="mt-8">
          <h2 class="font-serif text-h3">
            {{ t('projects.invite') }}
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
          <ul class="mt-4 space-y-2">
            <li
              v-for="invitation in project.invitations"
              :key="invitation.id"
              class="flex items-center justify-between border-t border-default pt-2"
            >
              <span>{{ invitation.email }} · {{ t(`status.${invitation.status}`) }}</span>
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

        <section class="mt-8">
          <h2 class="font-serif text-h3">
            {{ t('projects.adminAccess') }}
          </h2>
          <p class="mt-2 max-w-[66ch]">
            {{ t('projects.grantText') }}
          </p>
          <p
            class="mt-2"
            data-testid="grant-state"
          >
            {{ project.adminGrant ? t('projects.grantOn') : t('projects.grantOff') }}
          </p>
          <UButton
            v-if="!project.adminGrant"
            class="mt-2"
            @click="grant"
          >
            {{ t('projects.grant') }}
          </UButton>
          <UButton
            v-else
            class="mt-2"
            color="neutral"
            variant="outline"
            @click="revokeGrant"
          >
            {{ t('projects.revokeGrant') }}
          </UButton>
        </section>
      </template>
      <UAlert
        v-if="error"
        class="mt-4"
        role="alert"
        color="error"
        :title="error"
      />
    </template>
  </UContainer>
</template>
