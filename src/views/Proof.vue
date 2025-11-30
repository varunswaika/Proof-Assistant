<template>
  <div class="proof-view flex flex-col gap-lg">
    <!-- Loading state -->
    <div v-if="isLoading" class="loading text-center p-lg">
      Loading problem...
    </div>

    <!-- Error state -->
    <div v-else-if="error" class="error text-center p-lg">
      {{ error }}
    </div>

    <!-- Main proof interface -->
    <div v-else-if="problem && theory" class="proof-container flex flex-col gap-lg">
      <!-- Problem card -->
      <div class="card problem-card-container">
        <div class="card-header">{{ problem.name }}</div>
        <div class="card-inner problem-content flex gap-lg">
          <!-- Left: Problem details -->
          <div class="problem-left flex flex-col gap-sm flex-1">
            <p v-if="problem.description" class="problem-description">{{ problem.description }}</p>
            <div class="equation-box problem-equation" v-html="renderEquation(problem.LHS, theory.equality?.display || '=', problem.RHS, theory)"></div>

            <!-- Given conditions -->
            <div v-if="problem.rules && problem.rules.filter(r => r.level === 0).length > 0" class="given-section">
              <h4 class="given-header">Given:</h4>
              <div v-for="(g, index) in problem.rules.filter(r => r.level === 0)" :key="index" class="given-item">
                <span class="given-text">{{ g.text }}:</span>
                <span class="given-equation" v-html="renderLatex(g.LHS, theory) + ' ' + (theory.equality?.display || '=') + ' ' + renderLatex(g.RHS, theory)"></span>
              </div>
            </div>
          </div>

          <!-- Right: Symbol Palette Info and Hints -->
          <div class="problem-right flex flex-col gap-xs">
            <!-- Symbol Palette Info -->
            <div class="symbols-section flex flex-col gap-sm">
              <Drawer :is-open="false" title="Symbols" position="below-trigger" :backdrop="false" width="md">
                <template #trigger>
                  <h3 class="info-trigger section-title">
                    Symbols <span class="click-hint">(click me)</span>
                  </h3>
                </template>
                <div class="form">
                  <div class="form-row">
                    <p>Click symbols to insert or use shortcuts.</p>
                  </div>
                  <div v-if="shortcutMode === 'semantic'" class="form-row">
                    <p><strong>Default (Semantic):</strong> Shortcuts based on symbol meaning - better for learning and memory.</p>
                  </div>
                  <div v-if="shortcutMode === 'numeric'" class="form-row">
                    <p><strong>Numeric (1-9):</strong> Sequential numbers for quick access once familiar with symbols.</p>
                  </div>
                  <div v-if="theory.symbols && theory.symbols.length > 0" class="form-row">
                    <div class="shortcuts-mini">
                      <span v-for="(symbol, index) in theory.symbols.filter(s => s.id !== '(' && s.id !== ')')" :key="symbol.id" class="shortcut-mini">
                        <kbd>{{ getShortcutDisplay(symbol, index) }}</kbd> → <span v-html="renderLatex(symbol.latex || symbol.display, theory)"></span>
                      </span>
                    </div>
                  </div>
                </div>
              </Drawer>
              <!-- Mode Selector -->
              <div class="shortcut-toggle flex gap-xs">
                <Button
                  :variant="shortcutMode === 'semantic' ? 'primary' : 'muted'"
                  @click="shortcutMode = 'semantic'"
                >
                  Default
                </Button>
                <Button
                  :variant="shortcutMode === 'numeric' ? 'primary' : 'muted'"
                  @click="shortcutMode = 'numeric'"
                >
                  1-9
                </Button>
              </div>
            </div>

            <!-- Given Info -->
            <div v-if="problem.rules && problem.rules.filter(r => r.level === 0).length > 0" class="info-section">
              <Drawer :is-open="false" title="Given Conditions" position="below-trigger" :backdrop="false" width="md">
                <template #trigger>
                  <h3 class="info-trigger section-title">
                    Given <span class="click-hint">(click me)</span>
                  </h3>
                </template>
                <div class="form">
                  <div class="form-row">
                    <p><strong>Given conditions are specific facts about the variables in this problem.</strong></p>
                  </div>
                  <div class="form-row">
                    <p>They appear in the <strong>Given</strong> group in the rule selector.</p>
                  </div>
                  <div class="form-row">
                    <p><strong>Important:</strong> Given conditions use EXACT matching, not pattern variables.</p>
                  </div>
                  <div class="form-row">
                    <p>Example: If given "A ∩ B = ∅", this rule applies ONLY to literal "A ∩ B", NOT to "x ∩ y" or other variables.</p>
                  </div>
                </div>
              </Drawer>
            </div>

            <!-- Hints -->
            <div v-if="problem.hints" class="hints-section">
              <Drawer :is-open="false" title="Hints" position="below-trigger" :backdrop="false" width="md">
                <template #trigger>
                  <h3 class="info-trigger section-title">
                    Hints <span class="click-hint">(click me)</span>
                  </h3>
                </template>
                <div class="form">
                  <div class="form-row">
                    <p>{{ problem.hints }}</p>
                  </div>
                </div>
              </Drawer>
            </div>

            <!-- Custom Laws Info -->
            <div v-if="problem.custom" class="info-section">
              <Drawer :is-open="false" title="Custom Laws" position="below-trigger" :backdrop="false" width="md">
                <template #trigger>
                  <h3 class="info-trigger section-title">
                    Custom Laws <span class="click-hint">(click me)</span>
                  </h3>
                </template>
                <div class="form">
                  <div class="form-row">
                    <p>You can select your proofs from the playground as custom proofs.</p>
                  </div>
                  <div class="form-row">
                    <p>Click <strong>"Manage Custom Laws"</strong> below the proof table.</p>
                  </div>
                  <div class="form-row">
                    <p>Select which custom proofs you want to use.</p>
                  </div>
                  <div class="form-row">
                    <p>They'll appear in the <strong>Custom Laws</strong> group in the rule selector.</p>
                  </div>
                  <div class="form-row">
                    <p>Apply them just like any other rule!</p>
                  </div>
                </div>
              </Drawer>
            </div>

            <!-- Meta Laws Info -->
            <div v-if="problem.meta" class="info-section">
              <Drawer :is-open="false" title="Meta Laws" position="below-trigger" :backdrop="false" width="md">
                <template #trigger>
                  <h3 class="info-trigger section-title">
                    Meta Laws <span class="click-hint">(click me)</span>
                  </h3>
                </template>
                <div class="form">
                  <div class="form-row">
                    <p>Special higher-order transformations available in the <strong>Meta Laws</strong> group.</p>
                  </div>
                  <div class="form-row">
                    <p><strong>Dual of Custom Laws:</strong> Automatically generated duals of your custom laws.</p>
                  </div>
                  <div class="form-row">
                    <p>Example: If you have <span v-html="renderLatex('A \\cup B = B \\cup A', theory)"></span>, its dual <span v-html="renderLatex('A \\cap B = B \\cap A', theory)"></span> is also available.</p>
                  </div>
                  <div v-if="theory.id === 'set_theory'" class="form-row">
                    <p><strong>Complement Recognition:</strong> If these are in your custom proofs: <span v-html="renderLatex('A \\cup B = \\mathcal{U}', theory)"></span> and <span v-html="renderLatex('A \\cap B = \\emptyset', theory)"></span>, then <span v-html="renderLatex('B = A^c', theory)"></span> becomes available via uniqueness of complement.</p>
                  </div>
                </div>
              </Drawer>
            </div>
          </div>
        </div>
      </div>

      <!-- Proof Interface Component -->
      <ProofInterface
        ref="proofInterfaceRef"
        :problem="problem"
        :theory="theory"
        :rules="availableRules"
        :allow-custom-laws="problem.custom || false"
        :allow-meta="problem.meta || false"
        :saved-steps="savedSteps"
        :saved-completed="savedCompleted"
        :shortcut-mode="shortcutMode"
        @save="handleSave"
        @complete="handleComplete"
        @status-change="handleStatusChange"
        @restart="restartProof"
      />
    </div>
  </div>
</template>

/**
 * @fileoverview Proof view component for solving assigned problems with step-by-step proofs.
 * Displays problem details, hints, and provides the proof interface for students to solve problems.
 *
 * @route /problem/:id
 * @requires stores/problem - Problem data and retrieval
 * @requires stores/proof - Proof storage and completion tracking
 * @requires stores/config - Theory definitions
 */
<script setup>
import { ref, computed, onMounted, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useProblemStore } from '@/stores/problem';
import { useProofStore } from '@/stores/proof';
import { useConfigStore } from '@/stores/config';
import { renderLatex } from '@/utils/latex';
import { renderEquation } from '@/utils/latex';
import Button from '@/components/Button.vue';
import Drawer from '@/components/Drawer.vue';
import ProofInterface from '@/components/proof/ProofInterface.vue';
import { useAlert } from '@/composables/useAlert';

const route = useRoute();
const problemStore = useProblemStore();
const proofStore = useProofStore();
const configStore = useConfigStore();
const { showConfirm } = useAlert();

/**
 * @type {import('vue').Ref<boolean>}
 * Loading state while problem data is being fetched
 */
const isLoading = ref(true);

/**
 * @type {import('vue').Ref<string|null>}
 * Error message if problem fails to load
 */
const error = ref(null);

/**
 * @type {import('vue').Ref<Array>}
 * Saved proof steps from previous session
 */
const savedSteps = ref([]);

/**
 * @type {import('vue').Ref<boolean>}
 * Whether the proof has been completed
 */
const savedCompleted = ref(false);

/**
 * @type {import('vue').Ref<any>}
 * Reference to the ProofInterface component
 */
const proofInterfaceRef = ref(null);

/**
 * @type {import('vue').Ref<string>}
 * Current keyboard shortcut mode (semantic or numeric)
 */
const shortcutMode = ref('semantic');

/**
 * Problem ID extracted from route parameters.
 *
 * @returns {string} Problem ID from URL
 */
const problemId = computed(() => route.params.id);

/**
 * Problem object retrieved from the problem store.
 *
 * @returns {Object|undefined} Problem data or undefined if not found
 */
const problem = computed(() => {
  const id = problemId.value;

  const match = id.match(/^(\d+)[.-](\d+)$/);

  if (match) {
    const week = parseInt(match[1]);
    const number = parseInt(match[2]);
    return problemStore.problems.find(p => p.week === week && p.number === number);
  }

  return problemStore.getProblemById(id);
});

/**
 * Theory object for the current problem.
 *
 * @returns {Object|null} Theory definition or null if not found
 */
const theory = computed(() => {
  if (!problem.value) return null;
  return configStore.theories.find(t => t.id === problem.value.theory);
});

/**
 * Available proof rules for the current problem.
 *
 * @returns {Array} Array of rule objects
 */
const availableRules = computed(() => {
  if (!problem.value) return [];
  return problem.value.rules || [];
});

/**
 * Gets the keyboard shortcut display string based on current mode.
 *
 * @param {Object} symbol - Symbol object
 * @param {number} index - Symbol index in the array
 * @returns {string} Shortcut key display (numeric or semantic)
 */
const getShortcutDisplay = (symbol, index) => {
  if (shortcutMode.value === 'numeric') {
    return index < 9 ? String(index + 1) : '0';
  }
  return symbol.id;
};

/**
 * Handles save event from proof interface.
 *
 * @async
 * @param {Object} payload - Save payload
 * @param {Array} payload.steps - Proof steps
 * @param {boolean} payload.completed - Completion status
 */
const handleSave = async ({ steps, completed }) => {
  try {
    await proofStore.scheduleAutoSave(problemId.value, steps, completed);
  } catch (err) {
    console.error('[Proof] Error saving progress:', err);
  }
};

/**
 * Handles completion event from proof interface.
 *
 * @async
 * @param {Object} payload - Completion payload
 * @param {Array} payload.steps - Proof steps
 * @param {boolean} payload.completed - Completion status
 */
const handleComplete = async ({ steps, completed }) => {
  try {
    await proofStore.immediateSave(problemId.value, steps, completed);
  } catch (err) {
    console.error('[Proof] Error saving completed proof:', err);
  }
};

/**
 * Handles status change events from proof interface.
 *
 * @param {Object} payload - Status payload
 * @param {string} payload.type - Message type
 * @param {string} payload.text - Message text
 */
const handleStatusChange = ({ type, text }) => {
  console.log(`[Proof] Status: ${type} - ${text}`);
};

/**
 * Restarts the proof by clearing all saved steps.
 */
const restartProof = () => {
  savedSteps.value = [];
  savedCompleted.value = false;
  proofStore.saveProof(problemId.value, [], false);
};

/**
 * Loads the problem and any saved proof progress.
 *
 * @async
 */
const loadProof = async () => {
  isLoading.value = true;
  error.value = null;

  try {
    if (!problem.value) {
      error.value = 'Problem not found';
      return;
    }

    if (!theory.value) {
      error.value = 'Theory not found';
      return;
    }

    const savedProof = await proofStore.loadProof(problemId.value);

    if (savedProof?.steps?.length > 0 &&
        await showConfirm('You have saved progress for this problem. Would you like to continue from where you left off?', { title: 'Resume Progress', confirmText: 'Continue', cancelText: 'Start Fresh' })) {
      savedSteps.value = savedProof.steps;
      savedCompleted.value = savedProof.completed || false;
    } else {
      savedSteps.value = [];
      savedCompleted.value = false;
    }

  } catch (err) {
    console.error('[Proof] Error loading proof:', err);
    error.value = 'Failed to load problem';
  } finally {
    isLoading.value = false;
  }
};

/**
 * Loads proof data when component mounts.
 */
onMounted(() => {
  loadProof();
});

/**
 * Reloads proof when problem ID changes.
 */
watch(() => route.params.id, async (newId, oldId) => {
  loadProof();
});
</script>

<style scoped lang="scss">
@use '@/global.scss' as *;

.proof-view {
  margin: 0 auto;
  padding: var(--padding-lg);
}

.loading,
.error {
  font-size: var(--font-size-lg);
}

.error {
  color: var(--color-error);
}

.problem-right {
  min-width: 350px;
}

.problem-description {
  margin: 0;
}

.equation-box {
  text-align: center;
  font-size: var(--font-size-base);
  padding: var(--padding-sm);
  border: var(--border-width) solid var(--border-muted);
  border-radius: var(--border-radius);
}

.given-section {
  display: flex;
  flex-direction: column;
}

.given-header {
  font-size: var(--font-size-base);
  font-weight: 600;
  margin: 0;
}

.given-item {
  display: flex;
  align-items: center;
  gap: var(--spacing-xs);
  flex-wrap: wrap;
  margin: 0;
}

.given-text {
  margin: 0;
}

.given-equation {
  margin: 0;
  font-size: var(--font-size-sm);
}

.shortcut-toggle :deep(.button) {
  flex: 1;
}

.form p {
  font-size: var(--font-size-sm);
}

@include md {
  .proof-view {
    padding: var(--spacing-sm);
  }

  .proof-container {
    gap: var(--spacing-sm);
  }

  .problem-content {
    flex-direction: column;
    gap: var(--spacing-sm);
  }

  .problem-left {
    gap: var(--spacing-xs);
  }

  .problem-right {
    min-width: 0;
  }

  .problem-description {
    font-size: var(--font-size-base);
  }

  .equation-box {
    font-size: var(--font-size-sm);
    padding: var(--padding-xs);
  }

  .click-hint {
    font-size: var(--font-size-xxs);
  }
}
</style>
