<template>
  <div class="problems-editor flex flex-col gap-md">
    <!-- Header -->
    <div class="header-actions actions">
      <Button variant="primary" @click="saveProblems" :disabled="isSaving">
        <font-awesome-icon v-if="isSaving" :icon="['far', 'spinner']" spin />
        {{ isSaving ? 'Saving...' : 'Save Problems' }}
      </Button>
      <Button variant="muted" @click="addProblem">Add New Problem</Button>
      <Button variant="muted" @click="loadDefaults">Load Defaults</Button>
    </div>

    <!-- Problems List -->
    <div class="problems-list">
      <Accordion
        v-for="(problem, problemIndex) in localProblems"
        :key="problemIndex"
        :open="openProblemIndex === problemIndex"
        @toggle="toggleProblem(problemIndex)"
      >
        <template #header>
          <span v-html="getProblemHeader(problem)"></span>
        </template>
        <div class="accordion-content-wrapper">
          <!-- Problem Details Table -->
          <table>
            <tbody>
              <tr>
                <td>
                  Week
                  <font-awesome-icon :icon="['far', 'circle-question']" @click="showHelp('week')" class="help-icon" />
                </td>
                <td><Input v-model.number="problem.week" type="number" min="1" /></td>
              </tr>
              <tr>
                <td>
                  Number
                  <font-awesome-icon :icon="['far', 'circle-question']" @click="showHelp('number')" class="help-icon" />
                </td>
                <td><Input v-model.number="problem.number" type="number" min="1" /></td>
              </tr>
              <tr>
                <td>
                  Theory
                  <font-awesome-icon :icon="['far', 'circle-question']" @click="showHelp('theory')" class="help-icon" />
                </td>
                <td><Select v-model="problem.theory" :options="theoryOptions" /></td>
              </tr>
              <tr v-if="getTheoryById(problem.theory)">
                <td>
                  Symbols
                  <font-awesome-icon :icon="['far', 'circle-question']" @click="showShortcutsAlert(problem.theory)" class="help-icon" />
                </td>
                <td class="symbols-cell">
                  <SymbolPalette :theory="getTheoryById(problem.theory)" shortcutMode="semantic" />
                </td>
              </tr>
              <tr>
                <td>
                  Name
                  <font-awesome-icon :icon="['far', 'circle-question']" @click="showHelp('problem-name')" class="help-icon" />
                </td>
                <td><Input v-model="problem.name" type="text" placeholder="Problem name" /></td>
              </tr>
              <tr>
                <td>
                  Description
                  <font-awesome-icon :icon="['far', 'circle-question']" @click="showHelp('description')" class="help-icon" />
                </td>
                <td><Input v-model="problem.description" type="text" placeholder="Description" /></td>
              </tr>
              <tr>
                <td>
                  Left Side
                  <font-awesome-icon :icon="['far', 'circle-question']" @click="showHelp('lhs')" class="help-icon" />
                </td>
                <td><Input v-model="problem.LHS" type="text" placeholder="Left side" /></td>
              </tr>
              <tr>
                <td>
                  Right Side
                  <font-awesome-icon :icon="['far', 'circle-question']" @click="showHelp('rhs')" class="help-icon" />
                </td>
                <td><Input v-model="problem.RHS" type="text" placeholder="Right side" /></td>
              </tr>
              <tr>
                <td>
                  Hints
                  <font-awesome-icon :icon="['far', 'circle-question']" @click="showHelp('hints')" class="help-icon" />
                </td>
                <td><Input v-model="problem.hints" type="text" placeholder="Hints" /></td>
              </tr>
              <tr>
                <td>
                  Enable Custom Laws
                  <font-awesome-icon :icon="['far', 'circle-question']" @click="showHelp('problem-custom')" class="help-icon" />
                </td>
                <td>
                  <font-awesome-icon
                    :icon="problem.custom ? ['far', 'square-check'] : ['far', 'square']"
                    @click="problem.custom = !problem.custom"
                    class="checkbox-icon"
                  />
                </td>
              </tr>
              <tr>
                <td>
                  Enable Meta Laws
                  <font-awesome-icon :icon="['far', 'circle-question']" @click="showHelp('problem-meta')" class="help-icon" />
                </td>
                <td>
                  <font-awesome-icon
                    :icon="problem.meta ? ['far', 'square-check'] : ['far', 'square']"
                    @click="problem.meta = !problem.meta"
                    class="checkbox-icon"
                  />
                </td>
              </tr>
            </tbody>
          </table>

          <!-- Rules Header -->
          <div class="rules-header">
            <h4>Rules</h4>
            <Button variant="muted" @click="loadDefaultRules(problem)">Load All Default Laws</Button>
          </div>

          <!-- Given (Level 0) -->
          <Accordion :open="false">
            <template #header>
              <span>Given (Level 0)</span>
              <font-awesome-icon :icon="['far', 'circle-question']" @click.stop="showHelp('given')" class="help-icon" />
            </template>
            <div class="accordion-content-wrapper">
              <table v-if="getRulesByLevel(problem.rules, 0).length > 0">
                <thead>
                  <tr>
                    <th class="col-name">Name</th>
                    <th>Description</th>
                    <th>Equation</th>
                    <th class="col-actions">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(rule, ruleIndex) in getRulesByLevel(problem.rules, 0)" :key="ruleIndex">
                    <template v-if="editingRule === `${problemIndex}-${ruleIndex}`">
                      <td class="col-name"><Input v-model="rule.name" type="text" placeholder="e.g., given_disjoint" /></td>
                      <td><Input v-model="rule.text" type="text" placeholder="e.g., A and B are disjoint" /></td>
                      <td>
                        <div class="equation-inputs">
                          <Input v-model="rule.LHS" type="text" placeholder="A ∩ B" />
                          <span>=</span>
                          <Input v-model="rule.RHS" type="text" placeholder="∅" />
                        </div>
                      </td>
                      <td class="col-actions">
                        <Button variant="flat" :icon="['far', 'square-check']" iconOnly @click="editingRule = null" />
                        <Button variant="flat" :icon="['far', 'trash-can']" iconOnly @click="removeRule(problem, ruleIndex)" />
                      </td>
                    </template>
                    <template v-else>
                      <td class="col-name">{{ rule.name || 'unnamed' }}</td>
                      <td class="rule-text">{{ rule.text || 'Untitled' }}</td>
                      <td v-html="renderEquation(rule.LHS, getTheoryEquality(problem.theory), rule.RHS, getTheoryById(problem.theory))"></td>
                      <td class="col-actions">
                        <Button variant="flat" :icon="['far', 'pen-to-square']" iconOnly @click="editingRule = `${problemIndex}-${ruleIndex}`" />
                        <Button variant="flat" :icon="['far', 'trash-can']" iconOnly @click="removeRule(problem, ruleIndex)" />
                      </td>
                    </template>
                  </tr>
                </tbody>
              </table>
              <p v-else class="empty-message">No givens defined yet.</p>
              <Button variant="primary" @click="addRule(problem, 0)">Add Given</Button>
            </div>
          </Accordion>

          <!-- Axioms -->
            <Accordion header="Axioms (Level 1)" :open="true">
              <div class="accordion-content-wrapper">
                <table v-if="getRulesByLevel(problem.rules, 1).length > 0">
                  <thead>
                    <tr>
                      <th class="col-name">Name</th>
                      <th>Description</th>
                      <th>Equation</th>
                      <th class="col-actions">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="(rule, ruleIndex) in getRulesByLevel(problem.rules, 1)" :key="ruleIndex">
                      <template v-if="editingRule === `${problemIndex}-${ruleIndex}`">
                        <td class="col-name"><Input v-model="rule.name" type="text" placeholder="e.g., comm_union" /></td>
                        <td><Input v-model="rule.text" type="text" placeholder="e.g., Commutativity of ∪" /></td>
                        <td>
                          <div class="equation-inputs">
                            <Input v-model="rule.LHS" type="text" placeholder="x ∪ y" />
                            <span>=</span>
                            <Input v-model="rule.RHS" type="text" placeholder="y ∪ x" />
                          </div>
                        </td>
                        <td class="col-actions">
                          <Button variant="flat" :icon="['far', 'square-check']" iconOnly @click="editingRule = null" />
                          <Button variant="flat" :icon="['far', 'trash-can']" iconOnly @click="removeRule(problem, ruleIndex)" />
                        </td>
                      </template>
                      <template v-else>
                        <td class="col-name">{{ rule.name || 'unnamed' }}</td>
                        <td class="rule-text">{{ rule.text || 'Untitled' }}</td>
                        <td v-html="renderEquation(rule.LHS, getTheoryEquality(problem.theory), rule.RHS, getTheoryById(problem.theory))"></td>
                        <td class="col-actions">
                          <Button variant="flat" :icon="['far', 'pen-to-square']" iconOnly @click="editingRule = `${problemIndex}-${ruleIndex}`" />
                          <Button variant="flat" :icon="['far', 'trash-can']" iconOnly @click="removeRule(problem, ruleIndex)" />
                        </td>
                      </template>
                    </tr>
                  </tbody>
                </table>
                <p v-else class="empty-message">No axioms defined yet.</p>
                <Button variant="primary" @click="addRule(problem, 1)">Add Axiom</Button>
              </div>
            </Accordion>

            <!-- Definitions -->
            <Accordion header="Definitions (Level 2)" :open="false">
              <div class="accordion-content-wrapper">
                <table v-if="getRulesByLevel(problem.rules, 2).length > 0">
                  <thead>
                    <tr>
                      <th class="col-name">Name</th>
                      <th>Description</th>
                      <th>Equation</th>
                      <th class="col-actions">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="(rule, ruleIndex) in getRulesByLevel(problem.rules, 2)" :key="ruleIndex">
                      <template v-if="editingRule === `${problemIndex}-${ruleIndex}`">
                        <td class="col-name"><Input v-model="rule.name" type="text" placeholder="e.g., def_diff" /></td>
                        <td><Input v-model="rule.text" type="text" placeholder="e.g., Definition of Difference" /></td>
                        <td>
                          <div class="equation-inputs">
                            <Input v-model="rule.LHS" type="text" placeholder="x \\ y" />
                            <span>=</span>
                            <Input v-model="rule.RHS" type="text" placeholder="x ∩ yᶜ" />
                          </div>
                        </td>
                        <td class="col-actions">
                          <Button variant="flat" :icon="['far', 'square-check']" iconOnly @click="editingRule = null" />
                          <Button variant="flat" :icon="['far', 'trash-can']" iconOnly @click="removeRule(problem, ruleIndex)" />
                        </td>
                      </template>
                      <template v-else>
                        <td class="col-name">{{ rule.name || 'unnamed' }}</td>
                        <td class="rule-text">{{ rule.text || 'Untitled' }}</td>
                        <td v-html="renderEquation(rule.LHS, getTheoryEquality(problem.theory), rule.RHS, getTheoryById(problem.theory))"></td>
                        <td class="col-actions">
                          <Button variant="flat" :icon="['far', 'pen-to-square']" iconOnly @click="editingRule = `${problemIndex}-${ruleIndex}`" />
                          <Button variant="flat" :icon="['far', 'trash-can']" iconOnly @click="removeRule(problem, ruleIndex)" />
                        </td>
                      </template>
                    </tr>
                  </tbody>
                </table>
                <p v-else class="empty-message">No definitions yet.</p>
                <Button variant="primary" @click="addRule(problem, 2)">Add Definition</Button>
              </div>
            </Accordion>

            <!-- Derived Rules -->
            <Accordion header="Derived Rules (Level 3)" :open="false">
              <div class="accordion-content-wrapper">
                <table v-if="getRulesByLevel(problem.rules, 3).length > 0">
                  <thead>
                    <tr>
                      <th class="col-name">Name</th>
                      <th>Description</th>
                      <th>Equation</th>
                      <th class="col-actions">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="(rule, ruleIndex) in getRulesByLevel(problem.rules, 3)" :key="ruleIndex">
                      <template v-if="editingRule === `${problemIndex}-${ruleIndex}`">
                        <td class="col-name"><Input v-model="rule.name" type="text" placeholder="e.g., idem_union" /></td>
                        <td><Input v-model="rule.text" type="text" placeholder="e.g., Idempotence of ∪" /></td>
                        <td>
                          <div class="equation-inputs">
                            <Input v-model="rule.LHS" type="text" placeholder="x ∪ x" />
                            <span>=</span>
                            <Input v-model="rule.RHS" type="text" placeholder="x" />
                          </div>
                        </td>
                        <td class="col-actions">
                          <Button variant="flat" :icon="['far', 'square-check']" iconOnly @click="editingRule = null" />
                          <Button variant="flat" :icon="['far', 'trash-can']" iconOnly @click="removeRule(problem, ruleIndex)" />
                        </td>
                      </template>
                      <template v-else>
                        <td class="col-name">{{ rule.name || 'unnamed' }}</td>
                        <td class="rule-text">{{ rule.text || 'Untitled' }}</td>
                        <td v-html="renderEquation(rule.LHS, getTheoryEquality(problem.theory), rule.RHS, getTheoryById(problem.theory))"></td>
                        <td class="col-actions">
                          <Button variant="flat" :icon="['far', 'pen-to-square']" iconOnly @click="editingRule = `${problemIndex}-${ruleIndex}`" />
                          <Button variant="flat" :icon="['far', 'trash-can']" iconOnly @click="removeRule(problem, ruleIndex)" />
                        </td>
                      </template>
                    </tr>
                  </tbody>
                </table>
                <p v-else class="empty-message">No derived rules yet.</p>
                <Button variant="primary" @click="addRule(problem, 3)">Add Derived Rule</Button>
              </div>
            </Accordion>

          <!-- Delete Button -->
          <Button variant="flat" :icon="['far', 'trash-can']" @click="removeProblem(problemIndex)">Delete Problem</Button>
        </div>
      </Accordion>
    </div>

    <p v-if="localProblems.length === 0" class="empty-message">No problems defined yet.</p>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue';
import Button from '@/components/Button.vue';
import Input from '@/components/Input.vue';
import Select from '@/components/Select.vue';
import Accordion from '@/components/Accordion.vue';
import SymbolPalette from '@/components/SymbolPalette.vue';
import { renderEquation, renderRawLatex } from '@/utils/latex.js';
import { useAlert } from '@/composables/useAlert';
import { fetchStatic, updateProblems } from '@/utils/api';

const props = defineProps({
  modelValue: {
    type: Array,
    required: true
  },
  theories: {
    type: Array,
    required: true
  },
  defaultRules: {
    type: Object,
    required: true
  }
});

const emit = defineEmits(['update:modelValue']);

const { showAlert, showConfirm } = useAlert();

const localProblems = ref(JSON.parse(JSON.stringify(props.modelValue)));
const openProblemIndex = ref(null);
const editingRule = ref(null);
const isSaving = ref(false);

const theoryOptions = computed(() => {
  return props.theories.map(t => ({ value: t.id, label: t.name }));
});

const getTheoryById = (theoryId) => {
  return props.theories.find(t => t.id === theoryId);
};

const getTheoryEquality = (theoryId) => {
  const theory = getTheoryById(theoryId);
  return theory?.equality?.display || '=';
};

const getProblemHeader = (problem) => {
  const number = `${problem.week}.${String(problem.number).padStart(2, '0')}`;
  const name = problem.name || 'Untitled';
  let equationHtml = '';

  if (problem.LHS && problem.RHS) {
    const theory = getTheoryById(problem.theory);
    const equality = getTheoryEquality(problem.theory);
    equationHtml = ': ' + renderEquation(problem.LHS, equality, problem.RHS, theory);
  }

  return `Problem ${number} - ${name}${equationHtml}`;
};

const toggleProblem = (index) => {
  openProblemIndex.value = openProblemIndex.value === index ? null : index;
};

const getRulesByLevel = (rules, level) => {
  if (!rules) return [];
  return rules.filter(rule => rule.level === level);
};

const addRule = (problem, level) => {
  if (!problem.rules) {
    problem.rules = [];
  }
  problem.rules.push({
    name: '',
    text: '',
    LHS: '',
    RHS: '',
    level: level
  });
  editingRule.value = `${localProblems.value.indexOf(problem)}-${problem.rules.length - 1}`;
};

const removeRule = async (problem, index) => {
  if (await showConfirm('Delete this rule?', { variant: 'error' })) {
    problem.rules.splice(index, 1);
    editingRule.value = null;
  }
};

const loadDefaultRules = (problem) => {
  const allRules = props.defaultRules[problem.theory] || [];
  problem.rules = JSON.parse(JSON.stringify(allRules));
};

const showHelp = async (topic) => {
  const helpTexts = {
    'week': 'Week number for organizing problems chronologically. Used for grouping problems by course week/module.',
    'number': 'Problem number within the week. Problems are displayed as "Week.Number" (e.g., 1.01, 1.02).',
    'theory': 'The mathematical theory this problem uses (e.g., Set Theory, Boolean Algebra). Determines which symbols and rules are available.',
    'problem-name': 'Display name for the problem shown in the problem list. Should briefly describe what the problem is about.',
    'description': 'Detailed instructions or context for the problem. Shown to students when they start the problem.',
    'lhs': 'Left side of the equation students need to prove. This is the starting expression.',
    'rhs': 'Right side of the equation students need to prove. This is the target expression they must reach.',
    'hints': 'Optional hints to help students solve the problem. These hints are shown in the problem interface.',
    'given': 'Level 0 rules that define specific relationships (e.g., "A ∩ B = ∅" means A and B are disjoint). IMPORTANT: Unlike other rules, Level 0 uses EXACT matching - "A ∩ B" only matches literal "A ∩ B", not "x ∩ y" or other variables. This ensures givens apply to specific variables, not as general pattern-matching laws.',
    'problem-custom': 'When enabled, students can use their Playground proofs as custom rules for this specific problem.',
    'problem-meta': 'When enabled, students can use meta laws (duals and complement recognition) for this specific problem.'
  };

  await showAlert(helpTexts[topic] || 'No help available for this option.');
};

const showShortcutsAlert = async (theoryId) => {
  const theory = getTheoryById(theoryId);
  if (!theory) return;

  let message = `<strong>Keyboard Shortcuts for ${theory.name}:</strong><br><br>`;
  theory.symbols.forEach(symbol => {
    const renderedSymbol = renderRawLatex(symbol.latex);
    message += `<kbd>${symbol.id}</kbd> → ${renderedSymbol} <em>(${symbol.name})</em><br>`;
  });

  await showAlert(message, { title: 'Keyboard Shortcuts' });
};

const addProblem = () => {
  const newProblem = {
    week: 1,
    number: localProblems.value.length + 1,
    theory: props.theories[0]?.id || '',
    name: '',
    description: '',
    LHS: '',
    RHS: '',
    hints: '',
    custom: false,
    meta: false,
    rules: [],
    customRules: []
  };
  localProblems.value.push(newProblem);
  openProblemIndex.value = localProblems.value.length - 1;
};

const removeProblem = async (index) => {
  if (await showConfirm('Delete this problem? This cannot be undone.', { title: 'Confirm Deletion', confirmText: 'Delete', cancelText: 'Keep' })) {
    localProblems.value.splice(index, 1);
    if (openProblemIndex.value === index) {
      openProblemIndex.value = null;
    }
  }
};

const saveProblems = async () => {
  isSaving.value = true;

  try {
    const result = await updateProblems(localProblems.value);

    if (result && result.success) {
      showAlert('Problems saved successfully!', {
        variant: 'success',
        title: 'Saved'
      });
    } else {
      throw new Error(result?.error || 'Failed to save problems');
    }
  } catch (err) {
    showAlert(err.message || 'Failed to save problems', {
      variant: 'error',
      title: 'Error'
    });
  } finally {
    isSaving.value = false;
  }
};

const loadDefaults = async () => {
  if (localProblems.value.length > 0 && !await showConfirm('This will replace all current problems with defaults. Continue?', { confirmText: 'Replace', cancelText: 'Cancel' })) {
    return;
  }

  try {
    const data = await fetchStatic('/defaults/problems.json');
    localProblems.value = data.problems || data;
  } catch (err) {
    console.error('Error loading default problems:', err);
    await showAlert('Failed to load default problems.', { variant: 'error' });
  }
};

watch(localProblems, (newValue) => {
  emit('update:modelValue', newValue);
}, { deep: true });
</script>

<style scoped>
.problems-editor {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-md);
}

.header-actions {
  display: flex;
  gap: var(--spacing-xs);
}

.problems-list {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-sm);
}

.accordion-content-wrapper {
  padding: var(--padding-md);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: var(--spacing-md);
}

.checkbox-icon {
  cursor: pointer;
  font-size: var(--icon-size-lg);
}

.rules-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.rules-header h4 {
  margin: 0;
  font-weight: 600;
  color: var(--site-color-muted);
}

.equation-inputs {
  display: flex;
  align-items: center;
  gap: var(--spacing-xxs);
}

.equation-inputs span {
  flex-shrink: 0;
  padding: 0 var(--spacing-xxs);
}

.empty-message {
  text-align: center;
  color: var(--site-color-muted);
  padding: var(--padding-md);
  margin: 0;
}

.help-icon {
  cursor: help;
  font-size: var(--font-size-sm);
  color: var(--site-color-muted);
  margin-left: var(--spacing-xs);
}

.help-icon:hover {
  color: var(--color-text);
}

.symbols-cell {
  padding: var(--padding-sm);
}

.empty-message {
  color: var(--color-text-muted);
  font-style: italic;
  margin: 0;
}
</style>
