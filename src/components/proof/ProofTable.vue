<template>
  <div class="card">
    <div class="card-header">Proof</div>
    <div class="card-inner">
      <!-- Symbol Palette Slot -->
      <slot name="symbols"></slot>

      <!-- Desktop layout: LHS | RHS (with steps + input) -->
      <div class="proof-container desktop-only">
      <!-- LHS Section -->
      <div class="lhs-section" v-html="renderLatex(lhs, theory)"></div>

      <!-- RHS Section -->
      <div class="rhs-section">
        <!-- Verified steps -->
        <div v-for="(step, index) in steps" :key="index" :class="['verified-step', { editing: index === editIndex }]">
          <div class="step-left">
            <span class="equals" v-html="renderEquivSymbol()"></span>
            <span class="expression" v-html="renderLatex(step.expression, theory)"></span>
          </div>
          <div class="step-right">
            <span class="rule-text">{{ step.rule.text }}</span>
            <div class="step-actions">
              <Button variant="flat" icon-only icon="copy" label="Copy this line to the input" @click="$emit('copy-expression', step.expression)" />
              <Button variant="flat" icon-only icon="pen-to-square" label="Change this step" @click="$emit('edit-step', index)" />
              <Button variant="flat" icon-only icon="trash-can" label="Delete this step and the ones after it" @click="$emit('delete-step', index)" />
            </div>
          </div>
        </div>

        <!-- Input section (desktop) -->
        <div v-if="!completed" class="input-section">
          <div class="equals-column">
            <span class="equals" v-html="renderEquivSymbol()"></span>
          </div>
          <div class="input-fields">
            <Input
              ref="expressionInput"
              v-model="localExpression"
              placeholder="The next line"
            />
            <div class="controls-row">
              <Select
                v-model="localRule"
                :groups="ruleGroups"
                label-key="text"
                value-key="name"
                placeholder="The law that gives it"
              >
                <template #selected="{ option }">
                  <div class="rule-option">
                    <div class="rule-name">{{ option.text }}:</div>
                    <div v-if="!option.isMerged" class="rule-equation" v-html="renderRuleEquation(option)"></div>
                    <div v-else class="merged-equations">
                      <span v-for="(law, index) in option.laws" :key="law.name" class="merged-equation">
                        <span v-html="renderRuleEquation(law)"></span>
                        <span v-if="index < option.laws.length - 1"> or </span>
                      </span>
                    </div>
                  </div>
                </template>
                <template #option="{ option }">
                  <div class="rule-option">
                    <div class="rule-name">{{ option.text }}:</div>
                    <div v-if="!option.isMerged" class="rule-equation" v-html="renderRuleEquation(option)"></div>
                    <div v-else class="merged-equations">
                      <span v-for="(law, index) in option.laws" :key="law.name" class="merged-equation">
                        <span v-html="renderRuleEquation(law)"></span>
                        <span v-if="index < option.laws.length - 1"> or </span>
                      </span>
                    </div>
                  </div>
                </template>
              </Select>
              <Button variant="primary" @click="$emit('validate')">
                {{ isEditing ? 'Check the new step' : 'Check step' }}
              </Button>
              <Button v-if="isEditing" variant="muted" @click="$emit('cancel-edit')">
                Cancel
              </Button>
            </div>
            <!-- Status message -->
            <div v-if="statusMessage" :class="['status-message', statusMessage.type]">
              <span class="status-text">{{ statusMessage.text }}</span>
              <button class="status-close" @click="$emit('clear-status')">
                <font-awesome-icon :icon="['far', 'circle-xmark']" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Mobile layout: LHS on top, then steps, then input below -->
    <div class="mobile-only">
      <!-- LHS + Steps together -->
      <div class="proof-container-mobile">
        <div class="lhs-section" v-html="renderLatex(lhs, theory)"></div>
        <div class="rhs-section">
          <!-- Verified steps -->
          <div v-for="(step, index) in steps" :key="index" class="verified-step-mobile">
            <div class="step-top">
              <span class="equals" v-html="renderEquivSymbol()"></span>
              <span class="expression" v-html="renderLatex(step.expression, theory)"></span>
            </div>
            <div class="step-bottom">
              <span class="rule-text">{{ step.rule.text }}</span>
              <div class="step-actions">
                <Button variant="flat" icon-only icon="copy" label="Copy this line to the input" @click="$emit('copy-expression', step.expression)" />
                <Button variant="flat" icon-only icon="pen-to-square" label="Change this step" @click="$emit('edit-step', index)" />
                <Button variant="flat" icon-only icon="trash-can" label="Delete this step and the ones after it" @click="$emit('delete-step', index)" />
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Input section (mobile - separate) -->
      <div v-if="!completed" class="input-section-mobile">
        <Input
          v-model="localExpression"
          placeholder="The next line"
        />
        <div class="input-controls-mobile">
          <Select
            v-model="localRule"
            :groups="ruleGroups"
            label-key="text"
            value-key="name"
            placeholder="The law that gives it"
          >
            <template #selected="{ option }">
              <div class="rule-option">
                <div class="rule-name">{{ option.text }}:</div>
                <div v-if="!option.isMerged" class="rule-equation" v-html="renderRuleEquation(option)"></div>
                <div v-else class="merged-equations">
                  <span v-for="(law, index) in option.laws" :key="law.name" class="merged-equation">
                    <span v-html="renderRuleEquation(law)"></span>
                    <span v-if="index < option.laws.length - 1"> or </span>
                  </span>
                </div>
              </div>
            </template>
            <template #option="{ option }">
              <div class="rule-option">
                <div class="rule-name">{{ option.text }}:</div>
                <div v-if="!option.isMerged" class="rule-equation" v-html="renderRuleEquation(option)"></div>
                <div v-else class="merged-equations">
                  <span v-for="(law, index) in option.laws" :key="law.name" class="merged-equation">
                    <span v-html="renderRuleEquation(law)"></span>
                    <span v-if="index < option.laws.length - 1"> or </span>
                  </span>
                </div>
              </div>
            </template>
          </Select>
          <Button variant="primary" @click="$emit('validate')">
            {{ isEditing ? 'Check the new step' : 'Check step' }}
          </Button>
          <Button v-if="isEditing" variant="muted" @click="$emit('cancel-edit')">
            Cancel
          </Button>
        </div>
        <!-- Status message -->
        <div v-if="statusMessage" :class="['status-message', statusMessage.type]">
          <span class="status-text">{{ statusMessage.text }}</span>
          <button class="status-close" @click="$emit('clear-status')">
            <font-awesome-icon :icon="['far', 'circle-xmark']" />
          </button>
        </div>
      </div>
    </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import { renderLatex, renderEquation, renderRawLatex } from '@/utils/latex';
import Button from '@/components/Button.vue';
import Input from '@/components/Input.vue';
import Select from '@/components/Select.vue';

const props = defineProps({
  steps: Array,
  theory: Object,
  editIndex: Number,
  lhs: String,
  expression: String,
  selectedRule: Object,
  rules: Array,
  isEditing: Boolean,
  completed: Boolean,
  statusMessage: Object
});

const emit = defineEmits(['copy-expression', 'edit-step', 'delete-step', 'update:expression', 'update:selectedRule', 'validate', 'cancel-edit', 'clear-status']);

const expressionInput = ref(null);

defineExpose({
  expressionInput
});

const localExpression = computed({
  get: () => props.expression,
  set: (value) => emit('update:expression', value)
});

const localRule = computed({
  get: () => props.selectedRule?.name,
  set: (name) => {
    const rule = props.rules.find(r => r.name === name);
    emit('update:selectedRule', rule);
  }
});

// Group rules by level
const ruleGroups = computed(() => {
  if (!props.rules || props.rules.length === 0) return [];

  const levelNames = {
    0: 'Given',
    1: 'Axioms',
    2: 'Definitions',
    3: 'Derived Rules',
    4: 'Custom Laws',
    5: 'Meta Laws'
  };

  const grouped = props.rules.reduce((acc, rule) => {
    const level = rule.level ?? 1;
    if (!acc[level]) acc[level] = [];
    acc[level].push(rule);
    return acc;
  }, {});

  return Object.entries(grouped).map(([level, rules]) => ({
    label: levelNames[level] || `Level ${level}`,
    options: rules
  }));
});

// Render rule equation with LaTeX
function renderRuleEquation(rule) {
  if (!rule || !rule.LHS || !rule.RHS || !props.theory) {
    return '';
  }

  const equivSymbol = props.theory.equality?.display || '=';
  return renderEquation(rule.LHS, equivSymbol, rule.RHS, props.theory);
}

// Render equivalence symbol with LaTeX
function renderEquivSymbol() {
  if (!props.theory?.equality?.latex) {
    return '=';
  }

  try {
    return renderRawLatex(props.theory.equality.latex);
  } catch (error) {
    console.error('Failed to render equiv symbol:', error);
    return props.theory.equality.display || '=';
  }
}
</script>

<style scoped lang="scss">
@use '@/breakpoints' as *;

/* Show/hide desktop vs mobile */
.desktop-only {
  display: block;
}

.mobile-only {
  display: none;
}

/* Desktop: Proof container - horizontal flexbox */
.proof-container {
  display: flex;
  gap: var(--spacing-md);
  align-items: flex-start;
}

/* Mobile: Proof container - horizontal flexbox */
.proof-container-mobile {
  display: flex;
  gap: var(--spacing-md);
  align-items: flex-start;
}

/* LHS Section */
.lhs-section {
  font-size: var(--font-size-base);
  flex-shrink: 0;
}

/* RHS Section: vertical flexbox */
.rhs-section {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-sm);
  flex: 1;
}

/* Verified step row */
.verified-step {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--spacing-md);
}

.verified-step.editing {
  background: var(--color-primary-light); /* Primary for editing state */
  padding: var(--spacing-sm);
  border-radius: var(--border-radius);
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
  font-size: var(--font-size-lg);
  font-weight: 600;
  flex-shrink: 0;
}

.expression {
  font-size: var(--font-size-base);
}

.rule-text {
  font-size: var(--font-size-sm);
  white-space: nowrap;
  margin-right: var(--spacing-md);
}

.step-actions {
  display: flex;
  gap: var(--spacing-xs);
}

/* Desktop input section */
.input-section {
  display: flex;
  gap: var(--spacing-sm);
  align-items: stretch;
}

.equals-column {
  display: flex;
  align-items: flex-start;
  flex-shrink: 0;
}

.input-fields {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-sm);
  flex: 1;
}

/* Mobile verified step */
.verified-step-mobile {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-xs);
}

.step-top {
  display: flex;
  align-items: center;
  gap: var(--spacing-sm);
}

.step-bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--spacing-sm);
}

/* Mobile input section (separate) */
.input-section-mobile {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-sm);
  margin-top: var(--spacing-lg);
}

.input-controls-mobile {
  display: flex;
  align-items: center;
  gap: var(--spacing-sm);
  flex-wrap: wrap;
}

.input-controls-mobile :deep(.select) {
  flex: 1;
  min-width: 200px;
}

.controls-row {
  display: flex;
  align-items: center;
  gap: var(--spacing-sm);
  width: 100%;
}

.controls-row :deep(.select) {
  flex: 0 0 75%;
}

.controls-row :deep(.button) {
  flex: 0 0 calc(25% - var(--spacing-sm));
}

/* Rule option in dropdown */
.rule-option {
  display: flex;
  align-items: center;
  gap: var(--spacing-sm);
}

.rule-name {
  font-size: var(--font-size-base); /* Base for readable rule names */
  white-space: nowrap;
}

.rule-equation {
  font-size: var(--font-size-sm); /* Smaller - supplementary info */
  color: var(--site-color-muted);
  flex: 1;
}

.merged-equations {
  font-size: var(--font-size-sm);
  color: var(--site-color-muted);
  flex: 1;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--spacing-xs);
}

.merged-equation {
  display: inline-flex;
  align-items: center;
  gap: var(--spacing-xs);
}

/* Status message */
.status-message {
  display: flex;
  align-items: center;
  gap: var(--spacing-md);
  padding: var(--spacing-md);
  border-radius: var(--border-radius);
  border: var(--border-width) solid;
  font-weight: 400; /* Normal weight for informational text */
  background: var(--color-background);
  margin-top: var(--spacing-sm);
}

.status-message.success {
  border-color: var(--color-success);
  color: var(--color-success);
}

.status-message.error {
  border-color: var(--color-error);
  color: var(--color-error);
}

.status-text {
  flex: 1;
}

.status-close {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--padding-xs);
  border: none;
  cursor: pointer;
  font-size: var(--font-size-lg);
  flex-shrink: 0;
}

/* Responsive: Scale down font sizes proportionally */
/* Desktop/Tablet: Reduce base font size slightly for better fit */
.proof-container {
  @include lg {
    gap: var(--spacing-sm);
  }
}

.lhs-section {
  @include lg {
    font-size: var(--font-size-sm);
  }
}

.expression {
  @include lg {
    font-size: var(--font-size-sm);
  }
}

/* Tablet: Switch to mobile layout, hide desktop elements */
@include md {
  /* Hide desktop, show mobile */
  .desktop-only {
    display: none;
  }

  .mobile-only {
    display: block;
  }

  /* Keep LHS = RHS on same line, just reduce gap */
  .proof-container-mobile {
    gap: var(--spacing-sm);
  }

  /* Reduce all font sizes proportionally - one step down from desktop */
  .chain-header {
    font-size: var(--font-size-xs); /* From sm */
  }

  .lhs-section {
    font-size: var(--font-size-sm); /* From base */
  }

  .expression {
    font-size: var(--font-size-sm); /* From base */
  }

  .equals {
    font-size: var(--font-size-base); /* Keep readable */
  }

  .rule-text {
    font-size: var(--font-size-xs);
    white-space: normal;
  }

  /* Smaller rule options in dropdown - scale down one step */
  .rule-option {
    gap: var(--spacing-xs);
  }

  .rule-name {
    font-size: var(--font-size-sm); /* From base - one step down */
  }

  .rule-equation {
    font-size: var(--font-size-xs); /* From sm - one step down */
  }

  .merged-equations {
    font-size: var(--font-size-xs);
  }

  /* Smaller input text */
  .input-section-mobile :deep(input) {
    font-size: var(--font-size-sm);
  }

  /* Smaller select text and dropdown options */
  .input-controls-mobile :deep(.select-label) {
    font-size: var(--font-size-sm);
  }

  .input-controls-mobile :deep(.select-dropdown) {
    font-size: var(--font-size-xs);
  }

  .input-controls-mobile :deep(.select-option) {
    font-size: var(--font-size-xs);
    padding: var(--padding-xs);
  }

  .controls-row :deep(.select-dropdown) {
    font-size: var(--font-size-xs);
  }

  .controls-row :deep(.select-option) {
    font-size: var(--font-size-xs);
    padding: var(--padding-xs);
  }

  /* Smaller button text - all buttons same size */
  .input-controls-mobile :deep(.button),
  .controls-row :deep(.button) {
    font-size: var(--font-size-xs);
  }

  /* Status message mobile */
  .status-message {
    font-size: var(--font-size-sm);
    padding: var(--spacing-sm);
    gap: var(--spacing-sm);
  }

  /* Smaller icons and reduced spacing */
  .step-actions {
    gap: var(--spacing-xs);
  }

  .step-actions :deep(.button) {
    font-size: var(--font-size-xs);
    padding: var(--padding-xs);
  }

  .step-actions :deep(svg) {
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
  }

  /* Stack select and button vertically at 100% width */
  .input-controls-mobile {
    flex-direction: column;
    align-items: stretch;
  }

  .input-controls-mobile :deep(.select),
  .input-controls-mobile :deep(.button) {
    width: 100%;
    flex: none;
  }
}

/* Mobile (Small): Minimal reduction for very small screens */
@include xs {
  .chain-header {
    font-size: var(--font-size-xs); /* Same as tablet, already small */
  }

  .proof-chain {
    padding: var(--spacing-sm); /* Tighter padding */
  }

  .rule-name {
    font-size: var(--font-size-xxs);
  }

  .rule-equation {
    font-size: var(--font-size-xxs);
  }

  .merged-equations {
    font-size: var(--font-size-xxs);
  }

  .rule-text {
    font-size: var(--font-size-xxs);
    white-space: normal; /* Allow wrapping on very small screens */
  }
}
</style>
