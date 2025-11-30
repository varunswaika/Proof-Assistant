/**
 * @fileoverview Authentication Store
 *
 * Manages user authentication state, login/logout flows, and session persistence.
 * Handles token-based authentication with automatic session restoration from localStorage.
 * Coordinates with proof and sync stores for data synchronization on login/logout.
 *
 * @module stores/auth
 */

import { defineStore } from 'pinia';
import { getItem, setItem, removeItem } from '@/utils/storage';
import { post } from '@/utils/api';
import { useProofStore } from './proof';
import { useSyncStore } from './sync';

const TOKEN_KEY = 'auth_token';
const USER_KEY = 'auth_user';

/**
 * Authentication Store
 *
 * @typedef {Object} AuthState
 * @property {Object|null} user - Current authenticated user object
 * @property {string|null} token - JWT authentication token
 * @property {boolean} isAuthenticated - Authentication status flag
 * @property {boolean} isLoading - Loading state for async operations
 * @property {string|null} error - Last authentication error message
 */

/**
 * Creates and exports the authentication store
 *
 * @returns {Object} Pinia store instance for authentication management
 */
export const useAuthStore = defineStore('auth', {
  state: () => ({
    /** @type {Object|null} Current authenticated user object containing zid */
    user: null,

    /** @type {string|null} JWT authentication token for API requests */
    token: null,

    /** @type {boolean} Flag indicating if user is currently authenticated */
    isAuthenticated: false,

    /** @type {boolean} Loading state for authentication operations */
    isLoading: false,

    /** @type {string|null} Last error message from authentication operations */
    error: null
  }),

  getters: {
    /**
     * Returns authentication status
     *
     * @param {AuthState} state - Current store state
     * @returns {boolean} True if user is authenticated
     */
    isLoggedIn: (state) => state.isAuthenticated,

    /**
     * Returns current user object
     *
     * @param {AuthState} state - Current store state
     * @returns {Object|null} Current user object or null if not authenticated
     */
    currentUser: (state) => state.user
  },

  actions: {
    /**
     * Initializes the authentication store by restoring session from localStorage.
     * Called on application startup to restore previous session if available.
     *
     * @returns {void}
     */
    initialize() {
      const token = getItem(TOKEN_KEY);
      const user = getItem(USER_KEY);

      if (token && user) {
        this.token = token;
        this.user = user;
        this.isAuthenticated = true;
        console.log('[Auth] Restored session for user:', user.zid);
      } else {
        console.log('[Auth] No existing session found');
      }
    },

    /**
     * Authenticates a user with credentials and initiates proof synchronization.
     * Stores authentication data in both state and localStorage.
     * On successful login, triggers automatic sync of localStorage proofs to backend.
     *
     * @async
     * @param {string} zid - User identifier (student ID)
     * @param {string} password - User password
     * @returns {Promise<{success: boolean, error?: string}>} Result object with success status
     * @throws {Error} Network or server errors are caught and returned in result object
     *
     * @example
     * const result = await authStore.login('z1234567', 'password123');
     * if (result.success) {
     *   console.log('Login successful');
     * } else {
     *   console.error('Login failed:', result.error);
     * }
     */
    async login(zid, password) {
      this.isLoading = true;
      this.error = null;

      try {
        const result = await post('/api/login', { zid, password });

        if (result.success && result.token) {
          this.token = result.token;
          this.user = { zid };
          this.isAuthenticated = true;

          setItem(TOKEN_KEY, result.token);
          setItem(USER_KEY, { zid });

          console.log('[Auth] Login successful for user:', zid);

          const proofStore = useProofStore();
          await proofStore.syncLocalStorageProofs();

          return { success: true };
        }

        this.error = result.error || 'Login failed';
        return { success: false, error: this.error };

      } catch (error) {
        this.error = error.message;
        console.error('[Auth] Login failed:', error);
        return { success: false, error: this.error };
      } finally {
        this.isLoading = false;
      }
    },

    /**
     * Logs out the current user and clears all application data.
     * Notifies server (best effort), clears authentication state, and purges
     * all data from proof and sync stores. Always succeeds even if server
     * notification fails.
     *
     * @async
     * @returns {Promise<void>}
     */
    async logout() {
      this.isLoading = true;

      try {
        if (this.token) {
          await post('/api/logout', {});
        }
      } catch (error) {
        console.warn('[Auth] Logout request failed:', error);
      } finally {
        this.clearAuth();

        const proofStore = useProofStore();
        const syncStore = useSyncStore();

        proofStore.clearAll();
        syncStore.clearQueue();

        console.log('[Auth] Logout complete, all data cleared');

        this.isLoading = false;
      }
    },

    /**
     * Clears authentication state and removes persisted session data.
     * Called internally during logout or by API utility on 401 errors.
     * This is a synchronous operation that immediately clears all auth state.
     *
     * @returns {void}
     */
    clearAuth() {
      this.token = null;
      this.user = null;
      this.isAuthenticated = false;
      this.error = null;

      removeItem(TOKEN_KEY);
      removeItem(USER_KEY);

      console.log('[Auth] Auth state cleared');
    },

  }
});
