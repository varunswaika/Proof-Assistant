/**
 * @fileoverview Synchronization Store
 *
 * Manages network status monitoring, offline operation queue, and background
 * synchronization. Implements a resilient sync system that queues operations
 * when offline and automatically retries when network is restored. Handles
 * deduplication of similar operations and periodic sync scheduling.
 *
 * @module stores/sync
 */

import { defineStore } from 'pinia';
import { getItem, setItem, removeItem } from '@/utils/storage';
import { useAuthStore } from './auth';
import { useProofStore } from './proof';

const STORAGE_KEY = 'sync_queue';
const SYNC_INTERVAL = 30000; // 30 seconds
const MAX_RETRIES = 3;
const OPERATION_DELAY = 100; // Small delay between operations

/**
 * @typedef {Object} SyncOperation
 * @property {string} id - Unique operation identifier
 * @property {string} type - Operation type (SAVE_PROOF, SAVE_CUSTOM_PROOF, DELETE_CUSTOM_PROOF)
 * @property {Object} data - Operation payload data
 * @property {string} timestamp - ISO timestamp when operation was queued
 * @property {number} retries - Number of retry attempts made
 */

/**
 * @typedef {Object} SyncState
 * @property {boolean} isOnline - Current network connectivity status
 * @property {boolean} isSyncing - Flag indicating if sync is currently in progress
 * @property {Array<SyncOperation>} queue - Array of pending sync operations
 * @property {string|null} lastSyncTime - ISO timestamp of last successful sync
 * @property {string|null} error - Last synchronization error message
 */

/**
 * Creates and exports the synchronization store
 *
 * @returns {Object} Pinia store instance for sync management
 */
export const useSyncStore = defineStore('sync', {
  state: () => ({
    /** @type {boolean} Network connectivity status from navigator.onLine */
    isOnline: navigator.onLine,

    /** @type {boolean} Flag indicating if synchronization is currently in progress */
    isSyncing: false,

    /** @type {Array<SyncOperation>} Queue of pending sync operations */
    queue: [],

    /** @type {string|null} ISO timestamp of last successful sync completion */
    lastSyncTime: null,

    /** @type {string|null} Last error message from sync operations */
    error: null
  }),

  getters: {
    /**
     * Returns whether there are pending operations in the queue
     *
     * @param {SyncState} state - Current store state
     * @returns {boolean} True if queue has operations
     */
    hasPendingOperations: (state) => state.queue.length > 0,

    /**
     * Returns the number of operations in the queue
     *
     * @param {SyncState} state - Current store state
     * @returns {number} Number of pending operations
     */
    queueSize: (state) => state.queue.length,

    /**
     * Returns current sync status as a string
     *
     * @param {SyncState} state - Current store state
     * @returns {string} Status: 'syncing', 'offline', or 'online'
     */
    syncStatus: (state) => {
      if (state.isSyncing) return 'syncing';
      if (!state.isOnline) return 'offline';
      return 'online';
    },

    /**
     * Determines if sync operations can be performed
     *
     * @param {SyncState} state - Current store state
     * @returns {boolean} True if online, not syncing, and authenticated
     */
    canSync: (state) => {
      const authStore = useAuthStore();
      return state.isOnline && !state.isSyncing && authStore.isAuthenticated;
    }
  },

  actions: {
    /**
     * Initializes the sync store by loading queue and setting up event listeners.
     * Called on application startup to restore queued operations and monitor
     * network status. Schedules periodic sync checks.
     *
     * @returns {void}
     */
    initialize() {
      this.queue = getItem(STORAGE_KEY, []);

      window.addEventListener('online', this._handleOnline.bind(this));
      window.addEventListener('offline', this._handleOffline.bind(this));

      this._schedulePeriodicSync();

      console.log('[Sync] Initialized with', this.queue.length, 'pending operations');
    },

    /**
     * Adds an operation to the sync queue with deduplication.
     * If a similar operation exists, it updates the existing entry instead of
     * adding a duplicate. Persists queue to localStorage and dispatches event.
     *
     * @param {string} type - Operation type (SAVE_PROOF, SAVE_CUSTOM_PROOF, DELETE_CUSTOM_PROOF)
     * @param {Object} data - Operation payload data
     * @returns {void}
     *
     * @example
     * syncStore.addToQueue('SAVE_PROOF', {
     *   problem_id: '1.1',
     *   steps: [...],
     *   completed: false
     * });
     */
    addToQueue(type, data) {
      const existingIndex = this._findSimilarOperation(type, data);

      if (existingIndex !== -1) {
        this.queue[existingIndex].data = data;
        this.queue[existingIndex].timestamp = new Date().toISOString();
        this.queue[existingIndex].retries = 0;
        console.log(`[Sync] Updated existing ${type} in queue`);
      } else {
        const operation = {
          id: this._generateOperationId(),
          type,
          data,
          timestamp: new Date().toISOString(),
          retries: 0
        };
        this.queue.push(operation);
        console.log(`[Sync] Added ${type} to queue`);
      }

      this._saveQueue();

      window.dispatchEvent(new CustomEvent('sync-queue-changed', {
        detail: { queueSize: this.queue.length }
      }));
    },

    /**
     * Processes all operations in the queue sequentially.
     * Only runs when online, authenticated, and not already syncing.
     * Operations that fail are retried up to MAX_RETRIES times.
     * Dispatches sync-complete event when finished.
     *
     * @async
     * @returns {Promise<void>}
     */
    async processQueue() {
      if (this.isSyncing || !this.isOnline) {
        return;
      }

      const authStore = useAuthStore();
      if (!authStore.isAuthenticated) {
        return;
      }

      if (this.queue.length === 0) {
        return;
      }

      this.isSyncing = true;
      this.error = null;

      console.log(`[Sync] Processing queue with ${this.queue.length} operations`);

      const newQueue = [];

      for (const operation of this.queue) {
        try {
          await this._executeOperation(operation);
          console.log(`[Sync] Successfully processed ${operation.type}`);
        } catch (error) {
          console.error(`[Sync] Failed to process ${operation.type}:`, error);

          operation.retries = (operation.retries || 0) + 1;

          if (operation.retries < MAX_RETRIES) {
            newQueue.push(operation);
          } else {
            console.warn(`[Sync] Operation ${operation.id} exceeded max retries, removing from queue`);
          }
        }

        await new Promise(resolve => setTimeout(resolve, OPERATION_DELAY));
      }

      this.queue = newQueue;
      this._saveQueue();

      this.isSyncing = false;
      this.lastSyncTime = new Date().toISOString();

      console.log(`[Sync] Queue processing complete. ${this.queue.length} remaining`);

      window.dispatchEvent(new CustomEvent('sync-complete', {
        detail: {
          queueSize: this.queue.length,
          lastSyncTime: this.lastSyncTime
        }
      }));
    },

    /**
     * Clears all operations from the queue and removes from localStorage.
     * Typically called on logout. Dispatches queue-changed event.
     *
     * @returns {void}
     */
    clearQueue() {
      this.queue = [];
      removeItem(STORAGE_KEY);
      console.log('[Sync] Queue cleared');

      window.dispatchEvent(new CustomEvent('sync-queue-changed', {
        detail: { queueSize: 0 }
      }));
    },

    /**
     * Executes a queued operation by delegating to proof store handlers.
     *
     * @async
     * @param {SyncOperation} operation - The operation to execute
     * @returns {Promise<void>}
     * @throws {Error} If operation type is unknown or execution fails
     * @private
     */
    async _executeOperation(operation) {
      const proofStore = useProofStore();

      switch (operation.type) {
        case 'SAVE_PROOF':
          await proofStore._syncSaveProof(operation.data);
          break;

        case 'SAVE_CUSTOM_PROOF':
          await proofStore._syncSaveCustomProof(operation.data);
          break;

        case 'DELETE_CUSTOM_PROOF':
          await proofStore._syncDeleteCustomProof(operation.data);
          break;

        default:
          throw new Error(`Unknown operation type: ${operation.type}`);
      }
    },

    /**
     * Finds similar operation in queue for deduplication.
     * Compares operations based on their type and key identifiers.
     *
     * @param {string} type - Operation type
     * @param {Object} data - Operation data
     * @returns {number} Index of similar operation or -1 if not found
     * @private
     */
    _findSimilarOperation(type, data) {
      return this.queue.findIndex(op => {
        if (op.type !== type) return false;

        switch (type) {
          case 'SAVE_PROOF':
            return op.data.problem_id === data.problem_id;
          case 'SAVE_CUSTOM_PROOF':
            return op.data.name === data.name;
          case 'DELETE_CUSTOM_PROOF':
            return op.data.id === data.id;
          default:
            return false;
        }
      });
    },

    /**
     * Generates a unique operation identifier using timestamp and random string.
     *
     * @returns {string} Unique operation ID
     * @private
     */
    _generateOperationId() {
      return `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    },

    /**
     * Persists the current queue to localStorage.
     *
     * @returns {void}
     * @private
     */
    _saveQueue() {
      setItem(STORAGE_KEY, this.queue);
    },

    /**
     * Handles browser online event.
     * Updates online status and triggers queue processing if authenticated.
     *
     * @returns {void}
     * @private
     */
    _handleOnline() {
      console.log('[Sync] Network online');
      this.isOnline = true;

      const authStore = useAuthStore();
      if (authStore.isAuthenticated) {
        this.processQueue();
      }
    },

    /**
     * Handles browser offline event.
     * Updates online status to false.
     *
     * @returns {void}
     * @private
     */
    _handleOffline() {
      console.log('[Sync] Network offline');
      this.isOnline = false;
    },

    /**
     * Schedules periodic sync checks at SYNC_INTERVAL.
     * Only processes queue if online, not syncing, has pending operations,
     * and user is authenticated.
     *
     * @returns {void}
     * @private
     */
    _schedulePeriodicSync() {
      setInterval(() => {
        if (this.isOnline && !this.isSyncing && this.queue.length > 0) {
          const authStore = useAuthStore();
          if (authStore.isAuthenticated) {
            console.log('[Sync] Periodic sync check triggered');
            this.processQueue();
          }
        }
      }, SYNC_INTERVAL);
    }
  }
});
