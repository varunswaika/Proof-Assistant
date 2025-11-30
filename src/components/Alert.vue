<template>
  <Teleport to="body">
    <Transition name="fade">
      <div
        v-if="alertState.isOpen"
        class="modal-backdrop"
        @click="handleCancel"
      ></div>
    </Transition>
  </Teleport>

  <Teleport to="body">
    <Transition name="scale-fade">
      <div v-if="alertState.isOpen" class="alert-wrapper shadow-outer shadow-outer-muted" role="alertdialog" :aria-labelledby="alertState.title ? 'alert-title' : undefined" aria-describedby="alert-message">
        <div class="alert-inner shadow-inner shadow-inner-muted">
          <div v-if="alertState.title" class="card-header" id="alert-title">
            {{ alertState.title }}
          </div>

          <div class="alert-content flex flex-col gap-md p-md">
            <p class="alert-message" id="alert-message" v-html="alertState.message"></p>

            <Input
              v-if="alertState.type === 'prompt'"
              v-model="inputValue"
              type="text"
              :placeholder="alertState.placeholder || ''"
              @keydown.enter="handleConfirm"
              @keydown.esc="handleCancel"
              ref="inputRef"
            />

            <div class="alert-buttons flex justify-end gap-sm">
              <Button
                v-if="alertState.type === 'confirm' || alertState.type === 'prompt'"
                variant="muted"
                @click="handleCancel"
                ref="cancelButtonRef"
              >
                {{ alertState.cancelText || 'Cancel' }}
              </Button>
              <Button
                variant="muted"
                @click="handleConfirm"
                ref="confirmButtonRef"
              >
                {{ alertState.confirmText || 'OK' }}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
/**
 * @fileoverview Modal alert dialog component with support for info, confirm, and prompt types
 *
 * @component Alert
 * @description
 * A modal alert component that supports three types of dialogs:
 * - 'info': Simple message with OK button
 * - 'confirm': Message with OK and Cancel buttons
 * - 'prompt': Message with text input and OK/Cancel buttons
 *
 * Features automatic focus management, keyboard navigation (Enter/Escape),
 * and accessible ARIA attributes. Used via the useAlert composable.
 *
 * @example
 * Usage via useAlert composable:
 * ```vue
 * const { showAlert, showConfirm, showPrompt } = useAlert();
 *
 * // Simple alert
 * await showAlert('Operation completed successfully');
 *
 * // Confirmation dialog
 * const confirmed = await showConfirm('Delete this item?');
 *
 * // Prompt for user input
 * const name = await showPrompt('Enter your name:', 'John Doe');
 * ```
 */

import { ref, watch, nextTick } from 'vue';
import Button from '@/components/Button.vue';
import Input from '@/components/Input.vue';

/**
 * Component props
 * @typedef {Object} AlertProps
 * @property {Object} alertState - Alert state object controlling the dialog
 * @property {Boolean} alertState.isOpen - Whether the alert is currently displayed
 * @property {String} alertState.type - Alert type: 'info', 'confirm', or 'prompt'
 * @property {String} alertState.message - Message text to display
 * @property {String} [alertState.title] - Optional title for the alert
 * @property {String} [alertState.placeholder] - Placeholder for prompt input
 * @property {String} [alertState.confirmText] - Custom text for confirm button
 * @property {String} [alertState.cancelText] - Custom text for cancel button
 * @property {Function} [alertState.onConfirm] - Callback when confirmed
 * @property {Function} [alertState.onCancel] - Callback when cancelled
 */
const props = defineProps({
  alertState: {
    type: Object,
    required: true
  }
});

/**
 * User input value for prompt type
 * @type {import('vue').Ref<String>}
 */
const inputValue = ref('');

/**
 * Reference to the input element
 * @type {import('vue').Ref<HTMLElement|null>}
 */
const inputRef = ref(null);

/**
 * Reference to the confirm button element
 * @type {import('vue').Ref<HTMLElement|null>}
 */
const confirmButtonRef = ref(null);

/**
 * Reference to the cancel button element
 * @type {import('vue').Ref<HTMLElement|null>}
 */
const cancelButtonRef = ref(null);

/**
 * Handles confirm action
 * For prompt type, passes the input value to the callback
 * For other types, calls the callback without arguments
 */
const handleConfirm = () => {
  if (props.alertState.type === 'prompt') {
    props.alertState.onConfirm?.(inputValue.value);
  } else {
    props.alertState.onConfirm?.();
  }
  inputValue.value = '';
};

/**
 * Handles cancel action
 * Calls the cancel callback and resets input value
 */
const handleCancel = () => {
  props.alertState.onCancel?.();
  inputValue.value = '';
};

/**
 * Handles ESC key press to cancel the alert
 * @param {KeyboardEvent} e - The keyboard event
 */
const handleEscKey = (e) => {
  if (e.key === 'Escape') {
    handleCancel();
  }
};

/**
 * Watches for alert open state changes to manage focus and keyboard listeners
 * - For prompt type: focuses the input field
 * - For other types: focuses the confirm button
 * - Adds ESC key listener when open
 */
watch(() => props.alertState.isOpen, async (isOpen) => {
  if (isOpen) {
    await nextTick();

    if (props.alertState.type === 'prompt') {
      inputValue.value = '';
      inputRef.value?.focus();
    } else {
      confirmButtonRef.value?.$el?.focus();
    }

    document.addEventListener('keydown', handleEscKey);
  } else {
    document.removeEventListener('keydown', handleEscKey);
  }
});
</script>

<style scoped lang="scss">
@use '@/global.scss' as *;

.alert-wrapper {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 60;
  width: min(90vw, 400px);
}

.alert-inner {
  display: flex;
  flex-direction: column;
}

.alert-message {
  margin: 0;
  line-height: 1.5;
  color: var(--color-text);
  white-space: pre-line;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 200ms ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

.scale-fade-enter-active,
.scale-fade-leave-active {
  transition: opacity 200ms ease, transform 200ms ease;
}

.scale-fade-enter-from,
.scale-fade-leave-to {
  opacity: 0;
  transform: translate(-50%, -50%) scale(0.95);
}

.scale-fade-enter-to,
.scale-fade-leave-from {
  opacity: 1;
  transform: translate(-50%, -50%) scale(1);
}

.alert-wrapper {
  @include md {
    width: min(95vw, 400px);
  }
}
</style>
