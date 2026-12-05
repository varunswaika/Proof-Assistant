<template>
  <div class="dashboard flex flex-col gap-lg">
    <!-- Header Section -->
    <div class="card">
      <div class="card-inner">
        <div class="header-content flex flex-col gap-md">
          <!-- Left: Logo + Course/Tool Name -->
          <div class="header-left flex items-center gap-md flex-1">
          <template v-if="configStore.get('ui.logo')">
            <div v-if="configStore.get('ui.logo-path')" class="logo">
              <img :src="configStore.get('ui.logo-path')" alt="Logo" />
            </div>
            <div v-else class="logo logo-placeholder">
              <font-awesome-icon :icon="['far', 'square']" />
            </div>
          </template>

          <div class="titles flex flex-col gap-xs">
            <h2>{{ configStore.get('title') || 'Course Title' }}</h2>
            <h3>{{ configStore.get('tool') || 'Tool Name' }}</h3>
          </div>
          </div>

        <!-- Right: Stats + Controls -->
        <div class="header-right flex gap-md flex-1">
          <!-- Stats Grid -->
          <div class="stats-grid">
            <div class="stat-item flex items-center flex-center gap-xs">
              <span class="stat-value">{{ stats.total }}</span>
              <span class="stat-label">Problems</span>
            </div>
            <div class="stat-item flex items-center flex-center gap-xs">
              <span class="stat-value">{{ stats.completed }}</span>
              <span class="stat-label">Completed</span>
            </div>
            <div class="stat-item flex items-center flex-center gap-xs">
              <span class="stat-value">{{ stats.weeks }}</span>
              <span class="stat-label">Weeks</span>
            </div>
            <div class="stat-item flex items-center flex-center gap-xs">
              <span class="stat-value">{{ stats.theories }}</span>
              <span class="stat-label">Theories</span>
            </div>
          </div>

          <!-- Controls -->
          <div class="controls flex flex-col gap-xs flex-1">
            <div class="search-wrapper">
              <font-awesome-icon :icon="['far', 'eye']" class="search-icon" />
              <Input
                v-model="searchQuery"
                type="text"
                placeholder="Search problems..."
              />
            </div>
            <Select v-model="groupBy" :options="groupOptions">
              <template #selected="{ option }">
                <div class="select-option-content flex items-center gap-xs">
                  <font-awesome-icon :icon="['far', option.icon]" />
                  <span>{{ option.label }}</span>
                </div>
              </template>
              <template #option="{ option }">
                <div class="select-option-content flex items-center gap-xs">
                  <font-awesome-icon :icon="['far', option.icon]" />
                  <span>{{ option.label }}</span>
                </div>
              </template>
            </Select>
          </div>
        </div>
        </div>
      </div>
    </div>

    <!-- Problems List -->
    <div class="problems-list flex flex-col gap-md">
      <Accordion
        v-for="group in groupedProblems"
        :key="group.key"
        :header="group.label"
        :open="isGroupOpen(group.key)"
        @toggle="toggleGroup(group.key)"
      >
        <button
          v-for="problem in group.problems"
          :key="problem.id"
          :class="['problem-item', { completed: isCompleted(problem) }]"
          @click="goToProblem(getProblemId(problem))"
        >
          <!-- Left side: Problem details -->
          <div class="problem-left flex flex-col gap-sm flex-1">
            <div class="problem-header flex items-center justify-between gap-sm">
              <div class="problem-info flex items-center gap-sm">
                <span class="problem-id">{{ getProblemId(problem) }}</span>
                <span v-if="problem.name" class="problem-name">{{ problem.name }}</span>
              </div>
              <font-awesome-icon
                v-if="isCompleted(problem)"
                :icon="['far', 'circle-check']"
                class="completion-icon"
              />
            </div>
            <p v-if="problem.description" class="problem-description">{{ problem.description }}</p>
            <div class="problem-equation" v-html="renderProblemEquation(problem)"></div>
          </div>

          <!-- Right side: Features badges -->
          <div class="problem-features flex flex-col justify-center gap-xs">
            <span v-if="problem.hints" class="feature-badge hint-badge">
              <font-awesome-icon :icon="['far', 'circle-question']" /> Hints
            </span>
            <span v-if="problem.custom" class="feature-badge custom-badge">
              <font-awesome-icon :icon="['far', 'lightbulb']" /> Custom Laws
            </span>
            <span v-if="problem.meta" class="feature-badge meta-badge">
              <font-awesome-icon :icon="['far', 'star']" /> Meta Laws
            </span>
          </div>
        </button>
      </Accordion>
    </div>

    <!-- Custom Proofs Section -->
    <div v-if="customProofs.length > 0" class="problems-list flex flex-col gap-md">
      <Accordion
        :header="`Custom Proofs (${customProofs.length})`"
        :open="isGroupOpen('custom-proofs')"
        @toggle="toggleGroup('custom-proofs')"
      >
        <button
          v-for="proof in customProofs"
          :key="`${proof.theory}:${proof.name}`"
          :class="['problem-item', { completed: proof.completed }]"
          @click="goToCustomProof(proof)"
        >
          <div class="problem-left flex flex-col gap-sm flex-1">
            <div class="problem-header flex items-center justify-between gap-sm">
              <div class="problem-info flex items-center gap-sm">
                <span class="problem-id">Custom</span>
                <span v-if="proof.name" class="problem-name">{{ proof.name }}</span>
              </div>
              <div class="problem-actions flex items-center gap-xs">
                <font-awesome-icon
                  v-if="proof.completed"
                  :icon="['far', 'circle-check']"
                  class="completion-icon"
                />
                <Button
                  variant="flat"
                  :icon="['far', 'trash-can']"
                  iconOnly
                  @click="(e) => deleteCustomProof(e, proof)"
                />
              </div>
            </div>
            <div class="problem-equation" v-html="renderProblemEquation(proof)"></div>
          </div>
        </button>
      </Accordion>
    </div>
  </div>
</template>

/**
 * @fileoverview Dashboard view component that displays all problems organized by week or theory.
 * Provides problem browsing, filtering, custom proof management, and navigation to proof interfaces.
 *
 * @route /
 * @requires stores/config - Application configuration
 * @requires stores/auth - User authentication state
 * @requires stores/problem - Problem data management
 * @requires stores/proof - Proof data and completion tracking
 */
<script setup>
import { ref, computed, watch, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { useConfigStore } from '@/stores/config';
import { useAuthStore } from '@/stores/auth';
import { useProblemStore } from '@/stores/problem';
import { useProofStore } from '@/stores/proof';
import { renderEquation } from '@/utils/latex';
import { useAlert } from '@/composables/useAlert';
import Select from '@/components/Select.vue';
import Input from '@/components/Input.vue';
import Button from '@/components/Button.vue';
import Accordion from '@/components/Accordion.vue';

const router = useRouter();
const configStore = useConfigStore();
const authStore = useAuthStore();
const problemStore = useProblemStore();
const proofStore = useProofStore();
const { showConfirm, showAlert } = useAlert();

/**
 * @type {import('vue').Ref<string>}
 * Current grouping mode for problems display
 */
const groupBy = ref('week');

/**
 * @type {Array<{label: string, value: string, icon: string}>}
 * Available grouping options for problem organization
 */
const groupOptions = [
  { label: 'Group by Week', value: 'week', icon: 'calendar-days' },
  { label: 'Group by Theory', value: 'theory', icon: 'lightbulb' }
];

/**
 * @type {import('vue').Ref<string>}
 * Current search query for filtering problems
 */
const searchQuery = ref('');

/**
 * @type {import('vue').Ref<Set<string>>}
 * Set of currently open accordion group keys
 */
const openGroups = ref(new Set());

/**
 * @type {import('vue').Ref<Array>}
 * List of custom proofs created in the playground
 */
const customProofs = ref([]);

/**
 * Computed statistics about problems and user progress.
 *
 * @returns {{total: number, completed: number, weeks: number, theories: number}}
 */
const stats = computed(() => {
  const problems = problemStore.allProblems;
  const completed = proofStore.completedProofs.length;
  const weeks = [...new Set(problems.map(p => p.week))].length;
  const theories = [...new Set(problems.map(p => p.theory))].length;

  return {
    total: problems.length,
    completed,
    weeks,
    theories
  };
});

/**
 * Problems organized by week or theory based on current grouping mode and search filter.
 *
 * @returns {Array<{key: string, label: string, problems: Array}>} Grouped and filtered problems
 */
const groupedProblems = computed(() => {
  let problems = problemStore.allProblems;

  if (searchQuery.value.trim()) {
    const query = searchQuery.value.toLowerCase();
    problems = problems.filter(p => {
      const problemId = `${p.week}.${String(p.number).padStart(2, '0')}`;
      const name = (p.name || '').toLowerCase();
      const description = (p.description || '').toLowerCase();
      const lhs = (p.LHS || '').toLowerCase();
      const rhs = (p.RHS || '').toLowerCase();
      const theory = (p.theory || '').toLowerCase();

      return problemId.includes(query) ||
             name.includes(query) ||
             description.includes(query) ||
             lhs.includes(query) ||
             rhs.includes(query) ||
             theory.includes(query);
    });
  }

  if (groupBy.value === 'week') {
    const weeks = [...new Set(problems.map(p => p.week))].sort((a, b) => a - b);
    return weeks.map(week => ({
      key: `week-${week}`,
      label: `Week ${week}`,
      problems: problems.filter(p => p.week === week).sort((a, b) => a.number - b.number)
    })).filter(group => group.problems.length > 0);
  } else {
    const theories = [...new Set(problems.map(p => p.theory))].sort();
    return theories.map(theoryId => {
      const theory = configStore.theories.find(t => t.id === theoryId);
      return {
        key: `theory-${theoryId}`,
        label: theory?.name || theoryId.charAt(0).toUpperCase() + theoryId.slice(1),
        problems: problems.filter(p => p.theory === theoryId).sort((a, b) => {
          if (a.week !== b.week) return a.week - b.week;
          return a.number - b.number;
        })
      };
    }).filter(group => group.problems.length > 0);
  }
});

/**
 * Automatically opens the first group when grouping mode changes or problems are loaded.
 */
watch([groupBy, () => problemStore.allProblems.length], () => {
  if (groupedProblems.value.length > 0) {
    openGroups.value = new Set([groupedProblems.value[0].key]);
  }
}, { immediate: true });

/**
 * Toggles the open/closed state of an accordion group.
 *
 * @param {string} key - Unique identifier for the group
 */
function toggleGroup(key) {
  const newSet = new Set(openGroups.value);
  if (newSet.has(key)) {
    newSet.delete(key);
  } else {
    newSet.add(key);
  }
  openGroups.value = newSet;
}

/**
 * Checks if a specific group is currently open.
 *
 * @param {string} key - Unique identifier for the group
 * @returns {boolean} True if the group is open
 */
function isGroupOpen(key) {
  return openGroups.value.has(key);
}

/**
 * Renders the equation for a problem using LaTeX.
 *
 * @param {Object} problem - Problem object containing LHS, RHS, and theory
 * @returns {string} Rendered HTML for the equation
 */
function renderProblemEquation(problem) {
  const theory = configStore.theories.find(t => t.id === problem.theory);
  if (!theory) {
    return `<span class="katex-error">Theory not found</span>`;
  }
  const equivSymbol = problem.equiv || theory.equality?.display || '=';
  return renderEquation(problem.LHS || '', equivSymbol, problem.RHS || '', theory);
}

/**
 * Generates the formatted problem ID string.
 *
 * @param {Object} problem - Problem object with week and number
 * @returns {string} Formatted problem ID (e.g., "1.01")
 */
function getProblemId(problem) {
  return `${problem.week}.${String(problem.number).padStart(2, '0')}`;
}

/**
 * Checks if a problem has been completed by the current user.
 *
 * @param {Object|string} problem - Problem object or problem ID string
 * @returns {boolean} True if the problem is completed
 */
function isCompleted(problem) {
  const problemId = typeof problem === 'string' ? problem : getProblemId(problem);
  return proofStore.isProofCompleted(problemId);
}

/**
 * Navigates to the proof interface for a specific problem.
 *
 * @param {string} problemId - Problem identifier
 */
function goToProblem(problemId) {
  router.push(`/problem/${problemId}`);
}

/**
 * Navigates to the playground view to edit a custom proof.
 *
 * @param {Object} proof - Custom proof object with theory and name
 */
function goToCustomProof(proof) {
  const customKey = `${proof.theory}:${proof.name}`;
  router.push(`/playground?custom=${encodeURIComponent(customKey)}`);
}

/**
 * Loads all custom proofs created by the user from the server.
 *
 * @async
 */
async function loadCustomProofs() {
  try {
    const result = await proofStore.getAllCustomProofs();
    customProofs.value = result?.custom_proofs || [];
    console.log('Loaded custom proofs:', customProofs.value);
  } catch (error) {
    console.error('Failed to load custom proofs:', error);
    customProofs.value = [];
  }
}

/**
 * Deletes a custom proof after checking for dependencies and confirming with user.
 * Prevents deletion if the proof is used as a custom law in other proofs.
 *
 * @async
 * @param {Event} event - Click event (to prevent propagation)
 * @param {Object} proof - Custom proof object to delete
 */
async function deleteCustomProof(event, proof) {
  event.stopPropagation();

  const dependents = proofStore.getDependentProofs(proof.theory, proof.name);

  if (dependents.length > 0) {
    const dependentList = dependents.map(p => p.name).join(', ');
    await showAlert(
      `Cannot delete "${proof.name}". It is used by ${dependents.length} proof${dependents.length > 1 ? 's' : ''}: ${dependentList}`,
      { title: 'Cannot Delete' }
    );
    return;
  }

  const confirmed = await showConfirm(
    `Delete custom proof "${proof.name}"?`,
    { confirmText: 'Delete', cancelText: 'Keep' }
  );

  if (confirmed) {
    try {
      await proofStore.deleteCustomProof(proof.theory, proof.name);
      await loadCustomProofs();
      console.log('Deleted custom proof:', proof.theory, proof.name);
    } catch (error) {
      console.error('Failed to delete custom proof:', error);
    }
  }
}

/**
 * Loads custom proofs when component mounts.
 */
onMounted(() => {
  loadCustomProofs();
});

/**
 * Reloads custom proofs when user authentication state changes.
 */
watch(() => authStore.isLoggedIn, () => {
  loadCustomProofs();
});
</script>

<style scoped lang="scss">
@use '@/breakpoints' as *;

.dashboard {
  margin: 0 auto;
  padding: var(--padding-lg);
}

.logo {
  width: var(--logo-size);
  height: var(--logo-size);
  flex-shrink: 0;
}

.logo img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.logo-placeholder {
  background: var(--color-primary-light);
  border: var(--border-width) solid var(--border-muted);
  border-radius: var(--border-radius);
  font-size: 2rem;
  color: var(--site-color-muted);
}

.titles h2 {
  font-size: var(--font-size-lg);
  font-weight: 600;
  margin: 0;
}

.titles h3 {
  font-size: var(--font-size-base);
  font-weight: 400;
  color: var(--site-color-muted);
  margin: 0;
}

/* Stats Grid */
.stats-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--spacing-xs);
  flex: 1;
}

.stat-item {
  background: var(--color-background);
  border: var(--border-width) solid var(--border-muted);
  border-radius: var(--border-radius);
  padding: var(--padding-xs) var(--padding-sm);
}

.stat-value {
  font-size: var(--font-size-sm);
  font-weight: 400;
}

.stat-label {
  font-size: var(--font-size-xs);
  color: var(--site-color-muted);
}

/* Controls */

.search-wrapper {
  position: relative;
  width: 100%;
}

.search-icon {
  position: absolute;
  left: var(--padding-md);
  top: 50%;
  transform: translateY(-50%);
  color: var(--site-color-muted);
  pointer-events: none;
  z-index: 1;
}

.search-wrapper :deep(.input) {
  padding-left: calc(var(--padding-md) * 2.5);
}


.problem-item {
  width: 100%;
  padding: var(--padding-md);
  background: var(--color-background);
  border: none;
  border-bottom: var(--border-width) solid var(--border-muted);
  cursor: pointer;
  text-align: left;
  transition: background 0.2s;
  display: flex;
  gap: var(--spacing-md);
  align-items: stretch;
}

.problem-left {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: var(--spacing-sm);
  min-width: 0;
}

.problem-features {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: var(--spacing-xs);
  flex-shrink: 0;
  min-width: 110px;
  align-self: stretch;
}

.problem-item:last-child {
  border-bottom: none;
}

.problem-item:hover {
  background: var(--color-primary-light);
}

.problem-item.completed:hover {
  background: var(--color-success-light);
}

.problem-item:active {
  background: var(--color-primary-light);
}

.problem-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-sm);
}

.problem-info {
  display: flex;
  align-items: center;
  gap: var(--spacing-sm);
}

.problem-actions {
  display: flex;
  align-items: center;
  gap: var(--spacing-xs);
}

.completion-icon {
  color: var(--color-success);
  font-size: var(--font-size-lg);
  flex-shrink: 0;
}

.problem-id {
  font-size: var(--font-size-base); /* Base for readable text */
  font-weight: 600;
}

.problem-name {
  font-size: var(--font-size-base); /* Base for readable text */
  font-weight: 600;
}

.feature-badge {
  font-size: var(--font-size-xs); /* Smaller - badge is secondary UI */
  font-weight: 400; /* Normal weight for secondary UI */
  display: inline-flex;
  align-items: center;
  gap: var(--spacing-xs);
  padding: var(--padding-xs);
  border-radius: var(--border-radius);
  white-space: nowrap;
  background: var(--color-background);
  border: var(--border-width) solid var(--border-muted);
  width: 100%;
}

.problem-description {
  font-size: var(--font-size-base); /* Base for readable text */
  margin: 0;
}

.problem-equation {
  font-size: var(--font-size-base);
  padding: var(--padding-sm);
  border: var(--border-width) solid var(--border-muted);
  border-radius: var(--border-radius);
  text-align: center;
}

/* Switch to horizontal layout on larger screens */
@media (min-width: 640px) { /* var(--breakpoint-sm) */
  .header-content {
    flex-direction: row;
  }

  .header-left {
    flex: 1;
  }

  .header-right {
    flex: 1;
  }
}

/* Reduce font sizes on medium screens */
@include lg {
  .controls :deep(input) {
    font-size: var(--font-size-xs);
  }

  .controls :deep(.select-label) {
    font-size: var(--font-size-xs);
  }

  .controls :deep(.select-option-content) {
    font-size: var(--font-size-xs);
  }
}

/* Full mobile layout - stack everything vertically */
@include sm {
  .dashboard {
    padding: var(--padding-sm);
    gap: var(--spacing-sm);
  }

  .header-content {
    flex-direction: column;
  }

  .header-right {
    flex-direction: column;
  }

  .titles h2 {
    font-size: var(--font-size-base);
  }

  .stats-grid {
    width: 100%;
  }

  .controls {
    width: 100%;
  }

  .problem-item {
    flex-direction: column;
    gap: var(--spacing-sm);
  }

  .problem-left {
    width: 100%;
  }

  .problems-list {
    gap: var(--spacing-sm);
  }

  .problem-features {
    flex-direction: row;
    flex-wrap: wrap;
    width: 100%;
    gap: var(--spacing-sm);
  }

  /* Scale down: base→sm, xs stays xs */
  .problem-id,
  .problem-name {
    font-size: var(--font-size-sm); /* From base - one step down */
  }

  .problem-description {
    font-size: var(--font-size-sm); /* From base - one step down */
  }

  .problem-equation {
    font-size: var(--font-size-sm); /* From base - one step down, still readable */
  }

  .feature-badge {
    font-size: var(--font-size-xs); /* Already small, stays same */
    padding: var(--padding-xs);
  }
}
</style>
