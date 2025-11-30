<template>
  <div class="accordion-container-outer shadow-outer shadow-outer-muted">
    <div class="accordion-container-inner shadow-inner shadow-inner-muted">
      <button
        :class="['accordion-header', { 'has-content': isOpen }]"
        @click="toggle"
      >
        <span><slot name="header">{{ header }}</slot></span>
        <svg class="chevron" :class="{ open: isOpen }" fill="currentColor" viewBox="0 0 20 20">
          <path fill-rule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clip-rule="evenodd" />
        </svg>
      </button>
      <div v-if="isOpen" class="accordion-content">
        <slot />
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * @fileoverview Accordion component for collapsible content sections
 *
 * @component Accordion
 * @description
 * A reusable accordion component that provides collapsible content sections with
 * both controlled and uncontrolled behavior. Supports external state management
 * via v-model or internal state for standalone usage.
 *
 * @example
 * Basic usage with internal state:
 * ```vue
 * <Accordion header="Section Title" :open="false">
 *   <p>Content goes here</p>
 * </Accordion>
 * ```
 *
 * @example
 * Controlled usage with v-model:
 * ```vue
 * <Accordion v-model="isOpen" header="Section Title">
 *   <p>Content goes here</p>
 * </Accordion>
 * ```
 *
 * @example
 * Custom header with slot:
 * ```vue
 * <Accordion>
 *   <template #header>
 *     <strong>Custom Header</strong>
 *   </template>
 *   <p>Content goes here</p>
 * </Accordion>
 * ```
 */

import { ref, computed, watch } from 'vue';

/**
 * Component props
 * @typedef {Object} AccordionProps
 * @property {String} header - Text displayed in the accordion header
 * @property {Boolean} open - Initial open state for uncontrolled mode
 * @property {Boolean|null} modelValue - Open state for controlled mode (v-model)
 */
const props = defineProps({
  header: {
    type: String,
    default: ''
  },
  open: {
    type: Boolean,
    default: false
  },
  modelValue: {
    type: Boolean,
    default: null
  }
});

/**
 * Component emits
 * @event update:modelValue - Emitted when accordion state changes (for v-model)
 * @event toggle - Emitted when accordion is toggled with new state
 */
const emit = defineEmits(['update:modelValue', 'toggle']);

/**
 * Internal state for uncontrolled mode
 * @type {import('vue').Ref<Boolean>}
 */
const internalIsOpen = ref(props.open);

/**
 * Computed property that determines the current open state
 * Uses modelValue if provided (controlled), otherwise uses internal state
 * @returns {Boolean} Current open state of the accordion
 */
const isOpen = computed(() => {
  return props.modelValue !== null ? props.modelValue : internalIsOpen.value;
});

/**
 * Watches for external changes to modelValue and syncs with internal state
 */
watch(() => props.modelValue, (newVal) => {
  if (newVal !== null) {
    internalIsOpen.value = newVal;
  }
});

/**
 * Watches for changes to the open prop and updates internal state
 * Only applies when not in controlled mode
 */
watch(() => props.open, (newVal) => {
  if (props.modelValue === null) {
    internalIsOpen.value = newVal;
  }
});

/**
 * Toggles the accordion open/closed state
 * Updates internal state and emits events for parent components
 */
const toggle = () => {
  const newState = !isOpen.value;

  internalIsOpen.value = newState;
  emit('update:modelValue', newState);
  emit('toggle', newState);
};

defineExpose({
  isOpen,
  toggle
});
</script>

<style scoped>
.accordion-container-outer {
}

.accordion-container-inner {
  overflow: hidden;
}

.accordion-header {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: var(--font-size-base);
  font-weight: 600;
  background: var(--color-background);
  padding: var(--padding-sm) var(--padding-md);
  border: none;
  cursor: pointer;
  transition: transform 0.1s;
  margin-top: 5px;
}

.accordion-header.has-content {
  border-bottom: var(--border-width) solid var(--border-muted);
}

.accordion-header:active {
  transform: translateY(0.5px);
}

.chevron {
  width: var(--icon-size-lg);
  height: var(--icon-size-lg);
  transition: transform 0.2s;
  flex-shrink: 0;
}

.chevron.open {
  transform: rotate(180deg);
}

.accordion-content {
  display: flex;
  flex-direction: column;
  background: var(--color-background);
}
</style>
