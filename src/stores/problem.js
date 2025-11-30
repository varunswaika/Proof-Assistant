/**
 * @fileoverview Problem Store
 *
 * Manages problem definitions loaded from problems.json. Provides access to
 * problem data including statements, metadata, and organization by week.
 * Implements caching to avoid redundant fetches with manual reload capability.
 *
 * @module stores/problem
 */

import { defineStore } from 'pinia';
import { fetchStatic } from '@/utils/api';

/**
 * @typedef {Object} Problem
 * @property {string} id - Unique problem identifier (e.g., "1.1")
 * @property {number} week - Week number this problem belongs to
 * @property {string} statement - Problem statement text
 * @property {string} theory - Theory this problem uses
 * @property {Object} [metadata] - Additional problem metadata
 */

/**
 * @typedef {Object} ProblemState
 * @property {Array<Problem>} problems - Array of all problem definitions
 * @property {boolean} loaded - Flag indicating if problems have been loaded
 * @property {boolean} isLoading - Loading state for async operations
 * @property {string|null} error - Last error message from loading operations
 */

/**
 * Creates and exports the problem store
 *
 * @returns {Object} Pinia store instance for problem management
 */
export const useProblemStore = defineStore('problem', {
  state: () => ({
    /** @type {Array<Problem>} Array of all problem definitions */
    problems: [],

    /** @type {boolean} Flag indicating if problems have been successfully loaded */
    loaded: false,

    /** @type {boolean} Loading state for fetch operations */
    isLoading: false,

    /** @type {string|null} Last error message from failed operations */
    error: null
  }),

  getters: {
    /**
     * Returns all problems
     *
     * @param {ProblemState} state - Current store state
     * @returns {Array<Problem>} Array of all problems
     */
    allProblems: (state) => state.problems,

    /**
     * Retrieves a specific problem by ID
     *
     * @param {ProblemState} state - Current store state
     * @returns {Function} Getter function that accepts problem ID
     *
     * @example
     * const problem = problemStore.getProblemById('1.1');
     */
    getProblemById: (state) => (id) => {
      return state.problems.find(p => p.id === id) || null;
    },

    /**
     * Retrieves all problems for a specific week
     *
     * @param {ProblemState} state - Current store state
     * @returns {Function} Getter function that accepts week number
     *
     * @example
     * const weekOneProblems = problemStore.getProblemsByWeek(1);
     */
    getProblemsByWeek: (state) => (week) => {
      return state.problems.filter(p => p.week === week);
    },

    /**
     * Returns sorted array of all unique week numbers
     *
     * @param {ProblemState} state - Current store state
     * @returns {Array<number>} Sorted array of week numbers
     */
    allWeeks: (state) => {
      const weeks = [...new Set(state.problems.map(p => p.week))];
      return weeks.sort((a, b) => a - b);
    },

    /**
     * Returns total number of problems
     *
     * @param {ProblemState} state - Current store state
     * @returns {number} Total problem count
     */
    problemCount: (state) => state.problems.length
  },

  actions: {
    /**
     * Fetches problems from problems.json.
     * Implements caching - only fetches once unless reloadProblems is called.
     * Uses offline fallback mechanism provided by fetchStatic utility.
     *
     * @async
     * @returns {Promise<void>}
     * @throws {Error} Errors are logged and stored in state.error
     */
    async fetchProblems() {
      if (this.loaded) {
        console.log('[Problem] Problems already loaded');
        return;
      }

      this.isLoading = true;
      this.error = null;

      try {
        const data = await fetchStatic('/problems.json');
        this.problems = data.problems || data || [];
        this.loaded = true;

        console.log(`[Problem] Loaded ${this.problems.length} problems`);
      } catch (error) {
        console.error('[Problem] Failed to load problems:', error);
        this.error = error.message;
      } finally {
        this.isLoading = false;
      }
    },

    /**
     * Forces a reload of problems from problems.json.
     * Bypasses the loaded cache flag to fetch fresh data.
     *
     * @async
     * @returns {Promise<void>}
     */
    async reloadProblems() {
      this.loaded = false;
      await this.fetchProblems();
    }
  }
});
