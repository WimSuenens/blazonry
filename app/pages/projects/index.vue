<script setup lang="ts">
import type { Shield } from '~~/server/interview/shield'

const { t } = useI18n()
const { user } = useAuth()
const localePath = useLocalePath()

interface Row { id: string, name: string, mine: boolean, shield: Shield, comments: { open: number, unseen: number } }
const projects = ref<Row[]>([])
const name = ref('')
const { locale } = useI18n()
const language = ref(locale.value)
const languages = [{ label: 'English', value: 'en' }, { label: 'Nederlands', value: 'nl' }, { label: 'Français', value: 'fr' }]
const error = ref('')
const loaded = ref(false)
const ready = useReady()

async function load() {
  projects.value = await api<Row[]>('/api/projects')
  loaded.value = true
}
onMounted(load)

async function create() {
  error.value = ''
  try {
    const project = await api<{ id: string }>('/api/projects', { method: 'POST', body: { name: name.value, language: language.value } })
    await navigateTo(localePath(`/projects/${project.id}`))
  } catch (e) {
    error.value = (e as Error).message
  }
}
</script>

<template>
  <UContainer class="max-w-4xl py-12">
    <h1 class="font-serif text-h2">
      {{ t('projects.title') }}
    </h1>
    <p
      v-if="loaded && !projects.length"
      class="mt-4 text-muted"
      data-testid="projects-empty"
    >
      {{ user?.role === 'admin' ? t('projects.emptyAdmin') : t('projects.empty') }}
    </p>
    <p
      v-if="loaded && !projects.length && user?.role === 'admin'"
      class="mt-2"
    >
      <NuxtLink
        :to="localePath('/admin')"
        class="text-primary underline underline-offset-4"
        data-testid="projects-invite-owner"
      >
        {{ t('admin.invite') }}
      </NuxtLink>
    </p>
    <ul class="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      <li
        v-for="project in projects"
        :key="project.id"
        class="relative flex flex-col items-center rounded-sm border border-default p-6 text-center hover:border-inverted"
        data-testid="project"
      >
        <BrandShield
          :shield="project.shield"
          class="w-32"
        />
        <!-- The link covers the card, so the whole shield opens the project. -->
        <NuxtLink
          :to="localePath(`/projects/${project.id}`)"
          class="mt-4 max-w-full font-serif text-h3 underline-offset-4 wrap-break-word after:absolute after:inset-0 hover:underline"
        >
          {{ project.name }}
        </NuxtLink>
        <span class="mt-1 text-sm text-muted">
          {{ t('shield.count', { count: project.shield.fields.filter(f => f.status === 'approved').length }) }}<template v-if="project.mine">, {{ t('projects.mine') }}</template>
        </span>
        <CommentCount
          v-bind="project.comments"
          class="mt-1 text-sm"
          :class="project.comments.unseen ? 'font-medium' : 'text-muted'"
        />
      </li>
    </ul>
    <form
      v-if="user?.role === 'owner'"
      class="mt-10 flex flex-wrap items-end gap-3"
      @submit.prevent="create"
    >
      <fieldset
        class="contents"
        :disabled="!ready"
      >
        <UFormField :label="t('projects.name')">
          <UInput
            v-model="name"
            required
          />
        </UFormField>
        <label class="grid gap-1 text-sm font-medium">
          {{ t('projects.language') }}
          <SelectField
            v-model="language"
          >
            <option
              v-for="option in languages"
              :key="option.value"
              :value="option.value"
            >
              {{ option.label }}
            </option>
          </SelectField>
        </label>
        <UButton type="submit">
          {{ t('projects.create') }}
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
