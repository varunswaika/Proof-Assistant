<template>
  <nav v-if="showNavbar" class="navbar">
    <div class="navbar-content flex justify-between items-center">
      <div class="navbar-left flex-1">
        <div class="nav-buttons flex gap-sm flex-wrap">
          <Button
            ref="problemsButton"
            :variant="showProblemsDrawer ? 'primary' : 'muted'"
            @click="showProblemsDrawer = !showProblemsDrawer"
          >
            Problems
          </Button>

          <router-link v-if="!embedded" to="/" custom v-slot="{ navigate }">
            <Button
              :variant="isActiveRoute('/') ? 'primary' : 'muted'"
              @click="navigate"
            >
              Dashboard
            </Button>
          </router-link>

          <router-link v-if="showPlayground" to="/playground" custom v-slot="{ navigate }">
            <Button
              :variant="isActiveRoute('/playground') ? 'primary' : 'muted'"
              @click="navigate"
            >
              Playground
            </Button>
          </router-link>
        </div>
      </div>

      <div v-if="showAuth" class="navbar-right">
        <Button
          ref="loginButton"
          :variant="showLoginDrawer ? 'primary' : 'muted'"
          @click="showLoginDrawer = !showLoginDrawer"
        >
          {{ authStore.isLoggedIn ? authStore.currentUser?.zid : 'Login' }}
        </Button>
      </div>
    </div>

    <Drawer
      :isOpen="showProblemsDrawer"
      title="Problems"
      width="lg"
      :triggerRef="problemsButton?.$el"
      @close="showProblemsDrawer = false"
    >
      <div class="problems-list">
        <Accordion
          v-for="week in problemStore.allWeeks"
          :key="week"
          :header="`Week ${week}`"
          :open="isWeekOpen(week)"
          @toggle="toggleWeek(week)"
        >
          <button
            v-for="problem in problemStore.getProblemsByWeek(week)"
            :key="problem.id"
            class="problem-button"
            @click="goToProblem(problem)"
          >
            <div v-html="renderProblemEquation(problem)"></div>
          </button>
        </Accordion>
      </div>
    </Drawer>

    <Drawer
      :isOpen="showLoginDrawer"
      :title="authStore.isLoggedIn ? 'User Menu' : 'Login'"
      width="md"
      :triggerRef="loginButton?.$el"
      @close="showLoginDrawer = false"
    >
      <form v-if="!authStore.isLoggedIn" @submit.prevent="handleLogin" class="form">
        <div class="form-group">
          <label for="zid">Student ID (zID)</label>
          <Input
            id="zid"
            v-model="loginForm.zid"
            placeholder="z5555555"
            :disabled="authStore.isLoading"
          />
        </div>

        <div class="form-group">
          <label for="password">Password</label>
          <Input
            id="password"
            v-model="loginForm.password"
            type="password"
            placeholder="Enter password"
            :disabled="authStore.isLoading"
          />
        </div>

        <div v-if="loginError" class="error-message">
          {{ loginError }}
        </div>

        <div class="form-actions">
          <Button
            variant="primary"
            :disabled="authStore.isLoading || !loginForm.zid || !loginForm.password"
            @click="handleLogin"
          >
            {{ authStore.isLoading ? 'Logging in...' : 'Login' }}
          </Button>
          <Button
            variant="muted"
            type="button"
            @click="handleForgotPassword"
          >
            Forgot Password?
          </Button>
        </div>
      </form>

      <div v-else class="user-menu">
        <div class="user-info">
          <p><strong>Logged in as:</strong> {{ authStore.currentUser?.zid }}</p>
        </div>

        <form @submit.prevent="handleChangePassword" class="form">
          <div class="form-group">
            <label for="new-password">New Password (min 6 characters)</label>
            <Input
              id="new-password"
              v-model="changePasswordForm.newPassword"
              type="password"
              placeholder="Enter new password"
              :disabled="isChangingPassword"
            />
          </div>

          <div class="form-group">
            <label for="confirm-password">Confirm Password</label>
            <Input
              id="confirm-password"
              v-model="changePasswordForm.confirmPassword"
              type="password"
              placeholder="Confirm new password"
              :disabled="isChangingPassword"
            />
          </div>

          <div v-if="changePasswordError" class="error-message">
            {{ changePasswordError }}
          </div>

          <div v-if="changePasswordSuccess" class="success-message">
            {{ changePasswordSuccess }}
          </div>

          <div class="form-actions">
            <Button
              variant="primary"
              type="submit"
              :disabled="isChangingPassword || !changePasswordForm.newPassword || !changePasswordForm.confirmPassword"
            >
              {{ isChangingPassword ? 'Changing...' : 'Change Password' }}
            </Button>
            <Button
              variant="muted"
              @click="handleLogout"
            >
              Logout
            </Button>
          </div>
        </form>
      </div>
    </Drawer>
  </nav>
</template>

<script setup>
/**
 * @fileoverview Application navigation bar with authentication and problem browsing
 *
 * @component Navbar
 * @description
 * The main navigation component providing:
 * - Route navigation (Dashboard, Playground)
 * - Problems drawer with week-based organization and accordion navigation
 * - Authentication UI with login, logout, and password management
 * - LaTeX-rendered problem previews
 * - Responsive layout with mobile optimizations
 * - Config-driven visibility controls
 *
 * Features two main drawers:
 * 1. Problems Drawer: Browse and navigate to proof problems organized by week
 * 2. Auth Drawer: Login form, user menu, change password, and password recovery
 *
 * @example
 * Usage in App.vue:
 * ```vue
 * <template>
 *   <Navbar />
 *   <router-view />
 * </template>
 * ```
 */

import { ref, computed, reactive, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useConfigStore } from '@/stores/config';
import { useAuthStore } from '@/stores/auth';
import { useProblemStore } from '@/stores/problem';
import { renderEquation } from '@/utils/latex';
import { changePassword, requestPassword } from '@/utils/api';
import { useAlert } from '@/composables/useAlert';
import Button from '@/components/Button.vue';
import Drawer from '@/components/Drawer.vue';
import Input from '@/components/Input.vue';
import Accordion from '@/components/Accordion.vue';
import { isEmbedded } from '@/demo';

const route = useRoute();
const router = useRouter();
const configStore = useConfigStore();
const authStore = useAuthStore();
const problemStore = useProblemStore();
const { showAlert, showPrompt } = useAlert();

/**
 * Embedded in another page (the demo): no dashboard and no logging in,
 * which needs the back end.
 * @type {Boolean}
 */
const embedded = isEmbedded();

/**
 * Computed property for navbar visibility
 * @returns {Boolean} True if navbar should be displayed
 */
const showNavbar = computed(() => configStore.get('ui.navbar') !== false);

/**
 * Computed property for playground button visibility
 * @returns {Boolean} True if playground link should be shown
 */
const showPlayground = computed(() => configStore.get('ui.playground') !== false);

/**
 * Computed property for authentication UI visibility
 * @returns {Boolean} True if auth controls should be shown
 */
const showAuth = computed(() => !embedded && configStore.get('ui.authentication') !== false);

/**
 * Reference to the problems button element for drawer positioning
 * @type {import('vue').Ref<HTMLElement|null>}
 */
const problemsButton = ref(null);

/**
 * Controls visibility of the problems drawer
 * @type {import('vue').Ref<Boolean>}
 */
const showProblemsDrawer = ref(false);

/**
 * Set of week numbers that are currently expanded in the problems drawer
 * @type {import('vue').Ref<Set<Number>>}
 */
const openWeeks = ref(new Set());

/**
 * Reference to the login button element for drawer positioning
 * @type {import('vue').Ref<HTMLElement|null>}
 */
const loginButton = ref(null);

/**
 * Controls visibility of the login/user drawer
 * @type {import('vue').Ref<Boolean>}
 */
const showLoginDrawer = ref(false);

/**
 * Reactive form state for login credentials
 * @type {{zid: String, password: String}}
 */
const loginForm = reactive({
  zid: '',
  password: ''
});

/**
 * Error message for login failures
 * @type {import('vue').Ref<String>}
 */
const loginError = ref('');

/**
 * Reactive form state for password change
 * @type {{newPassword: String, confirmPassword: String}}
 */
const changePasswordForm = reactive({
  newPassword: '',
  confirmPassword: ''
});

/**
 * Error message for password change failures
 * @type {import('vue').Ref<String>}
 */
const changePasswordError = ref('');

/**
 * Success message for password change completion
 * @type {import('vue').Ref<String>}
 */
const changePasswordSuccess = ref('');

/**
 * Loading state for password change operation
 * @type {import('vue').Ref<Boolean>}
 */
const isChangingPassword = ref(false);

/**
 * Watches problems drawer and automatically opens first week when opened
 */
watch(showProblemsDrawer, (isOpen) => {
  if (isOpen && problemStore.allWeeks.length > 0) {
    openWeeks.value = new Set([problemStore.allWeeks[0]]);
  }
});

/**
 * Watches login drawer and resets change password form when closed
 */
watch(showLoginDrawer, (isOpen) => {
  if (!isOpen) {
    changePasswordForm.newPassword = '';
    changePasswordForm.confirmPassword = '';
    changePasswordError.value = '';
    changePasswordSuccess.value = '';
  }
});

/**
 * Checks if a given route path is currently active
 * Handles exact match for home route and prefix match for others
 * @param {String} path - The route path to check
 * @returns {Boolean} True if the route is currently active
 */
function isActiveRoute(path) {
  if (path === '/') {
    return route.path === '/';
  }
  return route.path.startsWith(path);
}

/**
 * Handles user login form submission
 * Validates inputs, calls auth store login, handles success/error states
 * @async
 */
async function handleLogin() {
  loginError.value = '';

  if (!loginForm.zid || !loginForm.password) {
    loginError.value = 'Please enter both zID and password';
    return;
  }

  const result = await authStore.login(loginForm.zid, loginForm.password);

  if (result.success) {
    loginForm.zid = '';
    loginForm.password = '';
    showLoginDrawer.value = false;
    loginError.value = '';
  } else {
    loginError.value = result.error || 'Login failed';
  }
}

/**
 * Handles user logout
 * Calls auth store logout and closes the drawer
 * @async
 */
async function handleLogout() {
  await authStore.logout();
  showLoginDrawer.value = false;
}

/**
 * Handles password change form submission
 * Validates inputs (minimum length, matching passwords), calls API, displays results
 * Success message auto-clears after 2 seconds
 * @async
 */
async function handleChangePassword() {
  changePasswordError.value = '';
  changePasswordSuccess.value = '';

  if (!changePasswordForm.newPassword || !changePasswordForm.confirmPassword) {
    changePasswordError.value = 'Please fill in all fields';
    return;
  }

  if (changePasswordForm.newPassword.length < 6) {
    changePasswordError.value = 'Password must be at least 6 characters';
    return;
  }

  if (changePasswordForm.newPassword !== changePasswordForm.confirmPassword) {
    changePasswordError.value = 'Passwords do not match';
    return;
  }

  isChangingPassword.value = true;

  try {
    const result = await changePassword(changePasswordForm.newPassword);

    if (result && result.success) {
      changePasswordSuccess.value = 'Password changed successfully!';
      changePasswordForm.newPassword = '';
      changePasswordForm.confirmPassword = '';

      setTimeout(() => {
        changePasswordSuccess.value = '';
      }, 2000);
    } else {
      changePasswordError.value = result?.error || 'Failed to change password';
    }
  } catch (error) {
    changePasswordError.value = error.message || 'Failed to change password';
  } finally {
    isChangingPassword.value = false;
  }
}

/**
 * Handles forgot password flow
 * Prompts user for zID, sends password recovery email via API, displays result
 * @async
 */
async function handleForgotPassword() {
  const zid = await showPrompt(
    'Enter your zID to receive your master password via email',
    'z5555555',
    {
      title: 'Forgot Password?',
      confirmText: 'Send Email'
    }
  );

  if (!zid) return;

  try {
    const result = await requestPassword(zid.trim().toLowerCase());

    if (result && result.success) {
      await showAlert(
        result.message,
        {
          title: 'Email Sent',
          variant: 'success'
        }
      );
    } else {
      await showAlert(
        result?.error || 'Failed to send password recovery email',
        {
          title: 'Error',
          variant: 'error'
        }
      );
    }
  } catch (error) {
    await showAlert(
      error.message || 'Failed to send password recovery email',
      {
        title: 'Error',
        variant: 'error'
      }
    );
  }
}

/**
 * Renders a problem equation with LaTeX formatting
 * Finds theory configuration and uses appropriate equivalence symbol
 * @param {Object} problem - Problem object with LHS, RHS, theory, and equiv properties
 * @returns {String} HTML string of rendered equation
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
 * Generates a formatted problem ID from week and number
 * @param {Object} problem - Problem object with week and number properties
 * @returns {String} Formatted problem ID (e.g., "1.01")
 */
function getProblemId(problem) {
  return `${problem.week}.${String(problem.number).padStart(2, '0')}`;
}

/**
 * Navigates to a specific problem page and closes the problems drawer
 * @param {Object} problem - Problem object to navigate to
 */
function goToProblem(problem) {
  showProblemsDrawer.value = false;
  const problemId = getProblemId(problem);
  router.push(`/problem/${problemId}`);
}

/**
 * Toggles the open/closed state of a week accordion
 * @param {Number} week - Week number to toggle
 */
function toggleWeek(week) {
  const newSet = new Set(openWeeks.value);
  if (newSet.has(week)) {
    newSet.delete(week);
  } else {
    newSet.add(week);
  }
  openWeeks.value = newSet;
}

/**
 * Checks if a week accordion is currently open
 * @param {Number} week - Week number to check
 * @returns {Boolean} True if the week is open
 */
function isWeekOpen(week) {
  return openWeeks.value.has(week);
}
</script>

<style scoped lang="scss">
@use '@/breakpoints' as *;

.navbar {
  width: 100%;
  border-bottom: var(--border-width) solid var(--border-muted);
  background: var(--color-background);
}

.navbar-content {
  padding: var(--padding-md) var(--padding-md);
  margin: 0 auto;
}

.problems-list {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-md);
}

.problem-button {
  width: 100%;
  padding: var(--padding-sm) var(--padding-md);
  background: var(--color-background);
  border: none;
  border-bottom: var(--border-width) solid var(--border-muted);
  cursor: pointer;
  text-align: left;
  transition: background 0.2s;
}

.problem-button:last-child {
  border-bottom: none;
}

.problem-button:hover {
  background: var(--color-primary-light);
}

.problem-button:active {
  background: var(--color-primary-light);
}

.error-message {
  font-size: var(--font-size-sm);
  color: var(--color-error);
  padding: var(--padding-xs) var(--padding-sm);
  border: var(--border-width) solid var(--border-error);
  border-radius: var(--border-radius);
  background: var(--color-background);
}

.form-actions {
  display: flex;
  gap: var(--spacing-sm);
}

.user-menu {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-md);
}

.user-info {
  padding: var(--padding-sm);
  border: var(--border-width) solid var(--border-muted);
  border-radius: var(--border-radius);
}

.user-info p {
  margin: 0;
}

.success-message {
  font-size: var(--font-size-sm);
  color: var(--color-success);
  padding: var(--padding-xs) var(--padding-sm);
  border: var(--border-width) solid var(--color-success);
  border-radius: var(--border-radius);
  background: var(--color-background);
}

.navbar-content {
  @include md {
    padding: var(--padding-sm) var(--padding-md);
  }
}
</style>
