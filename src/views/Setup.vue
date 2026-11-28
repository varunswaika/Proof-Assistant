<template>
  <div class="setup-view">
    <!-- Loading State -->
    <div v-if="isLoading" class="loading-state flex flex-col flex-center p-lg">
      <font-awesome-icon :icon="['far', 'circle']" spin size="2x" />
      <p>Loading configuration...</p>
    </div>

    <!-- Setup Interface -->
    <div v-else-if="isAdminAuthenticated" class="card">
        <div class="card-header">
          <div class="setup-tabs flex gap-xs flex-wrap">
            <Button
              v-for="tab in tabs"
              :key="tab.id"
              :variant="currentTab === tab.id ? 'primary' : 'muted'"
              @click="currentTab = tab.id"
            >
              <font-awesome-icon v-if="tab.icon" :icon="tab.icon" />
              {{ tab.label }}
            </Button>
          </div>
        </div>
        <div class="card-inner">
          <!-- JSON File Editors -->
          <ConfigEditor v-if="currentTab === 'config'" v-model="config" />
          <TheoriesEditor v-if="currentTab === 'theories'" v-model="theories" />
          <RulesEditor v-if="currentTab === 'rules'" v-model="defaultRules" :theories="theories" />
          <ProblemsEditor v-if="currentTab === 'problems'" v-model="problems" :theories="theories" :defaultRules="defaultRules" />
          <MergeLawsEditor v-if="currentTab === 'merge'" v-model="mergeLaws" :theories="theories" :defaultRules="defaultRules" />

          <!-- User Management -->
          <UsersAndEmail v-if="currentTab === 'users'" />
        </div>
      </div>
  </div>
</template>

/**
 * @fileoverview Setup view component for administrative configuration of the application.
 * Provides tabbed interface for editing configuration files, theories, rules, problems, and user management.
 *
 * @route /setup
 * @requires utils/api - Admin authentication and file operations
 */
<script setup>
import { ref, onMounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import Button from '@/components/Button.vue'
import ConfigEditor from '@/views/setup/ConfigEditor.vue'
import TheoriesEditor from '@/views/setup/TheoriesEditor.vue'
import RulesEditor from '@/views/setup/RulesEditor.vue'
import ProblemsEditor from '@/views/setup/ProblemsEditor.vue'
import UsersAndEmail from '@/views/setup/UsersAndEmail.vue'
import MergeLawsEditor from '@/views/setup/MergeLawsEditor.vue'
import { useAlert } from '@/composables/useAlert'
import { fetchStatic, verifyAdminPassword } from '@/utils/api'

const router = useRouter()

/**
 * @type {import('vue').Ref<string>}
 * Currently active tab ID
 */
const currentTab = ref('config')

/**
 * @type {import('vue').Ref<boolean>}
 * Loading state while configuration files are being fetched
 */
const isLoading = ref(true)

/**
 * @type {import('vue').Ref<boolean>}
 * Whether admin has been authenticated with valid password
 */
const isAdminAuthenticated = ref(false)

const { showAlert, showPrompt } = useAlert()

/**
 * @type {Array<{id: string, label: string, icon: Array<string>}>}
 * Available configuration tabs
 */
const tabs = [
  { id: 'config', label: 'Configuration', icon: ['far', 'circle-question'] },
  { id: 'theories', label: 'Theories', icon: ['far', 'file-code'] },
  { id: 'rules', label: 'Default Rules', icon: ['far', 'rectangle-list'] },
  { id: 'problems', label: 'Problems', icon: ['far', 'lightbulb'] },
  { id: 'merge', label: 'Merge Laws', icon: ['far', 'square-check'] },
  { id: 'users', label: 'Users & Email', icon: ['far', 'user'] }
]

/**
 * @type {import('vue').Ref<Object>}
 * Application configuration object
 */
const config = ref({})

/**
 * @type {import('vue').Ref<Array>}
 * Array of theory definitions
 */
const theories = ref([])

/**
 * @type {import('vue').Ref<Object>}
 * Default rules organized by theory
 */
const defaultRules = ref({})

/**
 * @type {import('vue').Ref<Array>}
 * Array of problem definitions
 */
const problems = ref([])

/**
 * Computed property for merge laws section of configuration.
 *
 * @returns {{get: Function, set: Function}} Merge laws getter/setter
 */
const mergeLaws = computed({
  get: () => config.value.merge || {},
  set: (value) => {
    config.value.merge = value
  }
})

/**
 * Prompts user for admin password and validates it.
 * Retries on failure or redirects to dashboard if cancelled.
 *
 * @async
 * @returns {Promise<boolean>} True if authentication successful
 */
async function promptForAdminPassword() {
  const password = await showPrompt(
    'Enter the admin password (displayed on server startup)',
    'Admin password',
    { title: 'Admin Access Required' }
  )

  if (!password) {
    await showAlert('Admin access is required to view this page')
    router.push('/')
    return false
  }

  const result = await verifyAdminPassword(password)

  if (result?.success) {
    sessionStorage.setItem('admin_password', password)
    isAdminAuthenticated.value = true
    return true
  } else {
    await showAlert('Invalid admin password. Please try again.')
    return promptForAdminPassword()
  }
}

/**
 * Checks admin authentication and loads configuration files on mount.
 */
onMounted(async () => {
  // Check if already authenticated
  const savedPassword = sessionStorage.getItem('admin_password')
  if (savedPassword) {
    const result = await verifyAdminPassword(savedPassword)
    if (result?.success) {
      isAdminAuthenticated.value = true
    }
  }

  // If not authenticated, prompt for password
  if (!isAdminAuthenticated.value) {
    const authenticated = await promptForAdminPassword()
    if (!authenticated) {
      isLoading.value = false
      return
    }
  }

  isLoading.value = true

  try {
    // Try to load from current files
    const [configData, theoriesData, rulesData, problemsData] = await Promise.all([
      fetchStatic('/config.json'),
      fetchStatic('/theories.json'),
      fetchStatic('/default-rules.json'),
      fetchStatic('/problems.json')
    ])

    config.value = configData
    theories.value = theoriesData
    defaultRules.value = rulesData
    problems.value = problemsData.problems || problemsData

  } catch (error) {
    // If current files don't exist, try defaults
    console.warn('Current files not found, loading defaults:', error)

    try {
      const [configData, theoriesData, rulesData, problemsData] = await Promise.all([
        fetchStatic('/defaults/config.json'),
        fetchStatic('/defaults/theories.json'),
        fetchStatic('/defaults/default-rules.json'),
        fetchStatic('/defaults/problems.json')
      ])

      config.value = configData
      theories.value = theoriesData
      defaultRules.value = rulesData
      problems.value = problemsData.problems || problemsData

      showAlert('Loaded default templates. Configure and save to create your own.', { variant: 'info' })

    } catch (defaultError) {
      console.error('Error loading default files:', defaultError)
      showAlert('Failed to load configuration files. Check console for details.', { variant: 'error' })
    }
  } finally {
    isLoading.value = false
  }
})
</script>

<style scoped>
/* ===== LAYOUT ===== */

.setup-view {
  margin: 0 auto;
  padding: var(--padding-lg);
}

.loading-state {
  color: var(--color-text);
}

/* ===== FORM STYLES (shared across all setup editors) ===== */

.setup-view :deep(.form) {
  display: flex;
  flex-direction: column;
  gap: 0;
}

.setup-view :deep(.form-row) {
  display: flex;
  gap: var(--spacing-sm);
  align-items: center;
  padding: var(--spacing-xs) 0;
}

.setup-view :deep(.label-col) {
  flex: 0 0 120px;
  display: flex;
  align-items: center;
  gap: var(--spacing-xs);
}

.setup-view :deep(.input-col) {
  flex: 1;
  display: flex;
  align-items: center;
  gap: var(--spacing-xs);
  flex-wrap: wrap;
}

/* ===== TABLE STYLES (shared across all setup editors) ===== */

.setup-view :deep(table) {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  margin-bottom: var(--spacing-xs);
  table-layout: auto;
  border: var(--border-width) solid var(--color-text);
  border-radius: var(--border-radius);
  overflow: hidden;
}

.setup-view :deep(table th),
.setup-view :deep(table td) {
  border-right: var(--border-width) solid var(--color-text);
  border-bottom: var(--border-width) solid var(--color-text);
  padding: var(--spacing-xs);
  text-align: left;
  vertical-align: middle;
  overflow-wrap: break-word;
  word-wrap: break-word;
}

.setup-view :deep(table th:last-child),
.setup-view :deep(table td:last-child) {
  border-right: none;
}

.setup-view :deep(table tr:last-child td) {
  border-bottom: none;
}

.setup-view :deep(table th) {
  font-weight: 600;
}


/* Table inputs - transparent styling for inline editing */
.setup-view :deep(table td .input) {
  border: none;
  padding: 0;
}

.setup-view :deep(table td input[type="text"]) {
  width: 100%;
  border: none;
  padding: var(--spacing-xs);
}

/* 2-column table layout */
.setup-view :deep(table tbody tr td:first-child:nth-last-child(2)) {
  width: auto;
}

/* ===== COLUMN CLASSES (shared across all setup editors) ===== */

/* Actions column - flexbox with small gap and padding */
.setup-view :deep(.col-actions) {
  width: auto;
  white-space: nowrap;
  display: flex;
  gap: var(--spacing-sm);
  padding: var(--spacing-sm);
  align-items: center;
}

/* ===== INPUT TYPES (shared across all setup editors) ===== */

.setup-view :deep(input[type="color"]) {
  width: 30px;
  height: 30px;
  cursor: pointer;
  border: none;
  padding: 0;
}

.setup-view :deep(input[type="range"]) {
  flex: 1;
}

/* ===== CHECKBOXES ===== */

.setup-view :deep(.checkbox-label) {
  display: flex;
  align-items: center;
  gap: var(--spacing-xs);
  cursor: pointer;
}

.setup-view :deep(.checkbox-label svg) {
  cursor: pointer;
}

/* ===== HELP ICONS ===== */

.setup-view :deep(.help-icon) {
  cursor: help;
  color: var(--color-text);
}

.setup-view :deep(.help-icon:hover) {
  color: var(--color-secondary);
}
</style>
