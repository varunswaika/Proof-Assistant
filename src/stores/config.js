/**
 * @fileoverview Configuration Store
 *
 * Manages application configuration and theming system. Handles loading of
 * config.json and theories.json, applies CSS custom properties for theming,
 * and provides utilities for color manipulation. Supports both 3D shadow mode
 * and flat design styles through dynamic CSS variable generation.
 *
 * @module stores/config
 */

import { defineStore } from 'pinia';
import { fetchStatic } from '@/utils/api';

/**
 * Converts hexadecimal color to RGB object
 *
 * @param {string} hex - Hexadecimal color string (with or without #)
 * @returns {Object|null} RGB object with r, g, b properties or null if invalid
 * @private
 */
function hexToRgb(hex) {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16)
  } : null;
}

/**
 * Converts RGB values to hexadecimal color string
 *
 * @param {number} r - Red value (0-255)
 * @param {number} g - Green value (0-255)
 * @param {number} b - Blue value (0-255)
 * @returns {string} Hexadecimal color string with # prefix
 * @private
 */
function rgbToHex(r, g, b) {
  return '#' + [r, g, b].map(x => {
    const hex = Math.round(x).toString(16);
    return hex.length === 1 ? '0' + hex : hex;
  }).join('');
}

/**
 * Lightens a color by a specified percentage
 *
 * @param {string} hex - Hexadecimal color string
 * @param {number} percent - Percentage to lighten (0-100)
 * @returns {string} Lightened hexadecimal color string
 * @private
 */
function lightenColor(hex, percent) {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;

  const amount = percent / 100;
  const r = rgb.r + (255 - rgb.r) * amount;
  const g = rgb.g + (255 - rgb.g) * amount;
  const b = rgb.b + (255 - rgb.b) * amount;

  return rgbToHex(r, g, b);
}

/**
 * Darkens a color by a specified percentage
 *
 * @param {string} hex - Hexadecimal color string
 * @param {number} percent - Percentage to darken (0-100)
 * @returns {string} Darkened hexadecimal color string
 * @private
 */
function darkenColor(hex, percent) {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;

  const amount = 1 - (percent / 100);
  const r = rgb.r * amount;
  const g = rgb.g * amount;
  const b = rgb.b * amount;

  return rgbToHex(r, g, b);
}

/**
 * @typedef {Object} ConfigState
 * @property {Object|null} config - Application configuration object
 * @property {Array<Object>} theories - Array of mathematical theory definitions
 * @property {boolean} loaded - Flag indicating if configuration has been loaded
 * @property {string} baseURL - Base URL for API requests (empty for same-origin)
 */

/**
 * Creates and exports the configuration store
 *
 * @returns {Object} Pinia store instance for configuration management
 */
export const useConfigStore = defineStore('config', {
  state: () => ({
    /** @type {Object|null} Application configuration loaded from config.json */
    config: null,

    /** @type {Array<Object>} Array of theory definitions for mathematical proofs */
    theories: [],

    /** @type {boolean} Flag indicating if configuration has been successfully loaded */
    loaded: false,

    /** @type {string} Base URL for API requests (empty string for same-origin) */
    baseURL: ''
  }),

  actions: {
    /**
     * Fetches application configuration from config.json.
     * Applies CSS variables for theming and loads theory definitions.
     * Uses offline fallback mechanism provided by fetchStatic utility.
     *
     * @async
     * @returns {Promise<void>}
     * @throws {Error} Errors are logged but not thrown (offline fallback is automatic)
     */
    async fetchConfig() {
      try {
        this.config = await fetchStatic('/config.json');
        this.loaded = true;

        this.applyCSSVariables();
        await this.fetchTheories();
      } catch (error) {
        console.error('Failed to load config:', error);
      }
    },

    /**
     * Fetches theory definitions from theories.json.
     * Theories define mathematical systems and their axioms/rules.
     *
     * @async
     * @returns {Promise<void>}
     * @throws {Error} Errors are logged but not thrown (offline fallback is automatic)
     */
    async fetchTheories() {
      try {
        this.theories = await fetchStatic('/theories.json');
        console.log('[Config] Loaded theories');
      } catch (error) {
        console.error('Failed to load theories:', error);
      }
    },

    /**
     * Applies CSS custom properties to document root based on configuration.
     * Generates color variants (light, border, background) for all theme colors.
     * Supports both 3D shadow mode and flat design through conditional styling.
     *
     * Color system:
     * - Primary: Interactive elements, buttons, highlights
     * - Secondary: Alternative interactive elements
     * - Muted: Borders, backgrounds, de-emphasized UI
     * - Success: Success messages, completed states
     * - Error: Error messages, validation failures
     *
     * Each color generates variants:
     * - Base color: --color-{name}
     * - Light variant: --color-{name}-light (for backgrounds/hover)
     * - Border: --border-{name}
     * - Background: --bg-{name} (3D mode: colored, flat mode: transparent)
     *
     * @returns {void}
     */
    applyCSSVariables() {
      const root = document.documentElement;
      const colors = this.get('ui.colors');
      const use3DShadows = this.get('ui.3d-shadows');

      // Without ui.colors the shared tokens set the colours (global.scss).
      Object.entries(colors || {}).forEach(([key, value]) => {
        root.style.setProperty(`--color-${key}`, value);
      });

      const textColor = colors?.text;
      const primaryColor = colors?.primary;
      const secondaryColor = colors?.secondary;
      const successColor = colors?.success;
      const errorColor = colors?.error;

      if (primaryColor) {
        root.style.setProperty(`--color-primary-light`, lightenColor(primaryColor, 60));
        root.style.setProperty(`--border-primary`, primaryColor);
        root.style.setProperty(`--bg-primary`, use3DShadows ? lightenColor(primaryColor, 40) : 'transparent');
      }

      if (secondaryColor) {
        root.style.setProperty(`--color-secondary-light`, lightenColor(secondaryColor, 60));
        root.style.setProperty(`--border-secondary`, secondaryColor);
        root.style.setProperty(`--bg-secondary`, use3DShadows ? lightenColor(secondaryColor, 40) : 'transparent');
      }

      if (textColor) {
        root.style.setProperty(`--color-muted-light`, lightenColor(textColor, 80));
        root.style.setProperty(`--border-muted`, textColor);
        root.style.setProperty(`--bg-muted`, use3DShadows ? lightenColor(textColor, 40) : 'transparent');
      }

      if (successColor) {
        root.style.setProperty(`--color-success-light`, lightenColor(successColor, 60));
        root.style.setProperty(`--border-success`, successColor);
      }

      if (errorColor) {
        root.style.setProperty(`--color-error-light`, lightenColor(errorColor, 60));
        root.style.setProperty(`--border-error`, errorColor);
      }

      const borderRadius = this.get('ui.border-radius');
      if (borderRadius) {
        root.style.setProperty('--border-radius', borderRadius);
      }

      const shadowDepth = this.get('ui.shadow-depth');
      if (shadowDepth) {
        root.style.setProperty('--shadow-depth', shadowDepth);
      }

      if (use3DShadows !== null && use3DShadows !== undefined) {
        if (use3DShadows) {
          root.classList.add('shadows-3d');
        } else {
          root.classList.remove('shadows-3d');
        }
      }
    }
  },

  getters: {
    /**
     * Retrieves configuration value by dot-notation path
     *
     * @param {ConfigState} state - Current store state
     * @returns {Function} Getter function that accepts path string
     *
     * @example
     * const colors = configStore.get('ui.colors');
     * const primaryColor = configStore.get('ui.colors.primary');
     */
    get: (state) => (path) => {
      if (!state.config) return null;
      return path.split('.').reduce((obj, key) => obj?.[key], state.config);
    },

    /**
     * Returns the base URL for API requests
     *
     * @param {ConfigState} state - Current store state
     * @returns {string} Base URL (empty string for same-origin)
     */
    apiBaseURL: (state) => {
      return state.baseURL;
    },

    /**
     * Retrieves theory definition by ID
     *
     * @param {ConfigState} state - Current store state
     * @returns {Function} Getter function that accepts theory ID
     *
     * @example
     * const booleanAlgebra = configStore.getTheory('boolean');
     */
    getTheory: (state) => (theoryId) => {
      return state.theories.find(t => t.id === theoryId) || null;
    },

    /**
     * Gets equality symbol for a specific theory
     *
     * @param {ConfigState} state - Current store state
     * @returns {Function} Getter function that accepts theory ID and returns equality symbol
     *
     * @example
     * const equalSymbol = configStore.getEqualitySymbol('boolean'); // Returns '='
     */
    getEqualitySymbol: (state) => (theoryId) => {
      const theory = state.theories.find(t => t.id === theoryId);
      return theory?.equality?.display || '=';
    }
  }
});
