<template>
  <div class="merge-laws-editor flex flex-col gap-md">
    <p class="description">
      Merge laws group related rules together (e.g., commutativity laws). When students apply a merge law, they can choose which specific rule to use from the group.
    </p>

    <!-- Header Actions -->
    <div class="header-actions actions items-center">
      <div class="theory-selector">
        <label>Theory:</label>
        <Select v-model="selectedTheory" :options="theoryOptions" />
      </div>
      <Button variant="muted" @click="loadDefaults">Load Defaults</Button>
    </div>

    <table v-if="currentMergeGroups && Object.keys(currentMergeGroups).length > 0">
      <thead>
        <tr>
          <th>Group ID</th>
          <th>Name</th>
          <th>Laws</th>
          <th class="col-actions">Actions</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(group, groupId) in currentMergeGroups" :key="groupId">
          <td><Input v-model="group.id" type="text" placeholder="Group ID" @blur="updateGroupId(groupId, group.id)" /></td>
          <td><Input v-model="group.name" type="text" placeholder="Group Name" /></td>
          <td><Input :value="(group.laws || []).join(', ')" type="text" placeholder="law1, law2, law3" @input="updateLaws(groupId, $event.target.value)" /></td>
          <td class="col-actions">
            <Button variant="flat" :icon="['far', 'trash-can']" iconOnly @click="deleteGroup(groupId)" />
          </td>
        </tr>
      </tbody>
    </table>

    <p v-else class="empty-message">No merge groups for this theory.</p>

    <Button variant="primary" @click="addGroup">Add Merge Group</Button>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue';
import Button from '@/components/Button.vue';
import Input from '@/components/Input.vue';
import Select from '@/components/Select.vue';
import { useAlert } from '@/composables/useAlert';
import { fetchStatic } from '@/utils/api';

const props = defineProps({
  modelValue: {
    type: Object,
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

const { showAlert, showConfirm, showPrompt } = useAlert();

const localMergeLaws = ref(JSON.parse(JSON.stringify(props.modelValue)));
const selectedTheory = ref(props.theories[0]?.id || '');

const theoryOptions = computed(() => {
  return props.theories.map(t => ({ value: t.id, label: t.name }));
});

const currentMergeGroups = computed(() => {
  const groups = localMergeLaws.value[selectedTheory.value] || {};
  // Add id property to each group for easy editing
  return Object.fromEntries(
    Object.entries(groups).map(([id, group]) => [id, { ...group, id }])
  );
});

const updateGroupId = (oldId, newId) => {
  if (!newId || oldId === newId) return;

  if (!localMergeLaws.value[selectedTheory.value]) {
    localMergeLaws.value[selectedTheory.value] = {};
  }

  const group = localMergeLaws.value[selectedTheory.value][oldId];
  delete localMergeLaws.value[selectedTheory.value][oldId];

  localMergeLaws.value[selectedTheory.value][newId] = {
    name: group.name,
    laws: group.laws
  };
};

const updateLaws = (groupId, lawsString) => {
  const laws = lawsString
    .split(',')
    .map(s => s.trim())
    .filter(s => s.length > 0);

  if (!localMergeLaws.value[selectedTheory.value]) {
    localMergeLaws.value[selectedTheory.value] = {};
  }

  localMergeLaws.value[selectedTheory.value][groupId].laws = laws;
};

const deleteGroup = async (groupId) => {
  if (await showConfirm(`Delete merge group "${groupId}"?`, { variant: 'error' })) {
    delete localMergeLaws.value[selectedTheory.value][groupId];
  }
};

const addGroup = async () => {
  const newId = await showPrompt('Enter new merge group ID:', 'e.g., comm, assoc');
  if (!newId) return;

  if (!localMergeLaws.value[selectedTheory.value]) {
    localMergeLaws.value[selectedTheory.value] = {};
  }

  if (localMergeLaws.value[selectedTheory.value][newId]) {
    await showAlert('Group ID already exists!', { variant: 'error' });
    return;
  }

  localMergeLaws.value[selectedTheory.value][newId] = {
    name: '',
    laws: []
  };
};

const loadDefaults = async () => {
  const theory = props.theories.find(t => t.id === selectedTheory.value);
  if (!theory) {
    await showAlert('Please select a theory first.', { variant: 'error' });
    return;
  }

  const theoryMergeLaws = localMergeLaws.value[selectedTheory.value] || {};
  if (Object.keys(theoryMergeLaws).length > 0 && !await showConfirm(`This will replace merge laws for ${theory.name} with defaults. Continue?`, { confirmText: 'Replace', cancelText: 'Cancel' })) {
    return;
  }

  try {
    const data = await fetchStatic('/defaults/config.json');

    // Only load merge laws for the selected theory
    if (data.merge && data.merge[selectedTheory.value]) {
      localMergeLaws.value[selectedTheory.value] = JSON.parse(JSON.stringify(data.merge[selectedTheory.value]));
    } else {
      await showAlert(`No default merge laws found for ${theory.name}.`, { variant: 'warning' });
    }
  } catch (err) {
    console.error('Error loading default merge laws:', err);
    await showAlert('Failed to load default merge laws.', { variant: 'error' });
  }
};

watch(localMergeLaws, (newValue) => {
  emit('update:modelValue', newValue);
}, { deep: true });
</script>

<style scoped>
.merge-laws-editor {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-md);
}

.description {
  margin: 0;
  color: var(--site-color-muted);
  font-size: var(--font-size-sm);
  line-height: 1.5;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: var(--spacing-md);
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

.empty-message {
  color: var(--site-color-muted);
  text-align: center;
  padding: var(--padding-lg);
  margin: 0;
}
</style>
