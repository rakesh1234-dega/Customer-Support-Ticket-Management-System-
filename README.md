# SupportDesk — Customer Support Ticket Management System (MERN Stack)

**SupportDesk** is a full-stack, role-based **Customer Support Ticket Management System** built with the **MERN stack** (**MongoDB, Express.js, React 18, Node.js**). It streamlines end-to-end customer issue tracking—from ticket intake and administrator triage to employee investigation, SLA deadline monitoring, GridFS file attachments, soft-delete audit retention, and live role-scoped in-app notifications.

**Live Demo:** [https://customer-support-ticket-system-ecru.vercel.app/](https://customer-support-ticket-system-ecru.vercel.app/)

---

## Table of Contents

1. [Demo Accounts & Login Credentials](#demo-accounts--login-credentials)
2. [How the Application Works & Role Architecture](#how-the-application-works--role-architecture)
3. [AI Development Experience - Code0](#ai-development-experience---code0)
4. [Technology Stack & Architectural Rationale](#technology-stack--architectural-rationale)
5. [Ticket Lifecycle & Security Highlights](#ticket-lifecycle--security-highlights)
6. [Project Structure](#project-structure)
7. [Database Schemas](#database-schemas)
8. [REST API Reference](#rest-api-reference)
9. [Installation & Local Setup](#installation--local-setup)
10. [Running Tests & Production Build](#running-tests--production-build)
11. [Screenshots](#screenshots)

---

## Demo Accounts & Login Credentials

Run the idempotent database seed script (`npm run seed` inside `backend/`) to populate the following sample accounts and starter tickets:

| Role | Name | Email | Password | Portal Access |
| :--- | :--- | :--- | :--- | :--- |
| **Administrator** | System Administrator | `admin@supportdesk.local` | `Admin@123456` | Full triage, SLA control, settings, analytics, users, Trash/restore |
| **Support Employee 1** | Alex Morgan | `alex.support@supportdesk.local` | `Employee@123` | Assigned ticket queue, internal notes, resolutions, read-only SLA |
| **Support Employee 2** | Priya Nair | `priya.support@supportdesk.local` | `Employee@123` | Assigned ticket queue, internal notes, resolutions, read-only SLA |
| **Customer** | Jordan Lee | `customer@supportdesk.local` | `Customer@123` | Raise tickets, attach files, comment, rate & close/reject/reopen |

> **Security Note:** Public sign-up (`/register`) strictly creates `customer` accounts (`role` escalation in request payloads is ignored/blocked). `employee` and `admin` accounts are provisioned and managed by Administrators inside the Admin portal.

---

## How the Application Works & Role Architecture

SupportDesk separates workflows cleanly across **three dedicated role portals**, each guarded on both the backend (JWT + role middleware) and frontend (protected React routes):

### 1. Customer Portal (`/customer/*`)
* **Account & Security**: Self-registration with strong password validation (`8–128` chars including uppercase, lowercase, number, and special character), login protection (IP rate limiting + 5-failure 15-minute lockout), profile editing, and password change.
* **Ticket Intake**: Submit tickets with auto-generated sequential IDs (`TKT-1001`, `TKT-1002`, ...), Admin-configured categories, priority selection (`LOW`, `MEDIUM`, `HIGH`, `URGENT`), tags (e.g., `#billing`, `#urgent-fix`), and up to 5 file attachments (PNG, JPEG, WEBP, GIF, PDF up to 5 MB each).
* **Self-Service & Tracking**: Search and filter personal tickets by status, priority, tag, and date range, or sort by newest, priority, or SLA deadline. Edit or soft-delete personal tickets while still `OPEN`.
* **SLA Visibility**: View read-only target resolution deadlines and live overdue/due-soon badges.
* **Collaboration & Resolution Review**: Exchange public comments and attachments with assigned support staff (edit or soft-delete own comments). When marked `RESOLVED`, either **Confirm & Close** with a **1–5 star rating and feedback**, **Reject Resolution** with a reason (sending it back to `IN_PROGRESS`), or **Reopen** a `CLOSED` ticket if the issue recurs.
* **Notifications**: Live Notification Bell (15s polling) alerts customers when an agent is assigned, sends a public reply, updates ticket status, or submits a resolution.

### 2. Support Employee Workspace (`/employee/*`)
* **Focused Queue Isolation**: Employees see and access only tickets assigned to them (plus tickets where a teammate `@mentions` them), with queue statistics and overdue ticket counts.
* **Workflow Investigation**: Transition assigned tickets from `ASSIGNED` to `IN_PROGRESS`, filter by status/priority/tag/overdue/date range, and view read-only SLA due dates set by Admin/priority rules (employees cannot alter their own SLA deadlines).
* **Team Collaboration (`Internal Notes` & `@Mentions`)**: Post customer-visible replies or switch to **Internal Team Note (`isInternal`)**, which is strictly invisible to customers and excludes customers from attachment downloads. Type `@` to autocomplete and mention colleagues.
* **Official Resolutions**: Submit solution summaries (`ASSIGNED` / `IN_PROGRESS` → `RESOLVED`) or submit a revised resolution when a customer rejects a previous attempt (full rejection history preserved).
* **Notifications**: Real-time bell alerts for new assignments, customer replies, `@mentions`, resolution rejections, reopens, SLA adjustments by Admin, and deduplicated `SLA_OVERDUE` reminders.

### 3. Administrator Console (`/admin/*`)
* **Global Operations & Analytics**: Platform-wide KPIs, overdue ticket alerts, and `Reports & Analytics` breakdowns by status, priority, category, and per-employee active/resolved workloads.
* **Triage, Assignment & Bulk Actions**: Assign `OPEN` tickets or reassign active tickets to active employees, update category/priority, and run multi-select **Bulk Actions** (`assign`, `status`, `priority`, `addTags`, `softDelete`).
* **Admin-Only SLA & Category Settings (`/admin/settings`)**: Dynamically manage available ticket categories and customize default SLA resolution hours per priority (`URGENT`, `HIGH`, `MEDIUM`, `LOW`). Override or reset individual ticket SLA due dates on ticket details.
* **Admin-Only Audit Activity Timeline**: Full chronological audit log on ticket detail views (with fixed-height vertical scrolling) tracking creation, assignment changes, status updates, SLA changes, comments, internal notes, and resolution history—restricted to Admin visibility so managers can audit turnaround times without cluttering employee/customer views.
* **Data Safety (Soft-Delete & Restore)**: Soft-deleting tickets or users hides them from active queues while preserving all comments, resolutions, attachments, and audit trails in MongoDB. Admins can inspect Trash and restore soft-deleted tickets or users anytime.
* **Full User Control & Profile (`/admin/users`, `/admin/profile`)**: Create employees, edit user profiles/emails/roles, toggle active status, reset passwords, and soft-delete/restore accounts (protected against deleting or demoting oneself or the last active admin).

---
## AI Development Experience - Code0

Code0 was intended to support the development process through architecture review, test planning, debugging, frontend build verification, and documentation.

### 1. Project Scaffold & Architecture Design

**What:**  
Designed a MERN stack architecture with separate frontend and backend layers.

**Code0 Assistance:**  
Used Code0 to review the application structure, layered architecture, authentication approach, and ticket lifecycle.

**Independent Verification:**  
Reviewed the folder structure, API routes, middleware, controllers, services, and database models.

### 2. Workflow Test Suite

**What:**  
Implemented `backend/tests/workflow.test.js` using Node.js test runner, Supertest, and MongoDB Memory Server.

**Code0 Assistance:**  
Used Code0 to review the workflow test structure and identify important service methods requiring coverage.

**Independent Verification:**  
Verified the registration, ticket creation, assignment, employee workflow, resolution, and closure processes.

### 3. Branch Coverage & Edge Case Testing

**What:**  
Implemented `backend/tests/workflow-branches.test.js` to cover authorization rules, status transitions, assignments, comments, filtering, pagination, and dashboard functionality.

**Code0 Assistance:**  
Used Code0 to review missing edge cases and suggest additional test scenarios.

**Independent Verification:**  
Executed the backend test suite and checked the test results.

### 4. Frontend Build Verification

**What:**  
Used Vite to build the React frontend.

**Code0 Assistance:**  
Reviewed frontend build configuration and potential integration issues.

**Independent Verification:**  
Executed `npm --prefix frontend run build` and checked the build output.

### 5. Documentation & Knowledge Transfer

**What:**  
Prepared project documentation covering architecture, features, installation, API workflows, and testing.

**Code0 Assistance:**  
Reviewed documentation structure and technical explanations.

**Independent Verification:**  
Cross-checked documentation against the actual project files and implementation.

### Independent Development & Verification

All implementation details, suggested changes, and test results should be reviewed and verified against the actual project before submission.

---
## Technology Stack & Architectural Rationale

Every technology in SupportDesk was chosen for maintainability, clean separation of concerns, security, and cloud-readiness:

| Layer | Technology | Why It Is Used in This Project |
| :--- | :--- | :--- |
| **UI Library** | **React 18** (`18.3.1`) | Enables modular, reusable UI components (`TicketTable`, `CommentThread`, `NotificationBell`, `TicketMetaSidebar`) and custom hooks (`useAuth`, `useNotifications`, `useSystemSettings`, `useDebounce`) for predictable state updates. |
| **Routing** | **React Router DOM v6** (`6.28.0`) | Provides declarative role-guarded routing (`ProtectedRoute`, `RoleRoute`, `PublicOnlyRoute`) so Customer, Employee, and Admin views stay strictly isolated. |
| **HTTP Client** | **Axios** (`1.7.9`) | Centralizes JWT Bearer injection, `FormData` multipart header handling, global `401` session expiry recovery, and clean proxy/backend-offline error normalization in one interceptor (`src/services/api.js`). |
| **Build Tool** | **Vite** (`6.0.5`) | Instant HMR during local development, native `/api` proxy to Express (`localhost:5000`) to avoid CORS complexity, and fast tree-shaken production builds. |
| **Styling** | **CSS3 Design Tokens** | Clean CSS variables (`tokens.css`) and responsive utility styles (`global.css`) deliver consistent UI styling with zero runtime CSS-in-JS bundle overhead. |
| **Runtime & API** | **Node.js + Express.js** (`4.21.2`) | Lightweight REST server organized into a clean layered architecture (`routes → validators → middleware → controllers → services → models`) for testability and clear business-rule ownership. |
| **Database & ODM** | **MongoDB Atlas + Mongoose** (`8.9.5`) | Schema validation, compound/partial-unique indexes (`ticketNumber`, `Notification` SLA deduplication, `slaDueAt`, `tags`), `pre('save')` priority rank sync, and soft-delete fields. |
| **File Storage** | **MongoDB GridFS + Multer** (`2.5.0`) | `multer.memoryStorage()` streams validated files directly into Atlas `GridFSBucket` (`attachments`), avoiding fragile local disk storage on ephemeral cloud servers and allowing strict RBAC checks before streaming downloads. |
| **Security & Validation** | **JWT, bcryptjs, Helmet, CORS, express-validator, express-rate-limit** | Stateless authentication (`jsonwebtoken`), bcrypt password hashing, security HTTP headers (`helmet`), explicit CORS origins, schema/body sanitization (`express-validator`), and brute-force defense (`express-rate-limit` + account lock). |
| **Automated Testing** | **Node Test Runner (`node --test`), Supertest (`7.0.0`), MongoDB Memory Server (`10.1.4`)** | Runs isolated end-to-end HTTP integration tests against a real ephemeral `mongod` instance with zero external test runner bloat or mock-database drift. |

---

## Ticket Lifecycle & Security Highlights

### Ticket Status Flow

```text
OPEN (Customer submits)
  │
  ▼ Admin assigns employee
ASSIGNED ──────────────────────► RESOLVED (Employee submits resolution)
  │                                  │
  ▼ Employee starts work             ├──► IN_PROGRESS (Customer rejects resolution)
IN_PROGRESS ─────────────────────────┘
                                     │
                                     ▼ Customer confirms + optional 1–5★ rating
                                  CLOSED ──► IN_PROGRESS / OPEN (Customer or Admin reopens)
```

### Security & Reliability Controls
* **JWT + Role Middleware**: Every `/api/*` route validates JWT tokens (`protect`), active non-deleted account status, and allowed roles (`authorize(...)`).
* **Strong Password & Lockout Protection**: Minimum 8 characters with uppercase, lowercase, digit, and special character; 5 consecutive invalid login attempts lock the account for 15 minutes alongside IP-based rate limiting on `/auth/login` and `/auth/forgot-password`.
* **Internal Data Isolation**: Customers never receive `isInternal` comments, internal attachments, internal team activity logs, or internal/SLA-breach notifications.
* **Immutable Audit Trail**: Deleting tickets or users uses soft-delete (`isDeleted: true`), keeping comments, resolution revisions, and `TicketActivity` logs intact.

---

## Project Structure

```text
Support Ticket Management System/
├── backend/
│   ├── config/             # Env validation, MongoDB connection, CORS allowlist
│   ├── controllers/        # Route controllers (auth, tickets, comments, resolutions, users, settings, attachments, notifications, dashboard)
│   ├── middleware/         # JWT auth, RBAC authorize, multer upload, express-rate-limit, validation & central error handler
│   ├── models/             # User, Ticket, Comment, Resolution, TicketActivity, SystemSettings, Notification, AttachmentSchema
│   ├── postman/            # Ready-to-import SupportDesk Postman collection
│   ├── routes/             # Express route definitions
│   ├── services/           # Business rules, SLA backfill/calculations, GridFS streaming, notification dispatcher
│   ├── tests/              # 5 automated integration suites (workflow + phases 1–4)
│   ├── utils/              # ApiError, ApiResponse, asyncHandler, constants, sequential TKT ID generator, ticketAccess, seed.js
│   ├── validators/         # express-validator request rules
│   ├── app.js              # Express app & middleware wiring
│   ├── server.js           # Startup entrypoint, Atlas connection, SLA backfill & graceful shutdown
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── assets/         # Illustrations
│   │   ├── components/
│   │   │   ├── admin/      # User edit, create, and password-reset modals
│   │   │   ├── common/     # StatCard, StatusBadge, PriorityBadge, DataTable, SearchFilterBar, Modal, Pagination, Toast, Icons
│   │   │   ├── layout/     # DashboardLayout, Sidebar, Topbar, NotificationBell
│   │   │   └── tickets/    # TicketOverview, TicketTable, TicketMetaSidebar, CommentThread, AttachmentSection, ResolutionPanel, ActivityTimeline, SlaBadge, ProfileCard
│   │   ├── context/        # AuthContext, ToastContext
│   │   ├── hooks/          # useAuth, useNotifications (15s polling), useSystemSettings, useTicketDetail, useToast, useDebounce
│   │   ├── pages/
│   │   │   ├── auth/       # HomePage, LoginPage, RegisterPage, ForgotPasswordPage, UnauthorizedPage, NotFoundPage
│   │   │   ├── customer/   # CustomerDashboardPage, CreateTicketPage, MyTicketsPage, CustomerTicketDetailsPage, CustomerProfilePage
│   │   │   ├── employee/   # EmployeeDashboardPage, AssignedTicketsPage, EmployeeTicketDetailsPage, TicketCommentsPage, ResolutionFormPage, EmployeeProfilePage
│   │   │   └── admin/      # AdminDashboardPage, AllTicketsPage, AdminTicketDetailsPage, AssignTicketPage, EmployeeManagementPage, CustomerManagementPage, ReportsAnalyticsPage, AdminSettingsPage, AdminProfilePage
│   │   ├── routes/         # AppRoutes, ProtectedRoute, RoleRoute, PublicOnlyRoute
│   │   ├── services/       # Axios client + API wrappers
│   │   ├── styles/         # tokens.css & global.css
│   │   └── utils/          # Constants, date/SLA formatters, validators
│   ├── vite.config.js      # Vite dev/preview server & /api proxy configuration
│   └── package.json
├── screenshots/            # UI screenshots
├── .env.example            # Root reference env template
├── .gitignore              # Excludes .env files, node_modules, dist, logs
└── README.md
```

---

## Database Schemas

1. **`User`**: `name`, `email` (unique), `password` (bcrypt hashed, `select: false`), `role` (`customer | employee | admin`), `phone`, `isActive`, `failedLoginAttempts`, `lockUntil`, `isDeleted`, `deletedAt`, `deletedBy`, timestamps.
2. **`Ticket`**: `ticketNumber` (`TKT-1001`), `subject`, `description`, `category`, `priority`, `priorityRank` (`1–4`), `status`, `createdBy`, `assignedTo`, `tags[]`, `watchers[]`, `slaDueAt`, `slaOverridden`, `firstResponseAt`, `resolvedAt`, `attachments[]`, `reopenCount`, `isDeleted`, timestamps.
3. **`Comment`**: `ticket`, `user`, `message`, `isInternal`, `mentions[]`, `attachments[]`, `editedAt`, `isDeleted`, `deletedAt`, `deletedBy`, timestamps.
4. **`Resolution`**: `ticket` (unique 1:1), `resolvedBy`, `solution`, `resolvedAt`, `status` (`SUBMITTED | ACCEPTED | REJECTED`), `rejectionReason`, `rejectedAt`, `history[]`, `rating` (`1–5`), `feedback`, `ratedAt`.
5. **`TicketActivity`**: `ticket`, `performedBy`, `action`, `previousValue`, `newValue`, `isInternal`, `createdAt` (visible exclusively to Admins).
6. **`SystemSettings`**: singleton config (`key: 'default'`), dynamic `categories[]`, `slaHoursByPriority`, `updatedBy`.
7. **`Notification`**: `recipient`, `actor`, `ticket`, `type`, `title`, `message`, `link`, `isRead`, `readAt`, `dedupeKey`, timestamps.
8. **MongoDB GridFS (`attachments.files` / `attachments.chunks`)**: Binary image/PDF files linked by `fileId`.

---

## REST API Reference

| Module | Method & Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| **Auth** | `POST /api/auth/register` | Public | Register a new `customer` account (strong password validated) |
| | `POST /api/auth/login` | Public | Authenticate user and issue JWT (rate-limited + account lockout) |
| | `POST /api/auth/forgot-password` | Public | Reset password by account email (rate-limited) |
| | `GET /api/auth/me` | Authenticated | Fetch authenticated user profile |
| | `PUT /api/auth/me` | Authenticated | Update own name or phone |
| | `PUT /api/auth/change-password` | Authenticated | Verify current password and set strong new password |
| **Tickets** | `POST /api/tickets` | Customer | Create ticket (`OPEN`) with optional multipart attachments & tags |
| | `GET /api/tickets` | Authenticated | Role-scoped list (`search`, `status`, `priority`, `category`, `tag`, `overdue`, `dateFrom/To`, `sortBy/Order`, pagination, Trash filter for Admin) |
| | `POST /api/tickets/bulk` | Admin | Bulk `assign`, `status`, `priority`, `addTags`, or `softDelete` |
| | `GET /api/tickets/:id` | Authorized User | Ticket detail + resolution (Audit `activities` returned for Admin only) |
| | `PUT /api/tickets/:id` | Customer (`OPEN`) / Admin | Update ticket details / classification |
| | `DELETE /api/tickets/:id` | Customer (`OPEN`) / Admin | Soft-delete ticket while preserving history |
| | `POST /api/tickets/:id/restore` | Admin | Restore soft-deleted ticket from Trash |
| | `PUT /api/tickets/:id/assign` | Admin | Assign or reassign ticket to active employee |
| | `PUT /api/tickets/:id/status` | Employee / Admin | Transition workflow status (`ASSIGNED` → `IN_PROGRESS`) |
| | `PUT /api/tickets/:id/tags` | Ticket Member / Admin | Update ticket tags |
| | `PUT /api/tickets/:id/sla` | Admin | Set custom `slaDueAt` or reset to priority SLA rule |
| | `POST /api/tickets/:id/attachments` | Ticket Member / Admin | Upload files directly to GridFS |
| | `DELETE /api/tickets/:id/attachments/:fileId` | Uploader / Admin | Remove attachment from ticket & GridFS |
| **Comments** | `GET /api/tickets/:id/comments` | Authorized User | List chronological comments (`isInternal` hidden from Customers) |
| | `POST /api/tickets/:id/comments` | Authorized User | Add public reply or internal note (`@mentions` & optional files) |
| | `PUT /api/tickets/:id/comments/:commentId` | Author | Edit own comment |
| | `DELETE /api/tickets/:id/comments/:commentId` | Author / Admin | Soft-delete comment |
| **Resolutions** | `POST /api/tickets/:id/resolve` | Assigned Employee | Submit or revise official resolution (`RESOLVED`) |
| | `POST /api/tickets/:id/reject-resolution` | Ticket Creator | Reject solution and return to `IN_PROGRESS` |
| | `POST /api/tickets/:id/close` | Ticket Creator | Confirm resolution (`CLOSED`) + optional 1–5 star rating & feedback |
| | `POST /api/tickets/:id/rating` | Ticket Creator | Submit 1–5 star rating & feedback on closed ticket |
| | `POST /api/tickets/:id/reopen` | Ticket Creator / Admin | Reopen closed ticket (`IN_PROGRESS` / `OPEN`) |
| **Attachments** | `GET /api/attachments/:fileId` | Authorized User | Stream image/PDF download from GridFS with RBAC & internal checks |
| **Notifications** | `GET /api/notifications` | Authenticated | Fetch user notifications, unread count & deduplicated overdue alerts |
| | `PATCH /api/notifications/:id/read` | Recipient | Mark single notification as read |
| | `PATCH /api/notifications/read-all` | Authenticated | Mark all notifications for current user as read |
| **Settings** | `GET /api/settings` | Authenticated | Fetch active categories and SLA hours per priority |
| | `PUT /api/settings` | Admin | Update dynamic categories and priority SLA rules |
| **Users** | `GET /api/users/mentionable` | Employee / Admin | List active staff accounts for `@mentions` |
| | `GET /api/users` | Admin | List all users (including inactive/deleted filters & ticket counts) |
| | `GET/POST /api/users/employees` | Admin | List employees with workloads or create new employee |
| | `GET/PUT/DELETE /api/users/:id` | Admin | Inspect, edit email/role/status, or soft-delete user |
| | `PUT /api/users/:id/reset-password` | Admin | Reset any user's password |
| | `POST /api/users/:id/restore` | Admin | Restore soft-deleted user |
| **Dashboards** | `GET /api/dashboard/customer` | Customer | Customer ticket metrics, overdue alerts & recent tickets |
| | `GET /api/dashboard/employee` | Employee | Assigned queue metrics & overdue alert count |
| | `GET /api/dashboard/admin` | Admin | Global KPIs, category/status/priority stats & employee performance |

A Postman collection is included at [`backend/postman/SupportDesk.postman_collection.json`](backend/postman/SupportDesk.postman_collection.json).

---

## Installation & Local Setup

### Prerequisites
* **Node.js** v18+ (tested with Node v24)
* **MongoDB** (MongoDB Atlas cluster or local MongoDB Community Server)

### 1. Clone the Repository
```bash
git clone https://github.com/rakesh1234-dega/Customer-Support-Ticket-Management-System-.git
cd Customer-Support-Ticket-Management-System-
```

### 2. Configure Environment Variables
Create `backend/.env` from `backend/.env.example` (real `.env` files are excluded from Git):

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-url>/support_ticket_db?retryWrites=true&w=majority
JWT_SECRET=replace_with_a_strong_random_jwt_secret_at_least_32_chars
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
```

*(If connecting to MongoDB Atlas, ensure your current public IP is active in **Atlas → Network Access → IP Access List**.)*

### 3. Install Dependencies
```bash
cd backend
npm install

cd ../frontend
npm install
```

### 4. Seed Demo Accounts & Sample Tickets
```bash
cd backend
npm run seed
```

### 5. Start Both Servers
```bash
# Terminal 1 — Backend API (http://localhost:5000)
cd backend
npm run dev

# Terminal 2 — React Frontend (http://localhost:5173)
cd frontend
npm run dev
```

*(On Windows PowerShell if script execution is restricted, use `npm.cmd` instead of `npm`.)*

---

## Running Tests & Production Build

```bash
# Run all 27 automated integration & RBAC tests across 5 suites (isolated MongoDB Memory Server)
cd backend
npm test

# Build optimized frontend bundle for production
cd frontend
npm run build
```

**Latest Verified Suite Results:**
* `backend` (`npm test`): **27 tests passed, 0 failed, 0 skipped** across **5 suites** (End-to-End Workflows + Phases 1–4).
* `frontend` (`npm run build`): **166 modules transformed**, production bundle built cleanly.

---

## Screenshots

### 1. Landing Page
![Landing Page](screenshots/00-home-landing.png)

### 2. Split-Screen Login Portal
![Login Page](screenshots/01-login.png)

### 3. Customer Dashboard
![Customer Dashboard](screenshots/02-customer-dashboard.png)

### 4. Administrator Dashboard
![Admin Dashboard](screenshots/03-admin-dashboard.png)

### 5. Support Employee Dashboard
![Employee Dashboard](screenshots/04-employee-dashboard.png)

### 6. Guided Raise a Support Ticket
![Raise a Support Ticket](screenshots/06-raise-ticket.png)

### 7. Ticket Details, Progress Stepper, SLA, Attachments & Resolution
![Ticket Details](screenshots/05-ticket-details.png)
