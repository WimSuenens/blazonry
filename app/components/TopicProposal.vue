<script setup lang="ts">
// What the interviewer understood of a topic, and the lines that go into the book when the owner says yes. The lines on
// screen are the lines that are written.
const props = defineProps<{ projectId: string, proposal: Proposal, sections: string[], owner: boolean, canGoBack: boolean, checking: boolean }>()
const emit = defineEmits<{ approve: [{ text: string, checked: boolean }[]], back: [], change: [string] }>()
const { t } = useI18n()
const { stack } = useBrandFonts(() => props.projectId, () => [props.proposal.fonts])

const lines = reactive(props.proposal.decisions.map(d => ({ text: d.text, checked: false, editing: false })))
const changing = ref(false)
const change = ref('')
const details = computed(() => props.proposal.decisions.every(d => d.detail))
const ready = computed(() => lines.every(l => l.text.trim()))
</script>

<template>
  <UCard data-testid="proposal">
    <template #header>
      <p class="text-sm text-muted">
        {{ sections.join(', ') }}
      </p>
      <h2 class="font-serif text-h3">
        {{ details ? t('proposal.details') : t('proposal.title') }}
      </h2>
    </template>
    <p
      v-if="proposal.understood"
      data-testid="understood"
    >
      <BrandText :text="proposal.understood" />
    </p>
    <ul class="mt-4">
      <li
        v-for="(decision, i) in proposal.decisions"
        :key="i"
        class="border-t border-default py-3"
        data-testid="proposed"
      >
        <UFormField
          v-if="lines[i]!.editing"
          :label="t('proposal.line')"
        >
          <UTextarea
            v-model="lines[i]!.text"
            autoresize
            class="w-full"
          />
        </UFormField>
        <p
          v-else
          class="font-medium wrap-break-word"
        >
          <BrandText :text="lines[i]!.text" />
        </p>
        <p
          v-if="decision.detail && !details"
          class="mt-1 text-sm text-muted"
          data-testid="derived"
        >
          {{ t('proposal.derived') }}
        </p>
        <label
          v-if="decision.customers"
          class="mt-2 flex cursor-pointer items-start gap-2 text-sm"
        >
          <input
            v-model="lines[i]!.checked"
            type="checkbox"
            class="mt-0.5 size-4 shrink-0 accent-primary"
          >
          <span>{{ t('proposal.checked') }} <span class="text-muted">{{ lines[i]!.checked ? '' : t('proposal.assumption') }}</span></span>
        </label>
        <UButton
          v-if="!decision.writes && !lines[i]!.editing"
          class="-ml-2 mt-1"
          size="sm"
          color="neutral"
          variant="ghost"
          icon="i-heroicons-pencil-square"
          @click="lines[i]!.editing = true"
        >
          {{ t('card.edit') }}
        </UButton>
      </li>
    </ul>
    <div
      v-if="proposal.colours.length"
      class="flex h-10 border border-default"
      data-testid="proposed-colours"
    >
      <span
        v-for="c in proposal.colours"
        :key="c.role"
        class="flex-1"
        :style="{ background: c.hex }"
        :title="`${c.name} ${c.hex}`"
      />
    </div>
    <FontPair
      v-if="proposal.fonts.length"
      :fonts="proposal.fonts"
      :stack="stack"
      data-testid="proposed-fonts"
    />
    <form
      v-if="changing"
      class="mt-4"
      @submit.prevent="change.trim() && emit('change', change.trim())"
    >
      <UFormField :label="t('proposal.changeLabel')">
        <UTextarea
          v-model="change"
          autoresize
          class="w-full"
        />
      </UFormField>
      <UButton
        class="mt-2"
        type="submit"
        color="neutral"
        variant="outline"
        :disabled="!change.trim()"
      >
        {{ t('proposal.send') }}
      </UButton>
    </form>
    <p
      v-if="checking"
      class="mt-3 text-sm text-muted"
      role="status"
      data-testid="comparing"
    >
      {{ t('contradiction.comparing') }}
    </p>
    <template #footer>
      <div class="flex flex-wrap gap-2">
        <UButton
          :disabled="!ready || checking"
          :loading="checking"
          @click="emit('approve', lines.map(l => ({ text: l.text.trim(), checked: l.checked })))"
        >
          {{ owner ? t('proposal.approve') : t('proposal.confirm') }}
        </UButton>
        <UButton
          v-if="canGoBack"
          color="neutral"
          variant="outline"
          :disabled="checking"
          @click="emit('back')"
        >
          {{ t('round.previous') }}
        </UButton>
        <UButton
          v-else-if="!changing"
          color="neutral"
          variant="outline"
          @click="changing = true"
        >
          {{ t('proposal.change') }}
        </UButton>
      </div>
    </template>
  </UCard>
</template>
