<script setup lang="ts">
import screens from '~/assets/screens.json'

definePageMeta({ layout: 'marketing', auth: 'public' })

const { t, tm, rt, locale } = useI18n()
const sourceUrl = useSourceUrl()
const localePath = useLocalePath()

useSeoMeta({ title: () => t('meta.title'), description: () => t('meta.description'), ogTitle: () => t('meta.title'), ogDescription: () => t('meta.description') })
useHead({ htmlAttrs: { lang: locale } })

type Size = { width: number, height: number }
const sizes = screens as Record<string, Record<string, Size | undefined> | undefined>
const screen = (name: string) => ({ src: `/screens/${locale.value}/${name}.png`, ...sizes[locale.value]?.[name] })

const steps = ['strategy', 'identity', 'expression'] as const
const fileItems = computed(() => (tm('files.items') as unknown[]).map(item => rt(item as never)))
const principles = computed(() => (tm('knowledge.items') as { term: unknown, grade: unknown, text: unknown }[]).map(item => ({
  term: rt(item.term as never),
  grade: rt(item.grade as never),
  text: rt(item.text as never)
})))
</script>

<template>
  <div>
    <section class="py-16 md:py-24">
      <UContainer>
        <p class="inline-block border border-accented px-3 py-1 text-sm">
          {{ t('hero.kicker') }}
        </p>
        <h1 class="mt-6 max-w-[18ch] font-serif text-h1">
          {{ t('hero.title') }}
        </h1>
        <p class="mt-6 max-w-[60ch] text-lg">
          {{ t('hero.lead') }}
        </p>
        <div class="mt-8 flex flex-wrap gap-3">
          <UButton
            size="xl"
            :to="localePath('/projects')"
          >
            {{ t('hero.interview') }}
          </UButton>
          <UButton
            size="xl"
            color="neutral"
            variant="outline"
            :to="sourceUrl"
          >
            {{ t('hero.source') }}
          </UButton>
        </div>
        <p class="mt-6 text-sm text-muted">
          {{ t('hero.status') }}
        </p>
      </UContainer>
    </section>

    <section
      id="how"
      class="scroll-mt-4 border-t border-default py-16"
    >
      <UContainer>
        <h2 class="max-w-[24ch] font-serif text-h2">
          {{ t('how.title') }}
        </h2>
        <p class="mt-4 max-w-[60ch]">
          {{ t('how.intro') }}
        </p>
        <ol class="mt-10 grid gap-8 md:grid-cols-3">
          <li
            v-for="(step, index) in steps"
            :key="step"
            class="border-t-2 border-inverted pt-4"
          >
            <span class="font-serif text-sm font-semibold">0{{ index + 1 }}</span>
            <h3 class="mt-1 font-serif text-h3">
              {{ t(`how.${step}.title`) }}
            </h3>
            <p class="mt-2 max-w-[40ch]">
              {{ t(`how.${step}.text`) }}
            </p>
          </li>
        </ol>
      </UContainer>
    </section>

    <section
      id="why"
      class="scroll-mt-4 border-t border-default py-16"
    >
      <UContainer class="grid items-center gap-10 md:grid-cols-2">
        <div>
          <h2 class="max-w-[22ch] font-serif text-h2">
            {{ t('why.title') }}
          </h2>
          <p class="mt-4 max-w-[60ch]">
            {{ t('why.text') }}
          </p>
        </div>
        <figure>
          <img
            v-bind="screen('question-card')"
            :alt="t('why.caption')"
            loading="lazy"
            class="h-auto w-full border border-default"
          >
          <figcaption class="mt-2 text-sm text-muted">
            {{ t('why.caption') }}
          </figcaption>
        </figure>
      </UContainer>
    </section>

    <section class="border-t border-default py-16">
      <UContainer class="grid items-center gap-10 md:grid-cols-2">
        <figure class="order-2 md:order-1">
          <img
            v-bind="screen('decision-list')"
            :alt="t('decisions.caption')"
            loading="lazy"
            class="h-auto w-full border border-default"
          >
          <figcaption class="mt-2 text-sm text-muted">
            {{ t('decisions.caption') }}
          </figcaption>
        </figure>
        <div class="order-1 md:order-2">
          <h2 class="max-w-[22ch] font-serif text-h2">
            {{ t('decisions.title') }}
          </h2>
          <p class="mt-4 max-w-[60ch]">
            {{ t('decisions.text') }}
          </p>
        </div>
      </UContainer>
    </section>

    <section
      id="files"
      class="scroll-mt-4 border-t border-default py-16"
    >
      <UContainer class="grid items-center gap-10 md:grid-cols-2">
        <div>
          <h2 class="max-w-[22ch] font-serif text-h2">
            {{ t('files.title') }}
          </h2>
          <p class="mt-4 max-w-[60ch]">
            {{ t('files.text') }}
          </p>
          <ul class="mt-6 max-w-[60ch] list-disc space-y-1 pl-5">
            <li
              v-for="item in fileItems"
              :key="item"
            >
              {{ item }}
            </li>
          </ul>
        </div>
        <figure>
          <img
            v-bind="screen('palette-card')"
            :alt="t('files.caption')"
            loading="lazy"
            class="h-auto w-full border border-default"
          >
          <figcaption class="mt-2 text-sm text-muted">
            {{ t('files.caption') }}
          </figcaption>
        </figure>
      </UContainer>
    </section>

    <section class="bg-inverted py-16 text-inverted">
      <UContainer>
        <h2 class="max-w-[24ch] font-serif text-h2">
          {{ t('knowledge.title') }}
        </h2>
        <p class="mt-4 max-w-[60ch]">
          {{ t('knowledge.intro') }}
        </p>
        <ul class="mt-10 grid gap-8 md:grid-cols-3">
          <li
            v-for="principle in principles"
            :key="principle.term"
            class="border-t-4 border-or pt-4"
          >
            <h3 class="font-serif text-h3">
              {{ principle.term }}
            </h3>
            <p class="mt-2 text-sm">
              {{ t('knowledge.grade') }}: <span class="border border-or px-2 py-0.5">{{ t(`grades.${principle.grade}`) }}</span>
            </p>
            <p class="mt-3">
              {{ principle.text }}
            </p>
          </li>
        </ul>
      </UContainer>
    </section>

    <section
      id="open"
      class="scroll-mt-4 py-16"
    >
      <UContainer>
        <h2 class="max-w-[24ch] font-serif text-h2">
          {{ t('open.title') }}
        </h2>
        <p class="mt-4 max-w-[60ch]">
          {{ t('open.text') }}
        </p>
        <UButton
          class="mt-6"
          size="lg"
          color="neutral"
          variant="outline"
          :to="sourceUrl"
        >
          {{ t('open.source') }}
        </UButton>
      </UContainer>
    </section>
  </div>
</template>
