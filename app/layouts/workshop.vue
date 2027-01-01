<script setup lang="ts">
// The workshop: the route of the project on the left, one task in the middle. On a small screen the route is a bar that
// stays on top, and the links of the account come after the task.
const { t } = useI18n()
const route = useRoute()
const localePath = useLocalePath()
const sourceUrl = useSourceUrl()
const ready = useReady()

const id = computed(() => String(route.params.id ?? ''))
const { journey, follow } = useJourney(id)
follow()

const page = computed(() => route.path.replace(/\/$/, '').split('/').pop()!)
// The interview draws the brand itself, and needs the width.
const drawing = computed(() => page.value === 'interview')
const current = computed(() => STEP_PAGES.find(s => s.pages.some(p => p.path === page.value))?.id ?? null)
// The way on, once this step asks nothing more. The project page itself opens with the next step.
const place = (step: string | null) => STEP_PAGES.findIndex(s => s.id === step)
const onward = computed(() => (current.value && journey.value?.next && place(journey.value.next) > place(current.value) ? journey.value.next : null))
</script>

<template>
  <div
    class="flex min-h-screen flex-col lg:grid lg:grid-cols-[250px_minmax(0,1fr)]"
    :class="drawing ? '' : 'xl:grid-cols-[250px_minmax(0,1fr)_340px]'"
  >
    <div
      data-ground="sable"
      class="contents text-inverted lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:overflow-y-auto lg:bg-inverted lg:px-6 lg:py-6"
    >
      <div class="flex items-center justify-between gap-4 bg-inverted px-4 pt-3 lg:block lg:p-0">
        <NuxtLink
          :to="localePath('/projects')"
          class="block w-28 shrink-0 lg:w-36"
          aria-label="Blazonry"
        >
          <BrandLogo variant="mono-argent" />
        </NuxtLink>
        <NuxtLink
          v-if="journey"
          :to="localePath(`/projects/${id}`)"
          class="truncate font-serif font-semibold underline-offset-4 hover:underline lg:mt-8 lg:block lg:whitespace-normal lg:text-h3"
          exact-active-class="text-or"
          data-testid="rail-project"
        >
          {{ journey.name }}
        </NuxtLink>
      </div>
      <ProjectRoute
        class="sticky top-0 z-10 bg-inverted px-3 pt-3 pb-1 lg:static lg:mt-6 lg:p-0"
        :project-id="id"
        :journey="journey"
        :current="current"
      />
      <div class="order-last mt-auto flex flex-wrap items-center gap-x-5 bg-inverted px-4 pt-4 pb-20 text-sm lg:gap-x-4 lg:p-0 lg:pt-4">
        <NuxtLink
          :to="localePath('/projects')"
          class="block py-1 underline-offset-4 hover:underline"
        >
          {{ t('projects.back') }}
        </NuxtLink>
        <NuxtLink
          :to="localePath('/account')"
          class="block py-1 underline-offset-4 hover:underline"
        >
          {{ t('nav.account') }}
        </NuxtLink>
        <SignOutButton class="block py-1" />
        <a
          :href="sourceUrl"
          class="block py-1 underline-offset-4 hover:underline"
        >{{ t('footer.source') }}</a>
        <LanguageLinks class="py-1 lg:-ml-1 lg:w-full" />
      </div>
    </div>
    <main
      class="min-w-0 flex-1 pb-12 lg:pb-24"
      :class="drawing ? '' : 'xl:pb-12'"
    >
      <!-- A project page shows its task once its data is there; until the script runs, this says why it is empty. -->
      <UContainer
        v-if="!ready"
        class="flex max-w-4xl justify-center pt-[20vh]"
      >
        <StillLoading />
      </UContainer>
      <slot />
      <UContainer
        v-if="onward"
        class="max-w-4xl"
        :class="drawing ? 'xl:mx-0 xl:max-w-[30rem]' : ''"
      >
        <p class="flex flex-wrap items-center gap-3 border-t border-default pt-6">
          <span class="text-muted">{{ t('journey.onward') }}</span>
          <UButton
            color="neutral"
            variant="outline"
            trailing-icon="i-heroicons-arrow-right"
            :to="localePath(stepPath(id, onward))"
            data-testid="journey-onward"
          >
            {{ t(`journey.next.${onward}.action`) }}
          </UButton>
        </p>
      </UContainer>
    </main>
    <BrandPanel
      v-if="journey"
      :project-id="id"
      :journey="journey"
      :approving="current === 'approve'"
      :bar="drawing"
    />
  </div>
</template>
