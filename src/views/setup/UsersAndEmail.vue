<template>
  <div class="users-and-email flex flex-col gap-md">
    <!-- Create Users -->
    <Accordion header="Create Users" :open="true">
      <div class="accordion-content-wrapper">
        <p class="description">
          Enter student zIDs and emails. One per line in format: <code>zID,email</code>
        </p>

        <Button variant="primary" @click="createUsers" :disabled="!hasValidUsers || isCreating">
          <font-awesome-icon v-if="isCreating" :icon="['far', 'spinner']" spin />
          {{ isCreating ? 'Creating...' : 'Create Users' }}
        </Button>

        <textarea
          v-model="userInput"
          rows="10"
          placeholder="z1234567,z1234567@ad.unsw.edu.au&#10;z7654321,z7654321@ad.unsw.edu.au"
          class="user-textarea"
        ></textarea>

        <div v-if="parsedUsers.length > 0" class="info-box">
          <font-awesome-icon :icon="['far', 'info-circle']" />
          <span>{{ parsedUsers.length }} user(s) will be created</span>
        </div>

        <div v-if="parseErrors.length > 0" class="error-box">
          <font-awesome-icon :icon="['far', 'exclamation-triangle']" />
          <span>{{ parseErrors.length }} invalid line(s)</span>
          <ul>
            <li v-for="(error, index) in parseErrors.slice(0, 5)" :key="index">{{ error }}</li>
          </ul>
        </div>
      </div>
    </Accordion>

    <!-- Manage Users -->
    <Accordion header="Manage Users" :open="false">
      <div class="accordion-content-wrapper">
        <div class="header-actions actions">
          <Input
            v-model="searchQuery"
            placeholder="Search users..."
          >
            <template #prefix>
              <font-awesome-icon :icon="['far', 'search']" />
            </template>
          </Input>

          <Button variant="muted" @click="loadUsers" :disabled="isLoadingUsers">
            <font-awesome-icon :icon="isLoadingUsers ? ['far', 'spinner'] : ['far', 'sync']" :spin="isLoadingUsers" />
            Refresh
          </Button>
        </div>

        <table v-if="users.length > 0" class="stats-table">
          <tbody>
            <tr>
              <td>Total Users</td>
              <td>{{ users.length }}</td>
            </tr>
            <tr>
              <td>Set Custom Password</td>
              <td>{{ usersWithCustomPassword }}</td>
            </tr>
            <tr>
              <td>Matching Search</td>
              <td>{{ filteredUsers.length }}</td>
            </tr>
          </tbody>
        </table>

        <div v-if="isLoadingUsers" class="loading-state">
          <font-awesome-icon :icon="['far', 'spinner']" spin size="2x" />
          <p>Loading users...</p>
        </div>

        <div v-else-if="userError" class="error-state">
          <font-awesome-icon :icon="['far', 'exclamation-triangle']" size="2x" />
          <p>{{ userError }}</p>
          <Button variant="primary" @click="loadUsers">Retry</Button>
        </div>

        <div v-else-if="users.length === 0" class="empty-state">
          <font-awesome-icon :icon="['far', 'users']" size="2x" />
          <p>No users found</p>
        </div>

        <table v-else class="users-table">
          <thead>
            <tr>
              <th>zID</th>
              <th>Email</th>
              <th>Master Password</th>
              <th>User Password</th>
              <th>Last Changed</th>
              <th class="col-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="user in filteredUsers" :key="user.zid">
              <td><code>{{ user.zid }}</code></td>
              <td>{{ user.email }}</td>
              <td>
                <div class="password-cell">
                  <code v-if="user.master_password" class="password-display">
                    {{ passwordVisibility[user.zid]?.master ? user.master_password : '••••••••' }}
                  </code>
                  <span v-else class="password-hidden">Not Available</span>
                  <Button
                    v-if="user.master_password"
                    variant="flat"
                    :icon="passwordVisibility[user.zid]?.master ? ['far', 'eye-slash'] : ['far', 'eye']"
                    iconOnly
                    @click="togglePasswordVisibility(user.zid, 'master')"
                    title="Toggle visibility"
                  />
                </div>
              </td>
              <td>
                <div class="password-cell">
                  <span :class="{ 'has-password': user.has_user_password, 'no-password': !user.has_user_password }">
                    <font-awesome-icon
                      :icon="user.has_user_password ? ['far', 'check-circle'] : ['far', 'circle']"
                    />
                    {{ user.has_user_password ? 'Set' : 'Not Set' }}
                  </span>
                </div>
              </td>
              <td>{{ user.last_password_change ? formatDate(user.last_password_change) : '-' }}</td>
              <td class="col-actions">
                <Button
                  variant="flat"
                  :icon="['far', 'pen-to-square']"
                  iconOnly
                  @click="resetPassword(user)"
                  title="Reset Master Password"
                />
                <Button
                  variant="flat"
                  :icon="['far', 'trash-can']"
                  iconOnly
                  @click="deleteUser(user)"
                  title="Delete User"
                />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </Accordion>

    <!-- Setup Email -->
    <Accordion header="Setup Email" :open="false">
      <div class="accordion-content-wrapper">
        <p class="description">Configure your email server settings (Outlook/Office 365 example shown)</p>

        <table>
          <tbody>
            <tr>
              <td>SMTP Server</td>
              <td><Input v-model="smtp.server" placeholder="smtp.office365.com" /></td>
            </tr>
            <tr>
              <td>SMTP Port</td>
              <td><Input v-model.number="smtp.port" type="number" placeholder="587" /></td>
            </tr>
            <tr>
              <td>Email Address</td>
              <td><Input v-model="smtp.user" type="email" placeholder="your.name@unsw.edu.au" /></td>
            </tr>
            <tr>
              <td>App Password</td>
              <td><Input v-model="smtp.password" type="password" placeholder="Your Outlook app password" /></td>
            </tr>
            <tr>
              <td>Test Email To</td>
              <td><Input v-model="testEmail" type="email" placeholder="your-email@unsw.edu.au" /></td>
            </tr>
          </tbody>
        </table>

        <div class="header-actions">
          <Button variant="primary" @click="saveSmtpSettings" :disabled="isSavingSmtp">
            <font-awesome-icon v-if="isSavingSmtp" :icon="['far', 'spinner']" spin />
            {{ isSavingSmtp ? 'Saving...' : 'Save Settings' }}
          </Button>
          <Button variant="muted" @click="sendTest" :disabled="!isSmtpValid || isSendingTest">
            <font-awesome-icon v-if="isSendingTest" :icon="['far', 'spinner']" spin />
            {{ isSendingTest ? 'Sending Test...' : 'Send Test Email' }}
          </Button>
        </div>

        <div v-if="testResult" class="info-box" :class="{ success: testResult.success, error: !testResult.success }">
          <font-awesome-icon :icon="testResult.success ? ['far', 'check-circle'] : ['far', 'exclamation-circle']" />
          <span>{{ testResult.message }}</span>
        </div>
      </div>
    </Accordion>

    <!-- Send Email -->
    <Accordion header="Send Email" :open="false">
      <div class="accordion-content-wrapper">
        <p class="description">Customize the email sent to students. Use placeholders: <code>{zid}</code> and <code>{master_password}</code></p>

        <table>
          <tbody>
            <tr>
              <td>Subject</td>
              <td><Input v-model="emailSubject" placeholder="UNSW Proof Assistant - Your Login Credentials" /></td>
            </tr>
          </tbody>
        </table>

        <textarea
          v-model="emailTemplate"
          rows="12"
          placeholder="Email template"
          class="email-textarea"
        ></textarea>

        <Button variant="muted" @click="resetTemplate">Reset to Default</Button>

        <p class="description">
          Users are auto-imported from "Manage Users". Add master passwords after the second comma. Format: <code>zID,email,password</code>
        </p>

        <textarea
          v-model="studentsInput"
          rows="10"
          placeholder="z1234567,z1234567@ad.unsw.edu.au,aB3x9Kp2&#10;z7654321,z7654321@ad.unsw.edu.au,xY7mN4qR"
          class="email-textarea"
        ></textarea>

        <div v-if="students.length > 0" class="info-box success">
          <font-awesome-icon :icon="['far', 'users']" />
          <span>{{ students.length }} student(s) ready to receive emails</span>
        </div>

        <Button variant="primary" @click="sendBulk" :disabled="!canSendBulk || isSendingBulk">
          <font-awesome-icon v-if="isSendingBulk" :icon="['far', 'spinner']" spin />
          {{ isSendingBulk ? 'Sending...' : 'Send to All Students' }}
        </Button>

        <div v-if="bulkResult" class="result-box">
          <h4>Send Results:</h4>
          <p><strong>Sent:</strong> {{ bulkResult.sent }} / {{ bulkResult.sent + bulkResult.failed }}</p>
          <div v-if="bulkResult.failed > 0" class="error-list">
            <p><strong>Failed:</strong></p>
            <ul>
              <li v-for="(fail, index) in bulkResult.failed_users" :key="index">
                {{ fail.zid }} - {{ fail.error }}
              </li>
            </ul>
          </div>
        </div>
      </div>
    </Accordion>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import Button from '@/components/Button.vue'
import Input from '@/components/Input.vue'
import Accordion from '@/components/Accordion.vue'
import { useAlert } from '@/composables/useAlert'
import { createUsers as apiCreateUsers, getAllUsers, resetMasterPassword, deleteUser as apiDeleteUser, sendTestEmail, sendBulkEmails } from '@/utils/api'

const { showAlert, showConfirm } = useAlert()

// Create Users State
const userInput = ref('')
const isCreating = ref(false)

// Manage Users State
const users = ref([])
const searchQuery = ref('')
const isLoadingUsers = ref(false)
const userError = ref(null)
const passwordVisibility = ref({}) // Tracks visibility state for each user

// Email State
const smtp = ref({
  server: 'smtp.office365.com',
  port: 587,
  user: '',
  password: ''
})
const testEmail = ref('')
const studentsInput = ref('')
const emailSubject = ref('UNSW Proof Assistant - Your Login Credentials')
const emailTemplate = ref(`Hello {zid},

Welcome to the UNSW Proof Assistant!

Your login credentials are:
    zID: {zid}
    Master Password: {master_password}

You can login at the URL provided by your lecturer.

IMPORTANT NOTES:
- Your master password is permanent and can always be used to login
- You can set a custom password after logging in (optional)
- If you forget your custom password, you can always use your master password
- Keep this email safe or write down your master password

If you have any issues logging in, contact your lecturer.

---
UNSW Proof Assistant
This is an automated email. Please do not reply.`)

const isSendingTest = ref(false)
const isSendingBulk = ref(false)
const isSavingSmtp = ref(false)
const testResult = ref(null)
const bulkResult = ref(null)

// Create Users Computed
const parsedUsers = computed(() => {
  const lines = userInput.value.split('\n').filter(l => l.trim())
  const users = []

  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed) continue

    const parts = trimmed.split(',').map(p => p.trim())
    const zid = parts[0]
    const email = parts[1] || `${zid}@ad.unsw.edu.au`

    if (zid.match(/^z\d{7}$/i) && email.includes('@')) {
      users.push({ zid: zid.toLowerCase(), email })
    }
  }

  return users
})

const parseErrors = computed(() => {
  const lines = userInput.value.split('\n').filter(l => l.trim())
  const errors = []

  lines.forEach((line, index) => {
    const trimmed = line.trim()
    if (!trimmed) return

    const parts = trimmed.split(',').map(p => p.trim())
    const zid = parts[0]
    const email = parts[1] || `${zid}@ad.unsw.edu.au`

    if (!zid.match(/^z\d{7}$/i)) {
      errors.push(`Line ${index + 1}: Invalid zID format "${zid}"`)
    } else if (!email.includes('@')) {
      errors.push(`Line ${index + 1}: Invalid email "${email}"`)
    }
  })

  return errors
})

const hasValidUsers = computed(() => {
  return parsedUsers.value.length > 0 && parseErrors.value.length === 0
})

// Manage Users Computed
const filteredUsers = computed(() => {
  if (!searchQuery.value) return users.value

  const query = searchQuery.value.toLowerCase()
  return users.value.filter(u =>
    u.zid.toLowerCase().includes(query) ||
    u.email.toLowerCase().includes(query)
  )
})

const usersWithCustomPassword = computed(() => {
  return users.value.filter(u => u.has_user_password).length
})

// Email Computed
const isSmtpValid = computed(() => {
  return smtp.value.server && smtp.value.port && smtp.value.user && smtp.value.password && testEmail.value
})

const students = computed(() => {
  const lines = studentsInput.value.split('\n').filter(l => l.trim())
  const users = []

  for (const line of lines) {
    const parts = line.trim().split(',').map(p => p.trim())
    if (parts.length >= 3) {
      users.push({
        zid: parts[0],
        email: parts[1],
        master_password: parts[2]
      })
    }
  }

  return users
})

const canSendBulk = computed(() => {
  return students.value.length > 0
})

// Lifecycle
onMounted(() => {
  loadUsers()
  loadSmtpConfig()
})

// Auto-populate email credentials from manage users
watch(users, (usersList) => {
  if (usersList.length > 0) {
    studentsInput.value = usersList.map(u =>
      `${u.zid},${u.email},${u.master_password || ''}`
    ).join('\n')
  }
}, { deep: true })

// Create Users Methods
async function createUsers() {
  if (!hasValidUsers.value) return

  isCreating.value = true

  try {
    const result = await apiCreateUsers(parsedUsers.value)

    if (result && result.success) {
      userInput.value = ''

      showAlert(`Successfully created ${result.created} user(s)!`, {
        variant: 'success',
        title: 'Users Created'
      })

      // Refresh the Manage Users list
      await loadUsers()
    } else {
      throw new Error(result?.error || 'Failed to create users')
    }
  } catch (error) {
    showAlert(error.message || 'Failed to create users', {
      variant: 'error',
      title: 'Error'
    })
  } finally {
    isCreating.value = false
  }
}

// Manage Users Methods
async function loadUsers() {
  isLoadingUsers.value = true
  userError.value = null

  try {
    const result = await getAllUsers()

    if (result && result.success) {
      users.value = result.users
    } else {
      throw new Error(result?.error || 'Failed to load users')
    }
  } catch (err) {
    userError.value = err.message || 'Failed to load users'
  } finally {
    isLoadingUsers.value = false
  }
}

function togglePasswordVisibility(zid, type) {
  if (!passwordVisibility.value[zid]) {
    passwordVisibility.value[zid] = {}
  }
  passwordVisibility.value[zid][type] = !passwordVisibility.value[zid][type]
}

async function resetPassword(user) {
  const confirmed = await showConfirm(
    `Reset master password for ${user.zid}?`,
    {
      title: 'Reset Password',
      confirmText: 'Reset'
    }
  )

  if (!confirmed) return

  try {
    const result = await resetMasterPassword(user.zid)

    if (result && result.success) {
      showAlert(
        `Master password reset successfully and copied to clipboard!`,
        {
          variant: 'success',
          title: 'Password Reset'
        }
      )

      navigator.clipboard.writeText(result.new_master_password)

      // Reload users to get the updated password from backend
      await loadUsers()
    } else {
      throw new Error(result?.error || 'Failed to reset password')
    }
  } catch (err) {
    showAlert(err.message || 'Failed to reset password', {
      variant: 'error',
      title: 'Error'
    })
  }
}

async function deleteUser(user) {
  const confirmed = await showConfirm(
    `Delete user ${user.zid}? This will also delete all their proofs and cannot be undone.`,
    {
      title: 'Delete User',
      confirmText: 'Delete',
      variant: 'danger'
    }
  )

  if (!confirmed) return

  try {
    const result = await apiDeleteUser(user.zid)

    if (result && result.success) {
      showAlert(`User ${user.zid} deleted successfully`, {
        variant: 'success',
        title: 'User Deleted'
      })

      await loadUsers()
    } else {
      throw new Error(result?.error || 'Failed to delete user')
    }
  } catch (err) {
    showAlert(err.message || 'Failed to delete user', {
      variant: 'error',
      title: 'Error'
    })
  }
}

function formatDate(isoString) {
  if (!isoString) return '-'
  const date = new Date(isoString)
  return date.toLocaleString()
}

// Email Methods
async function loadSmtpConfig() {
  try {
    const result = await fetch('/api/admin/smtp-config', {
      headers: {
        'X-Admin-Password': sessionStorage.getItem('admin_password')
      }
    }).then(r => r.json())

    if (result && result.success && result.config) {
      smtp.value.server = result.config.smtp_server || ''
      smtp.value.port = result.config.smtp_port || 587
      smtp.value.user = result.config.smtp_user || ''
      smtp.value.password = result.config.smtp_password || ''
    }
  } catch (error) {
    console.error('Failed to load SMTP config:', error)
  }
}

async function saveSmtpSettings() {
  if (!isSmtpValid.value) {
    showAlert('Please fill in all SMTP fields', { variant: 'error', title: 'Error' })
    return
  }

  isSavingSmtp.value = true

  try {
    const result = await fetch('/api/admin/smtp-config', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Admin-Password': sessionStorage.getItem('admin_password')
      },
      body: JSON.stringify({
        smtp_server: smtp.value.server,
        smtp_port: smtp.value.port,
        smtp_user: smtp.value.user,
        smtp_password: smtp.value.password
      })
    }).then(r => r.json())

    if (result && result.success) {
      showAlert('SMTP settings saved successfully!', { variant: 'success', title: 'Saved' })
    } else {
      throw new Error(result?.error || 'Failed to save SMTP settings')
    }
  } catch (error) {
    showAlert(error.message || 'Failed to save SMTP settings', { variant: 'error', title: 'Error' })
  } finally {
    isSavingSmtp.value = false
  }
}

async function sendTest() {
  if (!testEmail.value) {
    testResult.value = {
      success: false,
      message: 'Please enter a test email address'
    }
    return
  }

  isSendingTest.value = true
  testResult.value = null

  try {
    const result = await sendTestEmail({
      test_email: testEmail.value
    })

    if (result && result.success) {
      testResult.value = {
        success: true,
        message: 'Test email sent successfully! Check your inbox.'
      }
    } else {
      throw new Error(result?.error || 'Failed to send test email')
    }
  } catch (error) {
    testResult.value = {
      success: false,
      message: error.message || 'Failed to send test email'
    }
  } finally {
    isSendingTest.value = false
  }
}

async function sendBulk() {
  if (!canSendBulk.value) return

  const confirmed = await showConfirm(
    `Send emails to ${students.value.length} student(s)?`,
    {
      title: 'Confirm Bulk Send',
      confirmText: 'Send Emails'
    }
  )

  if (!confirmed) return

  isSendingBulk.value = true
  bulkResult.value = null

  try {
    const result = await sendBulkEmails({
      users: students.value,
      subject: emailSubject.value || undefined,
      message_template: emailTemplate.value || undefined
    })

    if (result && result.success) {
      bulkResult.value = result

      showAlert(
        `Successfully sent ${result.sent} email(s). ${result.failed} failed.`,
        {
          variant: result.failed === 0 ? 'success' : 'warning',
          title: 'Bulk Send Complete'
        }
      )
    } else {
      throw new Error(result?.error || 'Failed to send bulk emails')
    }
  } catch (error) {
    showAlert(error.message || 'Failed to send bulk emails', {
      variant: 'error',
      title: 'Error'
    })
  } finally {
    isSendingBulk.value = false
  }
}

function resetTemplate() {
  emailSubject.value = 'UNSW Proof Assistant - Your Login Credentials'
  emailTemplate.value = `Hello {zid},

Welcome to the UNSW Proof Assistant!

Your login credentials are:
    zID: {zid}
    Master Password: {master_password}

You can login at the URL provided by your lecturer.

IMPORTANT NOTES:
- Your master password is permanent and can always be used to login
- You can set a custom password after logging in (optional)
- If you forget your custom password, you can always use your master password
- Keep this email safe or write down your master password

If you have any issues logging in, contact your lecturer.

---
UNSW Proof Assistant
This is an automated email. Please do not reply.`
}
</script>

<style scoped>
.users-and-email {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-md);
}

.accordion-content-wrapper {
  padding: var(--padding-md);
  display: flex;
  flex-direction: column;
  gap: var(--spacing-md);
}

.description {
  margin: 0;
  color: var(--border-muted);
  font-size: var(--font-size-sm);
}

.user-textarea,
.email-textarea {
  width: 100%;
  padding: var(--spacing-sm);
  border: var(--border-width) solid var(--color-text);
  border-radius: var(--border-radius);
  font-family: 'Courier New', monospace;
  font-size: var(--font-size-sm);
  resize: vertical;
}

.info-box,
.error-box,
.result-box {
  padding: var(--padding-sm);
  border-radius: var(--border-radius);
  display: flex;
  align-items: flex-start;
  gap: var(--spacing-sm);
}

.info-box {
  color: var(--color-primary);
  border: var(--border-width) solid var(--color-primary);
}

.info-box.success {
  color: var(--color-success);
  border: var(--border-width) solid var(--color-success);
}

.info-box.error {
  color: var(--color-error);
  border: var(--border-width) solid var(--color-error);
}

.error-box {
  color: var(--color-error);
  border: var(--border-width) solid var(--color-error);
}

.error-box ul {
  margin: var(--spacing-xs) 0 0 var(--spacing-md);
  font-size: var(--font-size-sm);
}

code {
  background: var(--color-muted-light);
  padding: var(--padding-xxs) var(--padding-xs);
  border-radius: var(--border-radius);
  font-family: var(--font-math);
  font-size: var(--font-size-sm);
}

code.password {
  color: var(--color-success);
  font-weight: 600;
}

.stats-table td:first-child {
  width: 220px;
  font-weight: 600;
}

.loading-state,
.error-state,
.empty-state {
  text-align: center;
  color: var(--border-muted);
  padding: var(--padding-lg);
  margin: 0;
}

.has-password {
  color: var(--color-success);
}

.no-password {
  color: var(--border-muted);
}

.result-box {
  padding: var(--padding-md);
  border-radius: var(--border-radius);
  border: var(--border-width) solid var(--border-muted);
  display: block;
}

.result-box h4 {
  margin: 0 0 var(--spacing-sm) 0;
}

.error-list {
  margin-top: var(--spacing-sm);
  color: var(--color-error);
}

.error-list ul {
  margin-left: var(--spacing-md);
  font-size: var(--font-size-sm);
}

.password-cell {
  display: flex;
  align-items: center;
  gap: var(--spacing-xs);
}

.password-cell button {
  flex-shrink: 0;
}

.password-display {
  font-family: 'Courier New', monospace;
  font-size: var(--font-size-sm);
  letter-spacing: 0.1em;
  word-break: break-all;
}

.password-hidden {
  color: var(--border-muted);
  font-size: var(--font-size-sm);
  font-style: italic;
}

</style>
