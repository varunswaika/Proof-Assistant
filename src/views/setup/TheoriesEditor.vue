<template>
  <div class="theories-editor flex flex-col gap-md">
    <p class="description">
      Configure mathematical theories, their symbols, shortcuts, and LaTeX representations. Add new symbols or modify existing ones for your course.
    </p>

    <div class="header-actions actions">
      <Button variant="primary" @click="saveTheories" :disabled="isSaving">
        <font-awesome-icon v-if="isSaving" :icon="['far', 'spinner']" spin />
        {{ isSaving ? 'Saving...' : 'Save Theories' }}
      </Button>
      <Button variant="muted" @click="addTheory">Add New Theory</Button>
      <Button variant="muted" @click="loadDefaults">Load Defaults</Button>
    </div>

    <!-- Theories List -->
    <div class="theories-list">
      <Accordion
        v-for="(theory, theoryIndex) in localTheories"
        :key="theoryIndex"
        :header="theory.name || 'Untitled Theory'"
        :open="openTheoryIndex === theoryIndex"
        @toggle="toggleTheory(theoryIndex)"
      >
        <div class="accordion-content-wrapper">
          <!-- Theory Details -->
          <table>
            <tbody>
              <tr>
                <td>Theory ID</td>
                <td><Input v-model="theory.id" type="text" placeholder="e.g., set_theory" /></td>
              </tr>
              <tr>
                <td>Theory Name</td>
                <td><Input v-model="theory.name" type="text" placeholder="e.g., Set Theory" /></td>
              </tr>
              <tr>
                <td>Equality Display</td>
                <td><Input v-model="theory.equality.display" type="text" placeholder="=" /></td>
              </tr>
              <tr>
                <td>Equality LaTeX</td>
                <td><Input v-model="theory.equality.latex" type="text" placeholder="=" /></td>
              </tr>
            </tbody>
          </table>

          <!-- Symbols Table -->
          <table v-if="theory.symbols && theory.symbols.length > 0">
            <thead>
              <tr>
                <th class="col-shortcut">
                  Shortcut/ID
                  <font-awesome-icon :icon="['far', 'circle-question']" @click="showHelp('shortcut')" class="help-icon" />
                </th>
                <th class="col-name">
                  Name
                  <font-awesome-icon :icon="['far', 'circle-question']" @click="showHelp('name')" class="help-icon" />
                </th>
                <th class="col-display">
                  Display
                  <font-awesome-icon :icon="['far', 'circle-question']" @click="showHelp('display')" class="help-icon" />
                </th>
                <th class="col-latex">
                  LaTeX
                  <font-awesome-icon :icon="['far', 'circle-question']" @click="showHelp('latex')" class="help-icon" />
                </th>
                <th class="col-arity">
                  Arity
                  <font-awesome-icon :icon="['far', 'circle-question']" @click="showHelp('arity')" class="help-icon" />
                </th>
                <th class="col-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(symbol, symbolIndex) in theory.symbols" :key="symbolIndex">
                <td class="col-shortcut"><Input v-model="symbol.id" type="text" placeholder="|" /></td>
                <td class="col-name"><Input v-model="symbol.name" type="text" placeholder="Union" /></td>
                <td class="col-display"><Input v-model="symbol.display" type="text" placeholder="∪" /></td>
                <td class="col-latex"><Input v-model="symbol.latex" type="text" placeholder="\\cup" /></td>
                <td class="col-arity"><Input v-model.number="symbol.arity" type="number" placeholder="2" /></td>
                <td class="col-actions">
                  <Button variant="flat" :icon="['far', 'trash-can']" iconOnly @click="removeSymbol(theoryIndex, symbolIndex)" />
                </td>
              </tr>
            </tbody>
          </table>

          <p v-else class="empty-message">No symbols defined yet.</p>

          <Button variant="primary" @click="addSymbol(theoryIndex)">Add Symbol</Button>

          <Button variant="flat" :icon="['far', 'trash-can']" @click="removeTheory(theoryIndex)">Delete Theory</Button>
        </div>
      </Accordion>
    </div>

    <p v-if="localTheories.length === 0" class="empty-message">No theories defined yet.</p>
  </div>
</template>

<script setup>
import { ref, watch } from 'vue';
import Button from '@/components/Button.vue';
import Input from '@/components/Input.vue';
import Accordion from '@/components/Accordion.vue';
import { useAlert } from '@/composables/useAlert';
import { fetchStatic, updateTheories } from '@/utils/api';

const props = defineProps({
  modelValue: {
    type: Array,
    required: true
  }
});

const emit = defineEmits(['update:modelValue']);

const { showAlert, showConfirm, showPrompt } = useAlert();

const localTheories = ref(JSON.parse(JSON.stringify(props.modelValue)));
const openTheoryIndex = ref(null);
const isSaving = ref(false);

const toggleTheory = (index) => {
  openTheoryIndex.value = openTheoryIndex.value === index ? null : index;
};

const addSymbol = (theoryIndex) => {
  const theory = localTheories.value[theoryIndex];
  if (!theory) return;

  if (!theory.symbols) {
    theory.symbols = [];
  }

  theory.symbols.push({
    id: '',
    name: '',
    display: '',
    latex: '',
    arity: 0
  });
};

const removeSymbol = async (theoryIndex, symbolIndex) => {
  if (await showConfirm('Delete this symbol?', { confirmText: 'Delete', cancelText: 'Cancel' })) {
    localTheories.value[theoryIndex].symbols.splice(symbolIndex, 1);
  }
};

const addTheory = async () => {
  const newId = await showPrompt('Enter new theory ID:', 'e.g., custom_theory');
  if (!newId) return;

  if (localTheories.value.find(t => t.id === newId)) {
    await showAlert('Theory ID already exists!', { variant: 'error' });
    return;
  }

  localTheories.value.push({
    id: newId,
    name: '',
    symbols: [],
    equality: { display: '=', latex: '=' }
  });

  openTheoryIndex.value = localTheories.value.length - 1;
};

const removeTheory = async (index) => {
  if (await showConfirm('Delete this theory? This cannot be undone.', { title: 'Confirm Deletion', confirmText: 'Delete', cancelText: 'Keep' })) {
    localTheories.value.splice(index, 1);
    if (openTheoryIndex.value === index) {
      openTheoryIndex.value = null;
    }
  }
};

const showHelp = async (topic) => {
  const helpTexts = {
    'shortcut': 'The keyboard shortcut key used to type this symbol. For example, "|" types the union symbol. This is what students press when entering mathematical expressions.',
    'name': 'The descriptive name of the symbol shown to students. For example, "Union" or "Intersection". This helps students understand what the symbol represents.',
    'display': 'The actual Unicode character that appears in the interface. For example, "∪" for union or "∩" for intersection. Type or paste the symbol directly here.',
    'latex': 'The LaTeX code used to render this symbol in mathematical notation. For example, "\\cup" for union or "\\cap" for intersection. This is used for proper mathematical formatting.',
    'arity': 'The number of operands this symbol takes. 0 = constant (like ∅), 1 = unary (like ¬), 2 = binary (like ∪, ∩), -1 = postfix (like ᶜ for complement).'
  };

  await showAlert(helpTexts[topic] || 'No help available for this option.');
};

const saveTheories = async () => {
  isSaving.value = true;

  try {
    const result = await updateTheories(localTheories.value);

    if (result && result.success) {
      showAlert('Theories saved successfully!', {
        variant: 'success',
        title: 'Saved'
      });
    } else {
      throw new Error(result?.error || 'Failed to save theories');
    }
  } catch (err) {
    showAlert(err.message || 'Failed to save theories', {
      variant: 'error',
      title: 'Error'
    });
  } finally {
    isSaving.value = false;
  }
};

const loadDefaults = async () => {
  if (localTheories.value.length > 0 && !await showConfirm('This will replace all current theories with defaults. Continue?', { confirmText: 'Replace', cancelText: 'Cancel' })) {
    return;
  }

  try {
    const data = await fetchStatic('/defaults/theories.json');
    localTheories.value = data;
    openTheoryIndex.value = null;
  } catch (err) {
    console.error('Error loading default theories:', err);
    await showAlert('Failed to load default theories.', { variant: 'error' });
  }
};

watch(localTheories, (newValue) => {
  emit('update:modelValue', newValue);
}, { deep: true });
</script>

<style scoped>

.description {
  margin: 0;
  color: var(--site-color-muted);
  font-size: var(--font-size-sm);
}

.theories-list {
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

.empty-message {
  text-align: center;
  color: var(--site-color-muted);
  padding: var(--padding-lg);
  margin: 0;
}

code {
  background: var(--color-muted-light);
  padding: var(--padding-xxs) var(--padding-xs);
  border-radius: var(--border-radius);
  font-family: var(--font-math);
  font-size: var(--font-size-sm);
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
</style>
