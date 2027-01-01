<script setup lang="ts">
import type { Thread } from '~~/server/comments/comments'

// The comments at one decision, or about the whole book when no decision is given, and the way to add one.
const props = defineProps<{ projectId: string, threads: Thread[], decision?: { n: number, text: string }, writes: boolean }>()
const emit = defineEmits<{ take: [thread: Thread] }>()
const { t } = useI18n()
const open = computed(() => props.threads.filter(c => !c.closed))
const closed = computed(() => props.threads.filter(c => c.closed))
const unseen = computed(() => closed.value.some(c => c.unseen || c.replies.some(r => r.unseen)))
const adding = ref(false)
const kind = ref<'comment' | 'proposal'>('comment')
// What the person has in front of them when they start. The server refuses the comment when the decision says something
// else by then.
const seen = ref<string>()
function start() {
  kind.value = 'comment'
  seen.value = props.decision?.text
  adding.value = true
}
async function send(text: string) {
  try {
    await api(`/api/projects/${props.projectId}/comments`, { method: 'POST', body: { decision: props.decision?.n ?? null, kind: kind.value, text, seen: seen.value } })
  } catch (error) {
    // The page may be behind: it asks again, and the next try is about the decision it then shows.
    projectChanged()
    throw error
  }
}
watch(() => props.decision?.text, (text) => {
  seen.value = text
})
</script>

<template>
  <div
    v-if="threads.length || writes"
    class="mt-2 space-y-4"
    data-testid="comments"
  >
    <CommentThread
      v-for="thread in open"
      :key="thread.id"
      :project-id="projectId"
      :thread="thread"
      @take="emit('take', $event)"
    />
    <details
      v-if="closed.length"
      class="text-sm"
      data-testid="closed-comments"
    >
      <summary class="cursor-pointer text-muted">
        {{ t('comments.closed', { count: closed.length }, closed.length) }}<span
          v-if="unseen"
          class="ml-2 font-medium text-default"
        ><NewMark class="mr-1" />{{ t('comments.new') }}</span>
      </summary>
      <CommentThread
        v-for="thread in closed"
        :key="thread.id"
        class="mt-3"
        :project-id="projectId"
        :thread="thread"
      />
    </details>
    <template v-if="writes">
      <div
        v-if="adding"
        class="border-l-2 border-default pl-3"
        data-testid="new-comment"
      >
        <fieldset
          v-if="decision"
          class="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-sm"
        >
          <legend class="sr-only">
            {{ t('comments.kind') }}
          </legend>
          <label
            v-for="option in (['comment', 'proposal'] as const)"
            :key="option"
            class="flex items-center gap-2"
          >
            <input
              v-model="kind"
              type="radio"
              :name="`kind-${decision.n}`"
              :value="option"
              class="size-4 accent-primary"
            >
            {{ t(`comments.kinds.${option}`) }}
          </label>
        </fieldset>
        <CommentForm
          :key="kind"
          :label="t(`comments.label.${kind}`)"
          :button="t(`comments.send.${kind}`)"
          :initial="kind === 'proposal' ? decision?.text : ''"
          :max="kind === 'proposal' ? 600 : undefined"
          :send="send"
          @done="adding = false"
          @cancel="adding = false"
        />
      </div>
      <UButton
        v-else
        size="xs"
        color="neutral"
        variant="ghost"
        icon="i-heroicons-chat-bubble-left"
        :aria-label="decision ? t('comments.addTo', { n: `D${decision.n}` }) : undefined"
        @click="start"
      >
        {{ t('comments.add') }}
      </UButton>
    </template>
  </div>
</template>
