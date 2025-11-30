<template>
  <button
    :class="['button', 'shadow-outer', `shadow-outer-${variant}`, `variant-${variant}`, { disabled, 'has-icon': icon, 'icon-only': iconOnly }]"
    :disabled="disabled"
    @click="handleClick"
  >
    <span :class="['inner', 'shadow-inner', `shadow-inner-${variant}`]">
      <font-awesome-icon v-if="icon" :icon="Array.isArray(icon) ? icon : ['far', icon]" class="icon" />
      <span v-if="!iconOnly" class="text"><slot /></span>
    </span>
  </button>
</template>

<script setup>
/**
 * @fileoverview Reusable button component with variants and icon support
 *
 * @component Button
 * @description
 * A versatile button component supporting multiple visual variants (primary, muted, flat),
 * optional FontAwesome icons, and icon-only mode. Features responsive behavior with
 * automatic icon-only display on mobile devices for buttons with icons.
 *
 * @example
 * Basic button:
 * ```vue
 * <Button variant="primary" @click="handleClick">
 *   Click Me
 * </Button>
 * ```
 *
 * @example
 * Button with icon:
 * ```vue
 * <Button variant="muted" icon="check" @click="save">
 *   Save
 * </Button>
 * ```
 *
 * @example
 * Icon-only button:
 * ```vue
 * <Button variant="flat" icon="trash-can" icon-only @click="deleteItem" />
 * ```
 *
 * @example
 * Disabled button:
 * ```vue
 * <Button :disabled="true">Disabled</Button>
 * ```
 */

/**
 * Component props
 * @typedef {Object} ButtonProps
 * @property {String} variant - Visual variant: 'primary', 'muted', or 'flat'
 * @property {Boolean} disabled - Whether the button is disabled
 * @property {String|Array} icon - FontAwesome icon name or array [prefix, name]
 * @property {Boolean} iconOnly - Whether to display only the icon without text
 */
const props = defineProps({
  variant: {
    type: String,
    default: 'primary',
  },
  disabled: Boolean,
  icon: [String, Array],
  iconOnly: {
    type: Boolean,
    default: false,
  },
});

/**
 * Component emits
 * @event click - Emitted when button is clicked (if not disabled)
 */
const emit = defineEmits(['click']);

/**
 * Handles button click events
 * Only emits click event if button is not disabled
 * @param {Event} event - The native click event
 */
const handleClick = (event) => {
  if (!props.disabled) {
    emit('click', event);
  }
};
</script>

<style scoped lang="scss">
@use '@/global.scss' as *;

.button {
  display: inline-block;
  font: inherit;
  cursor: pointer;

  @include md {
    font-size: var(--font-size-base);
  }

  &.has-icon .text {
    @include md {
      display: none;
    }
  }

  &.has-icon .inner {
    @include md {
      padding: var(--padding-xs);
      aspect-ratio: 1;
    }
  }
}

.inner {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--spacing-sm);
  padding: var(--padding-xs) var(--padding-md);
  user-select: none;
  transition: transform 0.1s;
}

.button:not(.disabled):not(.variant-flat) .inner:hover {
  transform: translateY(-1px);
}

.button:not(.disabled):not(.variant-flat) .inner:active {
  transform: translateY(0.5px);
}

.button.icon-only .inner {
  padding: var(--padding-xs);
  aspect-ratio: 1;
}

.variant-flat {
  border: var(--border-width) solid var(--border-muted) !important;
  padding: 0 !important;
  transition: border-color 0.1s;

  .inner {
    border: none !important;
    margin: 0 !important;
  }

  &:not(.disabled):hover {
    border-color: var(--border-primary) !important;
  }
}

.disabled {
  cursor: not-allowed;
}
</style>
