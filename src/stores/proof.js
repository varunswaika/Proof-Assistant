/**
 * @fileoverview Proof Store
 *
 * Unified proof management system handling both regular problem proofs and
 * custom user-created proofs. Implements a hybrid local/remote storage strategy
 * with offline-first capabilities, automatic synchronization, and conflict
 * resolution based on timestamps. Supports auto-save with debouncing, custom
 * law dependencies, and comprehensive CRUD operations for both proof types.
 *
 * Key features:
 * - Offline-first: All operations work without backend connectivity
 * - Auto-sync: Automatically syncs with backend when authenticated and online
 * - Custom laws: Completed custom proofs can be used as laws in other proofs
 * - Dependency tracking: Manages relationships between custom proofs
 * - Conflict resolution: Uses timestamp-based merging for concurrent edits
 *
 * @module stores/proof
 */

import { defineStore } from 'pinia';
import { getItem, setItem, removeItem, removeItems } from '@/utils/storage';
import { get, post, del } from '@/utils/api';
import { useAuthStore } from '@/stores/auth';
import { useSyncStore } from '@/stores/sync';

const PROOFS_KEY = 'proofs';
const COMPLETED_KEY = 'proofs_completed';
const CUSTOM_PROOFS_KEY = 'custom_proofs';

const AUTO_SAVE_DELAY = 2000;

/**
 * @typedef {Object} ProofStep
 * @property {string} expression - The expression at this step
 * @property {Object} [rule] - Rule applied to reach this step
 * @property {string} [rule.name] - Rule name or custom law ID
 * @property {boolean} [rule.isCustom] - Whether this is a custom law
 */

/**
 * @typedef {Object} Proof
 * @property {string} problem_id - Problem identifier
 * @property {Array<ProofStep>} steps - Array of proof steps
 * @property {boolean} completed - Whether proof is complete
 * @property {string} updated_at - ISO timestamp of last update
 * @property {boolean} [needsSync] - Flag indicating proof needs backend sync
 */

/**
 * @typedef {Object} CustomProof
 * @property {string} id - Unique identifier in format "theory:name"
 * @property {string} name - User-defined proof name
 * @property {string} LHS - Left-hand side expression
 * @property {string} RHS - Right-hand side expression
 * @property {string} theory - Theory this proof belongs to
 * @property {Array<ProofStep>} steps - Array of proof steps
 * @property {boolean} completed - Whether proof is complete
 * @property {Array<string>} selectedLawIds - IDs of custom laws used in this proof
 * @property {string} updated_at - ISO timestamp of last update
 * @property {boolean} [needsSync] - Flag indicating proof needs backend sync
 */

/**
 * @typedef {Object} ProofState
 * @property {Object<string, Proof>} proofs - Regular proofs by problem ID
 * @property {Array<string>} completedProofs - Array of completed problem IDs
 * @property {Object<string, CustomProof>} customProofs - Custom proofs by ID
 * @property {string|null} currentProofId - Currently active proof ID
 * @property {string|null} currentCustomProofId - Currently active custom proof ID
 * @property {boolean} isLoading - Loading state for async operations
 * @property {boolean} isSaving - Saving state for async operations
 * @property {string|null} error - Last error message
 * @property {number|null} saveTimer - Auto-save timer handle for regular proofs
 * @property {number|null} customSaveTimer - Auto-save timer handle for custom proofs
 */

/**
 * Creates and exports the proof store
 *
 * @returns {Object} Pinia store instance for proof management
 */
export const useProofStore = defineStore('proof', {
  state: () => ({
    /** @type {Object<string, Proof>} Regular proofs indexed by problem ID */
    proofs: {},

    /** @type {Array<string>} Array of completed problem IDs */
    completedProofs: [],

    /** @type {Object<string, CustomProof>} Custom proofs indexed by theory:name ID */
    customProofs: {},

    /** @type {string|null} Currently active proof problem ID */
    currentProofId: null,

    /** @type {string|null} Currently active custom proof ID */
    currentCustomProofId: null,

    /** @type {boolean} Loading state for fetch operations */
    isLoading: false,

    /** @type {boolean} Saving state for save operations */
    isSaving: false,

    /** @type {string|null} Last error message from operations */
    error: null,

    /** @type {number|null} Timer handle for debounced auto-save of regular proofs */
    saveTimer: null,

    /** @type {number|null} Timer handle for debounced auto-save of custom proofs */
    customSaveTimer: null
  }),

  getters: {
    /**
     * Retrieves a regular proof by problem ID
     *
     * @param {ProofState} state - Current store state
     * @returns {Function} Getter function that accepts problem ID
     *
     * @example
     * const proof = proofStore.getProof('1.1');
     */
    getProof: (state) => (problemId) => {
      return state.proofs[problemId] || null;
    },

    /**
     * Checks if a problem proof is marked as completed
     *
     * @param {ProofState} state - Current store state
     * @returns {Function} Getter function that accepts problem ID
     */
    isProofCompleted: (state) => (problemId) => {
      return state.completedProofs.includes(problemId);
    },

    /**
     * Returns all regular proofs as an array
     *
     * @param {ProofState} state - Current store state
     * @returns {Array<Proof>} Array of all regular proofs
     */
    allProofs: (state) => {
      return Object.values(state.proofs);
    },

    /**
     * Returns total count of regular proofs
     *
     * @param {ProofState} state - Current store state
     * @returns {number} Number of regular proofs
     */
    proofCount: (state) => {
      return Object.keys(state.proofs).length;
    },

    /**
     * Returns count of completed regular proofs
     *
     * @param {ProofState} state - Current store state
     * @returns {number} Number of completed proofs
     */
    completedCount: (state) => {
      return state.completedProofs.length;
    },

    /**
     * Retrieves a custom proof by ID
     *
     * @param {ProofState} state - Current store state
     * @returns {Function} Getter function that accepts custom proof ID
     *
     * @example
     * const customProof = proofStore.getCustomProof('boolean:my-theorem');
     */
    getCustomProof: (state) => (id) => {
      return state.customProofs[id] || null;
    },

    /**
     * Retrieves a custom proof by theory and name
     *
     * @param {ProofState} state - Current store state
     * @returns {Function} Getter function that accepts theory and name
     */
    getCustomProofByName: (state) => (theory, name) => {
      return Object.values(state.customProofs).find(p => p.theory === theory && p.name === name) || null;
    },

    /**
     * Retrieves all custom proofs for a specific theory
     *
     * @param {ProofState} state - Current store state
     * @returns {Function} Getter function that accepts theory ID
     */
    customProofsByTheory: (state) => (theory) => {
      return Object.values(state.customProofs).filter(
        proof => proof.theory === theory
      );
    },

    /**
     * Returns all custom proofs as an array
     *
     * @param {ProofState} state - Current store state
     * @returns {Array<CustomProof>} Array of all custom proofs
     */
    allCustomProofs: (state) => {
      return Object.values(state.customProofs);
    },

    /**
     * Returns total count of custom proofs
     *
     * @param {ProofState} state - Current store state
     * @returns {number} Number of custom proofs
     */
    customProofCount: (state) => {
      return Object.keys(state.customProofs).length;
    },

    /**
     * Returns completed custom proofs usable as laws, optionally filtered by theory
     *
     * @param {ProofState} state - Current store state
     * @returns {Function} Getter function that accepts optional theory ID
     */
    customLaws: (state) => (theory = null) => {
      return Object.values(state.customProofs).filter(
        proof => proof.completed && (!theory || proof.theory === theory)
      );
    },

    /**
     * Returns all completed custom proofs (custom laws)
     *
     * @param {ProofState} state - Current store state
     * @returns {Array<CustomProof>} Array of all custom laws
     */
    allCustomLaws: (state) => {
      return Object.values(state.customProofs).filter(proof => proof.completed);
    },

    /**
     * Finds all proofs that depend on a specific custom law
     *
     * @param {ProofState} state - Current store state
     * @returns {Function} Getter function that accepts theory and name
     */
    getDependentProofs: (state) => (theory, name) => {
      const lawId = `${theory}:${name}`;
      return Object.values(state.customProofs).filter(proof => {
        const selectedLawIds = proof.selectedLawIds || [];

        if (selectedLawIds.includes(lawId)) {
          return true;
        }

        return proof.steps?.some(step =>
          step.rule?.name === lawId && step.rule?.isCustom
        );
      });
    }
  },

  actions: {
    /**
     * Initializes the proof store by loading data from localStorage.
     * Called on application startup.
     *
     * @returns {void}
     */
    initialize() {
      this.proofs = getItem(PROOFS_KEY, {});
      this.completedProofs = getItem(COMPLETED_KEY, []);
      this.customProofs = getItem(CUSTOM_PROOFS_KEY, {});

      console.log('[Proof] Initialized with', this.proofCount, 'proofs and', this.customProofCount, 'custom proofs');
    },

    /**
     * Loads a regular proof by problem ID.
     * Attempts to load from local storage first, then from server if authenticated.
     * Merges server data with local data using timestamp-based conflict resolution.
     *
     * @async
     * @param {string|number} problemId - Problem identifier
     * @returns {Promise<Proof|null>} The loaded proof or null if not found
     */
    async loadProof(problemId) {
      this.isLoading = true;
      this.error = null;

      try {
        let localProof = this.proofs[problemId] || null;

        const authStore = useAuthStore();

        if (!authStore.isAuthenticated) {
          console.log('[Proof] Loaded proof from local storage (not authenticated)');
          this.isLoading = false;
          return localProof;
        }

        try {
          const result = await get(`/api/proof/${problemId}`);
          const serverProof = result.proof || null;

          if (serverProof) {
            const merged = this._mergeProof(localProof, serverProof);
            this.proofs[problemId] = merged;
            this._saveProofsToLocal();
            console.log('[Proof] Loaded proof from server and cached locally');
            return merged;
          }

          return localProof;

        } catch (error) {
          console.warn('[Proof] Failed to load from server, using local:', error);
          return localProof;
        }

      } finally {
        this.isLoading = false;
      }
    },

    /**
     * Saves a regular proof with offline-first strategy.
     * Always saves to local storage immediately, then syncs to server if authenticated.
     * If offline or sync fails, marks proof for later synchronization.
     *
     * @async
     * @param {string|number} problemId - Problem identifier
     * @param {Array<ProofStep>} steps - Array of proof steps
     * @param {boolean} [completed=false] - Whether proof is complete
     * @returns {Promise<Object>} Result object with success status and optional offline flag
     *
     * @example
     * await proofStore.saveProof('1.1', [
     *   { expression: 'p ∨ q' },
     *   { expression: 'q ∨ p', rule: { name: 'Commutativity' } }
     * ], true);
     */
    async saveProof(problemId, steps, completed = false) {
      this.isSaving = true;
      this.error = null;

      const payload = {
        problem_id: problemId,
        steps: steps,
        completed: completed
      };

      try {
        const authStore = useAuthStore();
        const syncStore = useSyncStore();

        this.proofs[problemId] = {
          problem_id: problemId,
          steps: steps,
          completed: completed,
          updated_at: new Date().toISOString(),
          needsSync: !authStore.isAuthenticated
        };

        if (completed && !this.completedProofs.includes(problemId)) {
          this.completedProofs.push(problemId);
          setItem(COMPLETED_KEY, this.completedProofs);
        } else if (!completed && this.completedProofs.includes(problemId)) {
          this.completedProofs = this.completedProofs.filter(id => id !== problemId);
          setItem(COMPLETED_KEY, this.completedProofs);
        }

        this._saveProofsToLocal();

        if (!authStore.isAuthenticated) {
          console.log('[Proof] Saved proof locally (not authenticated, will sync on login)');
          return { success: true, offline: true };
        }

        try {
          const result = await post('/api/proof', payload);

          if (result) {
            this.proofs[problemId].needsSync = false;
            this._saveProofsToLocal();
            console.log('[Proof] Saved proof to server');

            syncStore.processQueue();

            return result;
          } else {
            this.proofs[problemId].needsSync = true;
            this._saveProofsToLocal();
            console.warn('[Proof] Backend unavailable, marked for sync');
            return { success: true, offline: true };
          }
        } catch (error) {
          this.proofs[problemId].needsSync = true;
          this._saveProofsToLocal();
          console.warn('[Proof] Failed to save to server, marked for sync:', error);
          return { success: true, offline: true, error: error.message };
        }

      } finally {
        this.isSaving = false;
      }
    },

    /**
     * Retrieves all proofs for the current user.
     * Fetches from server if authenticated and merges with local data.
     *
     * @async
     * @returns {Promise<Object>} Object with completed array and all_proofs array
     */
    async getAllProofs() {
      this.isLoading = true;
      this.error = null;

      try {
        const authStore = useAuthStore();

        if (!authStore.isAuthenticated) {
          console.log('[Proof] Loaded all proofs from local storage');
          return {
            completed: this.completedProofs,
            all_proofs: this.allProofs
          };
        }

        try {
          const result = await get('/api/proofs');

          if (result.all_proofs) {
            this._mergeProofsFromServer(result.all_proofs);
          }
          if (result.completed) {
            this._mergeCompletedFromServer(result.completed);
          }

          console.log('[Proof] Loaded all proofs from server and merged with local');

          return {
            completed: this.completedProofs,
            all_proofs: this.allProofs
          };
        } catch (error) {
          console.warn('[Proof] Failed to get all proofs from server, using local:', error);
          this.error = error.message;
          return {
            completed: this.completedProofs,
            all_proofs: this.allProofs
          };
        }

      } finally {
        this.isLoading = false;
      }
    },

    /**
     * Schedules auto-save for a regular proof with debouncing.
     * Cancels any pending auto-save and schedules a new one after AUTO_SAVE_DELAY.
     *
     * @param {string|number} problemId - Problem identifier
     * @param {Array<ProofStep>} steps - Array of proof steps
     * @param {boolean} [completed=false] - Whether proof is complete
     * @returns {void}
     */
    scheduleAutoSave(problemId, steps, completed = false) {
      if (this.saveTimer) {
        clearTimeout(this.saveTimer);
      }

      this.saveTimer = setTimeout(async () => {
        try {
          await this.saveProof(problemId, steps, completed);
          console.log('[Proof] Auto-saved proof');
        } catch (error) {
          console.warn('[Proof] Auto-save failed:', error);
        }
      }, AUTO_SAVE_DELAY);
    },

    /**
     * Immediately saves a proof, canceling any pending auto-save.
     *
     * @async
     * @param {string|number} problemId - Problem identifier
     * @param {Array<ProofStep>} steps - Array of proof steps
     * @param {boolean} [completed=false] - Whether proof is complete
     * @returns {Promise<boolean>} True if save succeeded
     */
    async immediateSave(problemId, steps, completed = false) {
      if (this.saveTimer) {
        clearTimeout(this.saveTimer);
        this.saveTimer = null;
      }

      try {
        await this.saveProof(problemId, steps, completed);
        console.log('[Proof] Immediately saved proof');
        return true;
      } catch (error) {
        console.error('[Proof] Immediate save failed:', error);
        return false;
      }
    },

    /**
     * Saves a custom proof with offline-first strategy.
     * Custom proofs are user-created theorems that can be used as laws in other proofs.
     * Uses theory:name format as local ID for uniqueness.
     *
     * @async
     * @param {string} name - Proof name (must be unique within theory)
     * @param {string} lhs - Left-hand side expression
     * @param {string} rhs - Right-hand side expression
     * @param {string} theory - Theory this proof belongs to
     * @param {Array<ProofStep>} [steps=[]] - Array of proof steps
     * @param {boolean} [completed=false] - Whether proof is complete
     * @param {Array<string>} [selectedLawIds=[]] - IDs of custom laws used in this proof
     * @returns {Promise<Object>} Result object with success status and proof data
     *
     * @example
     * await proofStore.saveCustomProof(
     *   'De Morgan 1',
     *   '¬(p ∧ q)',
     *   '¬p ∨ ¬q',
     *   'boolean',
     *   [{ expression: '¬(p ∧ q)' }, ...],
     *   true,
     *   ['boolean:distributivity']
     * );
     */
    async saveCustomProof(name, lhs, rhs, theory, steps = [], completed = false, selectedLawIds = []) {
      this.isSaving = true;
      this.error = null;

      const payload = {
        name: name,
        LHS: lhs,
        RHS: rhs,
        theory: theory,
        steps: steps,
        completed: completed,
        selectedLawIds: selectedLawIds
      };

      try {
        const localId = `${theory}:${name}`;
        const authStore = useAuthStore();
        const syncStore = useSyncStore();

        this.customProofs[localId] = {
          id: localId,
          name: name,
          LHS: lhs,
          RHS: rhs,
          theory: theory,
          steps: steps,
          completed: completed,
          selectedLawIds: selectedLawIds,
          updated_at: new Date().toISOString(),
          needsSync: !authStore.isAuthenticated
        };

        this._saveCustomProofsToLocal();

        if (!authStore.isAuthenticated) {
          console.log('[Proof] Saved custom proof locally (not authenticated, will sync on login)');
          return { success: true, offline: true, proof: this.customProofs[localId] };
        }

        try {
          const result = await post('/api/custom-proof', payload);

          if (result) {
            this.customProofs[localId].needsSync = false;
            this._saveCustomProofsToLocal();

            if (result.proof) {
              this.customProofs[localId] = {
                ...this.customProofs[localId],
                ...result.proof,
                id: localId
              };
              this._saveCustomProofsToLocal();
            }

            console.log('[Proof] Saved custom proof to server');

            syncStore.processQueue();

            return { success: true, proof: this.customProofs[localId] };
          } else {
            this.customProofs[localId].needsSync = true;
            this._saveCustomProofsToLocal();
            console.warn('[Proof] Backend unavailable, marked custom proof for sync');
            return { success: true, offline: true, proof: this.customProofs[localId] };
          }
        } catch (error) {
          this.customProofs[localId].needsSync = true;
          this._saveCustomProofsToLocal();
          console.warn('[Proof] Failed to save custom proof to server, marked for sync:', error);
          return { success: true, offline: true, error: error.message, proof: this.customProofs[localId] };
        }

      } finally {
        this.isSaving = false;
      }
    },

    /**
     * Loads a custom proof by ID (theory:name format).
     * Attempts to load from local storage first, then from server if authenticated.
     *
     * @async
     * @param {string} id - Custom proof ID in format "theory:name"
     * @returns {Promise<CustomProof|null>} The loaded custom proof or null
     */
    async loadCustomProof(id) {
      this.isLoading = true;
      this.error = null;

      try {
        let localProof = this.customProofs[id] || null;

        const authStore = useAuthStore();

        if (!authStore.isAuthenticated) {
          console.log('[Proof] Loaded custom proof from local storage (not authenticated)');
          this.isLoading = false;
          return localProof;
        }

        if (!id || !id.includes(':')) {
          console.warn('[Proof] Invalid custom proof ID format:', id);
          return localProof;
        }

        const [theory, ...nameParts] = id.split(':');
        const name = nameParts.join(':');

        try {
          const result = await get(`/api/custom-proof/${theory}/${encodeURIComponent(name)}`);
          const serverProof = result.proof || null;

          if (serverProof) {
            const merged = this._mergeProof(localProof, serverProof);
            this.customProofs[id] = merged;
            this._saveCustomProofsToLocal();
            console.log('[Proof] Loaded custom proof from server and cached locally');
            return merged;
          }

          return localProof;

        } catch (error) {
          console.warn('[Proof] Failed to load custom proof from server, using local:', error);
          return localProof;
        }

      } finally {
        this.isLoading = false;
      }
    },

    /**
     * Retrieves all custom proofs for the current user.
     * Fetches from server if authenticated and merges with local data.
     *
     * @async
     * @returns {Promise<Object>} Object with custom_proofs array
     */
    async getAllCustomProofs() {
      this.isLoading = true;
      this.error = null;

      try {
        const authStore = useAuthStore();

        if (!authStore.isAuthenticated) {
          console.log('[Proof] Loaded all custom proofs from local storage');
          return {
            custom_proofs: this.allCustomProofs
          };
        }

        try {
          const result = await get('/api/custom-proofs');

          if (result.custom_proofs) {
            this._mergeCustomProofsFromServer(result.custom_proofs);
          }

          console.log('[Proof] Loaded all custom proofs from server and merged with local');

          return {
            custom_proofs: this.allCustomProofs
          };
        } catch (error) {
          console.warn('[Proof] Failed to get all custom proofs from server, using local:', error);
          this.error = error.message;
          return {
            custom_proofs: this.allCustomProofs
          };
        }

      } finally {
        this.isLoading = false;
      }
    },

    /**
     * Deletes a custom proof with dependency cleanup.
     * Removes the proof from selectedLawIds of dependent proofs and marks them
     * as incomplete if they use the deleted proof in their steps. Dispatches
     * custom-proof-deleted event for UI updates.
     *
     * @async
     * @param {string} theory - Theory ID
     * @param {string} name - Custom proof name
     * @returns {Promise<Object>} Object with success status and array of dependent proof names
     *
     * @example
     * const result = await proofStore.deleteCustomProof('boolean', 'my-theorem');
     * if (result.dependents.length > 0) {
     *   console.log('Warning: These proofs were using this law:', result.dependents);
     * }
     */
    async deleteCustomProof(theory, name) {
      this.error = null;

      console.log('[Proof] Deleting custom proof:', theory, name);

      const proof = Object.values(this.customProofs).find(p => p.theory === theory && p.name === name);
      if (!proof) {
        console.warn('[Proof] Custom proof not found:', theory, name);
        return { success: false, dependents: [] };
      }

      const id = proof.id;
      const lawId = `${theory}:${name}`;
      const dependentNames = [];

      console.log('[Proof] Looking for dependents of lawId:', lawId);
      console.log('[Proof] Total custom proofs:', Object.keys(this.customProofs).length);

      for (const [proofId, customProof] of Object.entries(this.customProofs)) {
        if (proofId === String(id)) continue;

        const selectedLawIds = customProof.selectedLawIds || [];

        console.log('[Proof] Checking proof:', customProof.name, {
          selectedLawIds: selectedLawIds,
          hasSteps: !!customProof.steps,
          stepCount: customProof.steps?.length || 0
        });

        let modified = false;

        if (selectedLawIds.includes(lawId)) {
          console.log('[Proof] Found in selectedLawIds of:', customProof.name);
          customProof.selectedLawIds = selectedLawIds.filter(
            lawIdItem => lawIdItem !== lawId
          );
          modified = true;
        }

        const hasStepsWithLaw = customProof.steps?.some(step => {
          const matches = step.rule?.name === lawId && step.rule?.isCustom;
          if (matches) {
            console.log('[Proof] Found in step of:', customProof.name, step.rule);
          }
          return matches;
        });

        if (hasStepsWithLaw) {
          console.log('[Proof] Marking as incomplete:', customProof.name);
          customProof.completed = false;
          modified = true;
          dependentNames.push(customProof.name);
        }

        if (modified) {
          this.customProofs[proofId] = customProof;
        }
      }

      console.log('[Proof] Dependent proofs found:', dependentNames);

      delete this.customProofs[id];
      this._saveCustomProofsToLocal();

      window.dispatchEvent(new CustomEvent('custom-proof-deleted', {
        detail: { id, name, theory }
      }));

      const authStore = useAuthStore();
      const syncStore = useSyncStore();

      if (!authStore.isAuthenticated) {
        console.log('[Proof] Deleted custom proof locally (not authenticated)');
        return { success: true, dependents: dependentNames };
      }

      try {
        const result = await del(`/api/custom-proof/${theory}/${encodeURIComponent(name)}`);
        console.log('[Proof] Deleted custom proof from server');

        syncStore.processQueue();

        return { success: result.success || true, dependents: dependentNames };
      } catch (error) {
        console.warn('[Proof] Failed to delete from server, queued for sync:', error);
        syncStore.addToQueue('DELETE_CUSTOM_PROOF', { theory, name, id });
        return { success: true, dependents: dependentNames };
      }
    },

    /**
     * Schedules auto-save for a custom proof with debouncing.
     *
     * @param {string} name - Proof name
     * @param {string} lhs - Left-hand side expression
     * @param {string} rhs - Right-hand side expression
     * @param {string} theory - Theory name
     * @param {Array<ProofStep>} steps - Array of proof steps
     * @param {boolean} [completed=false] - Whether proof is complete
     * @returns {void}
     */
    scheduleCustomAutoSave(name, lhs, rhs, theory, steps, completed = false) {
      if (this.customSaveTimer) {
        clearTimeout(this.customSaveTimer);
      }

      this.customSaveTimer = setTimeout(async () => {
        try {
          await this.saveCustomProof(name, lhs, rhs, theory, steps, completed);
          console.log('[Proof] Auto-saved custom proof');
        } catch (error) {
          console.warn('[Proof] Custom proof auto-save failed:', error);
        }
      }, AUTO_SAVE_DELAY);
    },

    /**
     * Immediately saves a custom proof, canceling any pending auto-save.
     *
     * @async
     * @param {string} name - Proof name
     * @param {string} lhs - Left-hand side expression
     * @param {string} rhs - Right-hand side expression
     * @param {string} theory - Theory name
     * @param {Array<ProofStep>} steps - Array of proof steps
     * @param {boolean} [completed=false] - Whether proof is complete
     * @returns {Promise<boolean>} True if save succeeded
     */
    async immediateCustomSave(name, lhs, rhs, theory, steps, completed = false) {
      if (this.customSaveTimer) {
        clearTimeout(this.customSaveTimer);
        this.customSaveTimer = null;
      }

      try {
        await this.saveCustomProof(name, lhs, rhs, theory, steps, completed);
        console.log('[Proof] Immediately saved custom proof');
        return true;
      } catch (error) {
        console.error('[Proof] Custom proof immediate save failed:', error);
        return false;
      }
    },

    /**
     * Retrieves custom laws (completed custom proofs) for a theory.
     * Merges server data with local data when authenticated.
     *
     * @async
     * @param {string|null} [theory=null] - Filter by theory ID, or null for all theories
     * @returns {Promise<Object>} Object with custom_laws array
     */
    async getCustomLawsForTheory(theory = null) {
      this.isLoading = true;
      this.error = null;

      try {
        const authStore = useAuthStore();

        const localLaws = this.customLaws(theory);

        if (!authStore.isAuthenticated) {
          console.log('[Proof] Returning local custom laws');
          return { custom_laws: localLaws };
        }

        try {
          const url = theory ? `/api/custom-laws?theory=${encodeURIComponent(theory)}` : '/api/custom-laws';
          const result = await get(url);

          const serverLaws = result.custom_laws || [];

          const lawsById = {};
          [...serverLaws, ...localLaws].forEach(law => {
            lawsById[law.id] = law;
          });

          console.log('[Proof] Returning merged custom laws (server + local)');
          return {
            custom_laws: Object.values(lawsById)
          };
        } catch (error) {
          console.warn('[Proof] Failed to get custom laws from server, using local:', error);
          return { custom_laws: localLaws };
        }

      } finally {
        this.isLoading = false;
      }
    },

    /**
     * Synchronizes all proof data from server.
     * Called after login or when coming online. First uploads local-only
     * custom proofs, then downloads all data from server.
     *
     * @async
     * @returns {Promise<void>}
     */
    async syncAll() {
      console.log('[Proof] Starting full sync...');

      try {
        await this._uploadLocalCustomProofs();

        await Promise.all([
          this.getAllProofs(),
          this.getAllCustomProofs()
        ]);

        console.log('[Proof] Full sync complete');
      } catch (error) {
        console.error('[Proof] Full sync failed:', error);
      }
    },

    /**
     * Uploads local-only custom proofs to server.
     *
     * @async
     * @returns {Promise<void>}
     * @private
     */
    async _uploadLocalCustomProofs() {
      const localProofs = Object.values(this.customProofs);

      if (localProofs.length === 0) {
        console.log('[Proof] No local custom proofs to upload');
        return;
      }

      console.log(`[Proof] Uploading ${localProofs.length} local custom proof(s) to server...`);

      for (const proof of localProofs) {
        try {
          const payload = {
            name: proof.name,
            LHS: proof.LHS,
            RHS: proof.RHS,
            theory: proof.theory,
            steps: proof.steps || [],
            completed: proof.completed || false,
            selectedLawIds: proof.selectedLawIds || []
          };

          await post('/api/custom-proof', payload);
          console.log(`[Proof] Uploaded: ${proof.theory}:${proof.name}`);
        } catch (error) {
          console.warn(`[Proof] Failed to upload ${proof.theory}:${proof.name}:`, error);
        }
      }

      console.log('[Proof] Local custom proofs upload complete');
    },

    /**
     * Clears all local proof data and timers.
     * Called on logout to remove all user data from the store.
     *
     * @returns {void}
     */
    clearAll() {
      this.proofs = {};
      this.completedProofs = [];
      this.customProofs = {};
      this.currentProofId = null;
      this.currentCustomProofId = null;
      this.error = null;

      if (this.saveTimer) clearTimeout(this.saveTimer);
      if (this.customSaveTimer) clearTimeout(this.customSaveTimer);

      removeItems([PROOFS_KEY, COMPLETED_KEY, CUSTOM_PROOFS_KEY]);

      console.log('[Proof] All data cleared');
    },

    /**
     * Synchronization handler for SAVE_PROOF operations.
     * Called by sync store to retry failed save operations.
     *
     * @async
     * @param {Object} data - Proof data payload
     * @returns {Promise<void>}
     * @private
     */
    async _syncSaveProof(data) {
      await post('/api/proof', data);
    },

    /**
     * Synchronization handler for SAVE_CUSTOM_PROOF operations.
     * Called by sync store to retry failed custom proof save operations.
     * Updates local storage with server ID if different.
     *
     * @async
     * @param {Object} data - Custom proof data payload
     * @returns {Promise<void>}
     * @private
     */
    async _syncSaveCustomProof(data) {
      const result = await post('/api/custom-proof', data);

      if (result.proof && result.proof.id) {
        const existingProof = Object.values(this.customProofs).find(p => p.name === data.name);
        if (existingProof && existingProof.id !== result.proof.id) {
          delete this.customProofs[existingProof.id];
          this.customProofs[result.proof.id] = result.proof;
          this._saveCustomProofsToLocal();
        }
      }
    },

    /**
     * Synchronization handler for DELETE_CUSTOM_PROOF operations.
     * Called by sync store to retry failed delete operations.
     *
     * @async
     * @param {Object} data - Delete operation data with theory and name
     * @returns {Promise<void>}
     * @throws {Error} If theory or name cannot be determined
     * @private
     */
    async _syncDeleteCustomProof(data) {
      const theory = data.theory;
      const name = data.name;

      if (!theory || !name) {
        if (data.id && data.id.includes(':')) {
          const [parsedTheory, ...nameParts] = data.id.split(':');
          await del(`/api/custom-proof/${parsedTheory}/${nameParts.join(':')}`);
        } else {
          throw new Error('Cannot delete custom proof: missing theory or name');
        }
      } else {
        await del(`/api/custom-proof/${theory}/${encodeURIComponent(name)}`);
      }
    },

    /**
     * Persists regular proofs to localStorage.
     *
     * @returns {void}
     * @private
     */
    _saveProofsToLocal() {
      setItem(PROOFS_KEY, this.proofs);
    },

    /**
     * Persists custom proofs to localStorage.
     *
     * @returns {void}
     * @private
     */
    _saveCustomProofsToLocal() {
      setItem(CUSTOM_PROOFS_KEY, this.customProofs);
    },

    /**
     * Synchronizes localStorage proofs to backend after login.
     * Uploads all proofs marked with needsSync flag.
     *
     * @async
     * @returns {Promise<void>}
     */
    async syncLocalStorageProofs() {
      const authStore = useAuthStore();

      if (!authStore.isAuthenticated) {
        console.log('[Proof] Cannot sync - not authenticated');
        return;
      }

      console.log('[Proof] Starting auto-sync of localStorage proofs...');

      let syncedCount = 0;
      let failedCount = 0;

      for (const [problemId, proof] of Object.entries(this.proofs)) {
        if (proof.needsSync) {
          try {
            const payload = {
              problem_id: proof.problem_id,
              steps: proof.steps,
              completed: proof.completed
            };

            const result = await post('/api/proof', payload);

            if (result) {
              this.proofs[problemId].needsSync = false;
              this._saveProofsToLocal();
              syncedCount++;
              console.log(`[Proof] Synced proof ${problemId}`);
            } else {
              failedCount++;
            }
          } catch (error) {
            console.warn(`[Proof] Failed to sync proof ${problemId}:`, error);
            failedCount++;
          }
        }
      }

      for (const [localId, proof] of Object.entries(this.customProofs)) {
        if (proof.needsSync) {
          try {
            const payload = {
              name: proof.name,
              LHS: proof.LHS,
              RHS: proof.RHS,
              theory: proof.theory,
              steps: proof.steps,
              completed: proof.completed,
              selectedLawIds: proof.selectedLawIds || []
            };

            const result = await post('/api/custom-proof', payload);

            if (result) {
              this.customProofs[localId].needsSync = false;
              this._saveCustomProofsToLocal();
              syncedCount++;
              console.log(`[Proof] Synced custom proof ${localId}`);
            } else {
              failedCount++;
            }
          } catch (error) {
            console.warn(`[Proof] Failed to sync custom proof ${localId}:`, error);
            failedCount++;
          }
        }
      }

      if (syncedCount > 0 || failedCount > 0) {
        console.log(`[Proof] Auto-sync completed: ${syncedCount} synced, ${failedCount} failed`);
      } else {
        console.log('[Proof] No proofs needed syncing');
      }
    },

    /**
     * Merges two proof objects using timestamp-based conflict resolution.
     * Prefers the proof with the newer updated_at timestamp.
     *
     * @param {Object|null} local - Local proof object
     * @param {Object|null} server - Server proof object
     * @returns {Object|null} Merged proof (the newer one)
     * @private
     */
    _mergeProof(local, server) {
      if (!local) return server;
      if (!server) return local;

      const localTime = new Date(local.updated_at || 0);
      const serverTime = new Date(server.updated_at || 0);

      return serverTime >= localTime ? server : local;
    },

    /**
     * Merges server proofs with local proofs.
     * For each server proof, merges with corresponding local proof if it exists.
     *
     * @param {Array<Proof>} serverProofs - Array of proofs from server
     * @returns {void}
     * @private
     */
    _mergeProofsFromServer(serverProofs) {
      serverProofs.forEach(serverProof => {
        const problemId = serverProof.problem_id;
        const localProof = this.proofs[problemId];
        this.proofs[problemId] = this._mergeProof(localProof, serverProof);
      });

      this._saveProofsToLocal();
    },

    /**
     * Merges server custom proofs with local custom proofs.
     *
     * @param {Array<CustomProof>} serverCustomProofs - Array of custom proofs from server
     * @returns {void}
     * @private
     */
    _mergeCustomProofsFromServer(serverCustomProofs) {
      serverCustomProofs.forEach(serverProof => {
        const id = serverProof.id;
        const localProof = this.customProofs[id];
        this.customProofs[id] = this._mergeProof(localProof, serverProof);
      });

      this._saveCustomProofsToLocal();
    },

    /**
     * Merges server completed proof list with local list.
     * Combines both arrays and removes duplicates.
     *
     * @param {Array<string>} serverCompleted - Array of completed problem IDs from server
     * @returns {void}
     * @private
     */
    _mergeCompletedFromServer(serverCompleted) {
      this.completedProofs = [...new Set([...this.completedProofs, ...serverCompleted])];
      setItem(COMPLETED_KEY, this.completedProofs);
    }
  }
});
