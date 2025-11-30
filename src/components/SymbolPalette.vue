<template>
  <div class="symbol-palette">
    <div v-if="showModeSelector" class="shortcut-toggle">
      <Button
        :variant="currentMode === 'semantic' ? 'primary' : 'muted'"
        @click="setShortcutMode('semantic')"
      >
        Default
      </Button>
      <Button
        :variant="currentMode === 'numeric' ? 'primary' : 'muted'"
        @click="setShortcutMode('numeric')"
      >
        1-9
      </Button>
    </div>
    <div class="symbol-grid">
      <Button
        v-for="(symbol, index) in symbols"
        :key="symbol.id"
        variant="primary"
        :title="`${symbol.name} (Shortcut: ${getShortcut(symbol, index)})`"
        @mousedown.prevent
        @click="insertSymbol(symbol.display)"
      >
        <span v-html="renderSymbol(symbol)"></span>
      </Button>
    </div>
  </div>
</template>

<script setup>
/**
 * @fileoverview Symbol palette component for mathematical symbol insertion with keyboard shortcuts
 *
 * @component SymbolPalette
 * @description
 * An interactive symbol palette that displays theory-specific mathematical symbols and provides
 * two methods of insertion:
 * 1. Click buttons to insert symbols at cursor position
 * 2. Keyboard shortcuts (semantic mode: symbol ID, numeric mode: 1-9,0)
 *
 * Features automatic cursor position restoration, support for scoped input restrictions,
 * and LaTeX rendering for symbol display. Keyboard shortcuts can be controlled externally
 * or managed internally.
 *
 * @example
 * Basic usage with internal shortcut mode:
 * ```vue
 * <SymbolPalette :theory="currentTheory" />
 * ```
 *
 * @example
 * With scoped keyboard shortcuts (only specific inputs):
 * ```vue
 * <SymbolPalette
 *   :theory="currentTheory"
 *   :inputs="[lhsInputRef, rhsInputRef]"
 * />
 * ```
 *
 * @example
 * Controlled shortcut mode (external state):
 * ```vue
 * <SymbolPalette
 *   :theory="currentTheory"
 *   :shortcut-mode="externalMode"
 *   @shortcut-mode-change="handleModeChange"
 * />
 * ```
 */

import { ref, computed, onMounted, onUnmounted } from 'vue';
import { renderRawLatex } from '@/utils/latex.js';
import Button from './Button.vue';

/**
 * Component props
 * @typedef {Object} SymbolPaletteProps
 * @property {Object} theory - Theory object containing symbols array with id, name, display, and latex properties
 * @property {Array<Object>} inputs - Optional array of input refs to restrict keyboard shortcuts to specific inputs
 * @property {String|null} shortcutMode - External shortcut mode control ('semantic'|'numeric'|null for internal)
 */
const props = defineProps({
  theory: {
    type: Object,
    required: true
  },
  inputs: {
    type: Array,
    default: () => []
  },
  shortcutMode: {
    type: String,
    default: null
  }
});

/**
 * Component emits
 * @event shortcut-mode-change - Emitted when shortcut mode changes, passes new mode string
 */
const emit = defineEmits(['shortcut-mode-change']);

/**
 * Internal shortcut mode state (only used when not controlled externally)
 * @type {import('vue').Ref<String>}
 */
const internalMode = ref('semantic');

/**
 * Computed property indicating if mode selector should be displayed
 * Only shown when mode is not controlled externally
 * @returns {Boolean} True if mode selector should be visible
 */
const showModeSelector = computed(() => props.shortcutMode === null);

/**
 * Computed property for current active shortcut mode
 * Uses prop value if provided, otherwise uses internal state
 * @returns {String} Current shortcut mode ('semantic' or 'numeric')
 */
const currentMode = computed(() => props.shortcutMode || internalMode.value);

/**
 * Sets the shortcut mode and emits change event
 * Only updates internal state if not controlled externally
 * @param {String} mode - New mode to set ('semantic' or 'numeric')
 */
function setShortcutMode(mode) {
  if (props.shortcutMode === null) {
    internalMode.value = mode;
  }
  emit('shortcut-mode-change', mode);
}

/**
 * Computed property that returns filtered symbols array
 * Excludes parentheses from display
 * @returns {Array<Object>} Filtered array of symbol objects
 */
const symbols = computed(() => {
  if (!props.theory?.symbols) return [];
  return props.theory.symbols.filter(s => s.id !== '(' && s.id !== ')');
});

/**
 * Gets the keyboard shortcut for a symbol based on current mode
 * @param {Object} symbol - Symbol object with id property
 * @param {Number} index - Index of symbol in array
 * @returns {String} The shortcut key for the symbol
 */
function getShortcut(symbol, index) {
  if (currentMode.value === 'numeric') {
    return index < 9 ? String(index + 1) : '0';
  }
  return symbol.id;
}

/**
 * Inserts a symbol at the cursor position in the focused input
 * Updates the input value, triggers change events, and restores cursor position
 * @param {String} symbolText - The symbol text to insert
 */
function insertSymbol(symbolText) {
  const activeEl = document.activeElement;

  if (activeEl && activeEl.tagName === 'INPUT') {
    const start = activeEl.selectionStart || 0;
    const end = activeEl.selectionEnd || 0;
    const currentValue = activeEl.value;

    const newValue = currentValue.substring(0, start) + symbolText + currentValue.substring(end);

    activeEl.value = newValue;
    activeEl.dispatchEvent(new Event('input', { bubbles: true }));

    const newPosition = start + symbolText.length;
    activeEl.setSelectionRange(newPosition, newPosition);
    activeEl.focus();
  }
}

/**
 * Renders a symbol using LaTeX if available, falls back to display text
 * @param {Object} symbol - Symbol object with latex and display properties
 * @returns {String} HTML string of rendered symbol
 */
function renderSymbol(symbol) {
  try {
    const latex = symbol.latex || symbol.display;
    return renderRawLatex(latex);
  } catch (error) {
    console.error('[SymbolPalette] Failed to render symbol:', symbol.id, error);
    return symbol.display;
  }
}

/**
 * Handles keypress events for keyboard shortcuts
 * Intercepts matching keys and inserts corresponding symbols
 * Respects input scope if provided in props
 * @param {KeyboardEvent} event - The keyboard event
 */
function handleKeyPress(event) {
  if (!symbols.value || symbols.value.length === 0) return;

  let symbol = null;
  if (currentMode.value === 'numeric') {
    const key = event.key;
    if (key >= '1' && key <= '9') {
      const index = parseInt(key) - 1;
      symbol = symbols.value[index];
    } else if (key === '0') {
      symbol = symbols.value[9];
    }
  } else {
    symbol = symbols.value.find(s => s.id === event.key);
  }

  if (!symbol) return;

  const activeEl = document.activeElement;
  if (!activeEl || activeEl.tagName !== 'INPUT') return;

  if (props.inputs.length > 0) {
    const isAllowedInput = props.inputs.some(inputRef => {
      const inputEl = inputRef?.$el?.querySelector('input') || inputRef?.$el || inputRef;
      return inputEl === activeEl;
    });

    if (!isAllowedInput) return;
  }

  event.preventDefault();

  const start = activeEl.selectionStart || 0;
  const end = activeEl.selectionEnd || 0;
  const currentValue = activeEl.value;

  const newValue = currentValue.substring(0, start) + symbol.display + currentValue.substring(end);

  activeEl.value = newValue;
  activeEl.dispatchEvent(new Event('input', { bubbles: true }));

  const newPosition = start + symbol.display.length;
  activeEl.setSelectionRange(newPosition, newPosition);
}

/**
 * Lifecycle hook - registers global keypress listener on mount
 */
onMounted(() => {
  window.addEventListener('keypress', handleKeyPress);
});

/**
 * Lifecycle hook - removes global keypress listener before unmount
 */
onUnmounted(() => {
  window.removeEventListener('keypress', handleKeyPress);
});
</script>

<style scoped lang="scss">
@use '@/global.scss' as *;

.symbol-palette {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-sm);
  width: 100%;
}

.shortcut-toggle {
  display: flex;
  gap: var(--spacing-xs);
}

.shortcut-toggle :deep(.button) {
  flex: 1;
}

.symbol-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(36px, 1fr));
  gap: var(--spacing-xs);
  width: 100%;
}

.symbol-grid :deep(.button) {
  width: 100%;
  aspect-ratio: 1 / 1;
}

.symbol-grid :deep(.inner) {
  padding: var(--padding-sm);
  display: flex;
  align-items: center;
  justify-content: center;
}

.symbol-grid :deep(.katex) {
  font-size: var(--font-size-sm);
}

.symbol-grid {
  @include md {
    grid-template-columns: repeat(auto-fill, minmax(32px, 1fr));
  }

  :deep(.inner) {
    @include md {
      padding: var(--padding-xs);
    }
  }
}
</style>
