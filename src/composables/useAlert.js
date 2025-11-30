import { ref } from 'vue';

// Shared singleton state for the alert
const alertState = ref({
  isOpen: false,
  type: 'info',
  title: '',
  message: '',
  confirmText: 'OK',
  cancelText: 'Cancel',
  placeholder: '',
  onConfirm: null,
  onCancel: null
});

export function useAlert() {
  /**
   * Show a simple alert message
   * @param {string} message - The message to display
   * @param {Object} options - Optional configuration { title, confirmText }
   * @returns {Promise<void>}
   */
  const showAlert = (message, options = {}) => {
    return new Promise((resolve) => {
      alertState.value = {
        isOpen: true,
        type: 'info',
        message,
        title: options.title || '',
        confirmText: options.confirmText || 'OK',
        cancelText: 'Cancel',
        placeholder: '',
        onConfirm: () => {
          alertState.value.isOpen = false;
          resolve();
        },
        onCancel: () => {
          alertState.value.isOpen = false;
          resolve();
        }
      };
    });
  };

  /**
   * Show a confirmation dialog
   * @param {string} message - The message to display
   * @param {Object} options - Optional configuration { title, confirmText, cancelText }
   * @returns {Promise<boolean>} - true if confirmed, false if cancelled
   */
  const showConfirm = (message, options = {}) => {
    return new Promise((resolve) => {
      alertState.value = {
        isOpen: true,
        type: 'confirm',
        message,
        title: options.title || '',
        confirmText: options.confirmText || 'OK',
        cancelText: options.cancelText || 'Cancel',
        placeholder: '',
        onConfirm: () => {
          alertState.value.isOpen = false;
          resolve(true);
        },
        onCancel: () => {
          alertState.value.isOpen = false;
          resolve(false);
        }
      };
    });
  };

  /**
   * Show a prompt dialog for text input
   * @param {string} message - The message to display
   * @param {string} placeholder - Placeholder text for the input
   * @param {Object} options - Optional configuration { title, confirmText, cancelText }
   * @returns {Promise<string|null>} - the input value if confirmed, null if cancelled
   */
  const showPrompt = (message, placeholder = '', options = {}) => {
    return new Promise((resolve) => {
      alertState.value = {
        isOpen: true,
        type: 'prompt',
        message,
        placeholder,
        title: options.title || '',
        confirmText: options.confirmText || 'OK',
        cancelText: options.cancelText || 'Cancel',
        onConfirm: (value) => {
          alertState.value.isOpen = false;
          resolve(value || null);
        },
        onCancel: () => {
          alertState.value.isOpen = false;
          resolve(null);
        }
      };
    });
  };

  return {
    alertState,
    showAlert,
    showConfirm,
    showPrompt
  };
}
