<script setup lang="ts">
const { t } = useI18n()
const localePath = useLocalePath()
const id = String(useRoute().params.id)

interface Overview {
  canEdit: boolean
  rules: { stroke: number, size: number, from: string } | null
  directions: { id: string, words: string, idea: string }[]
  concepts: { name: string, cells: { direction: string, drawn: boolean }[] }[]
  placeholder: boolean
  saved: { name: string, direction: string }[]
}

const overview = ref<Overview>()
const missing = ref(false)
const error = ref('')
const saved = ref(false)
const busy = ref(false)
const text = ref('')
const failed = ref<{ direction: string, name: string, problems: string[] }[]>([])
const picks = reactive<Record<string, string>>({})
const stamp = ref(Date.now())

async function load() {
  try {
    overview.value = await api<Overview>(`/api/projects/${id}/icons/own`)
    stamp.value = Date.now()
    for (const c of overview.value.concepts) {
      const first = c.cells.find(x => x.drawn)
      if (!picks[c.name] || !c.cells.find(x => x.direction === picks[c.name])?.drawn) picks[c.name] = first?.direction ?? ''
    }
  } catch {
    missing.value = true
  }
}
onMounted(load)

async function act(work: () => Promise<unknown>, done = true) {
  error.value = ''
  saved.value = false
  busy.value = true
  try {
    await work()
    saved.value = done
    await load()
  } catch (e) {
    error.value = (e as Error).message
  } finally {
    busy.value = false
  }
}
const draw = () => act(async () => {
  failed.value = []
  const result = await api<{ failed: typeof failed.value }>(`/api/projects/${id}/icons/own/draw`, { method: 'POST', body: { concepts: text.value.split('\n') } })
  failed.value = result.failed
}, false)
const save = () => act(() => api(`/api/projects/${id}/icons/own/save`, { method: 'POST', body: { picks: { ...picks } } }))
const remove = () => act(() => api(`/api/projects/${id}/icons/own`, { method: 'DELETE' }))
const src = (kind: string, ref: string) => `/api/projects/${id}/icons/own/${kind}/${ref}.svg?v=${stamp.value}`
</script>

<template>
  <UContainer class="max-w-4xl py-10">
    <NuxtLink
      :to="localePath(`/projects/${id}/icons`)"
      class="text-sm text-primary underline underline-offset-4"
    >
      {{ t('ownIcons.back') }}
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
        {{ t('ownIcons.title') }}
      </h1>
      <p class="mt-2 max-w-[66ch]">
        {{ t('ownIcons.intro') }}
      </p>
      <p
        v-if="overview.rules"
        class="mt-2 text-sm"
        data-testid="own-rules"
      >
        {{ t('ownIcons.rules', { size: overview.rules.size, stroke: overview.rules.stroke, from: t(`ownIcons.from.${overview.rules.from}`) }) }}
      </p>
      <p
        v-else
        class="mt-2 text-sm"
        data-testid="own-no-rules"
      >
        {{ t('ownIcons.noRules') }}
      </p>
      <UAlert
        v-if="error"
        class="mt-4"
        role="alert"
        color="error"
        :title="error"
        data-testid="own-error"
      />
      <p
        v-else-if="saved"
        class="mt-4 text-sm"
        role="status"
        data-testid="own-saved"
      >
        {{ t('ownIcons.saved') }}
      </p>

      <template v-if="overview.canEdit && overview.rules">
        <form
          class="mt-6 grid max-w-xl gap-2"
          @submit.prevent="draw"
        >
          <label class="grid gap-1 text-sm font-medium">
            {{ t('ownIcons.concepts') }}
            <textarea
              v-model="text"
              rows="6"
              class="border border-default bg-default p-2 font-normal"
              data-testid="own-concepts"
            />
          </label>
          <p class="text-sm text-muted">
            {{ t('ownIcons.conceptsHelp') }}
          </p>
          <div class="flex items-center gap-3">
            <UButton
              type="submit"
              icon="i-heroicons-pencil"
              :loading="busy"
              :disabled="busy"
              data-testid="own-draw"
            >
              {{ t('ownIcons.draw') }}
            </UButton>
            <span
              v-if="busy"
              class="text-sm"
              role="status"
            >{{ t('ownIcons.drawing') }}</span>
          </div>
        </form>
      </template>

      <template v-if="overview.concepts.length">
        <p
          v-if="overview.placeholder"
          class="mt-6 max-w-[66ch] text-sm"
          data-testid="own-placeholder"
        >
          {{ t('ownIcons.placeholder') }}
        </p>
        <p
          v-for="f in failed"
          :key="`${f.direction}${f.name}`"
          class="mt-2 text-sm"
          role="status"
        >
          {{ t('ownIcons.failed', { direction: f.direction, name: f.name, why: f.problems.join('; ') }) }}
        </p>
        <div class="mt-4 overflow-x-auto">
          <table
            class="w-full min-w-[34rem] border-collapse text-left"
            data-testid="own-matrix"
          >
            <thead>
              <tr>
                <th class="w-28" />
                <th
                  v-for="d in overview.directions"
                  :key="d.id"
                  class="border-b border-default pb-2 pr-4 align-top font-medium"
                >
                  {{ t(`ownIcons.direction.${d.id}`) }}
                  <span class="block text-sm font-normal text-muted">{{ d.idea }}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="c in overview.concepts"
                :key="c.name"
                data-testid="own-row"
                :data-name="c.name"
              >
                <th class="py-3 pr-3 text-left align-middle font-medium">
                  {{ c.name }}
                </th>
                <td
                  v-for="cell in c.cells"
                  :key="cell.direction"
                  class="py-3 align-middle"
                  data-testid="own-cell"
                  :data-direction="cell.direction"
                >
                  <label
                    v-if="cell.drawn"
                    class="flex items-center gap-3"
                  >
                    <input
                      v-model="picks[c.name]"
                      type="radio"
                      :name="`pick-${c.name}`"
                      :value="cell.direction"
                      :aria-label="t('ownIcons.pick', { name: c.name, direction: cell.direction })"
                      :disabled="!overview.canEdit"
                    >
                    <img
                      :src="src('icon-concept', `${cell.direction}.${c.name}`)"
                      :alt="t('ownIcons.alt', { name: c.name, direction: cell.direction })"
                      class="size-16 border border-default bg-white p-2"
                    >
                  </label>
                  <span
                    v-else
                    class="text-sm text-muted"
                  >{{ t('ownIcons.dropped') }}</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="mt-4 flex items-center gap-3">
          <UButton
            v-if="overview.canEdit"
            icon="i-heroicons-check"
            :disabled="busy"
            data-testid="own-save"
            @click="save"
          >
            {{ t('ownIcons.save') }}
          </UButton>
          <span class="text-sm text-muted">{{ t('ownIcons.again') }}</span>
        </div>
      </template>

      <h2 class="mt-10 font-serif text-h3">
        {{ t('ownIcons.current') }}
      </h2>
      <div
        v-if="overview.saved.length"
        data-testid="own-kept"
      >
        <ul class="mt-3 flex flex-wrap gap-4">
          <li
            v-for="s in overview.saved"
            :key="s.name"
            class="grid justify-items-center gap-1 text-sm"
            data-testid="own-icon"
          >
            <img
              :src="src('icon', s.name)"
              :alt="s.name"
              class="size-12 border border-default bg-white p-2"
            >
            {{ s.name }}
          </li>
        </ul>
        <p class="mt-3 max-w-[66ch] text-sm text-muted">
          {{ t('ownIcons.status') }}
        </p>
        <UButton
          v-if="overview.canEdit"
          class="mt-2"
          size="sm"
          color="neutral"
          variant="outline"
          icon="i-heroicons-trash"
          :disabled="busy"
          @click="remove"
        >
          {{ t('ownIcons.remove') }}
        </UButton>
      </div>
      <p
        v-else
        class="mt-2 text-muted"
        data-testid="own-none"
      >
        {{ t('ownIcons.none') }}
      </p>
    </template>
  </UContainer>
</template>
