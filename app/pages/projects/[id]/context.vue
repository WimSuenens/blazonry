<script setup lang="ts">
definePageMeta({ layout: 'workshop' })
interface Source { id: string, kind: 'text' | 'url', title: string, url: string | null, file: string | null, extract: string, updatedAt: string }

const { t } = useI18n()
const id = String(useRoute().params.id)

const sources = ref<Source[]>([])
const canEdit = ref(false)
const loaded = ref(false)
const missing = ref(false)
const error = ref('')
const busy = ref(false)
const saved = ref('')
const drafts = reactive<Record<string, string>>({})

const START = ['reason', 'existing', 'recognised'] as const
const begin = reactive({ reason: '', existing: '', recognised: '' })
const kept = ref('')
const beginSaved = ref(false)

const text = ref('')
const title = ref('')
const url = ref('')

async function load() {
  try {
    const result = await api<{ sources: Source[], start: typeof begin, canEdit: boolean }>(`/api/projects/${id}/context`)
    sources.value = result.sources
    canEdit.value = result.canEdit
    if (!loaded.value) Object.assign(begin, result.start)
    kept.value = JSON.stringify(result.start)
    for (const source of result.sources) drafts[source.id] = source.extract
    loaded.value = true
  } catch {
    missing.value = true
  }
}
onMounted(load)

async function send(body: object) {
  error.value = ''
  busy.value = true
  try {
    await api(`/api/projects/${id}/context`, { method: 'POST', body })
    text.value = ''
    title.value = ''
    url.value = ''
    await load()
  } catch (e) {
    error.value = (e as Error).message
  } finally {
    busy.value = false
  }
}

async function saveBegin() {
  error.value = ''
  try {
    await api(`/api/projects/${id}/context/start`, { method: 'PUT', body: begin })
    beginSaved.value = true
    await load()
  } catch (e) {
    error.value = (e as Error).message
  }
}

async function save(source: Source) {
  error.value = ''
  try {
    await api(`/api/projects/${id}/context/${source.id}`, { method: 'PUT', body: { extract: drafts[source.id] } })
    saved.value = source.id
    await load()
  } catch (e) {
    error.value = (e as Error).message
  }
}

async function remove(source: Source) {
  error.value = ''
  try {
    await api(`/api/projects/${id}/context/${source.id}`, { method: 'DELETE' })
    await load()
  } catch (e) {
    error.value = (e as Error).message
  }
}
</script>

<template>
  <UContainer class="max-w-3xl py-10">
    <h1 class="font-serif text-h2">
      {{ t('context.title') }}
    </h1>
    <UAlert
      v-if="missing"
      class="mt-6"
      role="alert"
      color="error"
      :title="t('projects.notFound')"
    />
    <template v-else-if="loaded">
      <p class="mt-3">
        {{ t('context.intro') }}
      </p>
      <p class="mt-2 text-sm text-muted">
        {{ t('context.privacy') }} {{ t('context.notDecision') }}
      </p>
      <UAlert
        v-if="error"
        class="mt-4"
        role="alert"
        color="error"
        :title="error"
      />

      <form
        class="mt-8 border-t border-default pt-6"
        data-testid="start-form"
        @submit.prevent="saveBegin"
      >
        <h2 class="font-serif text-h3">
          {{ t('context.start.title') }}
        </h2>
        <label
          v-for="key in START"
          :key="key"
          class="mt-4 grid gap-1 text-sm font-medium"
        >
          {{ t(`context.start.${key}`) }}
          <span class="font-normal text-muted">{{ t(`context.start.${key}Why`) }}</span>
          <textarea
            v-model="begin[key]"
            class="min-h-16 w-full border border-default bg-default p-2 text-base font-normal"
            maxlength="1000"
            :readonly="!canEdit"
          />
        </label>
        <div
          v-if="canEdit"
          class="mt-3 flex items-center gap-3"
        >
          <UButton
            type="submit"
            :disabled="JSON.stringify(begin) === kept"
          >
            {{ t('context.start.save') }}
          </UButton>
          <span
            v-if="beginSaved && JSON.stringify(begin) === kept"
            class="text-sm text-muted"
            role="status"
            data-testid="start-saved"
          >{{ t('context.saved') }}</span>
        </div>
      </form>

      <p
        v-if="!sources.length"
        class="mt-8 text-muted"
        data-testid="context-empty"
      >
        {{ t('context.empty') }}
      </p>
      <ul class="mt-8 space-y-6">
        <li
          v-for="source in sources"
          :key="source.id"
          class="border-t border-default pt-4"
          data-testid="context-source"
        >
          <h2 class="font-serif text-h3">
            {{ source.title }}
          </h2>
          <p class="text-sm text-muted">
            {{ source.kind === 'url' ? t('context.fromUrl', { url: source.url }) : source.file ? t('document.from') : t('context.ownWords') }}
          </p>
          <label class="mt-3 grid gap-1 text-sm font-medium">
            {{ t('context.extract') }}
            <textarea
              v-model="drafts[source.id]"
              class="min-h-32 w-full border border-default bg-default p-2 text-base font-normal"
              maxlength="20000"
              :readonly="!canEdit"
              data-testid="context-extract"
            />
          </label>
          <div
            v-if="canEdit"
            class="mt-2 flex items-center gap-3"
          >
            <UButton
              size="sm"
              :disabled="!drafts[source.id]?.trim() || drafts[source.id] === source.extract"
              @click="save(source)"
            >
              {{ t('context.save') }}
            </UButton>
            <UButton
              size="sm"
              color="neutral"
              variant="ghost"
              @click="remove(source)"
            >
              {{ t('context.remove') }}
            </UButton>
            <span
              v-if="saved === source.id && drafts[source.id] === source.extract"
              class="text-sm text-muted"
              data-testid="context-saved"
            >{{ t('context.saved') }}</span>
          </div>
        </li>
      </ul>

      <p
        v-if="!canEdit"
        class="mt-8 text-sm text-muted"
      >
        {{ t('context.readOnly') }}
      </p>
      <template v-else>
        <form
          class="mt-10 border-t border-default pt-6"
          @submit.prevent="send({ kind: 'text', title: title || undefined, text })"
        >
          <h2 class="font-serif text-h3">
            {{ t('context.textTitle') }}
          </h2>
          <label class="mt-3 grid gap-1 text-sm font-medium">
            {{ t('context.titleLabel') }}
            <input
              v-model="title"
              class="h-8 border border-default bg-default px-2 text-base font-normal"
              maxlength="100"
            >
          </label>
          <label class="mt-3 grid gap-1 text-sm font-medium">
            {{ t('context.textLabel') }}
            <textarea
              v-model="text"
              class="min-h-32 w-full border border-default bg-default p-2 text-base font-normal"
              maxlength="20000"
            />
          </label>
          <UButton
            class="mt-3"
            type="submit"
            :disabled="!text.trim() || busy"
          >
            {{ t('context.addText') }}
          </UButton>
        </form>
        <ContextDocument
          :project-id="id"
          @added="load"
        />
        <form
          class="mt-8 border-t border-default pt-6"
          @submit.prevent="send({ kind: 'url', url })"
        >
          <h2 class="font-serif text-h3">
            {{ t('context.urlTitle') }}
          </h2>
          <label class="mt-3 grid gap-1 text-sm font-medium">
            {{ t('context.urlLabel') }}
            <input
              v-model="url"
              class="h-8 border border-default bg-default px-2 text-base font-normal"
              inputmode="url"
              placeholder="https://"
            >
          </label>
          <UButton
            class="mt-3"
            type="submit"
            :disabled="!url.trim() || busy"
            :loading="busy"
          >
            {{ t('context.addUrl') }}
          </UButton>
        </form>
      </template>
    </template>
  </UContainer>
</template>
