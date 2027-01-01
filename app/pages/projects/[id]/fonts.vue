<script setup lang="ts">
definePageMeta({ layout: 'workshop' })
const { t } = useI18n()
const id = String(useRoute().params.id)

interface FontRow { role: string, family: string, licence: string, file: { name: string, size: number } | null, hasLicenceText: boolean, embedded: boolean, code: string | null, large: boolean }

const fonts = ref<FontRow[]>([])
const canEdit = ref(false)
const loaded = ref(false)
const missing = ref(false)
const error = ref('')
const saved = ref('')
// The font the last action was for: what went wrong is said beside it.
const at = ref('')
const licence = reactive<Record<string, string>>({})

async function load() {
  try {
    const result = await api<{ canEdit: boolean, fonts: FontRow[] }>(`/api/projects/${id}/fonts`)
    fonts.value = result.fonts
    canEdit.value = result.canEdit
    loaded.value = true
  } catch {
    missing.value = true
  }
}
onMounted(load)

async function act(role: string, work: () => Promise<unknown>) {
  error.value = ''
  saved.value = ''
  at.value = role
  try {
    await work()
    saved.value = role
    await load()
  } catch (e) {
    error.value = (e as Error).message
  }
}

const pick = (role: string, event: Event) => act(role, async () => {
  const input = event.target as HTMLInputElement
  const chosen = input.files?.[0]
  if (!chosen) return
  const body = new FormData()
  body.append('file', chosen)
  try {
    await api(`/api/projects/${id}/fonts/${encodeURIComponent(role)}`, { method: 'PUT', body })
  } finally {
    input.value = ''
  }
})
const saveLicence = (role: string) => act(role, async () => {
  await api(`/api/projects/${id}/fonts/${encodeURIComponent(role)}/licence`, { method: 'PUT', body: { text: licence[role] } })
  licence[role] = ''
})
const remove = (role: string) => act(role, () => api(`/api/projects/${id}/fonts/${encodeURIComponent(role)}`, { method: 'DELETE' }))
const kb = (bytes: number) => Math.max(1, Math.round(bytes / 1000))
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
    <template v-else-if="loaded">
      <h1 class="font-serif text-h2">
        {{ t('fonts.title') }}
      </h1>
      <p class="mt-2 max-w-[66ch]">
        {{ t('fonts.intro') }}
      </p>
      <p
        v-if="!fonts.length"
        class="mt-6 text-muted"
        data-testid="fonts-none"
      >
        {{ t('fonts.none') }}
      </p>
      <ul class="mt-6 space-y-8">
        <li
          v-for="font in fonts"
          :key="font.role"
          class="border-t border-default pt-4"
          data-testid="font"
        >
          <h2 class="font-serif text-h3">
            {{ font.family }}
            <span class="text-base font-normal text-muted">· {{ font.role }} · {{ t(`fonts.licence.${font.licence}`) }}</span>
          </h2>
          <p
            v-if="font.licence !== 'open'"
            class="mt-2 text-sm text-muted"
          >
            {{ t(`fonts.noFile.${font.licence}`) }}
          </p>
          <template v-else>
            <p
              class="mt-2 flex items-center gap-2"
              data-testid="font-state"
            >
              <UIcon
                :name="font.embedded ? 'i-heroicons-check-circle' : 'i-heroicons-exclamation-circle'"
                class="size-5 shrink-0"
              />
              <span>{{ font.embedded ? t('fonts.embedded') : t('fonts.notEmbedded', { why: t(`fonts.why.${font.code}`) }) }}</span>
            </p>
            <p
              v-if="font.file"
              class="mt-1 text-sm text-muted"
            >
              {{ t('fonts.fileIs', { name: font.file.name, size: kb(font.file.size) }) }}
              <span v-if="font.large"> {{ t('fonts.large') }}</span>
            </p>
            <template v-if="canEdit">
              <p
                class="mt-3 mb-1 text-sm font-medium"
                aria-hidden="true"
              >
                {{ t('fonts.choose', { family: font.family }) }}
              </p>
              <FileButton
                :label="t('fonts.choose', { family: font.family })"
                accept=".ttf,.otf,.woff2,font/ttf,font/otf,font/woff2"
                @change="pick(font.role, $event)"
              />
              <UAlert
                v-if="error && at === font.role"
                class="mt-2"
                role="alert"
                color="error"
                :title="error"
              />
              <form
                class="mt-3 grid gap-2"
                @submit.prevent="saveLicence(font.role)"
              >
                <label class="grid gap-1 text-sm font-medium">
                  {{ t('fonts.licenceText', { family: font.family }) }}
                  <textarea
                    v-model="licence[font.role]"
                    rows="4"
                    class="border border-default bg-default p-2 font-normal"
                  />
                </label>
                <p class="max-w-[66ch] text-sm text-muted">
                  {{ font.hasLicenceText ? t('fonts.licenceHeld') : t('fonts.licenceHelp') }}
                </p>
                <div class="flex gap-2">
                  <UButton
                    type="submit"
                    size="sm"
                    icon="i-heroicons-arrow-up-tray"
                    :disabled="(licence[font.role] ?? '').trim().length < 20"
                  >
                    {{ t('fonts.saveLicence') }}
                  </UButton>
                  <UButton
                    v-if="font.file"
                    size="sm"
                    color="neutral"
                    variant="outline"
                    icon="i-heroicons-trash"
                    @click="remove(font.role)"
                  >
                    {{ t('fonts.remove') }}
                  </UButton>
                </div>
              </form>
            </template>
          </template>
        </li>
      </ul>
    </template>
  </UContainer>
</template>
