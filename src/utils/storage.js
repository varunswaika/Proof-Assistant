/**
 * @fileoverview Browser localStorage utility functions with JSON support.
 *
 * This module provides a simple, type-safe wrapper around the browser's localStorage API.
 * It automatically handles JSON serialization/deserialization and provides consistent
 * error handling for all storage operations.
 *
 * All functions gracefully handle errors (e.g., storage quota exceeded, JSON parse errors)
 * and log warnings to the console rather than throwing exceptions.
 *
 * @module utils/storage
 */

/**
 * Retrieves an item from localStorage and parses it as JSON.
 *
 * @param {string} key - The localStorage key
 * @param {*} [defaultValue=null] - Value to return if key doesn't exist or parsing fails
 * @returns {*} The parsed value from storage, or defaultValue if not found
 *
 * @example
 * const user = getItem('user', { name: 'Guest' });
 * const settings = getItem('settings');
 */
export function getItem(key, defaultValue = null) {
  try {
    const item = localStorage.getItem(key);
    return item ? JSON.parse(item) : defaultValue;
  } catch (error) {
    console.error(`[Storage] Failed to get item "${key}":`, error);
    return defaultValue;
  }
}

/**
 * Stores an item in localStorage after JSON stringification.
 *
 * @param {string} key - The localStorage key
 * @param {*} value - The value to store (will be JSON stringified)
 * @returns {void}
 *
 * @example
 * setItem('user', { name: 'John', age: 30 });
 * setItem('theme', 'dark');
 */
export function setItem(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.error(`[Storage] Failed to set item "${key}":`, error);
  }
}

/**
 * Removes an item from localStorage.
 *
 * @param {string} key - The localStorage key to remove
 * @returns {void}
 *
 * @example
 * removeItem('user');
 */
export function removeItem(key) {
  try {
    localStorage.removeItem(key);
  } catch (error) {
    console.error(`[Storage] Failed to remove item "${key}":`, error);
  }
}

/**
 * Removes multiple items from localStorage.
 *
 * @param {string[]} keys - Array of localStorage keys to remove
 * @returns {void}
 *
 * @example
 * removeItems(['user', 'settings', 'cache']);
 */
export function removeItems(keys) {
  keys.forEach(key => removeItem(key));
}

/**
 * Checks if a key exists in localStorage.
 *
 * @param {string} key - The localStorage key to check
 * @returns {boolean} True if the key exists, false otherwise
 *
 * @example
 * if (hasItem('user')) {
 *   console.log('User is logged in');
 * }
 */
export function hasItem(key) {
  return localStorage.getItem(key) !== null;
}

/**
 * Clears all items from localStorage.
 *
 * WARNING: This removes ALL data from localStorage, including data from other applications
 * on the same domain. Use with caution.
 *
 * @returns {void}
 *
 * @example
 * clearAll(); // Removes everything from localStorage
 */
export function clearAll() {
  try {
    localStorage.clear();
  } catch (error) {
    console.error('[Storage] Failed to clear localStorage:', error);
  }
}

/**
 * Retrieves all keys from localStorage.
 *
 * @returns {string[]} Array of all localStorage keys
 *
 * @example
 * const keys = getAllKeys();
 * console.log('Storage keys:', keys);
 */
export function getAllKeys() {
  try {
    return Object.keys(localStorage);
  } catch (error) {
    console.error('[Storage] Failed to get all keys:', error);
    return [];
  }
}

/**
 * Retrieves all keys from localStorage that start with a specific prefix.
 *
 * Useful for grouping related data or implementing namespaced storage.
 *
 * @param {string} prefix - The prefix to filter keys by
 * @returns {string[]} Array of matching keys
 *
 * @example
 * setItem('cache:users', usersData);
 * setItem('cache:posts', postsData);
 * const cacheKeys = getKeysByPrefix('cache:'); // ['cache:users', 'cache:posts']
 */
export function getKeysByPrefix(prefix) {
  try {
    return Object.keys(localStorage).filter(key => key.startsWith(prefix));
  } catch (error) {
    console.error('[Storage] Failed to get keys by prefix:', error);
    return [];
  }
}
