<script setup lang="ts">
import screens from '~/assets/screens.json'
import type { Shield } from '~~/server/interview/shield'

// Shown only when the installation asks for it (NUXT_PUBLIC_MARKETING, see auth.global.ts).
definePageMeta({ layout: 'marketing', auth: 'public', marketing: true })

const { t, tm, rt, locale } = useI18n()
const sourceUrl = useSourceUrl()
const install = useInstallUrl()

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

// The shield half-way: the strategy is approved, the identity is a draft.
const STRATEGY = ['Purpose', 'Audience', 'Positioning', 'Personality and tone', 'Core message', 'Rules']
const IDENTITY = ['Naming', 'Logo', 'Colour', 'Type', 'Imagery']
const halfway: Shield = {
  fields: [...STRATEGY.map(section => ({ section, status: 'approved' as const, share: 1 })), ...IDENTITY.map(section => ({ section, status: 'draft' as const, share: 1 }))],
  palette: null
}
</script>

<template>
  <div>
    <HeroDemo />

    <section
      id="how"
      class="scroll-mt-4 py-16"
    >
      <UContainer class="grid items-center gap-10 md:grid-cols-[3fr_2fr]">
        <div>
          <h2 class="max-w-[24ch] font-serif text-h2">
            {{ t('how.title') }}
          </h2>
          <p class="mt-4 max-w-[60ch]">
            {{ t('how.intro') }}
          </p>
          <ol class="mt-8 grid gap-6">
            <li
              v-for="(step, index) in steps"
              :key="step"
              class="grid grid-cols-[2.5rem_1fr] border-t border-inverted pt-4"
            >
              <span class="font-serif text-h3 font-semibold">{{ index + 1 }}</span>
              <div>
                <h3 class="font-serif text-h3">
                  {{ t(`how.${step}.title`) }}
                </h3>
                <p class="mt-1 max-w-[52ch]">
                  {{ t(`how.${step}.text`) }}
                </p>
              </div>
            </li>
          </ol>
        </div>
        <figure class="mx-auto w-full max-w-80">
          <BrandShield :shield="halfway" />
          <figcaption class="mt-4 text-sm text-muted">
            {{ t('how.caption') }}
          </figcaption>
        </figure>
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
      data-ground="azure"
      class="scroll-mt-4 bg-azure py-16 text-argent"
    >
      <UContainer>
        <h2 class="max-w-[24ch] font-serif text-h2">
          {{ t('open.title') }}
        </h2>
        <p class="mt-4 max-w-[60ch]">
          {{ t('open.text') }}
        </p>
        <p class="mt-4 max-w-[60ch]">
          {{ t('hero.status') }}
        </p>
        <div class="mt-8 flex flex-wrap items-center gap-6">
          <a
            :href="install"
            class="rounded-sm bg-default px-5 py-3 font-medium text-default hover:bg-accented"
          >{{ t('nav.install') }}</a>
          <a
            :href="sourceUrl"
            class="underline underline-offset-4"
          >{{ t('open.source') }}</a>
        </div>
      </UContainer>
    </section>
  </div>
</template>
