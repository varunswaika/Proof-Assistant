<template>
  <div class="rules-editor flex flex-col gap-sm">
    <p class="description">
      These are the default rules for the Playground. Define them here once, and you can easily import them when creating questions later. Since rules are often similar across questions, this saves you from redefining them each time.
    </p>

    <!-- Header Actions -->
    <div class="header-actions actions items-center">
      <div class="theory-selector">
        <label>Theory:</label>
        <Select v-model="selectedTheory" :options="theoryOptions" />
      </div>
      <Button variant="primary" @click="saveRules" :disabled="isSaving">
        <font-awesome-icon v-if="isSaving" :icon="['far', 'spinner']" spin />
        {{ isSaving ? 'Saving...' : 'Save Rules' }}
      </Button>
      <Button variant="muted" @click="loadDefaults">Load Defaults</Button>
    </div>

    <!-- Symbols Palette -->
    <table v-if="getTheory()" class="symbols-table">
      <tbody>
        <tr>
          <td>
            Symbols
            <font-awesome-icon :icon="['far', 'circle-question']" @click="showShortcutsAlert" class="help-icon" />
          </td>
          <td class="symbols-cell">
            <SymbolPalette :theory="getTheory()" shortcutMode="semantic" />
          </td>
        </tr>
      </tbody>
    </table>

    <!-- Axioms (Level 1) -->
    <Accordion header="Axioms (Level 1)" :open="true">
      <div class="accordion-content-wrapper">
        <p class="description">Fundamental rules that are assumed to be true without proof.</p>
        <table v-if="getRulesByLevel(1).length > 0">
          <thead>
            <tr>
              <th class="col-name">Name</th>
              <th>Description</th>
              <th>Equation</th>
              <th class="col-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="rule in getRulesByLevel(1)" :key="getRuleIndex(rule)">
              <template v-if="editingIndex === getRuleIndex(rule)">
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
                  <Button variant="flat" :icon="['far', 'square-check']" iconOnly @click="editingIndex = null" />
                  <Button variant="flat" :icon="['far', 'trash-can']" iconOnly @click="removeRule(getRuleIndex(rule))" />
                </td>
              </template>
              <template v-else>
                <td class="col-name">{{ rule.name || 'unnamed' }}</td>
                <td class="rule-text">{{ rule.text || 'Untitled' }}</td>
                <td v-html="renderEquation(rule.LHS, getTheoryEquality(), rule.RHS, getTheory())"></td>
                <td class="col-actions">
                  <Button variant="flat" :icon="['far', 'pen-to-square']" iconOnly @click="editRule(getRuleIndex(rule))" />
                  <Button variant="flat" :icon="['far', 'trash-can']" iconOnly @click="removeRule(getRuleIndex(rule))" />
                </td>
              </template>
            </tr>
          </tbody>
        </table>
        <p v-else class="empty-message">No axioms defined yet.</p>
        <Button variant="primary" @click="addRule(1)">Add Axiom</Button>
      </div>
    </Accordion>

    <!-- Definitions (Level 2) -->
    <Accordion header="Definitions (Level 2)" :open="false">
      <div class="accordion-content-wrapper">
        <p class="description">Rules that define new operators or concepts in terms of existing ones.</p>
        <table v-if="getRulesByLevel(2).length > 0">
          <thead>
            <tr>
              <th class="col-name">Name</th>
              <th>Description</th>
              <th>Equation</th>
              <th class="col-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="rule in getRulesByLevel(2)" :key="getRuleIndex(rule)">
              <template v-if="editingIndex === getRuleIndex(rule)">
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
                  <Button variant="flat" :icon="['far', 'square-check']" iconOnly @click="editingIndex = null" />
                  <Button variant="flat" :icon="['far', 'trash-can']" iconOnly @click="removeRule(getRuleIndex(rule))" />
                </td>
              </template>
              <template v-else>
                <td class="col-name">{{ rule.name || 'unnamed' }}</td>
                <td class="rule-text">{{ rule.text || 'Untitled' }}</td>
                <td v-html="renderEquation(rule.LHS, getTheoryEquality(), rule.RHS, getTheory())"></td>
                <td class="col-actions">
                  <Button variant="flat" :icon="['far', 'pen-to-square']" iconOnly @click="editRule(getRuleIndex(rule))" />
                  <Button variant="flat" :icon="['far', 'trash-can']" iconOnly @click="removeRule(getRuleIndex(rule))" />
                </td>
              </template>
            </tr>
          </tbody>
        </table>
        <p v-else class="empty-message">No definitions yet.</p>
        <Button variant="primary" @click="addRule(2)">Add Definition</Button>
      </div>
    </Accordion>

    <!-- Derived Rules (Level 3) -->
    <Accordion header="Derived Rules (Level 3)" :open="false">
      <div class="accordion-content-wrapper">
        <p class="description">Theorems that can be proven using axioms and definitions.</p>
        <table v-if="getRulesByLevel(3).length > 0">
          <thead>
            <tr>
              <th class="col-name">Name</th>
              <th>Description</th>
              <th>Equation</th>
              <th class="col-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="rule in getRulesByLevel(3)" :key="getRuleIndex(rule)">
              <template v-if="editingIndex === getRuleIndex(rule)">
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
                  <Button variant="flat" :icon="['far', 'square-check']" iconOnly @click="editingIndex = null" />
                  <Button variant="flat" :icon="['far', 'trash-can']" iconOnly @click="removeRule(getRuleIndex(rule))" />
                </td>
              </template>
              <template v-else>
                <td class="col-name">{{ rule.name || 'unnamed' }}</td>
                <td class="rule-text">{{ rule.text || 'Untitled' }}</td>
                <td v-html="renderEquation(rule.LHS, getTheoryEquality(), rule.RHS, getTheory())"></td>
                <td class="col-actions">
                  <Button variant="flat" :icon="['far', 'pen-to-square']" iconOnly @click="editRule(getRuleIndex(rule))" />
                  <Button variant="flat" :icon="['far', 'trash-can']" iconOnly @click="removeRule(getRuleIndex(rule))" />
                </td>
              </template>
            </tr>
          </tbody>
        </table>
        <p v-else class="empty-message">No derived rules yet.</p>
        <Button variant="primary" @click="addRule(3)">Add Derived Rule</Button>
      </div>
    </Accordion>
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
import { fetchStatic, updateDefaultRules } from '@/utils/api';

const props = defineProps({
  modelValue: {
    type: Object,
    required: true
  },
  theories: {
    type: Array,
    required: true
  }
});

const emit = defineEmits(['update:modelValue']);

const { showAlert, showConfirm } = useAlert();

const localRules = ref(JSON.parse(JSON.stringify(props.modelValue)));
const selectedTheory = ref(props.theories[0]?.id || '');
const editingIndex = ref(null);
const isSaving = ref(false);

const theoryOptions = computed(() => {
  return props.theories.map(t => ({ value: t.id, label: t.name }));
});

const currentRules = computed(() => {
  return localRules.value[selectedTheory.value] || [];
});

const getTheory = () => {
  return props.theories.find(t => t.id === selectedTheory.value);
};

const getTheoryEquality = () => {
  const theory = getTheory();
  return theory?.equality?.display || '=';
};

const getRulesByLevel = (level) => {
  return currentRules.value.filter(rule => rule.level === level);
};

const getRuleIndex = (rule) => {
  return currentRules.value.indexOf(rule);
};

const getLevelName = (level) => {
  const names = {
    0: 'Axioms',
    1: 'Definitions',
    2: 'Derived',
    3: 'Advanced',
    4: 'Expert'
  };
  return names[level] || `Level ${level}`;
};

const editRule = (index) => {
  editingIndex.value = index;
};

const addRule = (level) => {
  if (!localRules.value[selectedTheory.value]) {
    localRules.value[selectedTheory.value] = [];
  }
  localRules.value[selectedTheory.value].push({
    name: '',
    text: '',
    LHS: '',
    RHS: '',
    level: level
  });
  editingIndex.value = localRules.value[selectedTheory.value].length - 1;
};

const removeRule = async (index) => {
  if (await showConfirm('Delete this rule?', { variant: 'error' })) {
    localRules.value[selectedTheory.value].splice(index, 1);
    if (editingIndex.value === index) {
      editingIndex.value = null;
    }
  }
};

const showShortcutsAlert = async () => {
  const theory = getTheory();
  if (!theory) return;

  let message = `<strong>Keyboard Shortcuts for ${theory.name}:</strong><br><br>`;
  theory.symbols.forEach(symbol => {
    const renderedSymbol = renderRawLatex(symbol.latex);
    message += `<kbd>${symbol.id}</kbd> → ${renderedSymbol} <em>(${symbol.name})</em><br>`;
  });

  await showAlert(message, { title: 'Keyboard Shortcuts' });
};

const saveRules = async () => {
  isSaving.value = true;

  try {
    const result = await updateDefaultRules(localRules.value);

    if (result && result.success) {
      showAlert('Default rules saved successfully!', {
        variant: 'success',
        title: 'Saved'
      });
    } else {
      throw new Error(result?.error || 'Failed to save rules');
    }
  } catch (err) {
    showAlert(err.message || 'Failed to save rules', {
      variant: 'error',
      title: 'Error'
    });
  } finally {
    isSaving.value = false;
  }
};

const loadDefaults = async () => {
  const theory = getTheory();
  if (!theory) {
    await showAlert('Please select a theory first.', { variant: 'error' });
    return;
  }

  const theoryRules = localRules.value[selectedTheory.value] || [];
  if (theoryRules.length > 0 && !await showConfirm(`This will replace default rules for ${theory.name} with defaults. Continue?`, { confirmText: 'Replace', cancelText: 'Cancel' })) {
    return;
  }

  try {
    const data = await fetchStatic('/defaults/default-rules.json');

    // Only load rules for the selected theory
    if (data[selectedTheory.value]) {
      localRules.value[selectedTheory.value] = JSON.parse(JSON.stringify(data[selectedTheory.value]));
    } else {
      await showAlert(`No default rules found for ${theory.name}.`, { variant: 'warning' });
    }

    editingIndex.value = null;
  } catch (err) {
    console.error('Error loading default rules:', err);
    await showAlert('Failed to load default rules.', { variant: 'error' });
  }
};

watch(localRules, (newValue) => {
  emit('update:modelValue', newValue);
}, { deep: true });

watch(selectedTheory, () => {
  editingIndex.value = null;
});
</script>

<style scoped>
.rules-editor {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-sm);
}

.header-actions {
  display: flex;
  align-items: center;
  gap: var(--spacing-md);
  margin-bottom: var(--spacing-md);
  justify-content: space-between;
  flex-wrap: wrap;
}

.theory-selector {
  display: flex;
  align-items: center;
  gap: var(--spacing-sm);
}

.theory-selector label {
  font-weight: 600;
}

.accordion-content-wrapper {
  padding: var(--padding-md);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: var(--spacing-md);
}

.description {
  margin: 0;
  color: var(--site-color-muted);
  font-size: var(--font-size-sm);
}

.empty-message {
  text-align: center;
  color: var(--site-color-muted);
  padding: var(--padding-lg);
  margin: 0;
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

.symbols-table {
  margin-bottom: var(--spacing-md);
}

.symbols-cell {
  padding: var(--padding-sm);
}
</style>
