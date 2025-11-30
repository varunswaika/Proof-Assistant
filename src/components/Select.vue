<template>
  <div class="select-wrapper">
    <button type="button" class="select-trigger shadow-outer shadow-outer-muted" :class="{ open: isOpen }" @click="toggleDropdown">
      <span class="select-inner shadow-inner shadow-inner-muted">
        <span class="select-label" :class="{ placeholder: !selectedOption }">
          <slot v-if="selectedOption" name="selected" :option="selectedOption">
            {{ selectedOption[labelKey] }}
          </slot>
          <span v-else>{{ placeholder }}</span>
        </span>
        <svg class="select-chevron" :class="{ open: isOpen }" fill="currentColor" viewBox="0 0 20 20">
          <path fill-rule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clip-rule="evenodd" />
        </svg>
      </span>
    </button>

    <div v-if="isOpen" ref="dropdown" class="dropdown-wrapper shadow-outer shadow-outer-muted">
      <div class="dropdown-inner shadow-inner shadow-inner-muted">
        <template v-if="groups && groups.length > 0">
          <div v-for="(group, groupIndex) in groups" :key="groupIndex">
            <div v-if="group.label" class="group-label">
              {{ group.label }}
            </div>
            <button
              v-for="option in group.options"
              :key="option[valueKey]"
              type="button"
              class="option"
              :class="{ selected: isSelected(option) }"
              @click.stop="selectOption(option)"
            >
              <slot name="option" :option="option">
                {{ option[labelKey] }}
              </slot>
            </button>
          </div>
        </template>

        <template v-else>
          <button
            v-for="option in options"
            :key="option[valueKey]"
            type="button"
            class="option"
            :class="{ selected: isSelected(option) }"
            @click.stop="selectOption(option)"
          >
            <slot name="option" :option="option">
              {{ option[labelKey] }}
            </slot>
          </button>
        </template>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * @fileoverview Dropdown select component with support for flat and grouped options
 *
 * @component Select
 * @description
 * A custom select dropdown component that supports both flat option lists and grouped
 * options. Features customizable display via slots, configurable label/value keys,
 * and automatic dropdown positioning. Used throughout the application for rule
 * selection, theory selection, and other dropdown needs.
 *
 * @example
 * Basic usage with flat options:
 * ```vue
 * <Select
 *   v-model="selectedValue"
 *   :options="[
 *     { label: 'Option 1', value: 'opt1' },
 *     { label: 'Option 2', value: 'opt2' }
 *   ]"
 *   placeholder="Choose an option"
 * />
 * ```
 *
 * @example
 * Grouped options:
 * ```vue
 * <Select
 *   v-model="selectedRule"
 *   :groups="[
 *     { label: 'Axioms', options: axiomsList },
 *     { label: 'Derived Rules', options: derivedList }
 *   ]"
 *   label-key="text"
 *   value-key="name"
 * />
 * ```
 *
 * @example
 * Custom option display with slots:
 * ```vue
 * <Select v-model="value" :options="options">
 *   <template #option="{ option }">
 *     <div class="custom-option">
 *       <strong>{{ option.name }}</strong>
 *       <span>{{ option.description }}</span>
 *     </div>
 *   </template>
 * </Select>
 * ```
 */

import { ref, computed } from 'vue';

/**
 * Component props
 * @typedef {Object} SelectProps
 * @property {String|Number|Object} modelValue - Currently selected value (v-model)
 * @property {Array<Object>} options - Flat array of options
 * @property {Array<Object>} groups - Grouped options array with label and options properties
 * @property {String} placeholder - Placeholder text when no option is selected
 * @property {String} labelKey - Object key to use for display labels
 * @property {String} valueKey - Object key to use for option values
 */
const props = defineProps({
  modelValue: {
    type: [String, Number, Object],
    default: null,
  },
  options: {
    type: Array,
    default: () => [],
  },
  groups: {
    type: Array,
    default: () => [],
  },
  placeholder: {
    type: String,
    default: 'Select an option...',
  },
  labelKey: {
    type: String,
    default: 'label',
  },
  valueKey: {
    type: String,
    default: 'value',
  },
});

/**
 * Component emits
 * @event update:modelValue - Emitted when an option is selected (for v-model)
 */
const emit = defineEmits(['update:modelValue']);

/**
 * Whether the dropdown is currently open
 * @type {import('vue').Ref<Boolean>}
 */
const isOpen = ref(false);

/**
 * Reference to the dropdown element
 * @type {import('vue').Ref<HTMLElement|null>}
 */
const dropdown = ref(null);

/**
 * Computed property that finds and returns the currently selected option object
 * Searches in both flat options and grouped options
 * @returns {Object|null} The selected option object or null if not found
 */
const selectedOption = computed(() => {
  if (!props.modelValue) return null;

  if (props.options.length > 0) {
    return props.options.find(opt => opt[props.valueKey] === props.modelValue);
  }

  if (props.groups.length > 0) {
    for (const group of props.groups) {
      const found = group.options.find(opt => opt[props.valueKey] === props.modelValue);
      if (found) return found;
    }
  }

  return null;
});

/**
 * Toggles the dropdown open/closed state
 */
function toggleDropdown() {
  isOpen.value = !isOpen.value;
}

/**
 * Closes the dropdown
 */
function closeDropdown() {
  isOpen.value = false;
}

/**
 * Handles option selection
 * Emits the selected value and closes the dropdown
 * @param {Object} option - The option object that was selected
 */
function selectOption(option) {
  emit('update:modelValue', option[props.valueKey]);
  closeDropdown();
}

/**
 * Checks if an option is currently selected
 * @param {Object} option - The option to check
 * @returns {Boolean} True if the option is selected
 */
function isSelected(option) {
  return option[props.valueKey] === props.modelValue;
}
</script>

<style scoped lang="scss">
@use '@/global.scss' as *;

.select-wrapper {
  position: relative;
  width: 100%;
}

.select-trigger {
  display: inline-block;
  width: 100%;
  font: inherit;
  cursor: pointer;
  transition: border-color 0.15s;
}

.select-trigger.open {
  background: var(--bg-primary);
  border-color: var(--border-primary);
}

.select-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-sm);
  padding: var(--padding-xs) var(--padding-md);
  user-select: none;
  transition: transform 0.1s, border-color 0.15s;
}

.select-trigger.open .select-inner {
  border-color: var(--border-primary);
}

.select-trigger:hover .select-inner {
  transform: translateY(-1px);
}

.select-trigger:active .select-inner {
  transform: translateY(0.5px);
}

.select-label {
  flex: 1;
  text-align: left;
}

.select-label.placeholder {
}

.select-chevron {
  width: 1rem;
  height: 1rem;
  flex-shrink: 0;
  transition: transform 0.2s;
}

.select-chevron.open {
  transform: rotate(180deg);
}

.dropdown-wrapper {
  position: absolute;
  top: calc(100% + var(--spacing-sm));
  left: 0;
  width: 100%;
  z-index: 50;
  max-height: var(--max-height-dropdown);
  overflow-y: auto;
}

.dropdown-inner {
  border-color: var(--border-muted);
  padding: 0;
}

.group-label {
  padding: var(--padding-xs) var(--padding-md);
  font-size: var(--font-size-sm);
  font-weight: 600;
  background: var(--color-muted-light);
  border-top: var(--border-width) solid var(--border-muted);
  border-bottom: var(--border-width) solid var(--border-muted);
  position: sticky;
  top: 0;
  z-index: 10;
}

.option {
  width: 100%;
  text-align: left;
  padding: var(--padding-xs) var(--padding-md);
  font-size: var(--font-size-sm);
  background: white;
  border: none;
  border-bottom: var(--border-width) solid var(--border-muted);
  cursor: pointer;
  transition: background-color 0.1s;
}

.option:last-child {
  border-bottom: none;
}

.option.selected {
  background: var(--color-secondary-light);
  font-weight: 400;
}

.option:hover {
  background: var(--color-primary-light);
}

.select-trigger {
  @include md {
    font-size: var(--font-size-base);
  }
}

.group-label {
  @include md {
    font-size: var(--font-size-sm);
  }

  @include sm {
    font-size: var(--font-size-xs);
    padding: var(--padding-xxs) var(--padding-sm);
  }
}

.option {
  @include md {
    font-size: var(--font-size-sm);
  }

  @include sm {
    font-size: var(--font-size-xs);
    padding: var(--padding-xxs) var(--padding-sm);
  }
}
</style>
