<script setup lang="ts">
definePageMeta({ layout: 'workshop' })
const { t } = useI18n()
const inWords = useServerText()
const id = String(useRoute().params.id)

interface Overview { canEdit: boolean, status: string | null, variants: string[], files: { variant: string, origin: string }[], concepts: { id: string, direction: string, idea: string }[], background: string }

const overview = ref<Overview>()
const missing = ref(false)
const error = ref('')
const saved = ref(false)
const busy = ref(false)
// The file the last action was for, so that the answer stands beside its button. Empty for the concepts.
const at = ref('')
const failed = ref<{ id: string, direction: string, problems: string[] }[]>([])
// Concepts and files change under the same address: a counter keeps the browser from showing the old image.
const stamp = ref(Date.now())

async function load() {
  try {
    overview.value = await api<Overview>(`/api/projects/${id}/logo`)
    stamp.value = Date.now()
  } catch {
    missing.value = true
  }
}
onMounted(load)

async function act(variant: string, work: () => Promise<unknown>) {
  at.value = variant
  error.value = ''
  saved.value = false
  busy.value = true
  try {
    await work()
    saved.value = true
    await load()
  } catch (e) {
    error.value = (e as Error).message
  } finally {
    busy.value = false
  }
}

const draw = () => act('', async () => {
  failed.value = []
  const result = await api<{ failed: { id: string, direction: string, problems: string[] }[] }>(`/api/projects/${id}/logo/draw`, { method: 'POST', body: {} })
  failed.value = result.failed
})
const choose = (concept: string) => act('primary', () => api(`/api/projects/${id}/logo/choose`, { method: 'POST', body: { concept } }))
const remove = (variant: string) => act(variant, () => api(`/api/projects/${id}/logo/${variant}`, { method: 'DELETE' }))
const upload = (variant: string, event: Event) => act(variant, async () => {
  const input = event.target as HTMLInputElement
  const chosen = input.files?.[0]
  if (!chosen) return
  const body = new FormData()
  body.append('file', chosen)
  try {
    await api(`/api/projects/${id}/logo/${variant}`, { method: 'PUT', body })
  } finally {
    input.value = ''
  }
})
const file = (variant: string) => overview.value?.files.find(f => f.variant === variant)
// A concept drawn before concepts had a number takes its place in the list.
const number = (id: string, i: number) => (/^\d$/.test(id) ? id : String(i + 1))
const src = (kind: string, ref: string) => `/api/projects/${id}/logo/${kind}/${ref}.svg?v=${stamp.value}`
</script>

<template>
  <UContainer class="max-w-4xl py-10">
    <UAlert
      v-if="missing"
      class="mt-6"
      role="alert"
      color="error"
      :title="t('projects.notFound')"
    />
    <template v-else-if="overview">
      <h1 class="font-serif text-h2">
        {{ t('logo.title') }}
      </h1>
      <p class="mt-2 max-w-[66ch]">
        {{ t('logo.intro') }}
      </p>
      <UAlert
        v-if="error && !at"
        class="mt-4"
        role="alert"
        color="error"
        :title="error"
        data-testid="logo-error"
      />
      <p
        v-else-if="saved && !at"
        class="mt-4 text-sm"
        role="status"
        data-testid="logo-saved"
      >
        {{ t('logo.saved') }}
      </p>

      <h2 class="mt-8 font-serif text-h3">
        {{ t('logo.current') }}
      </h2>
      <p
        v-if="!overview.files.length"
        class="mt-2 text-muted"
        data-testid="logo-none"
      >
        {{ t('logo.none') }}
      </p>
      <p
        v-else-if="overview.status"
        class="mt-2 max-w-[66ch] text-sm"
        data-testid="logo-status"
      >
        {{ t(`logo.status.${overview.status}`) }}
      </p>
      <ul class="mt-4 grid gap-6 sm:grid-cols-3">
        <li
          v-for="variant in overview.variants"
          :key="variant"
          class="border-t border-default pt-3"
          data-testid="logo-variant"
          :data-variant="variant"
        >
          <h3 class="font-medium">
            {{ t(`logo.variant.${variant}`) }}
          </h3>
          <template v-if="file(variant)">
            <img
              :src="src('logo', variant)"
              :alt="t(`logo.variant.${variant}`)"
              class="mt-2 h-24 w-full border border-default object-contain object-left p-2"
              :style="{ background: overview.background }"
            >
            <p class="mt-1 text-sm text-muted">
              {{ t(`logo.origin.${file(variant)!.origin}`) }}
            </p>
          </template>
          <template v-if="overview.canEdit">
            <FileButton
              class="mt-2"
              :label="t('logo.upload', { variant: t(`logo.variant.${variant}`) })"
              accept=".svg,image/svg+xml"
              :disabled="busy"
              @change="upload(variant, $event)"
            />
            <UAlert
              v-if="error && at === variant"
              class="mt-2"
              role="alert"
              color="error"
              :title="error"
              data-testid="logo-error"
            />
            <p
              v-else-if="saved && at === variant"
              class="mt-2 text-sm"
              role="status"
              data-testid="logo-saved"
            >
              {{ t('logo.saved') }}
            </p>
            <UButton
              v-if="file(variant)"
              class="mt-2"
              size="sm"
              color="neutral"
              variant="outline"
              icon="i-heroicons-trash"
              :disabled="busy"
              @click="remove(variant)"
            >
              {{ t('logo.remove') }}
            </UButton>
          </template>
        </li>
      </ul>
      <p class="mt-4 max-w-[66ch] text-sm text-muted">
        {{ t('logo.rules') }}
      </p>

      <template v-if="overview.canEdit">
        <h2 class="mt-10 font-serif text-h3">
          {{ t('logo.concepts') }}
        </h2>
        <p class="mt-2 max-w-[66ch] text-sm">
          {{ t('logo.drawHelp') }}
        </p>
        <div class="mt-3 flex items-center gap-3">
          <UButton
            icon="i-heroicons-pencil"
            :loading="busy && !at"
            :disabled="busy"
            data-testid="logo-draw"
            @click="draw"
          >
            {{ t('logo.draw') }}
          </UButton>
          <span
            v-if="busy && !at"
            class="text-sm"
            role="status"
          >{{ t('logo.drawing') }}</span>
        </div>
        <p
          v-for="f in failed"
          :key="f.id"
          class="mt-2 text-sm"
          role="status"
        >
          {{ t('logo.failed', { direction: `${f.id} · ${t(`logo.direction.${f.direction}`)}`, why: f.problems.map(inWords).join('; ') }) }}
        </p>
        <ul class="mt-4 grid gap-6 sm:grid-cols-3">
          <li
            v-for="(c, i) in overview.concepts"
            :key="c.id"
            class="border-t border-default pt-3"
            data-testid="logo-concept"
            :data-direction="c.direction"
          >
            <h3 class="font-medium">
              {{ number(c.id, i) }} · {{ t(`logo.direction.${c.direction}`) }}
            </h3>
            <img
              :src="src('logo-concept', c.id)"
              :alt="t('logo.conceptAlt', { direction: `${number(c.id, i)}, ${t(`logo.direction.${c.direction}`)}` })"
              class="mt-2 h-24 w-full border border-default object-contain object-left p-2"
              :style="{ background: overview.background }"
            >
            <p class="mt-1 text-sm text-muted">
              {{ c.idea }}
            </p>
            <UButton
              class="mt-2"
              size="sm"
              icon="i-heroicons-check"
              :disabled="busy"
              data-testid="logo-use"
              @click="choose(c.id)"
            >
              {{ t('logo.use') }}
            </UButton>
          </li>
        </ul>
        <p class="mt-4 max-w-[66ch] text-sm text-muted">
          {{ t('logo.fontNote') }}
        </p>
      </template>
    </template>
  </UContainer>
</template>
