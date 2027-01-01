<script setup lang="ts">
import type { StepId, StepState } from '~~/server/interview/journey'

// The route of a project: five steps, never locked. The step you are in shows its pages.
const props = defineProps<{ projectId: string, journey: Journey | null, current: StepId | null }>()
const { t } = useI18n()
const localePath = useLocalePath()

const stateOf = (id: StepId): StepState => props.journey?.steps.find(s => s.id === id)?.state ?? 'empty'
function hint(id: StepId): string {
  const j = props.journey
  if (!j) return ''
  const say = (key: string, count = 0) => t(`journey.hint.${id}.${key}`, { count, ...j.topics }, count)
  switch (id) {
    case 'tell': return j.sources ? say('some', j.sources) : say('none')
    case 'decide': return j.topics.topics ? say('some') : say('none')
    case 'draw': return stateOf(id) === 'done' ? say('done') : j.drawable ? say('open') : say('needs')
    case 'approve': return stateOf(id) === 'done' ? say('done') : j.drafts ? say('drafts', j.drafts) : stateOf(id) === 'started' ? say('undecided', j.undecided) : say('none')
    case 'use': return stateOf(id) === 'done' ? say('done') : say('open')
  }
}
const pages = computed(() => STEP_PAGES.find(s => s.id === props.current)?.pages ?? [])
const to = (path: string) => localePath(`/projects/${props.projectId}/${path}`)
</script>

<template>
  <nav :aria-label="t('journey.label')">
    <ol class="flex gap-1 lg:block">
      <li
        v-for="step in STEP_PAGES"
        :key="step.id"
        data-step
        class="relative flex-1 lg:pb-5 lg:pl-10"
        :data-testid="`step-${step.id}`"
        :data-state="stateOf(step.id)"
      >
        <NuxtLink
          :to="localePath(stepPath(projectId, step.id))"
          class="flex min-h-12 flex-col items-center gap-1 text-xs font-medium underline-offset-4 hover:underline lg:block lg:min-h-0 lg:text-base"
          :class="step.id === current ? 'text-or font-semibold' : ''"
          :aria-current="step.id === current ? 'step' : undefined"
          :aria-describedby="`hint-${step.id}`"
        >
          <StepShield
            :state="stateOf(step.id)"
            class="h-6 w-5 lg:absolute lg:left-0 lg:top-0 lg:h-[30px] lg:w-[26px]"
          />
          <span>{{ t(`journey.step.${step.id}`) }}<template v-if="step.id === 'approve' && journey?.comments.unseen"><NewMark class="ml-1 text-or lg:hidden" /><span class="sr-only lg:hidden"> {{ t('comments.newOnly', { count: journey.comments.unseen }, journey.comments.unseen) }}</span></template></span>
        </NuxtLink>
        <p
          :id="`hint-${step.id}`"
          class="hidden text-sm leading-snug text-argent/75 lg:block"
          :data-testid="`hint-${step.id}`"
        >
          {{ hint(step.id) }}
        </p>
        <NuxtLink
          v-if="step.id === 'approve' && journey && (journey.comments.open || journey.comments.unseen)"
          :to="to('brand')"
          class="hidden text-sm leading-snug underline underline-offset-4 lg:block"
          :class="journey.comments.unseen ? 'font-medium text-or' : 'text-argent/75'"
          data-testid="rail-comments"
        >
          <CommentCount v-bind="journey.comments" />
        </NuxtLink>
        <ul
          v-if="step.id === current && step.pages.length > 1"
          class="mt-2 hidden space-y-1 text-sm lg:block"
        >
          <li
            v-for="page in step.pages"
            :key="page.path"
          >
            <NuxtLink
              :to="to(page.path)"
              class="underline-offset-4 hover:underline"
              exact-active-class="font-semibold underline"
              :data-testid="`page-${page.path}`"
            >
              {{ t(page.label) }}
            </NuxtLink>
          </li>
        </ul>
      </li>
    </ol>
    <ul
      v-if="pages.length > 1"
      class="flex flex-wrap gap-x-4 border-t border-argent/25 pt-1 text-sm lg:hidden"
    >
      <li
        v-for="page in pages"
        :key="page.path"
      >
        <NuxtLink
          :to="to(page.path)"
          class="block py-2 underline-offset-4 hover:underline"
          exact-active-class="font-semibold underline"
        >
          {{ t(page.label) }}
        </NuxtLink>
      </li>
    </ul>
  </nav>
</template>

<style scoped>
/* The line that ties the steps together, on the wide rail only. */
@media (min-width: 64rem) {
  [data-step]:not(:last-child)::before {
    content: "";
    position: absolute;
    left: 12px;
    top: 34px;
    bottom: 4px;
    border-left: 1.5px solid color-mix(in srgb, var(--brand-background) 40%, var(--brand-text));
  }
}
</style>
