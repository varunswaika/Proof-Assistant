<template>
  <div class="playground-view flex flex-col gap-lg">
    <!-- Equation Builder -->
    <div v-if="!showProof" class="equation-builder flex flex-col gap-md">
      <Accordion header="How It Works" :open="false">
        <div class="how-it-works-content">
          <p class="how-it-works-description">
            Build and prove your own custom theorems. Once completed, your proofs can be saved and reused as laws in other problems (if custom laws are enabled).
          </p>
          <ol class="how-it-works-list">
            <li><strong>Select a theory</strong> (Set Theory, Boolean Algebra, or Propositional Logic)</li>
            <li><strong>Name your theorem</strong> to identify it later</li>
            <li><strong>Define your equation</strong> using the LHS and RHS inputs. Use single letters (a, b, x, y) as variables that can match any expression</li>
            <li><strong>Start the proof</strong> and apply the available rules step-by-step to transform LHS into RHS</li>
            <li><strong>Complete the proof</strong> and your theorem becomes available as a custom law!</li>
          </ol>
        </div>
      </Accordion>

      <div class="card">
        <div class="card-header">Equation Setup</div>
        <div class="card-inner">
          <div class="form">
            <!-- Theory Selection -->
            <div class="form-row">
              <div class="form-group">
                <label for="theory-select">Select Theory <span class="required">*</span></label>
                <Select
                  id="theory-select"
                  v-model="selectedTheoryId"
                  :options="theoryOptions"
                  placeholder="Choose a theory..."
                  @update:modelValue="handleTheoryChange"
                />
              </div>
            </div>

            <!-- Name Input -->
            <div v-if="selectedTheoryId" class="form-row">
              <div class="form-group">
                <label for="proof-name">Proof Name <span class="required">*</span></label>
                <Input
                  id="proof-name"
                  v-model="proofName"
                  type="text"
                  placeholder="Enter a name for this proof"
                />
              </div>
            </div>

            <!-- Symbol Palette Info -->
            <div v-if="selectedTheory" class="form-row">
              <Drawer :is-open="false" title="Symbols" position="below-trigger" :backdrop="false" width="md">
                <template #trigger>
                  <h3 class="info-trigger section-title">
                    Symbols <span class="click-hint">(click me)</span>
                  </h3>
                </template>
                <div class="form">
                  <div v-if="selectedTheory.symbols && selectedTheory.symbols.length > 0" class="form-row">
                    <div class="shortcuts-mini">
                      <span v-for="(symbol, index) in selectedTheory.symbols.filter(s => s.id !== '(' && s.id !== ')')" :key="symbol.id" class="shortcut-mini">
                        <kbd>{{ getShortcutDisplay(symbol, index) }}</kbd> → <span v-html="renderLatex(symbol.latex || symbol.display, selectedTheory)"></span>
                      </span>
                    </div>
                  </div>
                </div>
              </Drawer>
            </div>

            <!-- Symbol Palette -->
            <div v-if="selectedTheory" class="form-row">
              <SymbolPalette
                :theory="selectedTheory"
                :inputs="[lhsInputRef, rhsInputRef]"
                :shortcut-mode="shortcutMode"
              />
            </div>

            <!-- LHS and RHS Inputs -->
            <div v-if="selectedTheoryId" class="form-row equation-inputs">
              <div class="form-group">
                <label for="lhs-input">Left Hand Side (LHS) <span class="required">*</span></label>
                <Input
                  id="lhs-input"
                  ref="lhsInputRef"
                  v-model="lhs"
                  type="text"
                  placeholder="Enter LHS expression..."
                  @focus="lastFocusedInput = 'lhs'"
                />
              </div>

              <div class="equality-symbol">
                {{ equalitySymbol }}
              </div>

              <div class="form-group">
                <label for="rhs-input">Right Hand Side (RHS) <span class="required">*</span></label>
                <Input
                  id="rhs-input"
                  ref="rhsInputRef"
                  v-model="rhs"
                  type="text"
                  placeholder="Enter RHS expression..."
                  @focus="lastFocusedInput = 'rhs'"
                />
              </div>
            </div>

            <!-- Equation Preview -->
            <div v-if="lhs && rhs && selectedTheory" class="form-row">
              <div class="equation-preview">
                <label>Preview:</label>
                <div class="preview-box" v-html="renderEquation(lhs, equalitySymbol, rhs, selectedTheory)"></div>
              </div>
            </div>

            <!-- Action Buttons -->
            <div v-if="selectedTheoryId" class="form-row actions">
              <Button
                variant="primary"
                :disabled="!canStartProof"
                @click="handleStartProof"
              >
                Start Proof
              </Button>
              <Button variant="muted" @click="handleClear">
                Clear
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Proof Section: the equation, the theory picker beside it, the proof -->
    <div v-else class="proof-section flex flex-col gap-lg">
      <header class="problem-head flex flex-col gap-sm">
        <h1 class="problem-title">{{ customProblem.name }}</h1>
        <p class="problem-description">Write the next line, pick the law that gives it and check the step, or pick a theory to prove your own.</p>
        <div class="equation-box problem-equation" v-html="renderEquation(customProblem.LHS, proofEquality, customProblem.RHS, proofTheory)"></div>

        <div class="own-choice flex flex-wrap gap-sm">
          <div class="form-group theory-pick">
            <label>Theory</label>
            <Select
              :model-value="customProblem.theory"
              :options="theoryOptions"
              @update:modelValue="handleSwitchTheory"
            />
          </div>
          <Button variant="muted" @click="handleNewEquation()">
            New equation
          </Button>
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
              <div v-if="proofTheory.symbols && proofTheory.symbols.length > 0" class="form-row">
                <div class="shortcuts-mini">
                  <span v-for="(symbol, index) in proofTheory.symbols.filter(s => s.id !== '(' && s.id !== ')')" :key="symbol.id" class="shortcut-mini">
                    <kbd>{{ getShortcutDisplay(symbol, index) }}</kbd> → <span v-html="renderLatex(symbol.latex || symbol.display, proofTheory)"></span>
                  </span>
                </div>
              </div>
            </div>
          </Drawer>

          <Drawer v-if="playgroundConfig.custom" :is-open="false" title="Custom laws" position="below-trigger" :backdrop="false" width="md">
            <template #trigger>
              <button type="button" class="help-link">Custom laws</button>
            </template>
            <div class="form">
              <div class="form-row">
                <p>A proof you finish here can be used as a law. Press Manage custom laws under the proof, pick the ones you want, and they appear in the Custom Laws group.</p>
              </div>
            </div>
          </Drawer>

          <Drawer v-if="playgroundConfig.meta" :is-open="false" title="Meta laws" position="below-trigger" :backdrop="false" width="md">
            <template #trigger>
              <button type="button" class="help-link">Meta laws</button>
            </template>
            <div class="form">
              <div class="form-row">
                <p>The Meta Laws group holds laws made from your custom laws.</p>
              </div>
              <div class="form-row">
                <p><strong>Duals:</strong> with <span v-html="renderLatex('A \\cup B = B \\cup A', proofTheory)"></span>, its dual <span v-html="renderLatex('A \\cap B = B \\cap A', proofTheory)"></span> is there too.</p>
              </div>
              <div v-if="proofTheory.id === 'set_theory'" class="form-row">
                <p><strong>Complements:</strong> with <span v-html="renderLatex('A \\cup B = \\mathcal{U}', proofTheory)"></span> and <span v-html="renderLatex('A \\cap B = \\emptyset', proofTheory)"></span> among your custom laws, <span v-html="renderLatex('B = A^c', proofTheory)"></span> is there too.</p>
              </div>
            </div>
          </Drawer>
        </div>
      </header>

      <ProofInterface
        ref="playgroundProofInterfaceRef"
        :problem="customProblem"
        :theory="proofTheory"
        :rules="availableRules"
        :allow-custom-laws="playgroundConfig.custom"
        :allow-meta="playgroundConfig.meta"
        :saved-steps="savedSteps"
        :saved-completed="savedCompleted"
        :saved-selected-law-ids="savedSelectedLawIds"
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
 * @fileoverview Playground view component for creating and proving custom theorems.
 * Allows users to build their own equations, prove them step-by-step, and save them as reusable custom laws.
 *
 * @route /playground
 * @requires stores/config - Theory definitions and symbols
 * @requires stores/proof - Custom proof storage and management
 * @requires stores/auth - User authentication state
 */
<script setup>
import { ref, computed, onMounted, watch, nextTick } from 'vue';
import { useRoute } from 'vue-router';
import { useConfigStore } from '@/stores/config';
import { useProofStore } from '@/stores/proof';
import { useAuthStore } from '@/stores/auth';
import { renderEquation, renderLatex } from '@/utils/latex';
import { fetchStatic } from '@/utils/api';
import Button from '@/components/Button.vue';
import Input from '@/components/Input.vue';
import Select from '@/components/Select.vue';
import Drawer from '@/components/Drawer.vue';
import SymbolPalette from '@/components/SymbolPalette.vue';
import ProofInterface from '@/components/proof/ProofInterface.vue';
import Accordion from '@/components/Accordion.vue';
import { useAlert } from '@/composables/useAlert';
import { isEmbedded, DEMO_PLAYGROUND, demoPlaygroundSteps } from '@/demo';

const route = useRoute();
const configStore = useConfigStore();
const proofStore = useProofStore();
const authStore = useAuthStore();
const { showAlert } = useAlert();

/**
 * @type {import('vue').Ref<Object>}
 * Default rules loaded from default-rules.json, organized by theory
 */
const defaultRules = ref({});

/**
 * @type {import('vue').Ref<string>}
 * Currently selected theory ID for the custom proof
 */
const selectedTheoryId = ref('');

/**
 * @type {import('vue').Ref<string>}
 * Name for the custom proof being created
 */
const proofName = ref('');

/**
 * @type {import('vue').Ref<string>}
 * Left-hand side expression of the equation
 */
const lhs = ref('');

/**
 * @type {import('vue').Ref<string>}
 * Right-hand side expression of the equation
 */
const rhs = ref('');

/**
 * @type {import('vue').Ref<boolean>}
 * Controls whether to show the equation builder or proof interface
 */
const showProof = ref(false);

/**
 * @type {import('vue').Ref<string>}
 * Tracks which input field (lhs/rhs) was last focused for symbol insertion
 */
const lastFocusedInput = ref('lhs');

/**
 * @type {import('vue').Ref<HTMLElement|null>}
 * Reference to the LHS input element
 */
const lhsInputRef = ref(null);

/**
 * @type {import('vue').Ref<HTMLElement|null>}
 * Reference to the RHS input element
 */
const rhsInputRef = ref(null);

/**
 * @type {import('vue').Ref<any>}
 * Reference to the ProofInterface component
 */
const playgroundProofInterfaceRef = ref(null);

/**
 * @type {import('vue').Ref<string>}
 * Current keyboard shortcut mode (semantic or numeric)
 */
const shortcutMode = ref('semantic');

/**
 * @type {import('vue').Ref<Object|null>}
 * Problem object created from user input for the proof interface
 */
const customProblem = ref(null);

/**
 * @type {import('vue').Ref<Array>}
 * Saved proof steps for the current custom proof
 */
const savedSteps = ref([]);

/**
 * @type {import('vue').Ref<boolean>}
 * Whether the current custom proof has been completed
 */
const savedCompleted = ref(false);

/**
 * @type {import('vue').Ref<Array<string>>}
 * IDs of custom laws selected for use in this proof
 */
const savedSelectedLawIds = ref([]);

/**
 * @type {import('vue').Ref<Object|null>}
 * Current status message object with type and text
 */
const statusMessage = ref(null);

/**
 * Available theory options for the select dropdown.
 *
 * @returns {Array<{value: string, label: string}>} Theory options
 */
const theoryOptions = computed(() => {
  if (!configStore.theories) return [];
  return configStore.theories.map(theory => ({
    value: theory.id,
    label: theory.name
  }));
});

/**
 * Currently selected theory object.
 *
 * @returns {Object|null} Selected theory or null if none selected
 */
const selectedTheory = computed(() => {
  if (!selectedTheoryId.value) return null;
  return configStore.theories?.find(t => t.id === selectedTheoryId.value);
});

/**
 * Equality symbol for the selected theory.
 *
 * @returns {string} Equality display symbol (e.g., '=', '≡')
 */
const equalitySymbol = computed(() => {
  return selectedTheory.value?.equality?.display || '=';
});

/**
 * The theory of the equation being proved, which the proof section uses
 * whatever the builder's picker holds.
 *
 * @returns {Object|null} Theory object or null
 */
const proofTheory = computed(() => {
  if (!customProblem.value) return null;
  return configStore.theories?.find(t => t.id === customProblem.value.theory) || null;
});

/** Equality display symbol for the equation being proved. */
const proofEquality = computed(() => proofTheory.value?.equality?.display || '=');

/**
 * Whether all required fields are filled to start a proof.
 *
 * @returns {boolean} True if theory, name, LHS, and RHS are all provided
 */
const canStartProof = computed(() => {
  const hasTheory = !!selectedTheoryId.value;
  const hasLhs = !!lhs.value.trim();
  const hasRhs = !!rhs.value.trim();
  const hasName = !!proofName.value.trim();
  return hasTheory && hasLhs && hasRhs && hasName;
});

/**
 * Playground configuration settings.
 *
 * @returns {{meta: boolean, custom: boolean}} Playground feature flags
 */
const playgroundConfig = computed(() => {
  return configStore.get('playground') || { meta: false, custom: false };
});

/**
 * Available proof rules for the current custom problem's theory.
 *
 * @returns {Array} Array of rule objects
 */
const availableRules = computed(() => {
  if (!customProblem.value) return [];
  return defaultRules.value[customProblem.value.theory] || [];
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
 * Handles theory selection change by clearing equation inputs.
 */
const handleTheoryChange = () => {
  lhs.value = '';
  rhs.value = '';
};

/**
 * Clears all equation builder inputs and resets to initial state.
 */
const handleClear = () => {
  proofName.value = '';
  lhs.value = '';
  rhs.value = '';
  selectedTheoryId.value = '';
};

/**
 * Validates inputs and starts the proof interface for the custom equation.
 * Checks for name uniqueness and required fields before proceeding.
 *
 * @async
 */
const handleStartProof = async () => {
  if (!canStartProof.value) return;

  const trimmedName = proofName.value.trim();

  // Check if name is empty
  if (!trimmedName) {
    await showAlert('Proof name is required. Please enter a name for your proof.', {
      title: 'Name Required'
    });
    return;
  }

  // Check if a proof with this theory:name already exists
  const existingProof = proofStore.getCustomProofByName(selectedTheoryId.value, trimmedName);

  if (existingProof) {
    await showAlert(
      `A proof named "${trimmedName}" already exists for this theory. Please choose a different name or delete the existing proof from the dashboard.`,
      {
        title: 'Proof Already Exists'
      }
    );
    return;
  }

  // Create custom problem object
  customProblem.value = {
    name: trimmedName,
    description: `Prove that ${lhs.value} ${equalitySymbol.value} ${rhs.value}`,
    LHS: lhs.value.trim(),
    RHS: rhs.value.trim(),
    theory: selectedTheoryId.value,
    custom: true
  };

  // Reset proof state
  savedSteps.value = [];
  savedCompleted.value = false;

  showProof.value = true;
};

/**
 * Saves the proof and returns to the equation builder. Each checked step is
 * saved already, so there is nothing to ask.
 *
 * @async
 */
const handleBackToBuilder = async () => {
  if (savedSteps.value.length > 0) {
    await saveCustomProof();
  }

  showProof.value = false;
  customProblem.value = null;
};

/**
 * Leaves the proof (saved) and opens the builder with empty fields, on the
 * given theory or the proof's own.
 *
 * @async
 * @param {string} [theoryId] - The theory to open the builder on
 */
const handleNewEquation = async (theoryId = customProblem.value?.theory) => {
  await handleBackToBuilder();
  selectedTheoryId.value = theoryId || '';
  proofName.value = '';
  lhs.value = '';
  rhs.value = '';
};

/**
 * Picking another theory beside the proof opens the builder on it.
 *
 * @param {string} theoryId - The theory picked
 */
const handleSwitchTheory = (theoryId) => {
  if (!customProblem.value || theoryId === customProblem.value.theory) return;
  handleNewEquation(theoryId);
};

/**
 * Handles save event from proof interface and persists the proof state.
 *
 * @async
 * @param {Object} payload - Save payload
 * @param {Array} payload.steps - Proof steps
 * @param {boolean} payload.completed - Completion status
 * @param {Array<string>} payload.selectedLawIds - Selected custom law IDs
 */
const handleSave = async ({ steps, completed, selectedLawIds }) => {
  savedSteps.value = steps;
  savedCompleted.value = completed;
  savedSelectedLawIds.value = selectedLawIds || [];
  await saveCustomProof(completed);
};

/**
 * Handles completion event from proof interface and persists the completed proof.
 *
 * @async
 * @param {Object} payload - Completion payload
 * @param {Array} payload.steps - Proof steps
 * @param {boolean} payload.completed - Completion status
 * @param {Array<string>} payload.selectedLawIds - Selected custom law IDs
 */
const handleComplete = async ({ steps, completed, selectedLawIds }) => {
  savedSteps.value = steps;
  savedCompleted.value = completed;
  savedSelectedLawIds.value = selectedLawIds || [];
  await saveCustomProof(completed);
};

/**
 * Handles status change events from proof interface.
 *
 * @param {Object} payload - Status payload
 * @param {string} payload.type - Message type (error, success, etc.)
 * @param {string} payload.text - Message text
 */
const handleStatusChange = ({ type, text }) => {
  statusMessage.value = { type, text };
};

/**
 * Saves the current custom proof to the proof store.
 *
 * @async
 * @param {boolean|null} isCompleted - Override completion status if provided
 */
const saveCustomProof = async (isCompleted = null) => {
  if (!customProblem.value) return;

  try {
    await proofStore.saveCustomProof(
      customProblem.value.name,
      customProblem.value.LHS,
      customProblem.value.RHS,
      customProblem.value.theory,
      savedSteps.value,
      isCompleted !== null ? isCompleted : savedCompleted.value,
      savedSelectedLawIds.value
    );
  } catch (err) {
    console.error('[Playground] Error saving custom proof:', err);
  }
};

/**
 * Saves the proof with no steps, once the proof interface has cleared them
 * (it asks first).
 */
const restartProof = () => {
  savedSteps.value = [];
  savedCompleted.value = false;
  saveCustomProof(false);
};

/**
 * Loads default proof rules from the static JSON file.
 *
 * @async
 */
const loadDefaultRules = async () => {
  try {
    defaultRules.value = await fetchStatic('/default-rules.json');
    console.log('[Playground] Loaded default rules');
  } catch (err) {
    console.error('[Playground] Error loading default rules:', err);
  }
};

/**
 * Loads a custom proof from URL query parameters if present.
 * Parses the theory:name format and restores the proof state.
 *
 * @async
 */
const loadFromQuery = async () => {
  const customKey = route.query.custom;
  if (!customKey) return;

  try {
    // Parse theory:name format
    const [theory, ...nameParts] = customKey.split(':');
    const name = nameParts.join(':'); // In case name contains ':'

    const savedProof = proofStore.getCustomProofByName(theory, name);
    if (!savedProof) {
      // No saved data found - reset to empty
      savedSteps.value = [];
      savedCompleted.value = false;
      return;
    }

    // Set up the builder with saved values
    selectedTheoryId.value = savedProof.theory;
    proofName.value = savedProof.name;
    lhs.value = savedProof.LHS;
    rhs.value = savedProof.RHS;

    // Create custom problem
    customProblem.value = {
      name: savedProof.name,
      description: `Prove that ${savedProof.LHS} ${equalitySymbol.value} ${savedProof.RHS}`,
      LHS: savedProof.LHS,
      RHS: savedProof.RHS,
      theory: savedProof.theory,
      custom: true
    };

    // Load saved steps or reset if none exist
    savedSteps.value = savedProof.steps || [];
    savedCompleted.value = savedProof.completed || false;
    savedSelectedLawIds.value = savedProof.selectedLawIds || [];

    showProof.value = true;
  } catch (err) {
    console.error('[Playground] Error loading custom proof:', err);
    // On error, reset to empty
    savedSteps.value = [];
    savedCompleted.value = false;
  }
};

/**
 * The embedded demo opens on DEMO_PLAYGROUND with its first steps checked,
 * or where the visitor left it.
 */
const openDemo = () => {
  const { theory, name, LHS, RHS } = DEMO_PLAYGROUND;
  const saved = proofStore.getCustomProofByName(theory, name);
  const hasSaved = saved?.steps?.length > 0;

  selectedTheoryId.value = theory;
  proofName.value = name;
  lhs.value = LHS;
  rhs.value = RHS;
  customProblem.value = { name, LHS, RHS, theory, custom: true };

  savedSteps.value = hasSaved ? saved.steps : demoPlaygroundSteps(defaultRules.value[theory]);
  savedCompleted.value = hasSaved ? saved.completed || false : false;
  savedSelectedLawIds.value = hasSaved ? saved.selectedLawIds || [] : [];
  showProof.value = true;
};

/**
 * Loads the default rules, then a custom proof named in the address, or the
 * demo's proof when embedded.
 */
onMounted(async () => {
  await loadDefaultRules();
  if (route.query.custom) {
    loadFromQuery();
  } else if (isEmbedded()) {
    openDemo();
  }
});

/**
 * Watches for changes in the custom proof query parameter.
 * Resets state and loads new proof when switching between custom proofs.
 */
watch(() => route.query.custom, (newCustomKey, oldCustomKey) => {
  if (newCustomKey !== oldCustomKey) {
    savedSteps.value = [];
    savedCompleted.value = false;
    savedSelectedLawIds.value = [];

    if (newCustomKey) {
      loadFromQuery();
    }
  }
});
</script>

<style scoped lang="scss">
@use '@/breakpoints' as *;

.playground-view {
  margin: 0 auto;
  padding: var(--padding-lg);
}

.how-it-works-content {
  padding: var(--padding-md);
}

.how-it-works-description {
  margin: 0 0 var(--spacing-md) 0;
  font-size: var(--font-size-sm);
  line-height: 1.5;
}

.how-it-works-list {
  margin: 0;
  padding-left: var(--spacing-lg);
}

.how-it-works-list li {
  margin-bottom: var(--spacing-xs);
  font-size: var(--font-size-sm);
}

.required {
  color: var(--color-error);
}

.equation-inputs {
  align-items: end;
}

.equality-symbol {
  font-size: var(--font-size-xl);
  text-align: center;
  flex: 0 0 auto;
  align-self: center;
}

.equation-preview {
  width: 100%;
}

.preview-box {
  padding: var(--padding-md);
  border: var(--border-width) solid var(--border-muted);
  border-radius: var(--border-radius);
  background: var(--color-primary-light);
  text-align: center;
  font-size: var(--font-size-lg);
}

/* Proof section: set out as the Problems tab is */
.problem-title {
  font-size: var(--site-step-heading);
  line-height: var(--site-leading-tight);
  text-wrap: balance;
}

.problem-description {
  max-width: var(--site-measure);
}

.equation-box {
  text-align: center;
  font-size: var(--font-size-base);
  padding: var(--padding-sm);
  border: var(--border-width) solid var(--border-muted);
  border-radius: var(--border-radius);
}

.own-choice {
  align-items: flex-end;
}

.theory-pick {
  width: auto;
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

.shortcut-toggle :deep(.button) {
  flex: 1;
}

/* Drawer content */
.form p {
  font-size: var(--font-size-sm);
}

.actions {
  display: flex;
  gap: var(--spacing-md);
  justify-content: flex-end;
}

/* Responsive */
/* Mobile: Stack form inputs vertically */
@include md {
  .playground-view {
    padding: var(--spacing-sm);
  }

  .how-it-works-content {
    padding: var(--padding-sm);
  }

  .how-it-works-description {
    font-size: var(--font-size-xs);
  }

  .how-it-works-list {
    padding-left: var(--spacing-md);
  }

  .how-it-works-list li {
    font-size: var(--font-size-xs);
  }

  .equation-inputs {
    gap: var(--spacing-xs);
  }

  .equation-box {
    font-size: var(--font-size-sm);
    padding: var(--padding-xs);
  }

  .theory-pick {
    flex: 1 1 100%;
  }

  .shortcuts-mini {
    grid-template-columns: repeat(2, 1fr);
  }
}

</style>
