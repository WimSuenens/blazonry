<script setup lang="ts">
// Decisions that cannot both hold, one contradiction at a time. The owner decides; every text that would be written is
// on screen before it is.
const props = defineProps<{ contradictions: Contradiction[], owner: boolean, leaveLabel?: string }>()
const emit = defineEmits<{ solved: [Solved], back: [], show: [string[]] }>()
const { t } = useI18n()

const at = ref(0)
const now = computed(() => props.contradictions[at.value]!)
watch(now, c => emit('show', c.parties.map(p => p.id)), { immediate: true })
const texts = reactive<Record<string, string>>(Object.fromEntries(props.contradictions.flatMap(c => c.parties.map(p => [p.id, p.text]))))
const changed = reactive<Record<string, string>>({})
const leave = ref<Solved['leave']>([])
const held: string[][] = []

const isNew = (id: string) => id.startsWith('L')
const several = computed(() => now.value.parties.filter(p => isNew(p.id)).length > 1)
const label = (id: string) => (!isNew(id) ? id : several.value ? t('contradiction.newLineN', { n: id.slice(1) }) : t('contradiction.newLine'))
// A solution made for a text that an earlier answer replaced is no longer a solution.
const options = computed(() => now.value.options.filter(o => !o.changes.some(c => c.id in changed)))
const title = (keep: string) => (keep !== 'both' ? t('contradiction.keep', { what: label(keep) }) : now.value.parties.length > 1 ? t('contradiction.exception') : t('contradiction.repair'))
const canLeave = computed(() => !props.owner && now.value.parties.some(p => !isNew(p.id)))

const own = ref<Record<string, string> | null>(null)
const mine = computed(() => now.value.parties.filter(p => !p.locked))
const ready = computed(() => !!own.value && Object.values(own.value).every(v => v.trim()) && Object.entries(own.value).some(([id, v]) => v.trim() !== texts[id]))

const heading = useTemplateRef<HTMLElement>('heading')
onMounted(() => heading.value?.focus())
async function next(changes: { id: string, text: string }[]) {
  for (const c of changes) {
    if (c.text.trim() === texts[c.id]) continue
    texts[c.id] = c.text.trim()
    changed[c.id] = now.value.why
  }
  own.value = null
  if (at.value === props.contradictions.length - 1) return emit('solved', { texts: { ...texts }, changed: { ...changed }, leave: leave.value, held })
  at.value++
  await nextTick()
  heading.value?.focus()
}
function pass() {
  if (canLeave.value) {
    const because = Number(now.value.parties.find(p => !isNew(p.id))!.id.slice(1))
    for (const p of now.value.parties) if (isNew(p.id)) leave.value.push({ line: Number(p.id.slice(1)) - 1, because, why: now.value.why })
  } else held.push(now.value.parties.map(p => texts[p.id]!))
  next([])
}
</script>

<template>
  <UCard data-testid="contradiction">
    <template #header>
      <p class="flex justify-between gap-4 text-sm text-muted">
        <span>{{ t('contradiction.label') }}</span>
        <span v-if="contradictions.length > 1">{{ t('contradiction.count', { n: at + 1, total: contradictions.length }) }}</span>
      </p>
      <h2
        ref="heading"
        tabindex="-1"
        class="font-serif text-h3 outline-none"
      >
        {{ now.parties.length > 1 ? t('contradiction.title') : t('contradiction.titleOne') }}
      </h2>
    </template>
    <p data-testid="contradiction-why">
      <BrandText :text="now.why" />
    </p>
    <dl class="mt-4 grid gap-3 sm:grid-cols-2">
      <div
        v-for="p in now.parties"
        :key="p.id"
        class="border-l-2 border-error pl-3"
        data-testid="party"
      >
        <dt class="text-sm text-muted first-letter:uppercase">
          {{ label(p.id) }}, {{ t(`sections.${sectionKey(p.section)}`) }}
        </dt>
        <dd class="font-medium wrap-break-word">
          <BrandText :text="texts[p.id] ?? ''" />
        </dd>
      </div>
    </dl>
    <ul
      v-if="!own && options.length"
      class="mt-5 space-y-2"
    >
      <li
        v-for="(o, i) in options"
        :key="i"
      >
        <button
          type="button"
          class="w-full cursor-pointer rounded-sm border border-default p-3 text-left hover:border-inverted"
          data-testid="solution"
          @click="next(o.changes)"
        >
          <span class="block font-medium">{{ title(o.keep) }}</span>
          <span
            v-for="c in o.changes"
            :key="c.id"
            class="mt-1 block text-sm wrap-break-word"
          ><span class="text-muted">{{ t('contradiction.becomes', { what: label(c.id) }) }}</span> <BrandText :text="c.text" /></span>
        </button>
      </li>
    </ul>
    <form
      v-if="own"
      id="own-form"
      class="mt-5 space-y-3"
      @submit.prevent="ready && next(Object.entries(own).map(([id, text]) => ({ id, text })))"
    >
      <UFormField
        v-for="p in mine"
        :key="p.id"
        :label="label(p.id)"
      >
        <UTextarea
          v-model="own[p.id]"
          autoresize
          class="w-full"
        />
      </UFormField>
    </form>
    <template #footer>
      <div class="flex flex-wrap gap-2">
        <template v-if="own">
          <UButton
            type="submit"
            form="own-form"
            :disabled="!ready"
          >
            {{ t('contradiction.useMine') }}
          </UButton>
          <UButton
            color="neutral"
            variant="outline"
            @click="own = null"
          >
            {{ t('round.previous') }}
          </UButton>
        </template>
        <template v-else>
          <UButton
            v-if="mine.length"
            color="neutral"
            variant="outline"
            @click="own = Object.fromEntries(mine.map(p => [p.id, texts[p.id]!]))"
          >
            {{ t('contradiction.reword') }}
          </UButton>
          <UButton
            color="neutral"
            variant="outline"
            @click="pass"
          >
            {{ canLeave ? t('contradiction.leave') : t('contradiction.asIs') }}
          </UButton>
          <UButton
            color="neutral"
            variant="ghost"
            @click="emit('back')"
          >
            {{ leaveLabel ?? t('round.previous') }}
          </UButton>
        </template>
      </div>
    </template>
  </UCard>
</template>
