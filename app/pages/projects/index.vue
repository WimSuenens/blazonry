<script setup lang="ts">
const { t } = useI18n()
const { user } = useAuth()
const localePath = useLocalePath()

interface Row { id: string, name: string, mine: boolean }
const projects = ref<Row[]>([])
const name = ref('')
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
    const project = await api<{ id: string }>('/api/projects', { method: 'POST', body: { name: name.value } })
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
    >
      {{ user?.role === 'admin' ? t('projects.emptyAdmin') : t('projects.empty') }}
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
