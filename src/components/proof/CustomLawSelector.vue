<template>
  <Drawer :is-open="isOpen" title="Select Custom Laws" width="lg" position="center" @close="handleClose">
    <div class="custom-law-selector">
      <div v-if="isLoading" class="state-message">
        Loading custom laws...
      </div>

      <div v-else-if="availableLaws.length === 0" class="state-message">
        <p>No completed custom proofs available for this theory.</p>
        <p class="hint">Complete custom proofs to use them as laws in other problems.</p>
      </div>

      <div v-else class="form">
        <div class="form-row selection-row">
          <div class="selection-info">
            {{ selectedIds.length }} of {{ availableLaws.length }} selected
          </div>
          <Button variant="flat" @click="selectAll">
            Select All
          </Button>
          <Button variant="flat" @click="deselectAll">
            Deselect All
          </Button>
        </div>

        <div
          v-for="law in availableLaws"
          :key="`${law.theory}:${law.name}`"
          class="form-row"
        >
          <div
            :class="['card', 'law-card', { selected: isSelected(`${law.theory}:${law.name}`) }]"
            @click="toggleLaw(`${law.theory}:${law.name}`)"
          >
            <div class="card-header">
              <div class="law-checkbox">
                <font-awesome-icon
                  :icon="isSelected(`${law.theory}:${law.name}`) ? ['far', 'square-check'] : ['far', 'square']"
                  :class="isSelected(`${law.theory}:${law.name}`) ? 'checked' : ''"
                />
              </div>
              <div class="law-name">{{ law.name }}</div>
            </div>
            <div class="card-inner">
              <div class="law-formula" v-html="renderEquation(law.LHS, theory?.equality?.display || '=', law.RHS, theory)"></div>
            </div>
          </div>
        </div>

        <div class="form-row">
          <Button variant="muted" @click="handleConfirm">
            Confirm Selection
          </Button>
        </div>
      </div>
    </div>
  </Drawer>
</template>

<script setup>
/**
 * @fileoverview Custom law selector dialog for choosing completed proofs to use as laws
 *
 * @component CustomLawSelector
 * @description
 * A centered drawer component that allows users to select completed custom proofs
 * to use as laws in other proofs. Features include:
 * - Display of all completed custom proofs for the current theory
 * - LaTeX-rendered law formulas
 * - Multi-select with Select All/Deselect All controls
 * - Selection counter
 * - Checkbox UI for individual law selection
 * - Empty state messaging when no laws are available
 *
 * Custom laws enable proof reuse - once a custom proof is completed, it can be
 * selected here to be used as a rule in other problems.
 *
 * @example
 * Usage in ProofInterface:
 * ```vue
 * <CustomLawSelector
 *   :is-open="showSelector"
 *   :theory="currentTheory"
 *   :selected-law-ids="selectedCustomLawIds"
 *   @close="showSelector = false"
 *   @confirm="handleLawsConfirmed"
 * />
 * ```
 */

import { ref, computed, watch } from 'vue';
import { useProofStore } from '@/stores/proof';
import { renderEquation } from '@/utils/latex';
import Drawer from '@/components/Drawer.vue';
import Button from '@/components/Button.vue';

/**
 * Component props
 * @typedef {Object} CustomLawSelectorProps
 * @property {Boolean} isOpen - Controls drawer visibility
 * @property {Object} theory - Theory object containing equality display and symbol information
 * @property {Array<String>} selectedLawIds - Array of currently selected law IDs (format: "theory:name")
 */
const props = defineProps({
  isOpen: Boolean,
  theory: Object,
  selectedLawIds: {
    type: Array,
    default: () => []
  }
});

/**
 * Component emits
 * @event close - Emitted when drawer should be closed (user clicks close or backdrop)
 * @event confirm - Emitted when user confirms selection, passes array of selected law IDs
 */
const emit = defineEmits(['close', 'confirm']);

const proofStore = useProofStore();

/**
 * Internal array of selected law IDs
 * @type {import('vue').Ref<Array<String>>}
 */
const selectedIds = ref([]);

/**
 * Loading state for fetching custom laws
 * @type {import('vue').Ref<Boolean>}
 */
const isLoading = ref(false);

/**
 * Computed array of available custom laws for the current theory
 * Retrieves completed custom proofs from the proof store
 * @returns {Array<Object>} Array of custom law objects with theory, name, LHS, and RHS
 */
const availableLaws = computed(() => {
  if (!props.theory) return [];
  return proofStore.customLaws(props.theory.id);
});

/**
 * Watches drawer open state and initializes selected IDs from props
 * Ensures selection state is reset to prop values when drawer opens
 */
watch(() => props.isOpen, (isOpen) => {
  if (isOpen) {
    selectedIds.value = [...props.selectedLawIds];
  }
});

/**
 * Checks if a law is currently selected
 * @param {String} lawId - Law ID to check (format: "theory:name")
 * @returns {Boolean} True if the law is selected
 */
const isSelected = (lawId) => {
  return selectedIds.value.includes(lawId);
};

/**
 * Toggles selection state of a law
 * Adds to selection if not selected, removes if already selected
 * @param {String} lawId - Law ID to toggle (format: "theory:name")
 */
const toggleLaw = (lawId) => {
  const index = selectedIds.value.indexOf(lawId);
  if (index >= 0) {
    selectedIds.value.splice(index, 1);
  } else {
    selectedIds.value.push(lawId);
  }
};

/**
 * Selects all available laws
 * Updates selectedIds to include all laws in availableLaws
 */
const selectAll = () => {
  selectedIds.value = availableLaws.value.map(law => `${law.theory}:${law.name}`);
};

/**
 * Deselects all laws
 * Clears the selectedIds array
 */
const deselectAll = () => {
  selectedIds.value = [];
};

/**
 * Handles confirm button click
 * Emits confirm event with current selection
 */
const handleConfirm = () => {
  emit('confirm', selectedIds.value);
};

/**
 * Handles drawer close
 * Emits close event to parent
 */
const handleClose = () => {
  emit('close');
};
</script>

<style scoped lang="scss">
@use '@/breakpoints' as *;

.custom-law-selector :deep(.form) {
  gap: var(--spacing-sm);
}

.custom-law-selector :deep(.form-row) {
  gap: var(--spacing-sm);
}

.state-message {
  text-align: center;
  padding: var(--spacing-md);
  color: var(--site-color-muted);
  font-size: var(--font-size-sm);
}

.selection-row {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-around;
  gap: var(--spacing-sm);
}

.selection-info {
  font-weight: 600;
  font-size: var(--font-size-sm);
  flex: 0 0 auto;
  display: flex;
  align-items: center;
}

.selection-row :deep(button) {
  flex: 0 0 auto;
  white-space: nowrap;
}

.law-card {
  cursor: pointer;
}

.law-card:hover {
  border-color: var(--border-primary);
}

.law-card .card-header {
  display: flex;
  align-items: center;
  gap: var(--spacing-sm);
  padding: var(--spacing-sm) var(--spacing-md);
  font-size: var(--font-size-sm);
}

.law-card .card-inner {
  padding: var(--spacing-sm) var(--spacing-md);
}

.law-checkbox {
  font-size: var(--font-size-base);
  color: var(--site-color-muted);
  flex-shrink: 0;
}

.law-checkbox .checked {
  color: var(--color-success);
}

.law-name {
  flex: 1;
  font-size: var(--font-size-sm);
}

.law-formula {
  text-align: center;
  color: var(--site-color-muted);
  font-size: var(--font-size-sm);
}

.form-row:last-child {
  justify-content: flex-end;
}

.custom-law-selector {
  :deep(.form) {
    @include md {
      gap: var(--spacing-sm);
    }
  }

  :deep(.form-row) {
    @include md {
      flex-direction: row;
      gap: var(--spacing-xs);
    }
  }

  .state-message {
    padding: var(--spacing-sm);
    font-size: var(--font-size-xs);
  }

  .selection-row {
    gap: var(--spacing-xs);
  }

  .selection-row :deep(button) {
    font-size: var(--font-size-xs);
  }

  .selection-info {
    font-size: var(--font-size-xs);
  }

  .law-card .card-header {
    gap: var(--spacing-xs);
    padding: var(--spacing-xs) var(--spacing-sm);
    font-size: var(--font-size-xs);
  }

  .law-card .card-inner {
    padding: var(--spacing-xs) var(--spacing-sm);
  }

  .law-checkbox {
    font-size: var(--font-size-sm);
  }

  .law-name {
    font-size: var(--font-size-xs);
  }

  .law-formula {
    font-size: var(--font-size-xs);
  }
}
</style>
