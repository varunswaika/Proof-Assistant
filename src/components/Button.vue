<template>
  <button
    :class="['button', 'px-key', 'pk-btn', `variant-${variant}`, {
      'pk-btn-secondary': variant !== 'primary',
      'pk-btn-icon': iconOnly,
      'has-icon': icon,
    }]"
    :disabled="disabled"
    :aria-label="iconOnly ? (label || iconLabels[iconName] || iconName) : undefined"
    :title="iconOnly ? (label || iconLabels[iconName] || iconName) : undefined"
    @click="handleClick"
  >
    <font-awesome-icon v-if="icon" :icon="Array.isArray(icon) ? icon : ['far', icon]" class="icon" aria-hidden="true" />
    <span v-if="!iconOnly" class="text"><slot /></span>
  </button>
</template>

<script setup>
import { computed } from 'vue';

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
 * @property {String} label - The action's name, read out for an icon-only button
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
  label: String,
});

/** The icon's name, without its prefix. */
const iconName = computed(() => (Array.isArray(props.icon) ? props.icon[1] : props.icon) || '');

/** Names for icon-only buttons that are given no label. */
const iconLabels = {
  copy: 'Copy',
  'pen-to-square': 'Edit',
  'trash-can': 'Delete',
};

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
/* The key comes from the shared look: .px-key (the varun-ui shell, on the
   app's own page) and .pk-btn (the site's kit, inside its frame). Here only
   the secondary face for the shell's key, and the small icon keys. */
.button.pk-btn-secondary {
  --k: var(--site-color-bg);
}

.button.pk-btn-secondary:hover:not(:disabled) {
  --k: var(--px-butter);
}

.button .icon {
  width: 1em;
  height: 1em;
}

.button.variant-flat {
  padding: var(--site-space-1);
}
</style>
