/**
 * @fileoverview HTTP client for API requests with offline support.
 *
 * This module provides a unified HTTP client for making API requests to the backend.
 * It handles authentication tokens, request/response caching, offline mode detection,
 * automatic synchronization when reconnecting, and graceful error handling.
 *
 * Features:
 * - Automatic JWT token injection from auth store
 * - Request/response caching in localStorage
 * - Offline mode detection and fallback to cached data
 * - Auto-sync when backend reconnects
 * - User-friendly alert notifications
 * - Admin API functions with password-based authentication
 *
 * @module utils/api
 */

import { useAuthStore } from '@/stores/auth';
import { useConfigStore } from '@/stores/config';
import { useAlert } from '@/composables/useAlert';

// ===== STATE =====

let isOnline = true;
let offlineAlertShown = false;
const { showAlert } = useAlert();

// ===== CACHE HELPERS =====

/**
 * Generates a cache key for a given path or endpoint.
 *
 * @private
 * @param {string} path - The path or endpoint to cache
 * @returns {string} The cache key prefixed with 'cache:'
 */
function getCacheKey(path) {
  return `cache:${path}`;
}

/**
 * Saves response data to localStorage cache with timestamp.
 *
 * @private
 * @param {string} path - The path or endpoint to cache
 * @param {*} data - The data to cache (will be JSON stringified)
 * @returns {void}
 */
function cacheData(path, data) {
  try {
    const cacheKey = getCacheKey(path);
    const cacheEntry = {
      data,
      timestamp: Date.now()
    };
    localStorage.setItem(cacheKey, JSON.stringify(cacheEntry));
  } catch (error) {
    console.warn('[API] Failed to cache data:', error);
  }
}

/**
 * Retrieves data from localStorage cache.
 *
 * @private
 * @param {string} path - The path or endpoint to retrieve from cache
 * @returns {*|null} The cached data if found, null otherwise
 */
function getCachedData(path) {
  try {
    const cacheKey = getCacheKey(path);
    const cached = localStorage.getItem(cacheKey);
    if (cached) {
      const cacheEntry = JSON.parse(cached);
      return cacheEntry.data;
    }
  } catch (error) {
    console.warn('[API] Failed to retrieve cached data:', error);
  }
  return null;
}

/**
 * Displays an offline mode alert to the user (only once per session).
 *
 * @private
 * @returns {void}
 */
function showOfflineAlert() {
  if (!offlineAlertShown) {
    offlineAlertShown = true;
    showAlert('Backend is unavailable. Using cached data. Your work is saved locally.', {
      variant: 'warning',
      title: 'Offline Mode'
    });
  }
}

/**
 * Triggers automatic synchronization when backend comes back online.
 *
 * Dynamically imports the proof store and syncs local storage proofs
 * with the backend. Resets the offline alert flag.
 *
 * @private
 * @async
 * @returns {Promise<void>}
 */
async function triggerAutoSync() {
  console.log('[API] Backend is back online, triggering auto-sync...');
  offlineAlertShown = false;

  const { useProofStore } = await import('@/stores/proof');
  const proofStore = useProofStore();

  if (proofStore && typeof proofStore.syncLocalStorageProofs === 'function') {
    await proofStore.syncLocalStorageProofs();
  }
}

// ===== STATIC FILE FETCHING =====

/**
 * Fetches static JSON files from the public directory.
 *
 * Automatically caches successful responses and falls back to cached data
 * when offline. Triggers auto-sync when reconnecting.
 *
 * @async
 * @param {string} path - Path to static file (e.g., '/config.json', '/defaults/theories.json')
 * @returns {Promise<Object>} Parsed JSON data from the file
 * @throws {Error} When file cannot be fetched and no cached data is available
 *
 * @example
 * const config = await fetchStatic('/config.json');
 * const theories = await fetchStatic('/defaults/theories.json');
 */
export async function fetchStatic(path) {
  try {
    // Public files live under the build's base path (for example /Proof-Assistant/).
    const response = await fetch(import.meta.env.BASE_URL + path.replace(/^\//, ''));

    if (!response.ok) {
      throw new Error(`Failed to fetch ${path}: ${response.status}`);
    }

    const data = await response.json();

    // Cache successful response
    cacheData(path, data);

    // If we were offline and are now online, trigger sync
    if (!isOnline) {
      isOnline = true;
      await triggerAutoSync();
    }

    return data;

  } catch (error) {
    // Network error - we're offline
    console.warn(`[API] Failed to fetch ${path}, using cache:`, error.message);

    if (isOnline) {
      isOnline = false;
      showOfflineAlert();
    }

    // Return cached data
    const cached = getCachedData(path);
    if (cached) {
      return cached;
    }

    // No cache available
    throw new Error(`No cached data available for ${path}`);
  }
}

// ===== API REQUESTS =====

/**
 * Makes an authenticated API request to the backend.
 *
 * Automatically injects authentication token from auth store, handles offline
 * mode with cached data fallback, manages 401 Unauthorized responses, and
 * triggers auto-sync when reconnecting.
 *
 * @async
 * @param {string} endpoint - API endpoint path (e.g., '/api/login', '/api/proofs')
 * @param {Object} [options={}] - Fetch API options
 * @param {string} [options.method] - HTTP method (GET, POST, DELETE, etc.)
 * @param {*} [options.body] - Request body (will be JSON stringified for POST)
 * @param {Object} [options.headers] - Additional headers to include
 * @returns {Promise<Object|null>} Parsed JSON response, or null on error/unauthorized
 *
 * @example
 * const proofs = await apiRequest('/api/proofs', { method: 'GET' });
 * const result = await apiRequest('/api/proofs', {
 *   method: 'POST',
 *   body: JSON.stringify({ name: 'My Proof' })
 * });
 */
export async function apiRequest(endpoint, options = {}) {
  const authStore = useAuthStore();
  const configStore = useConfigStore();

  // Without a set base URL, the API is found relative to the page, under
  // whatever path the app is served from.
  const url = configStore.baseURL
    ? configStore.baseURL + endpoint
    : import.meta.env.BASE_URL + endpoint.replace(/^\//, '');

  const headers = {
    'Content-Type': 'application/json',
    ...(authStore.token && { 'Authorization': `Bearer ${authStore.token}` }),
    ...options.headers
  };

  const requestOptions = {
    ...options,
    headers
  };

  try {
    const response = await fetch(url, requestOptions);

    // Parse JSON response
    const data = await response.json();

    // Handle 401 Unauthorized - DON'T AUTO-REDIRECT
    if (response.status === 401) {
      // Only clear auth if we had a token that's now invalid
      if (authStore.token) {
        authStore.clearAuth();
      }
      // Return null to allow graceful fallback
      console.warn('[API] 401 Unauthorized:', endpoint);
      return null;
    }

    // Handle non-OK responses
    if (!response.ok) {
      throw new Error(data.error || `Request failed with status ${response.status}`);
    }

    // Cache successful GET requests
    if (options.method === 'GET' || !options.method) {
      cacheData(endpoint, data);
    }

    // If we were offline and are now online, trigger sync
    if (!isOnline) {
      isOnline = true;
      await triggerAutoSync();
    }

    return data;

  } catch (error) {
    // Network error - we're offline
    console.warn('[API] Request failed:', endpoint, error.message);

    if (isOnline) {
      isOnline = false;
      showOfflineAlert();
    }

    // For GET requests, try to return cached data
    if (options.method === 'GET' || !options.method) {
      const cached = getCachedData(endpoint);
      if (cached) {
        console.log('[API] Returning cached data for:', endpoint);
        return cached;
      }
    }

    // For POST/DELETE or no cache, return null to allow graceful handling
    return null;
  }
}

/**
 * Performs a GET request to the specified endpoint.
 *
 * @async
 * @param {string} endpoint - API endpoint path
 * @returns {Promise<Object|null>} Parsed JSON response or null on error
 *
 * @example
 * const proofs = await get('/api/proofs');
 */
export async function get(endpoint) {
  return apiRequest(endpoint, { method: 'GET' });
}

/**
 * Performs a POST request to the specified endpoint.
 *
 * @async
 * @param {string} endpoint - API endpoint path
 * @param {Object} [data={}] - Request body data (will be JSON stringified)
 * @returns {Promise<Object|null>} Parsed JSON response or null on error
 *
 * @example
 * const result = await post('/api/login', { username: 'user', password: 'pass' });
 */
export async function post(endpoint, data = {}) {
  return apiRequest(endpoint, {
    method: 'POST',
    body: JSON.stringify(data)
  });
}

/**
 * Performs a DELETE request to the specified endpoint.
 *
 * @async
 * @param {string} endpoint - API endpoint path
 * @returns {Promise<Object|null>} Parsed JSON response or null on error
 *
 * @example
 * await del('/api/proofs/123');
 */
export async function del(endpoint) {
  return apiRequest(endpoint, { method: 'DELETE' });
}

/**
 * Changes the current user's password.
 *
 * @async
 * @param {string} newPassword - The new password to set
 * @returns {Promise<Object|null>} Response object or null on error
 *
 * @example
 * const result = await changePassword('newSecurePassword123');
 */
export async function changePassword(newPassword) {
  return post('/api/change-password', { new_password: newPassword });
}

// ===== ADMIN API FUNCTIONS =====

/**
 * Makes an admin API request with admin password authentication.
 *
 * Retrieves the admin password from sessionStorage and includes it
 * in the X-Admin-Password header.
 *
 * @private
 * @async
 * @param {string} endpoint - API endpoint path
 * @param {Object} [options={}] - Fetch API options
 * @returns {Promise<Object|null>} Parsed JSON response or null on error
 * @throws {Error} When admin password is not found in session storage
 */
async function adminRequest(endpoint, options = {}) {
  const adminPassword = sessionStorage.getItem('admin_password')

  if (!adminPassword) {
    throw new Error('Admin password not found in session')
  }

  return apiRequest(endpoint, {
    ...options,
    headers: {
      'X-Admin-Password': adminPassword,
      ...options.headers
    }
  });
}

/**
 * Verifies the admin password with the backend.
 *
 * @async
 * @param {string} password - Admin password to verify
 * @returns {Promise<Object|null>} Response with verification result or null on error
 *
 * @example
 * const result = await verifyAdminPassword('adminpass123');
 */
export async function verifyAdminPassword(password) {
  return post('/api/admin/verify', { admin_password: password })
}

/**
 * Requests a password recovery email for the given user ID.
 *
 * @async
 * @param {string} zid - User ID (zID)
 * @returns {Promise<Object|null>} Response object or null on error
 *
 * @example
 * await requestPassword('z5555555');
 */
export async function requestPassword(zid) {
  return post('/api/request-password', { zid })
}

/**
 * Retrieves the application configuration file.
 *
 * Requires admin authentication.
 *
 * @async
 * @returns {Promise<Object|null>} Configuration object or null on error
 */
export async function getConfig() {
  return adminRequest('/api/setup/config', { method: 'GET' })
}

/**
 * Updates the application configuration file.
 *
 * Requires admin authentication.
 *
 * @async
 * @param {Object} config - Complete configuration object
 * @returns {Promise<Object|null>} Response object or null on error
 */
export async function updateConfig(config) {
  return adminRequest('/api/setup/config', {
    method: 'PUT',
    body: JSON.stringify({ config })
  });
}

/**
 * Retrieves the theories configuration file.
 *
 * Requires admin authentication.
 *
 * @async
 * @returns {Promise<Object|null>} Theories object or null on error
 */
export async function getTheories() {
  return adminRequest('/api/setup/theories', { method: 'GET' })
}

/**
 * Updates the theories configuration file.
 *
 * Requires admin authentication.
 *
 * @async
 * @param {Object} theories - Complete theories object
 * @returns {Promise<Object|null>} Response object or null on error
 */
export async function updateTheories(theories) {
  return adminRequest('/api/setup/theories', {
    method: 'PUT',
    body: JSON.stringify({ theories })
  })
}

/**
 * Retrieves the problems configuration file.
 *
 * Requires admin authentication.
 *
 * @async
 * @returns {Promise<Object|null>} Problems object or null on error
 */
export async function getProblems() {
  return adminRequest('/api/setup/problems', { method: 'GET' })
}

/**
 * Updates the problems configuration file.
 *
 * Requires admin authentication.
 *
 * @async
 * @param {Object} problems - Complete problems object
 * @returns {Promise<Object|null>} Response object or null on error
 */
export async function updateProblems(problems) {
  return adminRequest('/api/setup/problems', {
    method: 'PUT',
    body: JSON.stringify({ problems })
  })
}

/**
 * Retrieves the default rules configuration file.
 *
 * Requires admin authentication.
 *
 * @async
 * @returns {Promise<Object|null>} Default rules object or null on error
 */
export async function getDefaultRules() {
  return adminRequest('/api/setup/default-rules', { method: 'GET' })
}

/**
 * Updates the default rules configuration file.
 *
 * Requires admin authentication.
 *
 * @async
 * @param {Object} rules - Complete default rules object
 * @returns {Promise<Object|null>} Response object or null on error
 */
export async function updateDefaultRules(rules) {
  return adminRequest('/api/setup/default-rules', {
    method: 'PUT',
    body: JSON.stringify({ rules })
  })
}

/**
 * Creates new users with auto-generated master passwords.
 *
 * Requires admin authentication.
 *
 * @async
 * @param {Array<Object>} users - Array of user objects to create
 * @returns {Promise<Object|null>} Response with created users and passwords or null on error
 */
export async function createUsers(users) {
  return adminRequest('/api/admin/users', {
    method: 'POST',
    body: JSON.stringify({ users })
  })
}

/**
 * Retrieves all users in the system.
 *
 * Requires admin authentication.
 *
 * @async
 * @returns {Promise<Object|null>} Array of user objects or null on error
 */
export async function getAllUsers() {
  return adminRequest('/api/admin/users', { method: 'GET' })
}

/**
 * Resets a user's master password to a new auto-generated password.
 *
 * Requires admin authentication.
 *
 * @async
 * @param {string} zid - User ID (zID)
 * @returns {Promise<Object|null>} Response with new password or null on error
 */
export async function resetMasterPassword(zid) {
  return adminRequest(`/api/admin/user/${zid}/reset-master-password`, {
    method: 'POST'
  })
}

/**
 * Deletes a user from the system.
 *
 * Requires admin authentication.
 *
 * @async
 * @param {string} zid - User ID (zID)
 * @returns {Promise<Object|null>} Response object or null on error
 */
export async function deleteUser(zid) {
  return adminRequest(`/api/admin/user/${zid}`, { method: 'DELETE' })
}

/**
 * Gets the saved SMTP settings. Requires admin authentication.
 *
 * @async
 * @returns {Promise<Object|null>} Response with a config object
 */
export async function getSmtpConfig() {
  return adminRequest('/api/admin/smtp-config', { method: 'GET' })
}

/**
 * Saves the SMTP settings. Requires admin authentication.
 *
 * @async
 * @param {Object} smtpConfig - smtp_server, smtp_port, smtp_user, smtp_password
 * @returns {Promise<Object|null>} Response with a success flag
 */
export async function saveSmtpConfig(smtpConfig) {
  return adminRequest('/api/admin/smtp-config', {
    method: 'POST',
    body: JSON.stringify(smtpConfig)
  })
}

/**
 * Sends a test email using the provided SMTP configuration.
 *
 * Requires admin authentication.
 *
 * @async
 * @param {Object} smtpConfig - SMTP configuration object
 * @param {string} smtpConfig.smtp_server - SMTP server address
 * @param {number} smtpConfig.smtp_port - SMTP server port
 * @param {string} smtpConfig.smtp_username - SMTP username
 * @param {string} smtpConfig.smtp_password - SMTP password
 * @param {string} smtpConfig.sender_email - Sender email address
 * @returns {Promise<Object|null>} Response object or null on error
 */
export async function sendTestEmail(smtpConfig) {
  return adminRequest('/api/admin/email/send-test', {
    method: 'POST',
    body: JSON.stringify(smtpConfig)
  })
}

/**
 * Sends bulk emails to multiple users.
 *
 * Requires admin authentication.
 *
 * @async
 * @param {Object} emailData - Email configuration and recipients
 * @param {Array<Object>} emailData.users - Array of users to email
 * @param {Object} emailData.smtpConfig - SMTP configuration
 * @returns {Promise<Object|null>} Response object or null on error
 */
export async function sendBulkEmails(emailData) {
  return adminRequest('/api/admin/email/send-bulk', {
    method: 'POST',
    body: JSON.stringify(emailData)
  })
}

// ===== EXPORTS =====

/**
 * Returns the current online status of the backend.
 *
 * @returns {boolean} True if backend is online, false if offline
 *
 * @example
 * if (getOnlineStatus()) {
 *   console.log('Backend is available');
 * }
 */
export function getOnlineStatus() {
  return isOnline;
}
