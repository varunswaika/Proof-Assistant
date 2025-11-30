<template>
  <input
    :class="['input', { disabled }]"
    :type="type"
    :value="modelValue"
    :placeholder="placeholder"
    :disabled="disabled"
    @input="$emit('update:modelValue', $event.target.value)"
  />
</template>

<script setup>
/**
 * @fileoverview Reusable text input component with v-model support
 *
 * @component Input
 * @description
 * A styled text input component that wraps the native HTML input element.
 * Supports v-model binding, various input types, placeholder text, and disabled state.
 * Follows the application's design system with consistent styling and transitions.
 *
 * @example
 * Basic usage:
 * ```vue
 * <Input v-model="username" placeholder="Enter username" />
 * ```
 *
 * @example
 * Password input:
 * ```vue
 * <Input v-model="password" type="password" placeholder="Enter password" />
 * ```
 *
 * @example
 * Disabled input:
 * ```vue
 * <Input v-model="value" :disabled="true" />
 * ```
 */

/**
 * Component props
 * @typedef {Object} InputProps
 * @property {String|Number} modelValue - The input value (v-model)
 * @property {String} type - HTML input type attribute
 * @property {String} placeholder - Placeholder text displayed when input is empty
 * @property {Boolean} disabled - Whether the input is disabled
 */
const props = defineProps({
  modelValue: {
    type: [String, Number],
    default: '',
  },
  type: {
    type: String,
    default: 'text',
  },
  placeholder: {
    type: String,
    default: '',
  },
  disabled: Boolean,
});

/**
 * Component emits
 * @event update:modelValue - Emitted when input value changes (for v-model)
 */
defineEmits(['update:modelValue']);
</script>

<style scoped lang="scss">
@use '@/global.scss' as *;

.input {
  width: 100%;
  background: var(--color-background);
  border: var(--border-width) solid var(--border-muted);
  border-radius: var(--border-radius);
  padding: var(--padding-sm) var(--padding-md);
  font-size: var(--font-size-base);
  transition: border-color 0.2s;

  &:focus {
    outline: none;
    border-color: var(--border-primary);
  }

  &.disabled {
    opacity: 0.5;
    cursor: not-allowed;
    border-color: var(--border-muted);
  }

  @include md {
    font-size: var(--font-size-base);
  }
}
</style>
