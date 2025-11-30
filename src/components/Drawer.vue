<template>
  <div v-if="$slots.trigger" ref="triggerRef" @click="toggleDrawer">
    <slot name="trigger" />
  </div>

  <Teleport to="body">
    <div v-if="internalIsOpen && backdrop" class="modal-backdrop" @click="close"></div>
  </Teleport>

  <Teleport to="body">
    <div v-if="internalIsOpen" ref="drawerRef" :class="['drawer-wrapper', 'shadow-outer', 'shadow-outer-muted', widthClass]" :style="drawerStyle">
      <div class="drawer-inner shadow-inner shadow-inner-muted">
        <div class="card-header flex items-center flex-between">
          {{ title }}
          <button class="close-button" @click="close">
            <font-awesome-icon :icon="['far', 'circle-xmark']" />
          </button>
        </div>

        <div class="drawer-content p-md">
          <slot />
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script>
/**
 * Module-level shared state for tracking the currently open drawer
 * Ensures only one drawer can be open at a time across all instances
 * @type {import('vue').Ref<Symbol|null>}
 */
import { ref } from 'vue';

const currentOpenDrawer = ref(null);
</script>

<script setup>
/**
 * @fileoverview Drawer panel component with flexible positioning and backdrop support
 *
 * @component Drawer
 * @description
 * A versatile drawer/dropdown panel component that can be positioned relative to a trigger
 * element or centered on screen. Features include:
 * - Automatic positioning (below trigger or centered)
 * - Smart alignment based on screen position (left/right)
 * - Optional backdrop with click-outside-to-close
 * - Multiple width variants (sm, md, lg)
 * - Automatic closure when another drawer opens (single-drawer policy)
 * - Click-outside detection with configurable delay
 *
 * Used throughout the application for dropdown menus, panels, and modal-like interfaces.
 *
 * @example
 * Basic centered drawer:
 * ```vue
 * <Drawer
 *   :is-open="isOpen"
 *   title="Settings"
 *   position="center"
 *   @close="isOpen = false"
 * >
 *   <p>Drawer content</p>
 * </Drawer>
 * ```
 *
 * @example
 * Drawer positioned below a trigger button:
 * ```vue
 * <template>
 *   <Button ref="triggerButton" @click="isOpen = true">
 *     Open Menu
 *   </Button>
 *   <Drawer
 *     :is-open="isOpen"
 *     :trigger-ref="triggerButton"
 *     position="below-trigger"
 *     width="lg"
 *     @close="isOpen = false"
 *   >
 *     <MenuContent />
 *   </Drawer>
 * </template>
 * ```
 *
 * @example
 * Drawer with trigger slot:
 * ```vue
 * <Drawer :is-open="isOpen" @close="isOpen = false">
 *   <template #trigger>
 *     <Button>Click to open</Button>
 *   </template>
 *   <p>Drawer content</p>
 * </Drawer>
 * ```
 */

import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue';

/**
 * Component props
 * @typedef {Object} DrawerProps
 * @property {Boolean} isOpen - Controls whether the drawer is open (required)
 * @property {String} title - Title text displayed in the drawer header
 * @property {String} width - Width variant: 'sm' (16rem), 'md' (20rem), or 'lg' (24rem)
 * @property {Object} triggerRef - Reference to the trigger element for positioning
 * @property {String} position - Positioning mode: 'below-trigger' or 'center'
 * @property {Boolean} backdrop - Whether to show a backdrop and enable click-outside-to-close
 */
const props = defineProps({
  isOpen: {
    type: Boolean,
    required: true,
  },
  title: {
    type: String,
    default: '',
  },
  width: {
    type: String,
    default: 'md',
    validator: (value) => ['sm', 'md', 'lg'].includes(value),
  },
  triggerRef: {
    type: Object,
    default: null,
  },
  position: {
    type: String,
    default: 'below-trigger',
    validator: (value) => ['below-trigger', 'center'].includes(value),
  },
  backdrop: {
    type: Boolean,
    default: true,
  },
});

/**
 * Component emits
 * @event close - Emitted when drawer should be closed (user clicks close button, backdrop, or outside)
 */
const emit = defineEmits(['close']);

/**
 * Unique identifier for this drawer instance
 * Used for tracking which drawer is currently open
 * @type {import('vue').Ref<Symbol>}
 */
const drawerId = ref(Symbol());

/**
 * Reference to the drawer DOM element
 * @type {import('vue').Ref<HTMLElement|null>}
 */
const drawerRef = ref(null);

/**
 * Reference to the trigger element (from slot)
 * @type {import('vue').Ref<HTMLElement|null>}
 */
const triggerRef = ref(null);

/**
 * Computed inline styles for drawer positioning
 * @type {import('vue').Ref<Object>}
 */
const drawerStyle = ref({});

/**
 * Internal state tracking if drawer is open
 * @type {import('vue').Ref<Boolean>}
 */
const internalIsOpen = ref(props.isOpen);

/**
 * Computed CSS class for drawer width
 * @returns {String} CSS class name for the current width variant
 */
const widthClass = computed(() => `drawer-${props.width}`);

/**
 * Toggles drawer open/closed state
 * Called when trigger slot element is clicked
 */
const toggleDrawer = () => {
  if (internalIsOpen.value) {
    close();
  } else {
    internalIsOpen.value = true;
  }
};

/**
 * Closes the drawer
 * Updates internal state, clears global open drawer tracking, and emits close event
 */
function close() {
  internalIsOpen.value = false;
  if (currentOpenDrawer.value === drawerId.value) {
    currentOpenDrawer.value = null;
  }
  emit('close');
}

/**
 * Flag to enable/disable click-outside detection
 * Delayed on open to prevent immediate closure from the same click that opened the drawer
 * @type {Boolean}
 */
let clickOutsideEnabled = false;

/**
 * Handles clicks outside the drawer to close it
 * Checks if click is outside both drawer and trigger elements
 * @param {MouseEvent} event - The click event
 */
const handleClickOutside = (event) => {
  if (!clickOutsideEnabled ||
      !internalIsOpen.value ||
      !drawerRef.value ||
      drawerRef.value.contains(event.target)) {
    return;
  }

  const actualTriggerRef = props.triggerRef || triggerRef;
  if (actualTriggerRef) {
    const triggerEl = actualTriggerRef.value || actualTriggerRef;
    if (triggerEl && triggerEl.contains && triggerEl.contains(event.target)) {
      return;
    }
  }
  close();
};

/**
 * Watches for changes to the global currentOpenDrawer
 * Closes this drawer if another drawer opens
 */
watch(currentOpenDrawer, (newId) => {
  if (newId !== drawerId.value && (props.isOpen || internalIsOpen.value)) {
    internalIsOpen.value = false;
    emit('close');
  }
});

/**
 * Syncs internal state with external isOpen prop
 */
watch(() => props.isOpen, (newVal) => {
  internalIsOpen.value = newVal;
});

/**
 * Calculates and applies drawer positioning when opened
 * Handles both 'center' and 'below-trigger' positioning modes
 * For 'below-trigger': intelligently aligns left or right based on screen position
 */
watch(internalIsOpen, async (newVal) => {
  if (newVal) {
    currentOpenDrawer.value = drawerId.value;
    await nextTick();

    if (props.position === 'center') {
      drawerStyle.value = {
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
      };
      return;
    }

    const actualTriggerRef = props.triggerRef || triggerRef;
    if (actualTriggerRef) {
      const triggerEl = actualTriggerRef.value || actualTriggerRef;
      if (triggerEl && triggerEl.getBoundingClientRect) {
        const rect = triggerEl.getBoundingClientRect();
        const screenWidth = window.innerWidth;
        const isLeftSide = rect.left < screenWidth / 2;

        if (isLeftSide) {
          drawerStyle.value = {
            top: `${rect.bottom + 8}px`,
            left: `${rect.left}px`,
          };
        } else {
          drawerStyle.value = {
            top: `${rect.bottom + 8}px`,
            right: `${screenWidth - rect.right}px`,
          };
        }
      }
    }
  } else {
    if (currentOpenDrawer.value === drawerId.value) {
      currentOpenDrawer.value = null;
    }
  }
});

/**
 * Manages click-outside detection based on drawer open state
 * Delays enabling to prevent immediate closure on opening
 */
watch(internalIsOpen, (isOpen) => {
  if (isOpen) {
    setTimeout(() => {
      clickOutsideEnabled = true;
    }, 0);
  } else {
    clickOutsideEnabled = false;
  }
});

/**
 * Lifecycle hook - registers global click-outside listener on mount
 */
onMounted(() => {
  document.addEventListener('click', handleClickOutside);
});

/**
 * Lifecycle hook - removes global click-outside listener before unmount
 */
onBeforeUnmount(() => {
  document.removeEventListener('click', handleClickOutside);
});
</script>

<style scoped lang="scss">
@use '@/global.scss' as *;

.drawer-wrapper {
  position: fixed;
  z-index: 40;
  max-height: var(--max-height-drawer);
}

.drawer-inner {
  display: flex;
  flex-direction: column;
  max-height: var(--max-height-drawer);
}

.close-button {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--padding-xs);
  background: transparent;
  border: none;
  cursor: pointer;
  font-size: var(--font-size-lg);
  margin-left: var(--spacing-md);
  color: var(--color-text);
  transition: opacity 0.2s;
}

.close-button:hover {
  opacity: 0.7;
}

.drawer-content {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
}

.drawer-sm {
  width: 16rem;
}

.drawer-md {
  width: 20rem;
}

.drawer-lg {
  width: 24rem;
}

.drawer-wrapper {
  @include md {
    max-width: calc(100vw - var(--padding-lg));
    max-height: calc(100vh - var(--padding-lg) * 2);
  }
}

.drawer-sm,
.drawer-md,
.drawer-lg {
  @include md {
    width: calc(100vw - var(--padding-lg) * 2);
  }
}

.drawer-content {
  :deep(.form) {
    @include md {
      gap: var(--spacing-sm);
    }
  }

  :deep(.form-row) {
    @include md {
      gap: var(--spacing-xs);
    }
  }
}
</style>
