<script setup lang="ts">
import type { Reply, Thread } from '~~/server/comments/comments'

// One comment or proposal with the answers under it. The server says in `can` what this person may do; a button that
// does nothing for them is not shown.
const props = defineProps<{ projectId: string, thread: Thread }>()
const emit = defineEmits<{ take: [thread: Thread] }>()
const { t, locale } = useI18n()
const base = computed(() => `/api/projects/${props.projectId}/comments`)
const doing = ref<{ what: 'edit' | 'remove' | 'reply', id: string } | null>(null)
const error = ref('')
const is = (what: string, id: string) => doing.value?.what === what && doing.value.id === id
const day = (at: string) => new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium' }).format(new Date(at))

async function act(work: () => Promise<unknown>) {
  error.value = ''
  try {
    await work()
    doing.value = null
  } catch (e) {
    error.value = (e as Error).message
  }
}
const write = (id: string) => (text: string) => api(`${base.value}/${id}`, { method: 'PUT', body: { text } })
const reply = (text: string) => api(`${base.value}/${props.thread.id}/replies`, { method: 'POST', body: { text } })
const remove = (id: string) => act(() => api(`${base.value}/${id}`, { method: 'DELETE' }))
const close = (closed: boolean) => act(() => api(`${base.value}/${props.thread.id}/closed`, { method: 'PUT', body: { closed } }))
const all = computed<(Thread | Reply)[]>(() => [props.thread, ...props.thread.replies])
</script>

<template>
  <div
    class="border-l-2 border-default pl-3 text-sm"
    data-testid="comment"
  >
    <div
      v-for="(said, i) in all"
      :key="said.id"
      :class="i ? 'ml-4 mt-3' : ''"
      :data-testid="i ? 'reply' : undefined"
    >
      <p
        v-if="!i && thread.deleted"
        class="text-muted"
      >
        {{ t('comments.deleted') }}
      </p>
      <template v-else>
        <p class="text-muted">
          <span class="font-medium text-default">{{ said.author }}</span>{{ said.owner ? ` (${t('comments.owner')})` : '' }} · {{ day(said.at) }}{{ said.edited ? ` · ${t('comments.edited')}` : '' }}<span
            v-if="said.unseen"
            class="ml-2 font-medium whitespace-nowrap text-default"
            data-testid="new-comment-mark"
          ><NewMark class="mr-1" />{{ t('comments.new') }}</span>
        </p>
        <CommentForm
          v-if="is('edit', said.id)"
          class="mt-1"
          :label="t('comments.change')"
          :button="t('book.save')"
          :initial="said.text"
          :max="!i && thread.kind === 'proposal' ? 600 : undefined"
          :send="write(said.id)"
          @done="doing = null"
          @cancel="doing = null"
        />
        <template v-else>
          <p
            v-if="!i && thread.kind === 'proposal'"
            class="mt-1 font-medium"
          >
            {{ t('comments.proposes') }}
          </p>
          <p class="mt-1 max-w-[66ch] whitespace-pre-line wrap-anywhere">
            <BrandText
              v-if="!i && thread.kind === 'proposal'"
              :text="said.text"
            />
            <template v-else>
              {{ said.text }}
            </template>
          </p>
        </template>
      </template>
      <p
        v-if="!i && thread.earlierText"
        class="mt-1 max-w-[66ch] text-muted"
        data-testid="earlier-text"
      >
        {{ t(thread.closed === 'taken' ? 'comments.replaced' : 'comments.earlier', { text: thread.earlierText }) }}
      </p>
      <div
        v-if="is('remove', said.id)"
        class="mt-2 flex flex-wrap items-center gap-2"
      >
        <span>{{ t('comments.sure') }}</span>
        <UButton
          size="xs"
          color="error"
          icon="i-heroicons-trash"
          @click="remove(said.id)"
        >
          {{ t('comments.removeNow') }}
        </UButton>
        <UButton
          size="xs"
          color="neutral"
          variant="outline"
          @click="doing = null"
        >
          {{ t('book.cancel') }}
        </UButton>
      </div>
      <div
        v-else-if="!is('edit', said.id) && (said.can.edit || said.can.remove || (!i && thread.can.take))"
        class="mt-1 flex flex-wrap gap-1"
      >
        <UButton
          v-if="!i && thread.can.take"
          size="xs"
          color="neutral"
          variant="outline"
          icon="i-heroicons-pencil"
          @click="emit('take', thread)"
        >
          {{ t('comments.take') }}
        </UButton>
        <UButton
          v-if="said.can.edit"
          size="xs"
          color="neutral"
          variant="ghost"
          icon="i-heroicons-pencil-square"
          @click="doing = { what: 'edit', id: said.id }"
        >
          {{ t('comments.edit') }}
        </UButton>
        <UButton
          v-if="said.can.remove"
          size="xs"
          color="neutral"
          variant="ghost"
          icon="i-heroicons-trash"
          @click="doing = { what: 'remove', id: said.id }"
        >
          {{ t('book.remove') }}
        </UButton>
      </div>
    </div>

    <p
      v-if="thread.closed === 'taken'"
      class="mt-2 flex items-center gap-1 font-medium"
      data-testid="taken"
    >
      <UIcon
        name="i-heroicons-check"
        class="size-4"
      />
      {{ t('comments.taken') }}
    </p>
    <UAlert
      v-if="error"
      class="mt-2"
      role="alert"
      color="error"
      :title="error"
    />
    <CommentForm
      v-if="is('reply', thread.id)"
      class="ml-4 mt-3"
      :label="t('comments.replyLabel')"
      :button="t('comments.replySend')"
      :send="reply"
      @done="doing = null"
      @cancel="doing = null"
    />
    <div
      v-else-if="thread.can.reply || thread.can.close"
      class="mt-2 flex flex-wrap gap-1"
    >
      <UButton
        v-if="thread.can.reply"
        size="xs"
        color="neutral"
        variant="outline"
        icon="i-heroicons-arrow-uturn-left"
        @click="doing = { what: 'reply', id: thread.id }"
      >
        {{ t('comments.reply') }}
      </UButton>
      <UButton
        v-if="thread.can.close"
        size="xs"
        color="neutral"
        variant="outline"
        :icon="thread.closed ? 'i-heroicons-arrow-path' : 'i-heroicons-check'"
        @click="close(!thread.closed)"
      >
        {{ thread.closed ? t('comments.reopen') : t('comments.close') }}
      </UButton>
    </div>
  </div>
</template>
