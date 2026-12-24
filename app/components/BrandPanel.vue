<script setup lang="ts">
// The brand as it is now, next to the task: the shield, and a sheet in the brand's own colours and type. A click on a
// field or a line of the sheet opens the decisions behind it. On a smaller screen the panel slides up from below.
const props = defineProps<{ projectId: string, journey: Journey, approving: boolean }>()
const { t } = useI18n()
const localePath = useLocalePath()

interface Decision { n: number, status: string, text: string }
const sections = ref<{ heading: string, decisions: Decision[] }[] | null>(null)
const section = ref<string | null>(null)
const up = ref(false)
const busy = ref(false)
const error = ref('')

const load = async () => {
  if (section.value) sections.value = (await api<{ sections: { heading: string, decisions: Decision[] }[] }>(`/api/projects/${props.projectId}/brand`)).sections
}
onProjectChanged(() => load().catch(() => {}))
async function open(name: string | null) {
  error.value = ''
  sections.value = null
  section.value = name
  await load().catch((e: Error) => {
    error.value = e.message
  })
}
watch(() => props.projectId, () => open(null))
const decisions = computed(() => sections.value?.find(s => s.heading === section.value)?.decisions ?? [])

const owner = computed(() => props.journey.access === 'owner')
async function approve(numbers: number[] | 'all') {
  busy.value = true
  error.value = ''
  try {
    await api(`/api/projects/${props.projectId}/approve`, { method: 'POST', body: { decisions: numbers } })
  } catch (e) {
    error.value = (e as Error).message
  } finally {
    busy.value = false
  }
}

const sheet = computed(() => props.journey.sheet)
const approved = computed(() => props.journey.shield.fields.filter(f => f.status === 'approved').length)
const status = (name: string) => props.journey.shield.fields.find(f => f.section === name)!.status
const palette = computed(() => props.journey.shield.palette)
const ground = computed(() => (palette.value?.background && palette.value.text ? { background: palette.value.background, color: palette.value.text } : {}))
// The name takes the main colour only where it can be read at that size.
const nameColour = computed(() => {
  const p = palette.value
  return p?.background && p.primary && contrastRatio(p.primary, p.background) >= 3 ? { color: p.primary } : {}
})

// The fonts of the brand, from the files the owner added. Each project has its own names, so none replaces another.
const face = (role: string) => `sheet-${props.projectId}-${role}`
const loaded = new Set<string>()
watch(() => sheet.value.fonts.filter(f => f.file).map(f => f.role), (roles) => {
  if (!import.meta.client) return
  for (const role of roles.filter(r => !loaded.has(face(r)))) {
    loaded.add(face(role))
    new FontFace(face(role), `url(/api/projects/${props.projectId}/fonts/${encodeURIComponent(role)}/file)`, { weight: '100 900' }).load().then(f => document.fonts.add(f)).catch(() => loaded.delete(face(role)))
  }
}, { immediate: true })
const stack = (index: number) => {
  const font = sheet.value.fonts[index] ?? sheet.value.fonts[0]
  return font ? { fontFamily: `"${face(font.role)}", "${font.family.replace(/["\\]/g, '')}", ${font.fallback ?? 'sans-serif'}` } : {}
}
// A new file has the same address, so the address carries what the logo decision says about it.
const logoSrc = computed(() => `/api/projects/${props.projectId}/logo/logo/primary?v=${props.journey.approved.length}-${props.journey.drafts}`)
const rows = computed(() => [
  { section: 'Naming', shown: !!sheet.value.name },
  { section: 'Core message', shown: !!sheet.value.core },
  { section: 'Colour', shown: sheet.value.colours.length > 0 },
  { section: 'Type', shown: sheet.value.fonts.length > 0 },
  { section: 'Logo', shown: sheet.value.logo }
].map(row => ({ ...row, state: row.shown ? status(row.section) : 'empty' as const })))
const name = (heading: string) => t(`sections.${sectionKey(heading)}`)
</script>

<template>
  <aside
    class="fixed inset-x-0 bottom-0 z-20 flex max-h-[86vh] flex-col border-t-2 border-inverted bg-default xl:sticky xl:top-0 xl:z-0 xl:h-screen xl:max-h-none xl:border-l xl:border-t-0 xl:border-default"
    :aria-label="t('shield.title')"
    data-testid="brand-panel"
  >
    <button
      type="button"
      class="flex min-h-14 w-full shrink-0 cursor-pointer items-center justify-between px-4 font-medium xl:hidden"
      :aria-expanded="up"
      aria-controls="brand-panel-body"
      data-testid="brand-panel-handle"
      @click="up = !up"
    >
      <span>{{ t('shield.title') }}</span>
      <span class="flex items-center gap-2 text-sm">
        {{ t('shield.count', { count: approved }) }}
        <UIcon
          :name="up ? 'i-heroicons-chevron-down' : 'i-heroicons-chevron-up'"
          class="size-5"
        />
      </span>
    </button>
    <div
      id="brand-panel-body"
      class="overflow-y-auto px-6 pb-8 xl:block xl:pt-6"
      :class="up ? 'block' : 'hidden'"
      :data-up="up || undefined"
    >
      <BrandShield
        :shield="journey.shield"
        interactive
        :selected="section"
        class="mx-auto block w-52"
        @select="open"
      />
      <p
        class="mt-2 text-center text-sm"
        data-testid="shield-count"
      >
        {{ t('shield.count', { count: approved }) }}
      </p>
      <p class="mt-1 text-center text-xs text-muted">
        {{ t('shield.legend') }}
      </p>
      <UAlert
        v-if="error"
        class="mt-4"
        role="alert"
        color="error"
        :title="error"
      />

      <section
        v-if="section"
        class="mt-5"
        data-testid="panel-section"
      >
        <h2 class="font-serif text-h3">
          {{ name(section) }}
        </h2>
        <p
          v-if="sections && !decisions.length"
          class="mt-2 text-muted"
        >
          {{ t('book.noDecisions') }}
        </p>
        <ul class="mt-3">
          <li
            v-for="decision in decisions"
            :key="decision.n"
            class="border-t border-default py-3"
            data-testid="panel-decision"
          >
            <span class="font-serif font-semibold">D{{ decision.n }}</span>
            <UBadge
              class="ml-2"
              color="neutral"
              :variant="decision.status === 'approved' ? 'solid' : 'outline'"
            >
              {{ t(`status.${decision.status}`) }}
            </UBadge>
            <p class="mt-1 wrap-break-word">
              {{ decision.text }}
            </p>
            <UButton
              v-if="owner && decision.status === 'draft'"
              class="mt-2"
              size="sm"
              color="neutral"
              variant="outline"
              icon="i-heroicons-check"
              :disabled="busy"
              :aria-label="t('shield.approveOne', { number: `D${decision.n}` })"
              @click="approve([decision.n])"
            >
              {{ t('book.approve') }}
            </UButton>
          </li>
        </ul>
        <div class="mt-2 flex flex-wrap gap-3">
          <UButton
            size="sm"
            color="neutral"
            variant="outline"
            data-testid="panel-back"
            @click="open(null)"
          >
            {{ t('shield.back') }}
          </UButton>
          <UButton
            size="sm"
            color="neutral"
            variant="ghost"
            :to="localePath(`/projects/${projectId}/brand`)"
          >
            {{ t('shield.openBook') }}
          </UButton>
        </div>
      </section>

      <div
        v-else
        class="mt-5 divide-y divide-current/15 overflow-hidden rounded-sm border border-default transition-colors duration-500 motion-reduce:transition-none"
        :style="ground"
        data-testid="brand-sheet"
      >
        <button
          v-for="row in rows"
          :key="row.section"
          type="button"
          class="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left hover:bg-current/5"
          :data-testid="`sheet-${row.section.toLowerCase().split(' ')[0]}`"
          @click="open(row.section)"
        >
          <span
            v-if="!row.shown"
            class="text-sm"
          >{{ name(row.section) }}</span>
          <span
            v-else-if="row.section === 'Naming'"
            class="min-w-0 text-3xl leading-tight font-semibold wrap-break-word"
            :style="{ ...stack(0), ...nameColour }"
          >{{ sheet.name }}</span>
          <span
            v-else-if="row.section === 'Core message'"
            class="min-w-0 wrap-break-word"
            :style="stack(1)"
          >{{ sheet.core }}</span>
          <span
            v-else-if="row.section === 'Colour'"
            class="flex h-9 flex-1"
          >
            <span
              v-for="c in sheet.colours"
              :key="c.role"
              class="flex-1 border border-default"
              :style="{ background: c.hex }"
              :title="`${c.name} ${c.hex}`"
            />
          </span>
          <span
            v-else-if="row.section === 'Type'"
            class="min-w-0"
          >
            <span
              class="mr-2 text-2xl font-semibold"
              :style="stack(0)"
            >Aa</span>
            <span :style="stack(1)">{{ sheet.fonts.map(f => f.family).join(', ') }}</span>
          </span>
          <img
            v-else
            :src="logoSrc"
            :alt="name('Logo')"
            class="h-12 max-w-44 object-contain object-left"
          >
          <span
            v-if="row.state !== 'approved'"
            class="shrink-0 rounded-sm border border-current px-1.5 text-xs"
          >{{ t(`shield.state.${row.state}`) }}</span>
        </button>
      </div>

      <UButton
        v-if="owner && journey.drafts && !approving"
        class="mt-4"
        block
        icon="i-heroicons-check-circle"
        :loading="busy"
        data-testid="panel-approve-all"
        @click="approve('all')"
      >
        {{ t('book.approveAll', { count: journey.drafts }, journey.drafts) }}
      </UButton>
    </div>
  </aside>
</template>

<style scoped>
@media (max-width: 79.99rem) and (prefers-reduced-motion: no-preference) {
  [data-up] { animation: rise 0.35s cubic-bezier(0.3, 0.7, 0.2, 1); }
}
@keyframes rise { from { transform: translateY(40px); opacity: 0; } }
</style>
