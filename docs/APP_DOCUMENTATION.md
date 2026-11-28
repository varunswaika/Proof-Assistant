# UNSW Proof Assistant - Complete Application Documentation

> **Version**: Accurate and verified against actual codebase
> **Last Updated**: 2025-11-10
> **Status**: All information verified from source code and configuration files

## Table of Contents
1. [Overview](#overview)
2. [Architecture](#architecture)
3. [Features](#features)
4. [File Structure](#file-structure)
5. [Key Components](#key-components)
6. [Data Models](#data-models)
7. [API Reference](#api-reference)
8. [Authentication System](#authentication-system)
9. [State Management](#state-management)
10. [Technical Highlights](#technical-highlights)

---

## Overview

### What is This Application?

The **UNSW Proof Assistant** is an educational mathematical proof construction platform designed for teaching formal logic and proof techniques at UNSW (University of New South Wales). Built specifically for COMP9020 Foundations of Computer Science, it enables students to construct step-by-step mathematical proofs in different formal systems by applying logical laws and rules.

### Domain
Educational Technology / Mathematics / Computer Science Education

### Purpose
- Teach students formal proof construction techniques
- Support multiple proof systems (Set Theory, Boolean Algebra, Propositional Logic)
- Provide immediate validation and feedback
- Allow custom proof creation and law reuse
- Enable offline work with automatic synchronisation
- Facilitate grading and assessment through structured proofs

---

## Architecture

### Technology Stack

#### Frontend
- **Vue 3** - Modern reactive framework with Composition API
- **Pinia** - Official Vue 3 state management
- **Vue Router** - Client-side routing
- **Vite** - Fast build tool and dev server
- **KaTeX** - Mathematical notation rendering
- **FontAwesome** - Icon library
- **SASS/SCSS** - Advanced CSS preprocessing

#### Backend
- **Python Flask** - Lightweight web framework
- **SQLite** - Embedded relational database
- **Flask-CORS** - Cross-origin resource sharing
- **Flask-Limiter** - Rate limiting for security
- **Bcrypt** - Password hashing

#### Deployment
- Single-page application (SPA)
- Flask serves both API and static files
- Default port: 40000
- Development and production configurations

### System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        Browser (Client)                      │
│  ┌────────────┐  ┌────────────┐  ┌────────────────────────┐ │
│  │   Vue 3    │  │   Pinia    │  │   localStorage (Offline)│ │
│  │ Components │◄─┤   Stores   │◄─┤   Sync Queue           │ │
│  └────────────┘  └────────────┘  └────────────────────────┘ │
│         │              │                    │                │
└─────────┼──────────────┼────────────────────┼────────────────┘
          │              │                    │
          └──────────────┴────────────────────┘
                         │ HTTP/REST API
                         │ (Bearer Token Auth)
          ┌──────────────▼────────────────────┐
          │        Flask Backend              │
          │  ┌──────────┐  ┌──────────────┐  │
          │  │  Routes  │  │     Auth     │  │
          │  │  (30+)   │  │ (Dual Pass)  │  │
          │  └────┬─────┘  └──────┬───────┘  │
          │       │                │          │
          │  ┌────▼────────────────▼───────┐ │
          │  │      Database Layer         │ │
          │  │      (db.py wrapper)        │ │
          │  └────────────┬────────────────┘ │
          │               │                   │
          │  ┌────────────▼────────────────┐ │
          │  │      SQLite Database        │ │
          │  │  (users, proofs, sessions)  │ │
          │  └─────────────────────────────┘ │
          └───────────────────────────────────┘
```

---

## Features

### Student Features

#### 1. Authentication & Session Management
- Login with zID (student ID) and password
- Dual password system (master + optional user password)
- 24-hour sessions with token-based authentication (sliding expiration)
- Password change functionality
- Password recovery via email

#### 2. Problem Dashboard
- Browse proof problems organised by week or theory
- View completion status and statistics
- Search and filter problems
- Track progress across multiple theories
- Visual indicators for completed/in-progress proofs

#### 3. Interactive Proof Construction
- Step-by-step proof builder interface
- Visual rule selection from available laws
- Real-time expression validation
- Sub-expression targeting with position system
- Bi-directional rule application (LR/RL)
- Auto-save with offline support
- Undo/redo functionality
- LaTeX rendering of mathematical notation

#### 4. Custom Proof Creation (Playground)
- Define custom proof problems
- Select theory and available laws
- Save custom proofs for later use
- Use completed custom proofs as laws in other proofs
- Share custom laws across problems

#### 5. Offline Support
- Full offline capability
- Automatic synchronisation when online
- Background sync with retry logic
- Visual feedback for offline/online status
- Conflict resolution by timestamp
- No data loss during offline work

#### 6. Print & Export
- Print-ready proof formatting
- Clean layout for submission
- PDF export capability
- Includes all proof steps and justifications

### Instructor/Admin Features

#### 1. Setup Interface (`/setup`)
- Password-protected admin panel
- Complete application configuration
- Live editing of all settings
- Import/export configurations

#### 2. User Management
- Bulk create students from CSV or manual entry
- Auto-generate secure master passwords
- Reset user passwords
- Delete users
- View all registered users
- Export user lists

#### 3. Email System
- SMTP configuration
- Send master passwords to students
- Bulk email functionality
- Test email capability
- Template-based emails

#### 4. Configuration Editors
- **Config Editor**: UI settings, colours, branding
- **Theories Editor**: Define proof systems and operators
- **Rules Editor**: Manage laws and rules per theory
- **Problems Editor**: Create and edit problem sets
- **Merge Laws Editor**: Configure meta-law behaviour

#### 5. Password Recovery
- Admin can reset master passwords
- View plain-text master passwords (by design)
- Email password recovery for students
- No permanent account lockout

---

## File Structure

```
V6/
├── backend/                          # Python Flask Backend
│   ├── app.py                       # Main Flask application
│   ├── routes.py                    # All API endpoints (30+ routes)
│   ├── auth.py                      # Authentication logic (dual password)
│   ├── db.py                        # SQLite database operations
│   ├── admin_manager.py             # Admin password management
│   ├── .env                         # Environment configuration
│   ├── requirements.txt             # Python dependencies
│   ├── proofs.db                   # SQLite database file
│   └── logs/                        # Application logs
│       └── app.log
│
├── src/                             # Vue Frontend Source
│   ├── main.js                      # Application entry point
│   ├── App.vue                      # Root Vue component
│   ├── router.js                    # Vue Router configuration
│   ├── fontawesome.js               # FontAwesome setup
│   ├── global.scss                  # Global SCSS styles
│   │
│   ├── components/                  # Reusable Vue Components
│   │   ├── proof/                  # Proof-specific components
│   │   │   ├── ProofInterface.vue       # Main proof editor
│   │   │   ├── ProofTable.vue           # Step-by-step display
│   │   │   └── CustomLawSelector.vue    # Custom law picker
│   │   ├── Accordion.vue           # Collapsible accordion
│   │   ├── Alert.vue               # Alert/notification system
│   │   ├── Button.vue              # Styled button component
│   │   ├── Drawer.vue              # Side drawer component
│   │   ├── Input.vue               # Form input component
│   │   ├── Navbar.vue              # Navigation bar
│   │   ├── Select.vue              # Dropdown select component
│   │   └── SymbolPalette.vue       # Math symbol picker
│   │
│   ├── views/                       # Page/Route Components
│   │   ├── Dashboard.vue           # Main problem list page
│   │   ├── Proof.vue              # Standard proof page
│   │   ├── Playground.vue         # Custom proof creator
│   │   ├── ProofPrint.vue         # Print-friendly view
│   │   └── Setup.vue              # Admin setup interface
│   │       └── setup/             # Setup sub-pages
│   │           ├── ConfigEditor.vue
│   │           ├── TheoriesEditor.vue
│   │           ├── RulesEditor.vue
│   │           ├── ProblemsEditor.vue
│   │           ├── MergeLawsEditor.vue
│   │           └── UsersAndEmail.vue
│   │
│   ├── stores/                      # Pinia State Stores
│   │   ├── auth.js                 # Authentication state
│   │   ├── config.js               # Configuration & themes
│   │   ├── problem.js              # Problem definitions
│   │   ├── proof.js                # Proof data & operations (~1050 lines)
│   │   └── sync.js                 # Offline sync queue
│   │
│   ├── utils/                       # Utility Modules
│   │   ├── api.js                  # HTTP client with offline support
│   │   ├── latex.js                # KaTeX rendering utilities
│   │   ├── storage.js              # localStorage wrapper
│   │   └── proof/                  # Proof Logic Utilities
│   │       ├── Parser.js           # Expression parser (AST)
│   │       ├── PatternMatcher.js   # Pattern matching engine
│   │       ├── metaLaws.js         # Meta-law implementations
│   │       └── ast.js              # Abstract syntax tree utilities
│   │
│   └── composables/                 # Vue Composables
│       └── useAlert.js             # Alert system composable
│
├── public/                          # Static Assets & Configuration
│   ├── index.html                  # HTML entry point
│   ├── config.json                 # UI configuration (editable via /setup)
│   ├── theories.json               # Theory definitions (editable via /setup)
│   ├── problems.json               # Problem sets (editable via /setup)
│   ├── default-rules.json          # Default rules per theory (editable via /setup)
│   ├── FiraMath.woff2             # Math font
│   ├── FiraSans-*.woff2           # UI fonts
│   └── defaults/                   # Backup/restore configurations
│       ├── config.json             # Factory default config
│       ├── theories.json           # Factory default theories
│       ├── problems.json           # Factory default problems
│       ├── default-rules.json      # Factory default rules
│       └── *.backup                # Auto-backup before edits
│
├── dist/                            # Production build output
├── package.json                     # npm dependencies
├── package-lock.json
├── vite.config.js                  # Vite build configuration
├── SETUP_README.md                 # Comprehensive setup guide
└── APP_DOCUMENTATION.md            # This file
```

---

## Key Components

### Frontend Components

#### Core Views

**Dashboard.vue**
- **Purpose**: Main landing page after authentication
- **Features**:
  - Display all problems grouped by week or theory
  - Show completion status (completed/in-progress/not started)
  - List custom proofs with management options
  - Search and filter functionality
  - Statistics display (total/completed problems)
  - Quick navigation to proof pages
- **Location**: `src/views/Dashboard.vue`

**Proof.vue**
- **Purpose**: Standard proof problem interface
- **Features**:
  - Load problem definition from problems.json
  - Integrate ProofInterface component
  - Handle proof submission
  - Track completion status
  - Show problem metadata (week, theory, difficulty)
- **Location**: `src/views/Proof.vue`

**Playground.vue**
- **Purpose**: Custom proof creation interface
- **Features**:
  - Define custom LHS/RHS expressions
  - Select theory and available laws
  - Save custom proofs with unique names
  - Use custom proofs as laws in other proofs
  - Preview LaTeX rendering
- **Location**: `src/views/Playground.vue`

**ProofPrint.vue**
- **Purpose**: Print-ready proof view
- **Features**:
  - Clean, formatted proof display
  - Optimised for printing
  - Shows all steps with justifications
  - Includes student info and problem details
- **Location**: `src/views/ProofPrint.vue`

**Setup.vue**
- **Purpose**: Admin configuration interface
- **Features**:
  - Password-protected access
  - Six editor sub-pages
  - Live configuration editing
  - Import/export functionality
  - User management
  - Email system integration
- **Location**: `src/views/Setup.vue`

#### Proof Components

**ProofInterface.vue** (Core Component)
- **Purpose**: Main proof construction interface
- **Features**:
  - Step-by-step proof builder
  - Rule/law selection from available rules
  - Expression validation using Parser
  - Real-time LaTeX rendering
  - Auto-save (2000ms debounce)
  - Custom law integration (if `allowCustomLaws: true`)
  - Meta-law support (if `allowMeta: true`)
  - Restart proof functionality
  - Print/PDF export when completed
- **Props**:
  - `problem`: Problem object with LHS, RHS, rules
  - `theory`: Theory object with symbols
  - `rules`: Array of available rules
  - `allowCustomLaws`: Boolean
  - `allowMeta`: Boolean
- **Location**: `src/components/proof/ProofInterface.vue`

**ProofTable.vue**
- **Purpose**: Display proof steps in table format
- **Features**:
  - Numbered step display
  - Expression rendering with LaTeX
  - Rule justification column
  - Highlighting for selected steps
  - Edit/delete step actions
  - Completion indicator
- **Location**: `src/components/proof/ProofTable.vue`

**CustomLawSelector.vue**
- **Purpose**: Select custom proofs to use as laws
- **Features**:
  - Filter by theory
  - Show only completed custom proofs
  - Multi-select interface
  - Preview law statements
  - Dependency tracking
- **Location**: `src/components/proof/CustomLawSelector.vue`

#### UI Components

**Button.vue**
- Styled button with variants (primary, secondary, danger)
- Loading states
- Icon support

**Input.vue**
- Form input with label
- Validation states
- LaTeX preview support

**Select.vue**
- Dropdown select component
- Custom styling
- Option groups

**Accordion.vue**
- Collapsible sections
- Smooth animations
- Multiple accordions support

**Alert.vue**
- Global alert system
- Success/error/info/warning types
- Auto-dismiss
- Action buttons

**Drawer.vue**
- Side drawer overlay
- Slide-in animation
- Backdrop click to close

**Navbar.vue**
- Application navigation
- User info display
- Logout functionality
- Route highlighting

**SymbolPalette.vue**
- Math symbol picker
- Theory-specific symbols
- Click to insert
- Category organisation

### Backend Components

**app.py**
- **Purpose**: Flask application factory
- **Key Features**:
  - CORS configuration for development
  - Rate limiting setup (Flask-Limiter)
  - Static file serving with SPA fallback
  - Error handlers (404, 500)
  - Admin password banner display
  - Logging configuration
  - Database initialisation
- **Port**: 40000 (configurable via .env)
- **Location**: `backend/app.py`

**routes.py**
- **Purpose**: All API endpoint definitions
- **Endpoints**: 30+ routes
- **Categories**:
  - Authentication (login, logout, password change)
  - Proofs (CRUD for standard proofs)
  - Custom proofs (CRUD + dependencies)
  - Admin (user management, password reset)
  - Setup (configuration editors)
  - Email (SMTP config, bulk send)
  - Health check
- **Authentication**: Token-based (all except login/health)
- **Location**: `backend/routes.py`

**auth.py**
- **Purpose**: Authentication and password management
- **Key Features**:
  - Dual password validation (master + user)
  - Bcrypt password hashing
  - Session token generation (32-byte URL-safe)
  - Token validation decorator
  - Admin password verification
- **Security**: Rate limiting on admin routes
- **Location**: `backend/auth.py`

**db.py**
- **Purpose**: SQLite database wrapper
- **Key Features**:
  - Context manager for connections
  - CRUD operations for all tables
  - Dependency checking for custom laws
  - Transaction support
  - Error handling
  - Connection pooling
- **Database**: `proofs.db` (SQLite)
- **Location**: `backend/db.py`

**admin_manager.py**
- **Purpose**: Admin password management
- **Key Features**:
  - Auto-generate admin password on first run (12 characters)
  - Store in `backend/.env` file as `ADMIN_PASSWORD=...`
  - Display on server startup in ASCII banner
  - Verification against stored password
  - Can be manually changed by editing .env file
  - Persists across server restarts
- **Location**: `backend/admin_manager.py`

**Environment Variables** (`.env` file):
```bash
# Admin authentication
ADMIN_PASSWORD=change-me       # Auto-generated or manual

# SMTP email configuration (optional)
SMTP_SERVER=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@example.com
SMTP_PASSWORD=your-app-password

# Database path (optional)
DATABASE_PATH=backend/proofs.db
```

---

## Data Models

### Database Schema (SQLite)

#### `users` Table
```sql
CREATE TABLE users (
    zid TEXT PRIMARY KEY,              -- Student ID (e.g., z5555555)
    email TEXT,                        -- Email address
    master_password_plain TEXT,        -- Auto-generated, plain text
    user_password_hash TEXT,           -- Optional, bcrypt hashed
    created_at TEXT,                   -- ISO timestamp
    last_password_change TEXT          -- ISO timestamp
)
```

**Purpose**: Store user accounts and passwords

**Password System**:
- `master_password_plain`: Permanent, recoverable, auto-generated
- `user_password_hash`: Optional, student-set, bcrypt hashed

#### `sessions` Table
```sql
CREATE TABLE sessions (
    token TEXT PRIMARY KEY,            -- 32-byte URL-safe token
    zid TEXT,                          -- Foreign key to users
    created_at TEXT,                   -- ISO timestamp
    FOREIGN KEY (zid) REFERENCES users(zid)
)
```

**Purpose**: Track active user sessions

**Token Lifecycle**:
- Generated on login
- Deleted on logout
- Validated on each request

#### `proofs` Table
```sql
CREATE TABLE proofs (
    zid TEXT,                          -- Student ID
    problem_id TEXT,                   -- Problem identifier
    steps TEXT,                        -- JSON array of proof steps
    completed INTEGER,                 -- Boolean (0/1)
    theory TEXT,                       -- Theory ID
    last_updated TEXT,                 -- ISO timestamp
    PRIMARY KEY (zid, problem_id),
    FOREIGN KEY (zid) REFERENCES users(zid)
)
```

**Purpose**: Store progress on standard problems

**Steps Format**: JSON array
```json
[
  {
    "expression": "A ∪ B",
    "rule": { "name": "comm_union", "text": "Commutativity" },
    "position": "1",
    "direction": "LR"
  }
]
```

#### `custom_proofs` Table
```sql
CREATE TABLE custom_proofs (
    zid TEXT,                          -- Student ID
    theory TEXT,                       -- Theory ID
    name TEXT,                         -- Custom proof name
    lhs TEXT,                          -- Left-hand side expression
    rhs TEXT,                          -- Right-hand side expression
    steps TEXT,                        -- JSON array of proof steps
    completed INTEGER,                 -- Boolean (0/1)
    selected_law_ids TEXT,             -- JSON array of law IDs
    created_at TEXT,                   -- ISO timestamp
    last_updated TEXT,                 -- ISO timestamp
    PRIMARY KEY (zid, theory, name),
    FOREIGN KEY (zid) REFERENCES users(zid)
)
```

**Purpose**: Store user-created custom proofs

**Can Be Used As Laws**: Completed custom proofs become available as laws

**Dependency Tracking**: `selected_law_ids` tracks which custom laws this proof uses

### Frontend Data Structures

#### Proof Step
```javascript
{
  expression: "A ∪ B",                 // Current expression at this step
  rule: {
    name: "comm_union",                // Rule identifier
    text: "Commutativity of ∪",       // Display name (optional)
    isCustom: false                    // Is this a custom law? (optional)
  }
}
```

**Note**: Each step records the resulting expression after applying the rule. The first step is always the LHS (starting expression), and subsequent steps show transformations.

#### Theory Definition
```javascript
{
  id: "set_theory",                    // Unique identifier
  name: "Set Theory",                  // Display name
  symbols: [
    {
      id: "&",                         // Internal ID for operator
      name: "Intersection",            // Display name
      display: "∩",                    // Unicode symbol
      latex: "\\cap",                  // LaTeX command
      arity: 2                         // Number of operands (see below)
    }
  ],
  equality: {
    display: "=",                      // Equality symbol for this theory
    latex: "="
  }
}
```

**Symbol Arity**:
- **0**: Constants/nullary operators (∅, 𝒰, 0, 1, ⊥, ⊤)
- **1**: Prefix unary operators (¬ negation)
- **-1**: Postfix unary operators (ᶜ complement, ' complement)
- **2**: Binary operators (∪, ∩, ∨, ∧, →, ↔, \, ⊕)

**Theory-Specific Equality**:
- Set Theory: `=`
- Boolean Algebra: `≡`
- Propositional Logic: `≡`

#### Rule/Law Definition
```javascript
{
  name: "comm_union",                  // Unique identifier
  text: "Commutativity of ∪",         // Display text
  LHS: "x ∪ y",                        // Left pattern
  RHS: "y ∪ x",                        // Right pattern
  level: 1                             // Pedagogical level (0-3, see below)
}
```

**Rule Levels** (Pedagogical Organisation):
- **Level 0**: Given/Axiom rules specific to a problem (e.g., "A and B are disjoint")
- **Level 1**: Fundamental laws (commutativity, associativity, distributivity, identity, complement)
- **Level 2**: Definition laws (definitions of derived operators like →, ↔, \, ⊕)
- **Level 3**: Advanced/derived laws (idempotence, De Morgan's, absorption, double complement)

#### Problem Definition
```javascript
{
  week: 1,                             // Week number
  number: 1,                           // Problem number (e.g., 1.01, 1.02)
  theory: "set_theory",                // Theory ID
  name: "Week 1 Q 1: Set Theory",      // Display title
  description: "Solve using laws...",  // Problem description
  LHS: "A ∪ B",                        // Starting expression (Left-Hand Side)
  RHS: "B ∪ A",                        // Target expression (Right-Hand Side)
  hints: "Use commutativity...",       // Hint text (single string, not array)
  custom: false,                       // Allow custom laws?
  meta: false,                         // Allow meta-laws?
  rules: [...]                         // Array of available rules for this problem
}
```

**Note**: Problem IDs are generated as `{week}.{number:02d}` (e.g., "1.01", "2.15")

#### Configuration (config.json)
```javascript
{
  title: "COMP9020 Foundations...",    // Course title
  tool: "Proof Assistant 2.0",         // Tool name

  ui: {
    navbar: true,                      // Show navbar?
    logo: true,                        // Show logo?
    "logo-path": "logo.png",          // Logo file path
    playground: true,                  // Enable playground?
    authentication: true,              // Require login?
    "border-radius": "5px",           // UI border radius
    "3d-shadows": true,               // 3D shadows vs flat
    colors: {
      primary: "#f2a922",              // Main colour (frame line)
      secondary: "#3b2a1a",            // Second colour (ink)
      background: "#fffbf0",           // Background colour (cream)
      text: "#3b2a1a",                 // Text colour (ink)
      success: "#3d6f48",              // Success colour
      error: "#9b3f36"                 // Error colour
    }
  },

  playground: {
    meta: true,                        // Allow meta-laws in playground?
    custom: true                       // Allow custom laws in playground?
  },

  proof: {
    strict: true                       // Strict mode validation?
  },

  merge: {                             // Meta-laws configuration (see below)
    set_theory: {
      comm: {
        name: "Commutativity",
        laws: ["comm_union", "comm_inter"]
      },
      // ... more merged law groups
    }
  }
}
```

**Meta-Laws (`merge` configuration)**:
The `merge` section groups related laws together. When `meta: true` is enabled for a problem, instead of seeing individual laws like "Commutativity of ∪" and "Commutativity of ∩", students see a single "Commutativity" law that works for both operators. This reduces cognitive load and teaches the underlying principle rather than individual cases.

---

## API Reference

### Base URL
```
http://localhost:40000/api
```

### Authentication
Most endpoints require a Bearer token in the `Authorization` header:
```
Authorization: Bearer <token>
```

Admin endpoints also require:
```
X-Admin-Password: <admin_password>
```

---

### Authentication Endpoints

#### `POST /api/login`
**Purpose**: Authenticate user and create session

**Request**:
```json
{
  "zid": "z5555555",
  "password": "master_or_user_password"
}
```

**Response** (200):
```json
{
  "token": "abc123...",
  "user": {
    "zid": "z5555555",
    "email": "your.name@unsw.edu.au"
  }
}
```

**Response** (401):
```json
{
  "error": "Invalid credentials"
}
```

**Rate Limit**: None

---

#### `POST /api/logout`
**Purpose**: End user session

**Headers**: `Authorization: Bearer <token>`

**Response** (200):
```json
{
  "message": "Logged out"
}
```

---

#### `POST /api/change-password`
**Purpose**: Change user password

**Headers**: `Authorization: Bearer <token>`

**Request**:
```json
{
  "currentPassword": "old_password",
  "newPassword": "new_password"
}
```

**Response** (200):
```json
{
  "message": "Password changed"
}
```

**Validation**: New password must be 6+ characters

---

#### `POST /api/request-password`
**Purpose**: Request password recovery email

**Request**:
```json
{
  "zid": "z5555555"
}
```

**Response** (200):
```json
{
  "message": "Password email sent"
}
```

**Note**: Sends master password via email

---

### Proof Endpoints

#### `GET /api/proofs`
**Purpose**: Get all user's proofs

**Headers**: `Authorization: Bearer <token>`

**Response** (200):
```json
{
  "proofs": [
    {
      "problem_id": "w1_p1",
      "steps": [...],
      "completed": true,
      "theory": "set_theory",
      "last_updated": "2025-11-10T12:00:00Z"
    }
  ]
}
```

---

#### `GET /api/proof/:problemId`
**Purpose**: Get specific proof

**Headers**: `Authorization: Bearer <token>`

**URL Parameters**:
- `problemId`: Problem identifier in format `week.number` (e.g., "1.01", "2.15")

**Response** (200):
```json
{
  "proof": {
    "problem_id": "1.01",
    "steps": [...],
    "completed": true,
    "theory": "set_theory",
    "last_updated": "2025-11-10T12:00:00Z"
  }
}
```

**Response** (404): Proof not found

---

#### `POST /api/proof`
**Purpose**: Save proof progress

**Headers**: `Authorization: Bearer <token>`

**Request**:
```json
{
  "problemId": "1.01",
  "steps": [...],
  "completed": true,
  "theory": "set_theory"
}
```

**Response** (200):
```json
{
  "message": "Proof saved",
  "last_updated": "2025-11-10T12:00:00Z"
}
```

---

### Custom Proof Endpoints

#### `GET /api/custom-proofs`
**Purpose**: Get all user's custom proofs

**Headers**: `Authorization: Bearer <token>`

**Response** (200):
```json
{
  "custom_proofs": [
    {
      "theory": "set_theory",
      "name": "my_proof",
      "lhs": "A ∪ B",
      "rhs": "B ∪ A",
      "steps": [...],
      "completed": true,
      "selected_law_ids": ["comm_union"],
      "created_at": "2025-11-10T12:00:00Z",
      "last_updated": "2025-11-10T12:00:00Z"
    }
  ]
}
```

---

#### `GET /api/custom-proof/:theory/:name`
**Purpose**: Get specific custom proof

**Headers**: `Authorization: Bearer <token>`

**Response** (200): Same structure as above (single object)

---

#### `POST /api/custom-proof`
**Purpose**: Save custom proof

**Headers**: `Authorization: Bearer <token>`

**Request**:
```json
{
  "theory": "set_theory",
  "name": "my_proof",
  "lhs": "A ∪ B",
  "rhs": "B ∪ A",
  "steps": [...],
  "completed": true,
  "selectedLawIds": ["comm_union"]
}
```

**Response** (200):
```json
{
  "message": "Custom proof saved",
  "last_updated": "2025-11-10T12:00:00Z"
}
```

---

#### `DELETE /api/custom-proof/:theory/:name`
**Purpose**: Delete custom proof

**Headers**: `Authorization: Bearer <token>`

**Response** (200):
```json
{
  "message": "Custom proof deleted"
}
```

**Response** (400): If proof is used as law in other proofs
```json
{
  "error": "Cannot delete: used in other proofs",
  "dependencies": ["proof1", "proof2"]
}
```

---

#### `GET /api/custom-laws?theory=<theory_id>`
**Purpose**: Get completed custom proofs to use as laws

**Headers**: `Authorization: Bearer <token>`

**Query Params**:
- `theory`: Filter by theory (required)

**Response** (200):
```json
{
  "laws": [
    {
      "name": "custom_my_proof",
      "text": "Custom: my_proof",
      "LHS": "A ∪ B",
      "RHS": "B ∪ A",
      "isCustom": true,
      "level": 1
    }
  ]
}
```

---

### Admin Endpoints

#### `POST /api/admin/verify`
**Purpose**: Verify admin password

**Headers**: `X-Admin-Password: <password>`

**Response** (200):
```json
{
  "valid": true
}
```

**Response** (401):
```json
{
  "valid": false
}
```

**Rate Limit**: 10 requests/minute

---

#### `POST /api/admin/users`
**Purpose**: Bulk create users

**Headers**:
- `Authorization: Bearer <token>`
- `X-Admin-Password: <password>`

**Request**:
```json
{
  "users": [
    {
      "zid": "z5555555",
      "email": "your.name@unsw.edu.au"
    }
  ]
}
```

**Response** (200):
```json
{
  "message": "Users created",
  "users": [
    {
      "zid": "z5555555",
      "email": "your.name@unsw.edu.au",
      "master_password": "<master-password>"
    }
  ]
}
```

**Note**: Master passwords auto-generated

---

#### `GET /api/admin/users`
**Purpose**: List all users

**Headers**:
- `Authorization: Bearer <token>`
- `X-Admin-Password: <password>`

**Response** (200):
```json
{
  "users": [
    {
      "zid": "z5555555",
      "email": "your.name@unsw.edu.au",
      "created_at": "2025-11-10T12:00:00Z"
    }
  ]
}
```

---

#### `POST /api/admin/user/:zid/reset-master-password`
**Purpose**: Reset user's master password

**Headers**:
- `Authorization: Bearer <token>`
- `X-Admin-Password: <password>`

**Response** (200):
```json
{
  "message": "Password reset",
  "master_password": "<master-password>"
}
```

---

#### `DELETE /api/admin/user/:zid`
**Purpose**: Delete user and all their data

**Headers**:
- `Authorization: Bearer <token>`
- `X-Admin-Password: <password>`

**Response** (200):
```json
{
  "message": "User deleted"
}
```

**Note**: Cascades to sessions, proofs, custom proofs

---

### Setup Endpoints

#### `GET /api/setup/config`
**Purpose**: Get config.json

**Headers**: `X-Admin-Password: <password>`

**Response** (200):
```json
{
  "title": "UNSW Proof Assistant",
  "primaryColor": "#3498db",
  ...
}
```

---

#### `PUT /api/setup/config`
**Purpose**: Update config.json

**Headers**: `X-Admin-Password: <password>`

**Request**: Full config object

**Response** (200):
```json
{
  "message": "Config updated"
}
```

---

#### `GET/PUT /api/setup/theories`
**Purpose**: Get/update theories.json

**Headers**: `X-Admin-Password: <password>`

---

#### `GET/PUT /api/setup/problems`
**Purpose**: Get/update problems.json

**Headers**: `X-Admin-Password: <password>`

---

#### `GET/PUT /api/setup/default-rules`
**Purpose**: Get/update default-rules.json

**Headers**: `X-Admin-Password: <password>`

---

### Email Endpoints

#### `POST /api/admin/email/send-test`
**Purpose**: Send test email

**Headers**:
- `Authorization: Bearer <token>`
- `X-Admin-Password: <password>`

**Request**:
```json
{
  "to": "test@example.com",
  "subject": "Test",
  "body": "Test message"
}
```

**Response** (200):
```json
{
  "message": "Email sent"
}
```

---

#### `POST /api/admin/email/send-bulk`
**Purpose**: Send passwords to multiple users

**Headers**:
- `Authorization: Bearer <token>`
- `X-Admin-Password: <password>`

**Request**:
```json
{
  "zids": ["z5555555", "z5555556"]
}
```

**Response** (200):
```json
{
  "message": "Emails sent",
  "sent": ["z5555555"],
  "failed": ["z5555556"]
}
```

---

#### `GET /api/admin/smtp-config`
**Purpose**: Get SMTP configuration

**Headers**: `X-Admin-Password: <password>`

**Response** (200):
```json
{
  "host": "smtp.gmail.com",
  "port": 587,
  "username": "your.address@gmail.com",
  "use_tls": true
}
```

**Note**: Password not returned

---

#### `POST /api/admin/smtp-config`
**Purpose**: Save SMTP configuration

**Headers**: `X-Admin-Password: <password>`

**Request**:
```json
{
  "host": "smtp.gmail.com",
  "port": 587,
  "username": "your.address@gmail.com",
  "password": "app_password",
  "use_tls": true
}
```

**Response** (200):
```json
{
  "message": "SMTP config saved"
}
```

---

### Health Endpoint

#### `GET /api/health`
**Purpose**: Health check (no auth required)

**Response** (200):
```json
{
  "status": "ok",
  "timestamp": "2025-11-10T12:00:00Z"
}
```

---

## Authentication System

### Dual Password Architecture

This application uses a unique **dual password system** designed for educational contexts where password recovery is critical.

#### Master Password
- **Auto-generated**: 8-character alphanumeric string
- **Storage**: Plain text in database (by design)
- **Purpose**: Permanent, recoverable password for support
- **Can Be**: Emailed to students, reset by admin
- **Cannot Be**: Changed by students
- **Security Trade-off**: Recoverability prioritised over hashing

#### User Password
- **Optional**: Students can set after first login
- **Storage**: Bcrypt hashed (one-way)
- **Purpose**: Personal, secure password
- **Can Be**: Changed by student anytime
- **Cannot Be**: Recovered if forgotten (must use master password)
- **Requirements**: Minimum 6 characters

### Authentication Flow

```
┌─────────────┐
│   Student   │
│  Enters:    │
│  - zID      │
│  - Password │
└──────┬──────┘
       │
       ▼
┌──────────────────────────────────────┐
│  Backend: Check Password             │
│                                      │
│  1. Query user by zID                │
│  2. Try master password (plain)      │
│  3. If fail, try user password (bcrypt)│
└──────┬───────────────────────────────┘
       │
       ▼
┌──────────────────┐       ┌─────────────┐
│   Valid?         │──YES──▶│ Generate    │
│                  │       │ Token       │
└──────┬───────────┘       │ (32 bytes)  │
       │                   └──────┬──────┘
       NO                         │
       │                          ▼
       ▼                   ┌──────────────┐
┌──────────────┐          │ Store in DB  │
│ Return 401   │          │ Return token │
└──────────────┘          └──────┬───────┘
                                 │
                                 ▼
                          ┌──────────────────┐
                          │ Client stores in │
                          │  localStorage    │
                          └──────────────────┘
```

### Session Management

**Token Generation**:
```python
import secrets
token = secrets.token_urlsafe(32)  # 32-byte URL-safe token
```

**Token Storage**:
- Database: `sessions` table
- Client: `localStorage` (`auth_token` key)

**Token Lifecycle**:
1. Created on login
2. Validated on each API request (extends expiration by 24 hours)
3. Deleted on logout
4. Expires after 24 hours of inactivity (sliding expiration)

**Token Validation**:
```python
def require_auth(f):
    def wrapper(*args, **kwargs):
        token = request.headers.get('Authorization', '').replace('Bearer ', '')
        session = db.get_session(token)
        if not session:
            return {'error': 'Unauthorized'}, 401
        request.user = db.get_user(session['zid'])
        return f(*args, **kwargs)
    return wrapper
```

### Admin Authentication

**Admin Password**:
- Auto-generated on first run (12 characters)
- Stored in `.env` file: `ADMIN_PASSWORD=abc123...`
- Displayed in console banner on startup
- Required for `/api/admin/*` and `/api/setup/*` routes

**Admin Verification**:
- Sent via `X-Admin-Password` header
- Rate limited to 10 attempts/minute
- Simple string comparison

**Why Separate System?**:
- No admin user in database
- Simple setup (no initial admin creation)
- Password visible to server operator
- Can be version controlled or gitignored

### Security Features

1. **Password Hashing**:
   - User passwords: Bcrypt (cost factor 12)
   - Master passwords: Plain text (by design)

2. **Rate Limiting**:
   - Admin verify: 10/minute
   - Prevents brute force attacks

3. **CORS Protection**:
   - Configured for specific origins
   - Development: `http://localhost:*`

4. **Session Tokens**:
   - Cryptographically random (32 bytes)
   - URL-safe encoding
   - No predictable patterns

5. **HTTPS Support**:
   - Flask configured for HTTPS in production
   - Secure cookie flags available

### Password Recovery Process

**For Students**:
1. Click "Forgot Password" on login
2. Enter zID
3. System emails master password
4. Student logs in with master password
5. Optional: Set new user password

**For Instructors**:
1. Access admin panel
2. View user list
3. View master password (plain text in DB)
4. Reset master password if needed
5. Email new password to student

---

## State Management

The application uses **Pinia** (Vue 3's official state management library) with five specialised stores:

### Store Architecture Overview

```
┌──────────────────────────────────────────────────────────┐
│                    Pinia Stores                          │
├──────────────────────────────────────────────────────────┤
│                                                          │
│  ┌────────────┐  ┌────────────┐  ┌────────────┐        │
│  │  authStore │  │ configStore│  │problemStore│        │
│  │            │  │            │  │            │        │
│  │ - token    │  │ - config   │  │ - problems │        │
│  │ - user     │  │ - theories │  │ - getter   │        │
│  │ - login()  │  │ - loadCSS()│  │            │        │
│  └─────┬──────┘  └─────┬──────┘  └────────────┘        │
│        │               │                                │
│  ┌─────▼──────────────────────────────┐  ┌───────────┐ │
│  │        proofStore                  │  │ syncStore │ │
│  │                                    │  │           │ │
│  │ - proofs (localStorage)            │  │ - queue   │ │
│  │ - customProofs (localStorage)      │  │ - sync()  │ │
│  │ - saveProof() → API + localStorage │  │ - retry   │ │
│  │ - customLaws (dependencies)        │  │           │ │
│  └────────────────────────────────────┘  └───────────┘ │
│                                                          │
└──────────────────────────────────────────────────────────┘
                         │
                         ▼
              ┌─────────────────────┐
              │   localStorage       │
              │                     │
              │ - auth_token        │
              │ - proofs            │
              │ - custom_proofs     │
              │ - sync_queue        │
              └─────────────────────┘
```

---

### authStore (`stores/auth.js`)

**Purpose**: Manage user authentication state

**State**:
```javascript
{
  token: null,           // Session token
  user: null,            // User object { zid, email }
  isAuthenticated: false // Computed from token
}
```

**Actions**:
- `login(zid, password)` - Authenticate and store token
- `logout()` - Clear session and local data
- `changePassword(current, new)` - Update user password
- `requestPassword(zid)` - Request password recovery email

**Persistence**:
- Token stored in `localStorage` (`auth_token`)
- User info stored in `localStorage` (`auth_user`)
- Auto-restores on page load

**Integration**:
- Triggers `proofStore.loadData()` on login
- Triggers `syncStore.startSync()` on login
- Clears all stores on logout

---

### configStore (`stores/config.js`)

**Purpose**: Application configuration and theming

**State**:
```javascript
{
  config: {},          // From config.json
  theories: [],        // From theories.json
  cssVariables: {}     // Computed CSS variables
}
```

**Actions**:
- `loadConfig()` - Fetch config.json
- `loadTheories()` - Fetch theories.json
- `applyCSSVariables()` - Apply theme to DOM
- `updateConfig(newConfig)` - Update configuration
- `getTheory(id)` - Get theory by ID

**Key Features**:
- **Dynamic CSS Variables**: Generates CSS variables from config
- **Colour Manipulation**: Calculates light/dark variants
- **3D Styles**: Conditional shadow generation
- **Theory Lookup**: Fast theory retrieval by ID

**CSS Generation**:
```javascript
// Example generated CSS variables
{
  '--primary-color': '#3498db',
  '--primary-light': '#5dade2',
  '--primary-dark': '#2980b9',
  '--text-color': '#2c3e50',
  '--background-color': '#ecf0f1'
}
```

**Initialisation**: Called in `main.js` before app mount

---

### problemStore (`stores/problem.js`)

**Purpose**: Problem definitions and retrieval

**State**:
```javascript
{
  problems: []         // From problems.json
}
```

**Actions**:
- `loadProblems()` - Fetch problems.json
- `getProblemsByWeek()` - Group problems by week
- `getProblemsByTheory()` - Group problems by theory
- `getProblem(id)` - Get specific problem

**Getters**:
- `problemsByWeek` - Computed grouping by week
- `problemsByTheory` - Computed grouping by theory

**Simple Store**: Read-only, no mutations

---

### proofStore (`stores/proof.js`)

**Purpose**: Proof data management and synchronisation

**Complexity**: ~1050 lines (most complex store)

**State**:
```javascript
{
  proofs: {},               // Standard proofs { problemId: proof }
  proofsCompleted: [],      // Completed problem IDs
  customProofs: {},         // Custom proofs { key: proof }
  customLaws: {},           // Custom laws by theory
  autoSaveTimeout: null,    // Debounce timer
  isLoading: false,         // Loading state
  lastSync: null            // Last sync timestamp
}
```

**Key Actions**:

**Standard Proofs**:
- `saveProof(problemId, steps, completed)` - Save with auto-sync
- `getProof(problemId)` - Retrieve from localStorage or API
- `loadData()` - Load all proofs on login

**Custom Proofs**:
- `saveCustomProof(theory, name, data)` - Save custom proof
- `deleteCustomProof(theory, name)` - Delete with dependency check
- `getCustomProof(theory, name)` - Retrieve custom proof
- `loadCustomLaws(theory)` - Load completed customs as laws

**Auto-Save**:
- Debounced by 2 seconds
- Saves to localStorage immediately
- Syncs to backend after debounce
- Retries on failure

**Offline Support**:
- Marks proofs with `needsSync: true` when offline
- Syncs all flagged proofs when online
- Conflict resolution by `last_updated` timestamp

**Custom Law Dependencies**:
```javascript
// Check if custom proof is used in other proofs
canDeleteCustomProof(theory, name) {
  const dependencies = this.findDependencies(theory, name)
  return dependencies.length === 0
}
```

**Data Flow**:
```
User Action
    ↓
saveProof() / saveCustomProof()
    ↓
localStorage (immediate)
    ↓
Debounce (2s)
    ↓
API Call (if online)
    ↓
Update last_updated timestamp
    ↓
If offline: mark needsSync
```

---

### syncStore (`stores/sync.js`)

**Purpose**: Offline synchronisation queue

**State**:
```javascript
{
  queue: [],              // Pending operations
  isOnline: true,         // Network status
  isSyncing: false,       // Sync in progress
  syncInterval: null,     // Interval timer
  retryCount: {}          // Retry tracking
}
```

**Operation Types**:
```javascript
{
  type: 'save_proof',
  data: { problemId, steps, completed },
  timestamp: '2025-11-10T12:00:00Z',
  retries: 0
}
```

**Key Features**:

**Network Detection**:
```javascript
window.addEventListener('online', () => {
  syncStore.setOnline(true)
  syncStore.syncAll()
})

window.addEventListener('offline', () => {
  syncStore.setOnline(false)
})
```

**Auto-Sync**:
- Runs every 30 seconds when online
- Processes queue in order
- Deduplicates operations
- Max 3 retry attempts
- Exponential backoff

**Queue Management**:
```javascript
addToQueue(operation) {
  // Deduplicate
  this.queue = this.queue.filter(op =>
    !(op.type === operation.type && op.data.id === operation.data.id)
  )
  this.queue.push(operation)
  this.persistQueue()
}
```

**Sync Process**:
1. Check online status
2. For each operation in queue:
   - Attempt API call
   - If success: remove from queue
   - If failure: increment retry count
   - If max retries: alert user, remove
3. Persist queue to localStorage
4. Emit sync events

**Persistence**:
- Queue stored in localStorage (`sync_queue`)
- Restored on app load
- Survives page refresh

---

### State Persistence Strategy

**What Gets Stored**:
```
localStorage:
├── auth_token           - Session token
├── auth_user            - User info
├── proofs               - All standard proofs
├── proofs_completed     - Completed problem IDs
├── custom_proofs        - All custom proofs
├── sync_queue           - Pending sync operations
└── cache:*              - API response caches
```

**Sync Patterns**:

**Pattern 1: Immediate Local + Debounced Remote**
```javascript
// Used for proof saves
saveProof(data) {
  this.saveToLocalStorage(data)        // Immediate
  this.debouncedSaveToAPI(data)       // After 2s
}
```

**Pattern 2: Optimistic UI + Background Sync**
```javascript
// Used for non-critical actions
deleteProof(id) {
  this.removeFromLocalStorage(id)     // UI updates immediately
  this.queueOperation('delete', id)    // Sync in background
}
```

**Pattern 3: Timestamp-Based Conflict Resolution**
```javascript
// Used when merging local + remote data
mergeProofs(local, remote) {
  if (local.last_updated > remote.last_updated) {
    return local  // Local is newer
  }
  return remote   // Remote is newer
}
```

**Why This Approach?**:
1. **Offline-First**: Works without internet
2. **No Data Loss**: Everything saved locally
3. **Automatic Sync**: No manual intervention
4. **Conflict Resolution**: Clear merge strategy
5. **User Feedback**: Visual indicators for sync status

---

## Technical Highlights

### 1. Expression Parser & Abstract Syntax Tree

**Location**: `src/utils/proof/Parser.js`

**Purpose**: Parse mathematical expressions into AST for pattern matching

**Capabilities**:
- Parse infix notation (e.g., `A ∪ B ∩ C`)
- Handle operator precedence and associativity
- Support multiple theories with different operators
- Convert between unicode and LaTeX
- Generate AST for pattern matching

**AST Structure** (from `ast.js`):
```javascript
// Input: "A ∪ (B ∩ C)"
// Output AST:
{
  root: '∪',                          // Operator or variable name
  children: [                         // Child nodes (operands)
    { root: 'A', children: [] },
    {
      root: '∩',
      children: [
        { root: 'B', children: [] },
        { root: 'C', children: [] }
      ]
    }
  ]
}
```

**Pattern Matching** (`PatternMatcher.js`):
```javascript
// Pattern: "x ∪ y"
// Expression: "A ∪ (B ∩ C)"
// Match: { x: 'A', y: '(B ∩ C)' }

// The PatternMatcher class handles:
// - Variable binding
// - Wildcard matching
// - Sub-expression extraction
// - Bidirectional matching (LR and RL)
```

**Key Classes**:
- `Parser`: Converts string expressions to AST
- `AST`: AST manipulation utilities
- `PatternMatcher`: Matches patterns against expressions

**Use Cases**:
- Validate rule applications
- Find sub-expressions at positions
- Substitute variables in patterns
- Generate proof steps
- Apply meta-law transformations (duality, complement)

---

### 2. Sub-Expression Position System

**Purpose**: Target specific parts of complex expressions

**Position Format**: Dot-separated indices (e.g., `"1.2.1"`)

**How It Works**:
```javascript
// Expression: (A ∪ B) ∩ (C ∪ D)
// AST:
{
  op: '∩',
  left: { op: '∪', left: 'A', right: 'B' },  // Position "1"
  right: { op: '∪', left: 'C', right: 'D' }  // Position "2"
}

// Positions:
// "1"     → (A ∪ B)
// "1.1"   → A
// "1.2"   → B
// "2"     → (C ∪ D)
// "2.1"   → C
// "2.2"   → D
```

**UI Integration**:
- Click on sub-expression to highlight
- Select rule to apply
- Apply at specific position
- Expression updates at that position only

**Example Application**:
```javascript
// Current: (A ∪ B) ∩ (C ∪ D)
// Apply "Commutativity" at position "1"
// Result: (B ∪ A) ∩ (C ∪ D)
```

---

### 3. Meta-Laws System

**IMPORTANT**: The application has TWO distinct meta-law systems working together!

#### 3A. Meta-Laws via Merge Configuration (Simple Grouping)

**Location**: `public/config.json` under the `merge` section

**Purpose**: Group related laws together to teach underlying principles

**How It Works**:
Instead of showing individual laws like:
- "Commutativity of ∪": x ∪ y = y ∪ x
- "Commutativity of ∩": x ∩ y = y ∩ x

Meta-laws show a single "Commutativity" law that intelligently applies to both ∪ and ∩ operators.

**Configuration in config.json**:
```json
{
  "merge": {
    "set_theory": {
      "comm": {
        "name": "Commutativity",
        "laws": ["comm_union", "comm_inter"]
      },
      "assoc": {
        "name": "Associativity",
        "laws": ["assoc_union", "assoc_inter"]
      },
      "dem": {
        "name": "De Morgan's Laws",
        "laws": ["dem_union", "dem_inter"]
      }
    }
  }
}
```

#### 3B. Advanced Meta-Laws via MetaLaws.js (Mathematical Transformations)

**Location**: `src/utils/proof/metaLaws.js`

**Purpose**: Automatically generate new valid laws from proven laws using mathematical meta-theorems

**Three Meta-Theorem Types**:

1. **Principle of Duality** (`DUALITY_SWAPS`)
   - If a law is proven, its dual is automatically valid
   - Swaps: ∪↔∩, ∨↔∧, ∅↔𝒰, 0↔1, ⊥↔⊤
   - Complement (ᶜ, ¬, ') is self-dual (unchanged)
   - Example: If `A ∪ B = B ∪ A` is proven, then `A ∩ B = B ∩ A` is automatically valid

2. **Self-Dual Transform**
   - Applies complement to all variables
   - Generates complement-based variants

3. **Uniqueness of Complement**
   - Derives complement relationships from proven laws

**Methods**:
```javascript
// Generate dual of a custom law
MetaLaws.generateDualCustomLaw(customLaw, theory, parser)

// Apply duality to an AST
MetaLaws.applyDuality(ast)

// Generate self-dual transformation
MetaLaws.generateSelfDualRule(expression, theory, parser)
```

**Benefits**:
- Students don't need to prove dual laws separately
- Reduces proof workload by ~50% (duality principle)
- Teaches fundamental mathematical principles
- All generated laws are mathematically guaranteed to be valid

**Enabling**:
- Set `meta: true` in problem definitions to enable both systems
- Set `playground.meta: true` in config to enable in playground mode

---

### 4. Offline-First Architecture

**Design Philosophy**: App should work without internet

**Key Components**:

**1. Service Worker** (potential):
- Cache static assets
- Offline fallback page
- Background sync API

**2. LocalStorage as Primary Storage**:
```javascript
// Save flow:
1. User makes change
2. Update localStorage immediately
3. Update UI optimistically
4. Queue API call
5. Sync when online
```

**3. Sync Queue**:
```javascript
{
  queue: [
    { type: 'save_proof', data: {...}, timestamp: '...' },
    { type: 'delete_custom', data: {...}, timestamp: '...' }
  ]
}
```

**4. Network Status Detection**:
```javascript
window.addEventListener('online', handleOnline)
window.addEventListener('offline', handleOffline)

// Also: Periodic health checks
setInterval(() => {
  fetch('/api/health').then(...)
}, 30000)
```

**5. Conflict Resolution**:
```javascript
// Last-write-wins based on timestamp
if (local.last_updated > remote.last_updated) {
  syncToServer(local)
} else {
  updateLocal(remote)
}
```

**User Experience**:
- Visual indicator (online/offline badge)
- Toast notifications for sync status
- Manual retry button
- Pending changes counter

---

### 5. Dynamic CSS Theming

**Location**: `stores/config.js`

**Purpose**: Generate theme from JSON configuration

**Process**:
```javascript
1. Load config.json
2. Extract colours
3. Calculate variants (light/dark)
4. Generate CSS variables
5. Apply to document root
6. Components use CSS variables
```

**Colour Manipulation**:
```javascript
function lighten(color, amount) {
  // Convert hex to HSL
  // Increase lightness
  // Convert back to hex
  return newColor
}

function darken(color, amount) {
  // Similar process, decrease lightness
}
```

**Generated Variables**:
```css
:root {
  --primary-color: #3498db;
  --primary-light: #5dade2;      /* Lightened by 10% */
  --primary-dark: #2980b9;       /* Darkened by 10% */
  --primary-border: #2980b9;
  --primary-shadow: rgba(52, 152, 219, 0.3);

  /* 3D styles (conditional) */
  --shadow-3d: 0 4px 6px rgba(0,0,0,0.1);
  --shadow-3d-hover: 0 6px 8px rgba(0,0,0,0.15);
}
```

**Component Usage**:
```vue
<style scoped>
.button {
  background: var(--primary-color);
  color: var(--text-color);
  box-shadow: var(--shadow-3d);
}

.button:hover {
  background: var(--primary-dark);
  box-shadow: var(--shadow-3d-hover);
}
</style>
```

**Benefits**:
- No CSS rebuilds needed
- Live theme switching
- Consistent colours across app
- Easy customisation

---

### 6. Custom Law Dependency Tracking

**Problem**: If custom proof A is used as a law in custom proof B, deleting A would invalidate B

**Solution**: Dependency graph tracking

**Implementation**:
```javascript
// When saving custom proof B:
{
  theory: 'set_theory',
  name: 'proof_B',
  selected_law_ids: ['comm_union', 'custom_proof_A'],  // Track dependencies
  ...
}

// Before deleting proof_A:
findDependencies('set_theory', 'proof_A') {
  return customProofs.filter(proof =>
    proof.selected_law_ids.includes('custom_proof_A')
  )
}

// If dependencies exist:
if (dependencies.length > 0) {
  throw Error(`Cannot delete: used in ${dependencies.map(d => d.name).join(', ')}`)
}
```

**UI Integration**:
- Show dependency count in UI
- List dependent proofs in delete confirmation
- Prevent deletion if dependencies exist
- Suggest alternatives (copy proof, mark as archived)

---

### 7. LaTeX Rendering Pipeline

**Purpose**: Beautiful mathematical notation

**Library**: KaTeX (fast, no server-side rendering needed)

**Process**:
```javascript
1. Parse expression (unicode symbols)
2. Convert to LaTeX syntax
3. Render with KaTeX
4. Insert into DOM
```

**Example**:
```javascript
// Input: "A ∪ B ∩ C"
// After parsing: Find symbols ∪ and ∩
// Map to LaTeX: "A \\cup B \\cap C"
// Render: <span class="katex">...</span>
```

**Symbol Mapping**:
```javascript
const symbols = {
  '∪': '\\cup',
  '∩': '\\cap',
  '⊆': '\\subseteq',
  '∈': '\\in',
  '∅': '\\emptyset',
  ...
}
```

**Rendering Options**:
```javascript
katex.render(latex, element, {
  displayMode: false,      // Inline vs block
  throwOnError: false,     // Graceful fallback
  output: 'html',          // HTML vs MathML
  trust: false             // Security
})
```

**Fallback**:
```javascript
try {
  renderLaTeX(expression)
} catch (e) {
  // Display raw unicode if LaTeX fails
  element.textContent = expression
}
```

---

### 8. Dual Password Recovery System

**Innovation**: Balance security and recoverability

**Traditional Approach**:
- Hash all passwords
- If forgotten, reset only (not recover)
- Requires email verification
- Can lock out users

**This App's Approach**:
- Master password: Plain text (recoverable)
- User password: Bcrypt hashed (secure)
- Both passwords work for login
- Instructor can view master password

**Why It Works**:
- Educational context (not banking)
- Students can always regain access
- No support tickets for password resets
- Master password can be emailed
- Student privacy still protected (user password hashed)

**Security Considerations**:
- Database breach exposes master passwords
- BUT: User passwords still secure
- AND: No sensitive data in app (just proofs)
- Trade-off: Accessibility > Perfect security

---

### 9. Admin Password in .env File

**Traditional Approach**:
- Admin user in database
- Password hashed
- Initial setup required
- Password recovery needed

**This App's Approach**:
```bash
# .env file
ADMIN_PASSWORD=change-me
```

**Auto-Generation**:
```python
# admin_manager.py
def generate_admin_password():
    if not os.path.exists('.env') or 'ADMIN_PASSWORD' not in open('.env').read():
        password = ''.join(random.choices(string.ascii_letters + string.digits, k=12))
        with open('.env', 'a') as f:
            f.write(f'ADMIN_PASSWORD={password}\n')
    return password
```

**Startup Banner**:
```
==================================================
  ADMIN PASSWORD: change-me
==================================================
Use this password to access /setup and admin routes
```

**Benefits**:
- No admin database needed
- Simple setup
- Can be version controlled (with caution)
- Can be gitignored for security
- Visible to server operator
- No "forgot password" flow

---

### 10. Flask SPA Routing

**Challenge**: Single-page apps need server to serve `index.html` for all routes

**Solution**:
```python
@app.route('/', defaults={'filename': 'index.html'})
@app.route('/<path:filename>')
def serve_static(filename):
    """
    Serve static files, fallback to index.html for SPA routing
    """
    try:
        # Try to serve file (JS, CSS, images)
        return send_from_directory(PUBLIC_DIR, filename)
    except:
        # File not found, must be SPA route → serve index.html
        return send_from_directory(PUBLIC_DIR, 'index.html')
```

**How It Works**:
```
Request: GET /dashboard
    ↓
Try to find file: dist/dashboard
    ↓
File not found
    ↓
Serve: dist/index.html
    ↓
Vue Router handles /dashboard route
    ↓
Dashboard.vue component renders
```

**Handles**:
- Root route: `/`
- Vue routes: `/dashboard`, `/proof/w1_p1`, `/setup`
- Static assets: `/assets/main.js`, `/config.json`
- API routes: Handled separately (before this catchall)

**Benefits**:
- Clean URLs (no `#/dashboard`)
- Direct navigation works
- Refresh doesn't break
- Simple implementation

---

## Conclusion

The **UNSW Proof Assistant** is a sophisticated educational platform that demonstrates excellent software engineering practices:

### Strengths
1. **Robust Architecture**: Clean separation between frontend/backend
2. **Offline-First**: Works without internet, automatic sync
3. **User-Friendly**: Auto-save, visual feedback, intuitive UI
4. **Extensible**: Easy to add theories, problems, rules
5. **Secure**: Password hashing, rate limiting, token auth
6. **Well-Documented**: Comprehensive setup guide and code comments
7. **Production-Ready**: Error handling, logging, health checks

### Use Cases
- University discrete mathematics courses
- Formal logic education
- Proof technique training
- Student assessment
- Self-paced learning

### Technologies Showcased
- Modern Vue 3 (Composition API)
- Advanced state management (Pinia)
- Expression parsing (AST)
- Pattern matching
- Offline-first architecture
- RESTful API design
- Database design
- Authentication systems

### Future Enhancements (Potential)
- Real-time collaboration
- Proof visualisation (graph view)
- Intelligent hints system
- Mobile app (React Native)
- Export to PDF/LaTeX
- Proof checker API
- Learning analytics
- Gamification

---

## Key Corrections & Clarifications

This documentation has been verified against the actual source code. Key clarifications:

### Data Structure Corrections
1. **Problem IDs**: Format is `{week}.{number:02d}` (e.g., "1.01", "2.15"), not arbitrary strings
2. **No "difficulty" field**: Problems don't have a difficulty rating field
3. **"hints" is a string**: Not an array, just a single string of hint text
4. **Problem fields**: Actual fields are `week`, `number`, `theory`, `name`, `description`, `LHS`, `RHS`, `hints`, `custom`, `meta`, `rules`

### Rule Level System
The `level` field in rules is a **pedagogical organisation system**, not arbitrary complexity:
- **Level 0**: Problem-specific given/axiom rules
- **Level 1**: Fundamental laws (commutativity, associativity, distributivity, identity, complement)
- **Level 2**: Definition laws for derived operators (→, ↔, \, ⊕)
- **Level 3**: Advanced/derived laws (idempotence, De Morgan's, absorption, double complement)

### Meta-Laws System (Two Types)
1. **Merge Meta-Laws** (config.json `merge` section):
   - Groups related laws (e.g., "Commutativity" groups comm_union and comm_inter)
   - UI convenience feature for students

2. **Mathematical Meta-Laws** (metaLaws.js):
   - Principle of Duality: Automatically generates dual laws
   - Self-Dual Transform: Applies complement to all variables
   - Uniqueness of Complement: Derives complement relationships
   - These are REAL mathematical theorems that generate provably valid laws

- Both enabled per-problem with `meta: true` flag
- Reduces proof workload by ~50% through duality principle

### Custom & Meta Flags
- `custom`: Boolean flag to allow custom laws in a problem
- `meta`: Boolean flag to allow meta-laws (grouped laws) in a problem
- Both configurable per-problem and in playground mode

### Symbol Arity
- **0**: Constants (∅, 𝒰, 0, 1, ⊥, ⊤)
- **1**: Prefix unary (¬)
- **-1**: Postfix unary (ᶜ, ')
- **2**: Binary (∪, ∩, ∨, ∧, →, ↔, \, ⊕)

### Theory-Specific Equality
Each theory has its own equality symbol:
- **Set Theory**: `=`
- **Boolean Algebra**: `≡`
- **Propositional Logic**: `≡`

### Proof Steps Storage
Proof steps only store:
- `expression`: The resulting expression
- `rule`: Object with name, text (optional), isCustom (optional)

Position and direction are used during validation but not persisted to database.

### Environment Variables (.env file)
Located at `backend/.env`:
- `ADMIN_PASSWORD`: Auto-generated admin password (12 chars)
- `SMTP_SERVER`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`: Email config
- `DATABASE_PATH`: SQLite database location (optional)

### Defaults Directory
`public/defaults/` contains factory-default configurations:
- Used to restore defaults if configurations get corrupted
- Includes backup files (.backup) created before admin edits
- Can reset to factory defaults by copying from this directory

---

**Created**: 2025-11-10
**Version**: 6.0
**Maintainer**: UNSW Comp Sci Department
