# API Reference - UNSW Proof Assistant

**Version**: 6.0
**Base URL**: `http://localhost:40000/api`
**Last Updated**: 2025-11-24

---

## Table of Contents

1. [Authentication](#authentication)
2. [Health Check](#health-check)
3. [User Authentication Endpoints](#user-authentication-endpoints)
4. [Proof Management](#proof-management)
5. [Custom Proofs](#custom-proofs)
6. [Admin Endpoints](#admin-endpoints)
7. [Setup/Configuration Endpoints](#setup-configuration-endpoints)
8. [Email Endpoints](#email-endpoints)
9. [Error Responses](#error-responses)
10. [Rate Limiting](#rate-limiting)

---

## Authentication

Most endpoints require authentication via Bearer token:

```http
Authorization: Bearer <token>
```

Admin endpoints additionally require:

```http
X-Admin-Password: <admin_password>
```

---

## Health Check

### GET /api/health

Check if the API is running.

**Authentication**: None required

**Response** (200):
```json
{
  "status": "ok",
  "timestamp": "2025-11-24T12:00:00Z"
}
```

---

## User Authentication Endpoints

### POST /api/login

Authenticate a user and create a session.

**Rate Limit**: 5 requests per minute
**Authentication**: None required

**Request Body**:
```json
{
  "zid": "z1234567",
  "password": "password123"
}
```

**Success Response** (200):
```json
{
  "token": "urlsafe_32byte_token...",
  "user": {
    "zid": "z1234567",
    "email": "z1234567@ad.unsw.edu.au",
    "created_at": "2025-11-24T10:00:00Z"
  }
}
```

**Error Responses**:
- **401 Unauthorized**: Invalid credentials
  ```json
  {
    "error": "Invalid credentials"
  }
  ```
- **429 Too Many Requests**: Rate limit exceeded
  ```json
  {
    "error": "Rate limit exceeded"
  }
  ```

**Notes**:
- Accepts either master password or user password
- Creates session with 24-hour sliding expiration
- Previous sessions for this user are invalidated

---

### POST /api/logout

End the current user session.

**Authentication**: Bearer token required

**Request Body**: None

**Success Response** (200):
```json
{
  "message": "Logged out successfully"
}
```

**Error Response** (401):
```json
{
  "error": "Unauthorized"
}
```

---

### POST /api/change-password

Change the user's custom password.

**Authentication**: Bearer token required
**Rate Limit**: 10 requests per minute

**Request Body**:
```json
{
  "currentPassword": "old_password",
  "newPassword": "new_password123"
}
```

**Success Response** (200):
```json
{
  "message": "Password changed successfully"
}
```

**Error Responses**:
- **400 Bad Request**: New password too short (< 6 chars)
  ```json
  {
    "error": "Password must be at least 6 characters"
  }
  ```
- **401 Unauthorized**: Current password incorrect
  ```json
  {
    "error": "Current password is incorrect"
  }
  ```

**Notes**:
- Only affects user password (not master password)
- Master password can still be used after change
- Password is bcrypt hashed before storage

---

### POST /api/request-password

Request password recovery email.

**Rate Limit**: 3 requests per hour
**Authentication**: None required

**Request Body**:
```json
{
  "zid": "z1234567"
}
```

**Success Response** (200):
```json
{
  "message": "Password recovery email sent"
}
```

**Error Responses**:
- **404 Not Found**: User doesn't exist
  ```json
  {
    "error": "User not found"
  }
  ```
- **500 Server Error**: Email sending failed
  ```json
  {
    "error": "Failed to send email"
  }
  ```

**Notes**:
- Sends master password via email
- Requires SMTP configuration
- Only works if user has email on file

---

## Proof Management

### POST /api/proof

Save or update a proof.

**Authentication**: Bearer token required

**Request Body**:
```json
{
  "problemId": "1.01",
  "steps": [
    {
      "expression": "p ∨ q",
      "rule": {
        "name": "comm_or",
        "text": "Commutativity of ∨"
      }
    }
  ],
  "completed": false,
  "theory": "propositional_logic"
}
```

**Success Response** (200):
```json
{
  "message": "Proof saved successfully",
  "last_updated": "2025-11-24T12:30:45Z"
}
```

**Error Responses**:
- **400 Bad Request**: Invalid data format
- **401 Unauthorized**: No valid session

**Notes**:
- Creates or updates existing proof
- Steps are validated on frontend
- Timestamp updated on each save
- Completed flag tracks if proof is finished

---

### GET /api/proof/:problemId

Retrieve a specific proof.

**Authentication**: Bearer token required
**URL Parameters**: `problemId` (e.g., "1.01", "2.15")

**Success Response** (200):
```json
{
  "proof": {
    "problem_id": "1.01",
    "steps": [...],
    "completed": true,
    "theory": "propositional_logic",
    "last_updated": "2025-11-24T12:30:45Z"
  }
}
```

**Error Responses**:
- **404 Not Found**: Proof doesn't exist
  ```json
  {
    "error": "Proof not found"
  }
  ```

---

### GET /api/proofs

Get all proofs for the authenticated user.

**Authentication**: Bearer token required

**Success Response** (200):
```json
{
  "proofs": [
    {
      "problem_id": "1.01",
      "steps": [...],
      "completed": true,
      "theory": "propositional_logic",
      "last_updated": "2025-11-24T12:30:45Z"
    },
    ...
  ]
}
```

---

## Custom Proofs

### POST /api/custom-proof

Save or update a custom proof.

**Authentication**: Bearer token required

**Request Body**:
```json
{
  "theory": "boolean_algebra",
  "name": "De Morgan 1",
  "lhs": "¬(p ∧ q)",
  "rhs": "¬p ∨ ¬q",
  "steps": [...],
  "completed": true,
  "selectedLawIds": ["boolean:absorption"]
}
```

**Success Response** (200):
```json
{
  "message": "Custom proof saved successfully",
  "last_updated": "2025-11-24T12:35:00Z"
}
```

**Error Responses**:
- **400 Bad Request**: Invalid proof data
- **409 Conflict**: Name already exists

**Notes**:
- Name must be unique per theory for the user
- Completed proofs can be used as laws in other proofs
- `selectedLawIds` tracks dependencies

---

### GET /api/custom-proof/:theory/:name

Retrieve a specific custom proof.

**Authentication**: Bearer token required
**URL Parameters**:
- `theory`: Theory ID (e.g., "set_theory")
- `name`: Proof name (URL encoded)

**Success Response** (200):
```json
{
  "custom_proof": {
    "theory": "boolean_algebra",
    "name": "De Morgan 1",
    "lhs": "¬(p ∧ q)",
    "rhs": "¬p ∨ ¬q",
    "steps": [...],
    "completed": true,
    "selected_law_ids": ["boolean:absorption"],
    "created_at": "2025-11-24T10:00:00Z",
    "last_updated": "2025-11-24T12:35:00Z"
  }
}
```

---

### GET /api/custom-proofs

Get all custom proofs for the authenticated user.

**Authentication**: Bearer token required

**Success Response** (200):
```json
{
  "custom_proofs": [
    {
      "theory": "boolean_algebra",
      "name": "De Morgan 1",
      "lhs": "¬(p ∧ q)",
      "rhs": "¬p ∨ ¬q",
      "steps": [...],
      "completed": true,
      "selected_law_ids": [],
      "created_at": "2025-11-24T10:00:00Z",
      "last_updated": "2025-11-24T12:35:00Z"
    },
    ...
  ]
}
```

---

### DELETE /api/custom-proof/:theory/:name

Delete a custom proof.

**Authentication**: Bearer token required
**URL Parameters**:
- `theory`: Theory ID
- `name`: Proof name

**Success Response** (200):
```json
{
  "message": "Custom proof deleted successfully"
}
```

**Error Responses**:
- **400 Bad Request**: Proof is used in other proofs
  ```json
  {
    "error": "Cannot delete: proof is used in other proofs",
    "dependencies": ["proof1", "proof2"]
  }
  ```
- **404 Not Found**: Proof doesn't exist

**Notes**:
- Checks for dependencies before deletion
- Cannot delete if used as a law in other proofs

---

### GET /api/custom-laws?theory=:theoryId

Get completed custom proofs that can be used as laws.

**Authentication**: Bearer token required
**Query Parameters**: `theory` (required)

**Success Response** (200):
```json
{
  "laws": [
    {
      "name": "boolean:demorgan1",
      "text": "De Morgan 1",
      "LHS": "¬(p ∧ q)",
      "RHS": "¬p ∨ ¬q",
      "isCustom": true,
      "level": 1
    },
    ...
  ]
}
```

**Notes**:
- Only returns completed custom proofs
- Formatted as laws for use in proof interface
- Filtered by specified theory

---

## Admin Endpoints

All admin endpoints require both Bearer token AND admin password header.

### POST /api/admin/verify

Verify admin password.

**Rate Limit**: 10 requests per minute
**Authentication**: Admin password header only

**Headers**:
```http
X-Admin-Password: admin_password_here
```

**Success Response** (200):
```json
{
  "valid": true
}
```

**Error Response** (401):
```json
{
  "valid": false
}
```

---

### POST /api/admin/users

Create users in bulk.

**Authentication**: Bearer token + Admin password
**Rate Limit**: 10 requests per minute

**Headers**:
```http
Authorization: Bearer <token>
X-Admin-Password: <admin_password>
```

**Request Body**:
```json
{
  "users": [
    {
      "zid": "z1234567",
      "email": "z1234567@ad.unsw.edu.au"
    },
    {
      "zid": "z7654321",
      "email": "z7654321@ad.unsw.edu.au"
    }
  ]
}
```

**Success Response** (200):
```json
{
  "message": "Users created successfully",
  "created": 2,
  "users": [
    {
      "zid": "z1234567",
      "email": "z1234567@ad.unsw.edu.au",
      "master_password": "<master-password>"
    },
    {
      "zid": "z7654321",
      "email": "z7654321@ad.unsw.edu.au",
      "master_password": "<master-password>"
    }
  ]
}
```

**Error Responses**:
- **400 Bad Request**: Invalid user data
- **409 Conflict**: User already exists

**Notes**:
- Master passwords auto-generated (8 chars)
- Returns plain text passwords for distribution
- Sends passwords to frontend for bulk email

---

### GET /api/admin/users

List all users.

**Authentication**: Bearer token + Admin password

**Success Response** (200):
```json
{
  "users": [
    {
      "zid": "z1234567",
      "email": "z1234567@ad.unsw.edu.au",
      "created_at": "2025-11-24T10:00:00Z",
      "last_password_change": "2025-11-24T11:00:00Z"
    },
    ...
  ]
}
```

**Notes**:
- Does NOT return passwords (security)
- Includes account metadata

---

### GET /api/admin/user/:zid/master-password

Get user's master password.

**Authentication**: Bearer token + Admin password

**Success Response** (200):
```json
{
  "zid": "z1234567",
  "master_password": "<master-password>"
}
```

**Notes**:
- Returns plain text master password
- Used for password recovery support

---

### POST /api/admin/user/:zid/reset-master-password

Reset user's master password.

**Authentication**: Bearer token + Admin password

**Success Response** (200):
```json
{
  "message": "Master password reset successfully",
  "zid": "z1234567",
  "master_password": "<master-password>"
}
```

**Notes**:
- Generates new 8-character password
- User password (if set) remains unchanged
- Returns new password for distribution

---

### DELETE /api/admin/user/:zid

Delete a user and all their data.

**Authentication**: Bearer token + Admin password

**Success Response** (200):
```json
{
  "message": "User deleted successfully"
}
```

**Error Response** (404):
```json
{
  "error": "User not found"
}
```

**Notes**:
- Cascades to sessions, proofs, and custom proofs
- Permanent deletion - cannot be undone

---

## Setup/Configuration Endpoints

All setup endpoints require admin password header.

### GET /api/setup/config

Get application configuration.

**Authentication**: Admin password header

**Success Response** (200):
```json
{
  "title": "COMP9020 Foundations of Computer Science",
  "tool": "Proof Assistant 2.0",
  "ui": {
    "navbar": true,
    "logo": true,
    "colors": {
      "primary": "#f2a922",
      ...
    }
  },
  ...
}
```

---

### PUT /api/setup/config

Update application configuration.

**Authentication**: Admin password header

**Request Body**: Complete config object (see config.json structure)

**Success Response** (200):
```json
{
  "message": "Configuration updated successfully"
}
```

**Notes**:
- Backs up old config to `public/defaults/config.backup`
- Validates JSON structure before saving

---

### GET /api/setup/theories
### PUT /api/setup/theories

Get or update theory definitions.

**Authentication**: Admin password header
**Structure**: Array of theory objects (see theories.json)

---

### GET /api/setup/problems
### PUT /api/setup/problems

Get or update problem definitions.

**Authentication**: Admin password header
**Structure**: Problem array (see problems.json)

---

### GET /api/setup/default-rules
### PUT /api/setup/default-rules

Get or update default rules per theory.

**Authentication**: Admin password header
**Structure**: Rules object organised by theory

---

## Email Endpoints

### GET /api/admin/smtp-config

Get SMTP configuration.

**Authentication**: Bearer token + Admin password

**Success Response** (200):
```json
{
  "host": "smtp.gmail.com",
  "port": 587,
  "username": "your.address@gmail.com",
  "use_tls": true
}
```

**Notes**:
- Password not returned (security)
- Returns current configuration from .env

---

### POST /api/admin/smtp-config

Save SMTP configuration.

**Authentication**: Bearer token + Admin password

**Request Body**:
```json
{
  "host": "smtp.gmail.com",
  "port": 587,
  "username": "your.address@gmail.com",
  "password": "app_password_here",
  "use_tls": true
}
```

**Success Response** (200):
```json
{
  "message": "SMTP configuration saved successfully"
}
```

**Notes**:
- Saves to backend/.env file
- Password stored securely in environment

---

### POST /api/admin/email/send-test

Send a test email.

**Authentication**: Bearer token + Admin password

**Request Body**:
```json
{
  "to": "test@example.com",
  "subject": "Test Email",
  "body": "This is a test message."
}
```

**Success Response** (200):
```json
{
  "message": "Test email sent successfully"
}
```

**Error Response** (500):
```json
{
  "error": "Failed to send email",
  "details": "SMTP authentication failed"
}
```

---

### POST /api/admin/email/send-bulk

Send master passwords to multiple users.

**Authentication**: Bearer token + Admin password

**Request Body**:
```json
{
  "users": [
    {
      "zid": "z1234567",
      "email": "z1234567@ad.unsw.edu.au",
      "master_password": "<master-password>"
    },
    ...
  ],
  "subject": "Your Proof Assistant Password",
  "message_template": "Hello {zid},\n\nYour password is: {master_password}"
}
```

**Success Response** (200):
```json
{
  "message": "Bulk emails queued successfully",
  "queued": 50,
  "sent": 45,
  "failed": ["z9999999"]
}
```

**Notes**:
- Emails queued for background processing
- Exponential backoff retry: 5min, 15min, 45min
- Template supports `{zid}` and `{master_password}` placeholders

---

## Error Responses

### Standard Error Format

All errors follow this format:

```json
{
  "error": "Human-readable error message",
  "details": "Optional technical details",
  "code": "ERROR_CODE"
}
```

### HTTP Status Codes

| Code | Meaning | When Used |
|------|---------|-----------|
| 200 | OK | Successful request |
| 400 | Bad Request | Invalid input data |
| 401 | Unauthorized | Missing/invalid auth token |
| 403 | Forbidden | Insufficient permissions |
| 404 | Not Found | Resource doesn't exist |
| 409 | Conflict | Resource already exists |
| 429 | Too Many Requests | Rate limit exceeded |
| 500 | Server Error | Unexpected server error |

### Common Error Codes

- `INVALID_CREDENTIALS` - Login failed
- `TOKEN_EXPIRED` - Session expired (24 hours)
- `RATE_LIMIT_EXCEEDED` - Too many requests
- `INVALID_INPUT` - Request validation failed
- `NOT_FOUND` - Resource not found
- `PERMISSION_DENIED` - Admin access required
- `DEPENDENCY_ERROR` - Cannot delete (in use)

---

## Rate Limiting

### Default Limits

| Endpoint | Limit | Window |
|----------|-------|--------|
| All endpoints | 100 req | 1 minute |
| POST /api/login | 5 req | 1 minute |
| POST /api/request-password | 3 req | 1 hour |
| POST /api/admin/verify | 10 req | 1 minute |
| Admin endpoints | 10 req | 1 minute |

### Rate Limit Headers

Responses include rate limit information:

```http
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1732464000
```

### Rate Limit Response

When limit exceeded:

```json
{
  "error": "Rate limit exceeded",
  "retry_after": 45
}
```

**HTTP Status**: 429 Too Many Requests

---

## Configuration

Rate limits are configurable via environment variables:

```bash
RATE_LIMIT_DEFAULT=100 per minute
RATE_LIMIT_ADMIN=10 per minute
```

---

## Testing

### cURL Examples

**Login:**
```bash
curl -X POST http://localhost:40000/api/login \
  -H "Content-Type: application/json" \
  -d '{"zid":"z1234567","password":"password123"}'
```

**Get Proofs:**
```bash
curl http://localhost:40000/api/proofs \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**Admin Verify:**
```bash
curl -X POST http://localhost:40000/api/admin/verify \
  -H "X-Admin-Password: ADMIN_PASSWORD"
```

---

## Postman Collection

A Postman collection with all endpoints is available in the repository:
`/docs/postman_collection.json`

---

**Last Updated**: 2025-11-24
**API Version**: 6.0
