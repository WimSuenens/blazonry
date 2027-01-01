<script setup lang="ts">
definePageMeta({ layout: 'workshop' })
const { t } = useI18n()
const id = String(useRoute().params.id)

interface TemplateType { id: string, size: string, layouts: { id: string, sections: string[] }[], chosen: { layout: string, note: string, file: string, office: string[] } | null }
interface Overview { canEdit: boolean, draft: boolean, ready: boolean, withoutLogo: boolean, types: TemplateType[] }

const overview = ref<Overview>()
const missing = ref(false)
const error = ref('')
const saved = ref(false)
const busy = ref(false)
// The layout being looked at and the comment being written, per type, before anything is chosen.
const picked = reactive<Record<string, string>>({})
const notes = reactive<Record<string, string>>({})

async function load() {
  try {
    overview.value = await api<Overview>(`/api/projects/${id}/templates`)
    for (const type of overview.value.types) {
      picked[type.id] ??= type.chosen?.layout ?? type.layouts[0]!.id
      notes[type.id] ??= type.chosen?.note ?? ''
    }
  } catch {
    missing.value = true
  }
}
// The Office files wait for the image of the logo; the rest of the page does not.
const preparing = ref(true)
onMounted(async () => {
  await load()
  if (overview.value?.withoutLogo && overview.value.canEdit) {
    await makeLogoImage(id)
    await load()
  }
  preparing.value = false
})
const program = (file: string) => t(`templates.office.${file.split('.').pop()}`)

async function act(work: () => Promise<unknown>) {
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
const choose = (type: string) => act(() => api(`/api/projects/${id}/templates/choose`, { method: 'POST', body: { type, layout: picked[type], note: notes[type] ?? '' } }))
const remove = (type: string) => act(() => api(`/api/projects/${id}/templates/remove`, { method: 'POST', body: { type } }))
const mockup = (type: string, layout: string, section: string) => `/api/projects/${id}/templates/mockup/${type}/${layout}-${section}.svg`
</script>

<template>
  <UContainer class="max-w-5xl py-10">
    <UAlert
      v-if="missing"
      class="mt-6"
      role="alert"
      color="error"
      :title="t('projects.notFound')"
    />
    <template v-else-if="overview">
      <h1 class="font-serif text-h2">
        {{ t('templates.title') }}
      </h1>
      <p class="mt-2 max-w-[66ch]">
        {{ t('templates.intro') }}
      </p>
      <p
        v-if="overview.draft"
        class="mt-2 max-w-[66ch] text-sm text-muted"
        data-testid="templates-draft"
      >
        {{ t('templates.draft') }}
      </p>
      <UAlert
        v-if="!overview.ready"
        class="mt-4"
        color="warning"
        :title="t('templates.notReady')"
        data-testid="templates-not-ready"
      />
      <UAlert
        v-if="error"
        class="mt-4"
        role="alert"
        color="error"
        :title="error"
        data-testid="templates-error"
      />
      <p
        v-else-if="saved"
        class="mt-4 text-sm"
        role="status"
        data-testid="templates-saved"
      >
        {{ t('templates.saved') }}
      </p>

      <section
        v-for="type in overview.types"
        :key="type.id"
        class="mt-10 border-t border-default pt-6"
        data-testid="template-type"
        :data-type="type.id"
      >
        <h2 class="font-serif text-h3">
          {{ t(`templates.type.${type.id}`) }}
        </h2>
        <p class="mt-1 text-sm text-muted">
          {{ t('templates.size', { size: type.size }) }}
        </p>

        <fieldset class="mt-4">
          <legend class="text-sm font-medium">
            {{ t('templates.layout') }}
          </legend>
          <div class="mt-2 grid gap-4 sm:grid-cols-3">
            <label
              v-for="layout in type.layouts"
              :key="layout.id"
              class="grid cursor-pointer content-start gap-2 border p-3"
              :class="picked[type.id] === layout.id ? 'border-primary' : 'border-default'"
            >
              <span class="flex items-center gap-2 text-sm font-medium">
                <input
                  v-model="picked[type.id]"
                  type="radio"
                  :name="`layout-${type.id}`"
                  :value="layout.id"
                  :disabled="!overview.canEdit"
                  :data-testid="`layout-${type.id}-${layout.id}`"
                >
                {{ t(`templates.layoutName.${type.id}-${layout.id}`) }}
              </span>
              <img
                v-for="section in layout.sections"
                :key="section"
                :src="mockup(type.id, layout.id, section)"
                :alt="t('templates.mockupAlt', { layout: t(`templates.layoutName.${type.id}-${layout.id}`), section })"
                class="w-full border border-default bg-white"
              >
            </label>
          </div>
        </fieldset>

        <template v-if="overview.canEdit">
          <label class="mt-4 grid max-w-[66ch] gap-1 text-sm">
            <span class="font-medium">{{ t('templates.note') }}</span>
            <textarea
              v-model="notes[type.id]"
              rows="2"
              maxlength="500"
              class="border border-default bg-default p-2"
              :data-testid="`note-${type.id}`"
            />
            <span class="text-muted">{{ t('templates.noteHelp') }}</span>
          </label>
          <div class="mt-3 flex flex-wrap items-center gap-3">
            <UButton
              :disabled="busy"
              icon="i-heroicons-check"
              :data-testid="`choose-${type.id}`"
              @click="choose(type.id)"
            >
              {{ t('templates.choose') }}
            </UButton>
            <UButton
              v-if="type.chosen"
              color="neutral"
              variant="outline"
              icon="i-heroicons-trash"
              :disabled="busy"
              :data-testid="`remove-${type.id}`"
              @click="remove(type.id)"
            >
              {{ t('templates.remove') }}
            </UButton>
          </div>
        </template>

        <p
          v-if="type.chosen"
          class="mt-3 text-sm"
          :data-testid="`chosen-${type.id}`"
        >
          {{ t('templates.chosen') }}
          <a
            class="text-primary underline underline-offset-4"
            :href="`/api/projects/${id}/templates/${type.chosen.file}`"
            target="_blank"
            rel="noopener"
          >{{ type.chosen.file }}</a>
          ·
          <a
            class="text-primary underline underline-offset-4"
            :href="`/api/projects/${id}/templates/${type.chosen.file}?download=1`"
            :download="type.chosen.file"
          >{{ t('export.download') }}</a>
        </p>
        <p
          v-if="type.chosen?.office.length && preparing"
          class="mt-6 flex items-center justify-center gap-2 text-muted"
          role="status"
        >
          <UIcon
            name="i-heroicons-arrow-path"
            class="size-5 shrink-0 animate-spin motion-reduce:animate-none"
            aria-hidden="true"
          />
          {{ t('templates.office.preparing') }}
        </p>
        <p
          v-else-if="type.id === 'email-signature' && type.chosen && overview.withoutLogo && !preparing"
          class="mt-3 max-w-[66ch] text-sm text-muted"
        >
          {{ t('templates.office.signatureWithoutLogo') }}
        </p>
        <div
          v-else-if="type.chosen?.office.length"
          class="mt-3 max-w-[66ch] text-sm"
          :data-testid="`office-${type.id}`"
        >
          <ul class="flex flex-wrap gap-x-6 gap-y-2">
            <li
              v-for="file in type.chosen.office"
              :key="file"
            >
              <a
                class="text-primary underline underline-offset-4"
                :href="`/api/projects/${id}/templates/${file}`"
                :download="file"
              >{{ program(file) }}</a>
            </li>
          </ul>
          <p class="mt-2 text-muted">
            {{ t('templates.office.fonts') }}
            <a
              class="text-primary underline underline-offset-4"
              :href="`/api/projects/${id}/templates/fonts.zip`"
              download
              :data-testid="`fonts-${type.id}`"
            >{{ t('templates.office.getFonts') }}</a>
          </p>
          <p
            v-if="overview.withoutLogo"
            class="mt-2 text-muted"
            data-testid="without-logo"
          >
            {{ t('templates.office.withoutLogo') }}
          </p>
        </div>
      </section>

      <p class="mt-10 max-w-[66ch] text-sm text-muted">
        {{ t('templates.rules') }}
      </p>
    </template>
  </UContainer>
</template>
