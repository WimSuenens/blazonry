<script setup lang="ts">
const { t } = useI18n()
const { user } = useAuth()
const localePath = useLocalePath()

interface Row { id: string, name: string, mine: boolean }
const projects = ref<Row[]>([])
const name = ref('')
const { locale } = useI18n()
const language = ref(locale.value)
const languages = [{ label: 'English', value: 'en' }, { label: 'Nederlands', value: 'nl' }, { label: 'Français', value: 'fr' }]
const error = ref('')
const loaded = ref(false)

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
  <UContainer class="max-w-3xl py-12">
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
    <ul class="mt-6 space-y-2">
      <li
        v-for="project in projects"
        :key="project.id"
        class="border-t border-default pt-2"
        data-testid="project"
      >
        <NuxtLink
          :to="localePath(`/projects/${project.id}`)"
          class="font-serif text-h3 text-primary underline underline-offset-4"
        >
          {{ project.name }}
        </NuxtLink>
        <span
          v-if="project.mine"
          class="ml-2 text-sm text-muted"
        >{{ t('projects.mine') }}</span>
      </li>
    </ul>
    <form
      v-if="user?.role === 'owner'"
      class="mt-10 flex flex-wrap items-end gap-3"
      @submit.prevent="create"
    >
      <UFormField :label="t('projects.name')">
        <UInput
          v-model="name"
          required
        />
      </UFormField>
      <label class="grid gap-1 text-sm font-medium">
        {{ t('projects.language') }}
        <select
          v-model="language"
          class="h-8 border border-default bg-default px-2 text-sm"
        >
          <option
            v-for="option in languages"
            :key="option.value"
            :value="option.value"
          >
            {{ option.label }}
          </option>
        </select>
      </label>
      <UButton type="submit">
        {{ t('projects.create') }}
      </UButton>
    </form>
    <UAlert
      v-if="error"
      class="mt-4"
      role="alert"
      color="error"
      :title="error"
    />
  </UContainer>
</template>
