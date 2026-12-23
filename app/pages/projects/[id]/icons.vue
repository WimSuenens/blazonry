<script setup lang="ts">
const { t } = useI18n()
const localePath = useLocalePath()
const id = String(useRoute().params.id)

interface SetInfo { name: string, prefix: string, source: string }
interface Strokes { px: number, icons: number }
interface Result {
  measured: { spdx: string | null, licence: string | null, grid: number, total: number, strokes: Strokes[] } | null
  reason?: string
  from?: string
  stroke?: number | null
  decided?: number | null
  verdict?: 'ok' | 'mismatch' | 'filled' | 'not-open'
}
interface Overview { canEdit: boolean, sets: SetInfo[], decided: number | null, current: { set: string, size: string | null, stroke: string | null, specimens: number, licenceText: boolean } | null }

const overview = ref<Overview>()
const missing = ref(false)
const error = ref('')
const saved = ref(false)
const busy = ref('')
const results = reactive<Record<string, Result>>({})

async function load() {
  try {
    overview.value = await api<Overview>(`/api/projects/${id}/icons`)
  } catch {
    missing.value = true
  }
}
onMounted(load)

async function act(prefix: string, work: () => Promise<unknown>) {
  error.value = ''
  saved.value = false
  busy.value = prefix
  try {
    await work()
  } catch (e) {
    error.value = (e as Error).message
  } finally {
    busy.value = ''
  }
}
const measure = (prefix: string) => act(prefix, async () => {
  results[prefix] = await api<Result>(`/api/projects/${id}/icons/measure`, { method: 'POST', body: { prefix } })
})
const use = (prefix: string) => act(prefix, async () => {
  await api(`/api/projects/${id}/icons/use`, { method: 'POST', body: { prefix } })
  saved.value = true
  await load()
})
const remove = () => act('remove', async () => {
  await api(`/api/projects/${id}/icons`, { method: 'DELETE' })
  saved.value = true
  await load()
})
</script>

<template>
  <UContainer class="max-w-4xl py-10">
    <NuxtLink
      :to="localePath(`/projects/${id}/export`)"
      class="text-sm text-primary underline underline-offset-4"
    >
      {{ t('icons.back') }}
    </NuxtLink>
    <UAlert
      v-if="missing"
      class="mt-6"
      role="alert"
      color="error"
      :title="t('projects.notFound')"
    />
    <template v-else-if="overview">
      <h1 class="mt-4 font-serif text-h2">
        {{ t('icons.title') }}
      </h1>
      <p class="mt-2 max-w-[66ch]">
        {{ t('icons.intro') }}
      </p>
      <p
        class="mt-2 text-sm"
        data-testid="icons-decided"
      >
        {{ overview.decided === null ? t('icons.noDecided') : t('icons.decided', { stroke: overview.decided }) }}
      </p>
      <p class="mt-2 max-w-[66ch] text-sm text-muted">
        {{ t('icons.network') }}
      </p>
      <UAlert
        v-if="error"
        class="mt-4"
        role="alert"
        color="error"
        :title="error"
        data-testid="icons-error"
      />
      <p
        v-else-if="saved"
        class="mt-4 text-sm"
        role="status"
        data-testid="icons-saved"
      >
        {{ t('icons.saved') }}
      </p>

      <h2 class="mt-8 font-serif text-h3">
        {{ t('icons.current') }}
      </h2>
      <div
        v-if="overview.current"
        data-testid="icons-current"
      >
        <p class="mt-2">
          {{ t('icons.currentLine', { set: overview.current.set, size: overview.current.size ?? '?', stroke: overview.current.stroke ?? '?' }) }}
        </p>
        <p class="mt-1 max-w-[66ch] text-sm text-muted">
          {{ overview.current.specimens && overview.current.licenceText ? t('icons.specimens', { count: overview.current.specimens }) : t('icons.noSpecimens') }}
        </p>
        <UButton
          v-if="overview.canEdit"
          class="mt-2"
          size="sm"
          color="neutral"
          variant="outline"
          icon="i-heroicons-trash"
          :disabled="Boolean(busy)"
          @click="remove"
        >
          {{ t('icons.remove') }}
        </UButton>
      </div>
      <p
        v-else
        class="mt-2 text-muted"
        data-testid="icons-none"
      >
        {{ t('icons.none') }}
      </p>

      <ul class="mt-8 space-y-6">
        <li
          v-for="s in overview.sets"
          :key="s.prefix"
          class="border-t border-default pt-4"
          data-testid="icon-set"
          :data-prefix="s.prefix"
        >
          <h2 class="font-serif text-h3">
            {{ s.name }}
          </h2>
          <p class="text-sm text-muted">
            {{ t('icons.source') }}: {{ s.source }}
          </p>
          <template v-if="overview.canEdit">
            <UButton
              class="mt-2"
              size="sm"
              color="neutral"
              variant="outline"
              icon="i-heroicons-scale"
              :loading="busy === s.prefix"
              :disabled="Boolean(busy)"
              @click="measure(s.prefix)"
            >
              {{ t('icons.measure', { set: s.name }) }}
            </UButton>
            <span
              v-if="busy === s.prefix"
              class="ml-2 text-sm"
              role="status"
            >{{ t('icons.measuring') }}</span>
          </template>
          <div
            v-if="results[s.prefix]"
            class="mt-3"
            data-testid="icon-result"
          >
            <p v-if="!results[s.prefix]!.measured">
              {{ t('icons.notMeasured', { why: results[s.prefix]!.reason }) }}
            </p>
            <template v-else>
              <p data-testid="icon-measured">
                {{ results[s.prefix]!.stroke === null
                  ? t(`icons.verdict.filled`)
                  : t('icons.measured', { stroke: results[s.prefix]!.stroke, grid: results[s.prefix]!.measured!.grid, icons: results[s.prefix]!.measured!.strokes[0]?.icons ?? 0, total: results[s.prefix]!.measured!.total, licence: `${results[s.prefix]!.measured!.spdx ?? '?'} (${results[s.prefix]!.measured!.licence ?? '?'})`, from: t(`icons.from.${results[s.prefix]!.from}`) }) }}
              </p>
              <p
                class="mt-1 max-w-[66ch]"
                data-testid="icon-verdict"
              >
                {{ t(`icons.verdict.${results[s.prefix]!.verdict}`, { stroke: results[s.prefix]!.stroke, decided: results[s.prefix]!.decided }) }}
              </p>
              <NuxtLink
                v-if="results[s.prefix]!.verdict === 'mismatch'"
                :to="localePath(`/projects/${id}/brand`)"
                class="mt-1 inline-block text-sm text-primary underline underline-offset-4"
              >
                {{ t('icons.changeDecision') }}
              </NuxtLink>
              <UButton
                v-if="results[s.prefix]!.verdict === 'ok'"
                class="mt-2"
                size="sm"
                icon="i-heroicons-check"
                :disabled="Boolean(busy)"
                data-testid="icon-use"
                @click="use(s.prefix)"
              >
                {{ t('icons.use', { set: s.name }) }}
              </UButton>
            </template>
          </div>
        </li>
      </ul>
      <p class="mt-8 text-sm">
        <NuxtLink
          :to="localePath(`/projects/${id}/own-icons`)"
          class="text-primary underline underline-offset-4"
          data-testid="own-icons-link"
        >
          {{ t('ownIcons.link') }}
        </NuxtLink>
      </p>
    </template>
  </UContainer>
</template>
