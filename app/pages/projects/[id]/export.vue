<script setup lang="ts">
const { t } = useI18n()
const localePath = useLocalePath()
const id = String(useRoute().params.id)

interface Book { name: string, status: string, version: number, sections: { decisions: { n: number, status: string }[] }[] }
const book = ref<Book | null>(null)
const missing = ref(false)

onMounted(async () => {
  try {
    book.value = await api<Book>(`/api/projects/${id}/brand`)
  } catch {
    missing.value = true
  }
})

const approved = computed(() => book.value?.status === 'approved')
const drafts = computed(() => book.value?.sections.flatMap(s => s.decisions.filter(d => d.status === 'draft').map(d => `D${d.n}`)) ?? [])
const base = `/api/projects/${id}`
const files = computed(() => [
  { key: 'brand', name: 'brand.md', href: `${base}/brand.md`, ready: true },
  { key: 'presentation', name: 'presentation.html', href: `${base}/presentation.html?download=1`, ready: true },
  { key: 'guide', name: 'style-guide.html', href: `${base}/guide.html?download=1`, ready: approved.value },
  { key: 'tokensJson', name: 'brand.tokens.json', href: `${base}/tokens.json`, ready: true },
  { key: 'tokensCss', name: 'brand.tokens.css', href: `${base}/tokens.css`, ready: true }
])
</script>

<template>
  <UContainer class="max-w-4xl py-10">
    <NuxtLink
      :to="localePath(`/projects/${id}`)"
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
    <template v-else-if="book">
      <h1 class="mt-4 font-serif text-h2">
        {{ t('export.title', { name: book.name }) }}
      </h1>
      <p
        class="mt-2 max-w-[66ch] text-muted"
        data-testid="export-facts"
      >
        {{ t('export.facts', { status: t(`status.${book.status}`), version: book.version }) }}
      </p>

      <div class="mt-6">
        <UButton
          :href="`${base}/bundle.zip`"
          external
          icon="i-heroicons-arrow-down-tray"
          data-testid="download-bundle"
        >
          {{ t('export.bundle') }}
        </UButton>
        <p class="mt-2 max-w-[66ch] text-sm text-muted">
          {{ t('export.bundleText') }}
        </p>
      </div>

      <ul class="mt-8 divide-y divide-default border-y border-default">
        <li
          v-for="file in files"
          :key="file.key"
          class="flex flex-wrap items-center justify-between gap-3 py-3"
          :data-testid="`export-${file.key}`"
        >
          <div>
            <p class="font-medium">
              {{ file.name }}
            </p>
            <p class="max-w-[60ch] text-sm text-muted">
              {{ t(`export.what.${file.key}`) }}
            </p>
          </div>
          <UButton
            v-if="file.ready"
            color="neutral"
            variant="outline"
            :href="file.href"
            :download="file.name"
            external
            icon="i-heroicons-arrow-down-tray"
          >
            {{ t('export.download') }}
          </UButton>
          <p
            v-else
            class="max-w-[30ch] text-sm"
            data-testid="guide-needs-approval"
          >
            {{ t('export.needsApproval', { drafts: drafts.join(', ') }) }}
          </p>
        </li>
      </ul>
      <p class="mt-4 text-sm">
        <NuxtLink
          :to="localePath(`/projects/${id}/fonts`)"
          class="text-primary underline underline-offset-4"
        >
          {{ t('export.fontsLink') }}
        </NuxtLink>
        ·
        <NuxtLink
          :to="localePath(`/projects/${id}/logo`)"
          class="text-primary underline underline-offset-4"
          data-testid="logo-link"
        >
          {{ t('export.logoLink') }}
        </NuxtLink>
        ·
        <NuxtLink
          :to="localePath(`/projects/${id}/icons`)"
          class="text-primary underline underline-offset-4"
          data-testid="icons-link"
        >
          {{ t('export.iconsLink') }}
        </NuxtLink>
        ·
        <NuxtLink
          :to="localePath(`/projects/${id}/templates`)"
          class="text-primary underline underline-offset-4"
          data-testid="templates-link"
        >
          {{ t('export.templatesLink') }}
        </NuxtLink>
        ·
        <NuxtLink
          :to="localePath(`/projects/${id}/review`)"
          class="text-primary underline underline-offset-4"
          data-testid="review-link"
        >
          {{ t('export.reviewLink') }}
        </NuxtLink>
      </p>

      <template v-if="approved">
        <h2 class="mt-10 font-serif text-h3">
          {{ t('export.guidePreview') }}
        </h2>
        <iframe
          class="mt-3 h-[70vh] w-full border border-default"
          :src="`${base}/guide.html`"
          :title="t('export.guideFrame')"
          sandbox="allow-scripts"
          data-testid="guide-frame"
        />
      </template>
    </template>
  </UContainer>
</template>
