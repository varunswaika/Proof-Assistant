<template>
  <div class="print-view">
    <div v-if="loading" class="loading">Loading proof...</div>
    <div v-else-if="error" class="error">{{ error }}</div>
    <div v-else-if="proof">
      <!-- Problem Card -->
      <div class="card problem-card">
        <div class="card-header">{{ problem.name }}</div>
        <div class="card-inner">
          <div v-if="problem.description" class="problem-description">{{ problem.description }}</div>
          <div class="problem-equation" v-html="renderEquation(problem.LHS, theory.equality?.display || '=', problem.RHS, theory)"></div>

          <!-- Given conditions -->
          <div v-if="problem.rules && problem.rules.filter(r => r.level === 0).length > 0" class="given-section">
            <h4 class="given-header">Given:</h4>
            <div v-for="(g, index) in problem.rules.filter(r => r.level === 0)" :key="index" class="given-item">
              <span class="given-text">{{ g.text }}:</span>
              <span class="given-equation" v-html="renderLatex(g.LHS, theory) + ' ' + (theory.equality?.display || '=') + ' ' + renderLatex(g.RHS, theory)"></span>
            </div>
          </div>
        </div>
      </div>

      <!-- Custom Law Proofs (if any custom laws used) -->
      <template v-if="customLawsUsed.length > 0">
        <div class="custom-laws-intro">
          We will first prove the following custom {{ customLawsUsed.length === 1 ? 'law' : 'laws' }} which will be used in the main proof.
        </div>

        <div v-for="law in customLawsUsed" :key="law.id" class="card custom-law-card">
          <div class="card-header">Proof - {{ law.name }}</div>
          <div class="card-inner">
            <div class="proof-container">
              <!-- LHS Section -->
              <div class="lhs-section" v-html="renderLatex(law.LHS, theory)"></div>

              <!-- RHS Section with Steps -->
              <div class="rhs-section">
                <div v-for="(step, index) in law.steps" :key="index" class="proof-step">
                  <div class="step-left">
                    <span class="equals" v-html="renderEquivSymbol()"></span>
                    <span class="expression" v-html="renderLatex(step.expression, theory)"></span>
                  </div>
                  <div class="step-right">
                    <span class="rule-text">
                      <span class="rule-name">{{ step.rule.text }}:</span>
                      <span class="rule-equation" v-html="renderEquation(step.rule.LHS, theory.equality?.display || '=', step.rule.RHS, theory)"></span>
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="main-proof-intro">
          Having established the necessary custom {{ customLawsUsed.length === 1 ? 'law' : 'laws' }}, we now proceed with the main proof.
        </div>
      </template>

      <!-- Proof Card -->
      <div class="card">
        <div class="card-header">Proof</div>
        <div class="card-inner">
          <div class="proof-container">
            <!-- LHS Section -->
            <div class="lhs-section" v-html="renderLatex(problem.LHS, theory)"></div>

            <!-- RHS Section with Steps -->
            <div class="rhs-section">
              <div v-for="(step, index) in proof.steps" :key="index" class="proof-step">
                <div class="step-left">
                  <span class="equals" v-html="renderEquivSymbol()"></span>
                  <span class="expression" v-html="renderLatex(step.expression, theory)"></span>
                </div>
                <div class="step-right">
                  <span class="rule-text">
                    <span class="rule-name">{{ step.rule.text }}<template v-if="step.rule.LHS && step.rule.RHS">:</template></span>
                    <span v-if="step.rule.LHS && step.rule.RHS" class="rule-equation" v-html="renderEquation(step.rule.LHS, theory.equality?.display || '=', step.rule.RHS, theory)"></span>
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Print Actions (hidden when printing) -->
      <div class="print-actions no-print">
        <Button variant="primary" @click="print">Print / Save as PDF</Button>
        <Button variant="muted" @click="goBack">Back</Button>
      </div>
    </div>
  </div>
</template>

/**
 * @fileoverview Print view component for rendering completed proofs in a print-friendly format.
 * Displays the problem statement, proof steps with justifications, and custom laws used.
 *
 * @route /print/:problemId or /print/custom/:theory/:proofName
 * @requires stores/proof - Proof data retrieval
 * @requires stores/problem - Problem data retrieval
 * @requires stores/config - Theory definitions
 */
<script setup>
import { ref, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useProofStore } from '@/stores/proof';
import { useProblemStore } from '@/stores/problem';
import { useConfigStore } from '@/stores/config';
import { renderLatex, renderEquation } from '@/utils/latex';
import Button from '@/components/Button.vue';

const route = useRoute();
const router = useRouter();
const proofStore = useProofStore();
const problemStore = useProblemStore();
const configStore = useConfigStore();

/**
 * @type {import('vue').Ref<boolean>}
 * Loading state while proof data is being fetched
 */
const loading = ref(true);

/**
 * @type {import('vue').Ref<string|null>}
 * Error message if proof fails to load
 */
const error = ref(null);

/**
 * @type {import('vue').Ref<Object|null>}
 * Completed proof object with steps
 */
const proof = ref(null);

/**
 * @type {import('vue').Ref<Object|null>}
 * Problem object for the proof
 */
const problem = ref(null);

/**
 * @type {import('vue').Ref<Object|null>}
 * Theory object for rendering equations
 */
const theory = ref(null);

/**
 * Computes the list of custom laws used in the proof.
 * Filters out duals and complement recognition laws.
 *
 * @returns {Array} Array of custom law objects used in this proof
 */
const customLawsUsed = computed(() => {
  if (!proof.value || !proof.value.steps || !theory.value) return [];

  const customLawIds = new Set();
  proof.value.steps.forEach(step => {
    if (step.rule && step.rule.isCustom && !step.rule.isDual && !step.rule.isComplement) {
      customLawIds.add(step.rule.name);
    }
  });

  const allCustomLaws = proofStore.customLaws(theory.value.id);
  return allCustomLaws.filter(law => customLawIds.has(law.id));
});

/**
 * Renders the equality/equivalence symbol using KaTeX.
 *
 * @returns {string} Rendered HTML for the equality symbol
 */
function renderEquivSymbol() {
  if (!theory.value?.equality?.latex) return '=';

  try {
    return katex.renderToString(theory.value.equality.latex, {
      throwOnError: false,
      displayMode: false
    });
  } catch (error) {
    return theory.value.equality.display || '=';
  }
}

/**
 * Loads proof data on component mount.
 * Handles both regular problem proofs and custom proofs.
 */
onMounted(async () => {
  try {
    // Check if this is a custom proof or regular problem proof
    const isCustomProof = route.name === 'CustomProofPrint';

    if (isCustomProof) {
      // Load custom proof by theory and name
      const theoryId = route.params.theory;
      const proofName = decodeURIComponent(route.params.proofName);
      const customProof = proofStore.getCustomProofByName(theoryId, proofName);

      if (!customProof) {
        error.value = 'Custom proof not found';
        loading.value = false;
        return;
      }

      // Set up problem data from custom proof
      problem.value = {
        name: customProof.name,
        LHS: customProof.LHS,
        RHS: customProof.RHS,
        theory: customProof.theory,
        description: null
      };

      // Load theory
      theory.value = configStore.theories.find(t => t.id === customProof.theory);
      if (!theory.value) {
        error.value = 'Theory not found';
        loading.value = false;
        return;
      }

      // Set proof
      if (!customProof.steps || customProof.steps.length === 0) {
        error.value = 'No proof steps found';
        loading.value = false;
        return;
      }

      proof.value = customProof;
      loading.value = false;
    } else {
      // Load regular problem proof
      const problemId = route.params.problemId;

      // Load problem
      problem.value = problemStore.problems.find(p => `${p.week}.${String(p.number).padStart(2, '0')}` === problemId);
      if (!problem.value) {
        error.value = 'Problem not found';
        loading.value = false;
        return;
      }

      // Load theory
      theory.value = configStore.theories.find(t => t.id === problem.value.theory);
      if (!theory.value) {
        error.value = 'Theory not found';
        loading.value = false;
        return;
      }

      // Load proof
      const savedProof = await proofStore.loadProof(problemId);
      if (!savedProof || !savedProof.steps || savedProof.steps.length === 0) {
        error.value = 'No proof found for this problem';
        loading.value = false;
        return;
      }

      proof.value = savedProof;
      loading.value = false;
    }
  } catch (err) {
    console.error('[ProofPrint] Error loading proof:', err);
    error.value = 'Failed to load proof';
    loading.value = false;
  }
});

/**
 * Triggers the browser's print dialog for printing or saving as PDF.
 */
function print() {
  window.print();
}

/**
 * Closes the print window/tab.
 */
function goBack() {
  window.close();
}
</script>

<style scoped>
.print-view {
  padding: var(--spacing-lg);
  display: flex;
  flex-direction: column;
  gap: var(--spacing-lg);
}

.loading,
.error {
  text-align: center;
  padding: var(--spacing-xl);
  font-size: var(--font-size-base);
}

.error {
  color: var(--color-error);
}

/* Problem card */
.problem-card {
  margin-bottom: var(--spacing-md);
}

.problem-description {
  font-size: var(--font-size-xs);
  margin-bottom: var(--spacing-md);
}

.problem-equation {
  text-align: center;
  font-size: var(--font-size-base);
  padding: var(--spacing-sm);
  border: var(--border-width) solid var(--color-text);
  border-radius: var(--border-radius);
}

/* Given */
.given-section {
  display: flex;
  flex-direction: column;
  margin-top: var(--spacing-md);
  font-size: var(--font-size-xs);
}

.given-header {
  font-size: var(--font-size-xs);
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
}

/* Custom law proof section */
.custom-laws-intro,
.main-proof-intro {
  font-size: var(--font-size-sm);
  margin-bottom: var(--spacing-lg);
  font-style: italic;
}

.main-proof-intro {
  margin-top: var(--spacing-lg);
}

.custom-law-card {
  margin-bottom: var(--spacing-md);
}

.rule-name {
  font-size: var(--font-size-xs);
}

.rule-equation {
  font-size: var(--font-size-xs);
  margin-left: var(--spacing-xs);
}

/* Proof container - horizontal layout */
.proof-container {
  display: flex;
  gap: var(--spacing-md);
  align-items: flex-start;
}

.lhs-section {
  font-size: var(--font-size-sm);
  flex-shrink: 0;
}

/* RHS Section: vertical stack of steps */
.rhs-section {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-sm);
  flex: 1;
}

/* Each proof step */
.proof-step {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--spacing-md);
}

.step-left {
  display: flex;
  align-items: center;
  gap: var(--spacing-sm);
  flex: 1;
}

.step-right {
  display: flex;
  align-items: center;
  gap: var(--spacing-sm);
  flex-shrink: 0;
}

.equals {
  font-size: var(--font-size-base);
  font-weight: 600;
  flex-shrink: 0;
}

.expression {
  font-size: var(--font-size-sm);
}

.rule-text {
  font-size: var(--font-size-xs);
}

/* Print actions */
.print-actions {
  display: flex;
  gap: var(--spacing-md);
  justify-content: center;
  margin-top: var(--spacing-lg);
}

/* Print-specific styles */
@media print {
  .no-print {
    display: none !important;
  }

  .print-view {
    max-width: none;
    width: 100%;
    padding: 0;
    margin: 0;
  }

  .card {
    page-break-inside: avoid;
    border-radius: 0;
    width: 100%;
  }

  .card-header {
    border-radius: 0;
  }

  .problem-equation {
    border-radius: 0;
  }

  .proof-step {
    page-break-inside: avoid;
  }
}
</style>
