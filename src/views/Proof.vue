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
      <!-- The problem: its name, one sentence, the equation and any givens -->
      <header class="problem-head flex flex-col gap-sm">
        <h1 class="problem-title">{{ problem.name.trim() }}</h1>
        <p v-if="problem.description" class="problem-description">{{ problem.description }}</p>
        <div class="equation-box problem-equation" v-html="renderEquation(problem.LHS, theory.equality?.display || '=', problem.RHS, theory)"></div>

        <div v-if="givens.length > 0" class="given-section">
          <h2 class="given-header">Given</h2>
          <div v-for="(g, index) in givens" :key="index" class="given-item">
            <span class="given-text">{{ g.text }}:</span>
            <span class="given-equation" v-html="renderLatex(g.LHS, theory) + ' ' + (theory.equality?.display || '=') + ' ' + renderLatex(g.RHS, theory)"></span>
          </div>
        </div>

        <!-- Help, each in a panel that opens below its link -->
        <div class="problem-help flex flex-wrap">
          <Drawer :is-open="false" title="Symbols" position="below-trigger" :backdrop="false" width="md">
            <template #trigger>
              <button type="button" class="help-link">Symbols and keys</button>
            </template>
            <div class="form">
              <div class="form-row">
                <p>Click a symbol to insert it, or type its key.</p>
              </div>
              <div class="form-row shortcut-toggle flex gap-xs">
                <Button
                  :variant="shortcutMode === 'semantic' ? 'primary' : 'muted'"
                  :aria-pressed="shortcutMode === 'semantic'"
                  @click="shortcutMode = 'semantic'"
                >
                  Letter keys
                </Button>
                <Button
                  :variant="shortcutMode === 'numeric' ? 'primary' : 'muted'"
                  :aria-pressed="shortcutMode === 'numeric'"
                  @click="shortcutMode = 'numeric'"
                >
                  Number keys
                </Button>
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

          <Drawer v-if="givens.length > 0" :is-open="false" title="Given" position="below-trigger" :backdrop="false" width="md">
            <template #trigger>
              <button type="button" class="help-link">About givens</button>
            </template>
            <div class="form">
              <div class="form-row">
                <p>A given is a fact about the letters in this problem. It sits in the Given group of laws.</p>
              </div>
              <div class="form-row">
                <p>It matches exactly: given <span v-html="renderLatex('A \\cap B = \\emptyset', theory)"></span>, it applies to <span v-html="renderLatex('A \\cap B', theory)"></span> only, not to <span v-html="renderLatex('x \\cap y', theory)"></span>.</p>
              </div>
            </div>
          </Drawer>

          <Drawer v-if="problem.hints" :is-open="false" title="Hint" position="below-trigger" :backdrop="false" width="md">
            <template #trigger>
              <button type="button" class="help-link">Hint</button>
            </template>
            <div class="form">
              <div class="form-row">
                <p>{{ problem.hints }}</p>
              </div>
            </div>
          </Drawer>

          <Drawer v-if="problem.custom" :is-open="false" title="Custom laws" position="below-trigger" :backdrop="false" width="md">
            <template #trigger>
              <button type="button" class="help-link">Custom laws</button>
            </template>
            <div class="form">
              <div class="form-row">
                <p>A proof you finish in the Playground can be used here as a law. Press Manage custom laws under the proof, pick the ones you want, and they appear in the Custom Laws group.</p>
              </div>
            </div>
          </Drawer>

          <Drawer v-if="problem.meta" :is-open="false" title="Meta laws" position="below-trigger" :backdrop="false" width="md">
            <template #trigger>
              <button type="button" class="help-link">Meta laws</button>
            </template>
            <div class="form">
              <div class="form-row">
                <p>The Meta Laws group holds laws made from your custom laws.</p>
              </div>
              <div class="form-row">
                <p><strong>Duals:</strong> with <span v-html="renderLatex('A \\cup B = B \\cup A', theory)"></span>, its dual <span v-html="renderLatex('A \\cap B = B \\cap A', theory)"></span> is there too.</p>
              </div>
              <div v-if="theory.id === 'set_theory'" class="form-row">
                <p><strong>Complements:</strong> with <span v-html="renderLatex('A \\cup B = \\mathcal{U}', theory)"></span> and <span v-html="renderLatex('A \\cap B = \\emptyset', theory)"></span> among your custom laws, <span v-html="renderLatex('B = A^c', theory)"></span> is there too.</p>
              </div>
            </div>
          </Drawer>
        </div>
      </header>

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
import { isEmbedded, demoSteps } from '@/demo';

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
const givens = computed(() => (problem.value?.rules || []).filter(r => r.level === 0));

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
    const hasSaved = savedProof?.steps?.length > 0;

    if (isEmbedded()) {
      // The demo carries on where the visitor left off, without asking, and
      // otherwise opens its problem with the first step already checked.
      savedSteps.value = hasSaved ? savedProof.steps : demoSteps(problem.value);
      savedCompleted.value = hasSaved ? savedProof.completed || false : false;
    } else if (hasSaved &&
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
@use '@/breakpoints' as *;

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

.problem-title {
  font-size: var(--site-step-heading);
  line-height: var(--site-leading-tight);
  text-wrap: balance;
}

.problem-description {
  max-width: var(--site-measure);
}

.problem-help {
  gap: var(--site-space-2) var(--site-space-4);
}

.help-link {
  appearance: none;
  border: 0;
  background: none;
  padding: 0;
  color: var(--site-color-link);
  font: inherit;
  font-size: var(--font-size-sm);
  text-decoration: underline;
  text-decoration-color: var(--site-color-link-line);
  text-decoration-thickness: var(--site-underline-width);
  text-underline-offset: var(--site-underline-offset);
  cursor: pointer;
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
  font-size: var(--font-size-sm);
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
    padding: var(--padding-md);
  }

  .proof-container {
    gap: var(--spacing-sm);
  }

  .equation-box {
    font-size: var(--font-size-sm);
    padding: var(--padding-xs);
  }
}
</style>
