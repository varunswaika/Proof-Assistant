<template>
  <div class="proof-interface flex flex-col gap-md">
    <!-- Proof Table Component -->
    <ProofTable
      ref="proofTableRef"
      :steps="steps"
      :theory="theory"
      :lhs="problem.LHS"
      :edit-index="editIndex"
      :expression="currentExpression"
      :selected-rule="selectedRule"
      :rules="availableRules"
      :is-editing="editIndex !== -1"
      :completed="completed"
      :status-message="statusMessage"
      @copy-expression="copyExpression"
      @edit-step="editStep"
      @delete-step="deleteStep"
      @update:expression="currentExpression = $event"
      @update:selectedRule="selectedRule = $event"
      @validate="validateStep"
      @cancel-edit="cancelEdit"
      @clear-status="clearStatusMessage"
    >
      <template #symbols>
        <div v-if="!completed" class="symbols-section">
          <SymbolPalette
            :theory="theory"
            :shortcut-mode="shortcutMode"
          />
        </div>
      </template>
    </ProofTable>

    <!-- Additional Controls -->
    <div class="controls-section flex gap-md flex-wrap">
      <Button variant="muted" @click="handleRestart">
        Start again
      </Button>

      <Button
        v-if="allowCustomLaws && customLawsAvailable"
        variant="muted"
        @click="openCustomLawSelector"
      >
        Manage Custom Laws
      </Button>

      <Button
        v-if="completed"
        variant="primary"
        @click="handlePrint"
      >
        Print / Save as PDF
      </Button>
    </div>

    <!-- Custom Law Selector Drawer -->
    <CustomLawSelector
      v-if="allowCustomLaws"
      :is-open="showCustomLawSelector"
      :theory="theory"
      :selected-law-ids="selectedCustomLawIds"
      @close="showCustomLawSelector = false"
      @confirm="handleCustomLawsConfirm"
    />
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, nextTick } from 'vue';
import { useProofStore } from '@/stores/proof';
import { useConfigStore } from '@/stores/config';
import { Parser, PatternMatcher, MetaLaws } from '@/utils/proof';
import Button from '@/components/Button.vue';
import SymbolPalette from '@/components/SymbolPalette.vue';
import ProofTable from '@/components/proof/ProofTable.vue';
import CustomLawSelector from '@/components/proof/CustomLawSelector.vue';
import { useAlert } from '@/composables/useAlert';

// Props
const props = defineProps({
  problem: {
    type: Object,
    required: true
  },
  theory: {
    type: Object,
    required: true
  },
  rules: {
    type: Array,
    required: true
  },
  allowCustomLaws: {
    type: Boolean,
    default: false
  },
  allowMeta: {
    type: Boolean,
    default: false
  },
  // For loading saved proofs
  savedSteps: {
    type: Array,
    default: () => []
  },
  savedCompleted: {
    type: Boolean,
    default: false
  },
  savedSelectedLawIds: {
    type: Array,
    default: () => []
  },
  shortcutMode: {
    type: String,
    default: 'semantic'
  }
});

// Emits
const emit = defineEmits(['save', 'complete', 'status-change', 'restart']);

const proofStore = useProofStore();
const configStore = useConfigStore();
const { showConfirm } = useAlert();

// Router for print functionality
import { useRouter } from 'vue-router';
const router = useRouter();

// Parser and matcher instances
const parser = new Parser();
const matcher = new PatternMatcher();

// State
const steps = ref([]);
const currentExpression = ref('');
const selectedRule = ref(null);
const editIndex = ref(-1);
const completed = ref(false);
const statusMessage = ref(null);
const showCustomLawSelector = ref(false);
const selectedCustomLawIds = ref([]);
const proofTableRef = ref(null);

// Computed
const customLawsAvailable = computed(() => {
  if (!props.allowCustomLaws) return false;
  const laws = proofStore.customLaws(props.theory.id);
  return laws.length > 0;
});

const currentBaseExpression = computed(() => {
  // Get the expression we're transforming FROM (previous step or LHS)
  if (editIndex.value !== -1) {
    return editIndex.value === 0 ? props.problem.LHS : steps.value[editIndex.value - 1].expression;
  }
  return steps.value.length === 0 ? props.problem.LHS : steps.value[steps.value.length - 1].expression;
});

const availableRules = computed(() => {
  let rules = [...props.rules];

  // Add selected custom laws if allowed
  if (props.allowCustomLaws && selectedCustomLawIds.value.length > 0) {
    const allCustomLaws = proofStore.customLaws(props.theory.id);
    const selectedLaws = allCustomLaws.filter(law =>
      selectedCustomLawIds.value.includes(`${law.theory}:${law.name}`)
    );
    const customRules = selectedLaws.map(law => ({
      name: `${law.theory}:${law.name}`,
      text: law.name,
      LHS: law.LHS,
      RHS: law.RHS,
      level: 4,
      isCustom: true
    }));
    rules = [...rules, ...customRules];
  }

  // Add meta laws if enabled
  if (props.allowMeta) {
    // Add dual laws for custom laws if duality is supported
    if (MetaLaws.supportsDuality(props.theory) &&
        props.allowCustomLaws &&
        selectedCustomLawIds.value.length > 0) {
      const allCustomLaws = proofStore.customLaws(props.theory.id);
      const selectedLaws = allCustomLaws.filter(law =>
        selectedCustomLawIds.value.includes(law.id)
      );
      const dualCustomLaws = MetaLaws.generateDualCustomLaws(selectedLaws, props.theory, parser);
      const dualCustomRules = dualCustomLaws.map(law => ({
        name: law.id,
        text: law.name,
        LHS: law.LHS,
        RHS: law.RHS,
        level: 5, // Meta Laws group
        isCustom: true,
        isDual: true
      }));
      rules = [...rules, ...dualCustomRules];
    }

    // Add complement recognition laws (uniqueness of complement)
    // Only for set theory, based on SELECTED custom laws
    if (props.theory.id === 'set_theory' &&
        props.allowCustomLaws &&
        selectedCustomLawIds.value.length > 0) {
      const allCustomLaws = proofStore.customLaws(props.theory.id);
      const selectedLaws = allCustomLaws.filter(law =>
        selectedCustomLawIds.value.includes(law.id)
      );
      const complementPairs = MetaLaws.detectComplementPairs(selectedLaws, props.theory, parser);
      const complementLaws = MetaLaws.generateComplementLaws(complementPairs, props.theory, parser);

      const complementRules = complementLaws.map(law => ({
        name: law.id,
        text: law.text,
        LHS: law.LHS,
        RHS: law.RHS,
        level: 5, // Meta Laws group
        isComplement: true
      }));

      rules = [...rules, ...complementRules];
    }
  }

  // Apply merge configuration if available
  const mergeConfig = configStore.get(`merge.${props.theory.id}`);
  if (mergeConfig) {
    const mergedRules = [];
    const rulesToRemove = new Set();

    // Process each merge group
    for (const [groupKey, groupConfig] of Object.entries(mergeConfig)) {
      const { name, laws } = groupConfig;

      // Find all rules that match the laws in this group
      const matchingRules = rules.filter(rule => laws.includes(rule.name));

      if (matchingRules.length > 0) {
        // Mark these rules for removal
        matchingRules.forEach(rule => rulesToRemove.add(rule.name));

        // Create a merged rule
        const mergedRule = {
          name: `merged_${groupKey}`,
          text: name,
          isMerged: true,
          laws: matchingRules,
          level: matchingRules[0].level // Use level of first rule
        };

        mergedRules.push(mergedRule);
      }
    }

    // Remove individual rules that were merged
    rules = rules.filter(rule => !rulesToRemove.has(rule.name));

    // Add merged rules
    rules = [...rules, ...mergedRules];
  }

  return rules;
});

// Methods
const validateStep = async () => {
  if (!currentExpression.value.trim()) {
    setStatusMessage('error', 'Write the next line first.');
    return;
  }

  if (!selectedRule.value) {
    setStatusMessage('error', 'Pick the law that gives this line.');
    return;
  }

  try {
    // Get previous expression
    const prevExpression = editIndex.value !== -1
      ? (editIndex.value === 0 ? props.problem.LHS : steps.value[editIndex.value - 1].expression)
      : (steps.value.length === 0 ? props.problem.LHS : steps.value[steps.value.length - 1].expression);

    // Parse expressions
    const [fromAST, fromError] = parser.parse(prevExpression, props.theory);
    const [toAST, toError] = parser.parse(currentExpression.value, props.theory);

    if (fromError) {
      setStatusMessage('error', `Error in previous expression: ${fromError}`);
      return;
    }

    if (toError) {
      setStatusMessage('error', `Error parsing expression: ${toError}`);
      return;
    }

    // Validate transformation
    const strict = configStore.get('proof.strict') ?? true;
    let result;
    let appliedRule;

    // If the rule is merged, try each law until one succeeds
    if (selectedRule.value.isMerged) {
      let successfulLaw = null;
      const errors = [];

      for (const law of selectedRule.value.laws) {
        const lawResult = matcher.validateTransformation(fromAST, toAST, law, props.theory, strict);
        if (lawResult.success) {
          successfulLaw = law;
          result = lawResult;
          break;
        } else {
          errors.push(`${law.text}: ${lawResult.error}`);
        }
      }

      if (!successfulLaw) {
        const errorMsg = `${selectedRule.value.text}: None of the variants apply to this transformation`;
        setStatusMessage('error', errorMsg);
        return;
      }

      appliedRule = successfulLaw;
    } else {
      // Regular rule validation
      result = matcher.validateTransformation(fromAST, toAST, selectedRule.value, props.theory, strict);

      if (!result.success) {
        setStatusMessage('error', result.error);
        return;
      }

      appliedRule = selectedRule.value;
    }

    // Add or update step
    const newStep = {
      expression: currentExpression.value.trim(),
      rule: appliedRule // Store the actual rule that was applied
    };

    if (editIndex.value !== -1) {
      // Editing existing step - replace and remove subsequent steps
      steps.value = steps.value.slice(0, editIndex.value);
      steps.value.push(newStep);
      editIndex.value = -1;
    } else {
      // Adding new step
      steps.value.push(newStep);
    }

    // Reset rule selection
    selectedRule.value = null;

    // Auto-copy the newly validated step to the input
    currentExpression.value = newStep.expression;

    // Check completion
    checkCompletion();

    // Emit save event
    emit('save', {
      steps: steps.value,
      completed: completed.value,
      selectedLawIds: selectedCustomLawIds.value
    });

    setStatusMessage('success', 'Step checked: the law gives this line.');

  } catch (err) {
    console.error('[ProofInterface] Validation error:', err);
    setStatusMessage('error', 'An error occurred during validation');
  }
};

const checkCompletion = () => {
  if (steps.value.length === 0) return;

  const finalExpression = steps.value[steps.value.length - 1].expression;
  const [finalAST] = parser.parse(finalExpression, props.theory);
  const [targetAST] = parser.parse(props.problem.RHS, props.theory);

  if (finalAST && targetAST && matcher.equals(finalAST, targetAST)) {
    completed.value = true;
    setStatusMessage('success', 'Proof finished: the last line is the right-hand side.');
    emit('complete', {
      steps: steps.value,
      completed: true,
      selectedLawIds: selectedCustomLawIds.value
    });
  }
};

const editStep = (index) => {
  editIndex.value = index;
  currentExpression.value = steps.value[index].expression;
  selectedRule.value = steps.value[index].rule;
};

const deleteStep = (index) => {
  // Remove this step and all subsequent steps
  steps.value = steps.value.slice(0, index);
  completed.value = false;

  emit('save', {
    steps: steps.value,
    completed: false
  });
};

const cancelEdit = () => {
  editIndex.value = -1;
  currentExpression.value = '';
  selectedRule.value = null;
};

const copyExpression = (expression) => {
  currentExpression.value = expression;
};

// Symbol insertion is now handled directly by SymbolPalette component

const handleRestart = async () => {
  if (await showConfirm('Start again? This deletes every step.', { title: 'Start again', confirmText: 'Start again', cancelText: 'Cancel' })) {
    restartProof();
  }
};

const restartProof = () => {
  steps.value = [];
  currentExpression.value = '';
  selectedRule.value = null;
  editIndex.value = -1;
  completed.value = false;

  emit('restart');
};

const openCustomLawSelector = () => {
  showCustomLawSelector.value = true;
};

const handleCustomLawsConfirm = (lawIds) => {
  selectedCustomLawIds.value = lawIds;
  showCustomLawSelector.value = false;
  setStatusMessage('success', `${lawIds.length} custom law(s) selected`);
};

const handlePrint = () => {
  // Check if this is a custom proof or regular problem
  const isCustomProof = props.problem.custom === true || props.problem.week === undefined;

  let printUrl;
  if (isCustomProof) {
    // Custom proof - use custom proof print route with theory and encoded name
    printUrl = router.resolve({
      name: 'CustomProofPrint',
      params: {
        theory: props.problem.theory,
        proofName: encodeURIComponent(props.problem.name)
      }
    }).href;
  } else {
    // Regular problem - use regular proof print route
    const problemId = `${props.problem.week}.${String(props.problem.number).padStart(2, '0')}`;
    printUrl = router.resolve({
      name: 'ProofPrint',
      params: { problemId }
    }).href;
  }

  window.open(printUrl, '_blank');
};

let statusTimeout = null;

const setStatusMessage = (type, text) => {
  if (statusTimeout) {
    clearTimeout(statusTimeout);
  }
  statusMessage.value = { type, text };
  emit('status-change', { type, text });
  statusTimeout = setTimeout(() => {
    statusMessage.value = null;
  }, 5000);
};

const clearStatusMessage = () => {
  if (statusTimeout) {
    clearTimeout(statusTimeout);
  }
  statusMessage.value = null;
};

// Initialize with saved steps if provided
onMounted(() => {
  if (props.savedSteps && props.savedSteps.length > 0) {
    steps.value = [...props.savedSteps];
    completed.value = props.savedCompleted;
    selectedCustomLawIds.value = [...(props.savedSelectedLawIds || [])];
    // Auto-copy the last step if proof is not completed
    if (!completed.value && steps.value.length > 0) {
      currentExpression.value = steps.value[steps.value.length - 1].expression;
    }
  } else {
    // No saved steps, auto-copy LHS to start the proof
    currentExpression.value = props.problem.LHS;
  }
});

// Watch for changes to savedSteps prop
watch(() => props.savedSteps, (newSteps) => {
  if (newSteps && newSteps.length > 0) {
    steps.value = [...newSteps];
  }
}, { deep: true });

watch(() => props.savedCompleted, (newCompleted) => {
  completed.value = newCompleted;
});

// Expose methods for parent components if needed
defineExpose({
  getSteps: () => steps.value,
  isCompleted: () => completed.value,
  restart: restartProof
});
</script>

<style scoped lang="scss">
@use '@/breakpoints' as *;

.symbols-section {
  margin-bottom: var(--spacing-md);
}

.controls-section {
  align-items: center;
}
</style>
