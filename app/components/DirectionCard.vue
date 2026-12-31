<script setup lang="ts">
// How the company sounds and moves: three layouts in grey, seen next to each other on the sheet.
const props = defineProps<{ modelValue: Direction | null, current: Direction | null }>()
const emit = defineEmits<{ 'update:modelValue': [Direction], 'choose': [Direction], 'later': [] }>()
const { t } = useI18n()
const heading = useTemplateRef<HTMLElement>('heading')
onMounted(() => heading.value?.focus())
</script>

<template>
  <UCard data-testid="direction-card">
    <template #header>
      <p class="text-sm text-muted">
        {{ t('sections.personality') }}
      </p>
      <h2
        ref="heading"
        tabindex="-1"
        class="font-serif text-h3 outline-none"
      >
        {{ t('scene.direction.title') }}
      </h2>
    </template>
    <p>{{ t('scene.direction.body') }}</p>
    <form
      id="direction-form"
      @submit.prevent="props.modelValue && emit('choose', props.modelValue)"
    >
      <fieldset class="mt-4 space-y-2">
        <legend class="sr-only">
          {{ t('scene.direction.title') }}
        </legend>
        <label
          v-for="key in DIRECTION_KEYS"
          :key="key"
          class="flex cursor-pointer gap-3 rounded-sm border border-default p-3 has-checked:border-inverted"
          data-testid="direction"
        >
          <input
            type="radio"
            name="direction"
            :value="key"
            :checked="modelValue === key"
            class="mt-1 size-4 shrink-0 accent-primary"
            @change="emit('update:modelValue', key)"
          >
          <span>
            <span class="block font-medium">{{ t(`scene.direction.${key}.name`) }}</span>
            <span class="block text-sm text-muted">{{ t(`scene.direction.${key}.text`) }}</span>
          </span>
        </label>
      </fieldset>
    </form>
    <p class="mt-3 text-sm text-muted">
      {{ t('scene.direction.kept') }}
    </p>
    <template #footer>
      <div class="flex flex-wrap gap-2">
        <UButton
          type="submit"
          form="direction-form"
          :disabled="!modelValue"
        >
          {{ t('scene.direction.choose') }}
        </UButton>
        <UButton
          color="neutral"
          variant="ghost"
          @click="emit('later')"
        >
          {{ current ? t('scene.direction.keep') : t('scene.direction.later') }}
        </UButton>
      </div>
    </template>
  </UCard>
</template>
