# Requirements Document

## Introduction

This document covers the transformation of AIPHA from an open-access AI health assistant into a complete healthcare platform (Phases 9–12 and 14). The feature set introduces a secure authentication system with JWT tokens and bcrypt password hashing, role-based access control (RBAC) with Admin and User roles, a unified role-aware frontend with role-specific theming and sidebar navigation, document access permissions gated by role, persistent cross-session conversation history stored in MongoDB, and per-user settings including theme and profile personalization.

The existing codebase is a FastAPI backend with a Next.js 14 App Router frontend. The backend exposes REST APIs, uses MongoDB Atlas for document metadata and GridFS, ChromaDB for vector search, and a LangGraph multi-agent workflow. All new features must extend this existing foundation without breaking current functionality.

---

## Glossary

- **Auth_Service**: The backend module responsible for user registration, login, logout, JWT issuance, and token validation.
- **RBAC_Middleware**: The FastAPI dependency/middleware layer that validates JWT tokens and enforces role-based permissions on protected routes.
- **JWT**: JSON Web Token — a signed, stateless bearer token issued upon successful login and required on every protected API request.
- **Bcrypt**: The password hashing algorithm used to store and verify user credentials.
- **User**: A registered account with the `user` role. Can access AI Chat, Medical Calculator, Documents (browse/search/read), Settings, and their own Chat History.
- **Admin**: A registered account with the `admin` role. Has all User permissions plus System Dashboard, Document Upload/Delete, ChromaDB Rebuild, Analytics, Performance Metrics, and Backend Status.
- **Role**: An enumeration value of either `admin` or `user` stored on each account record.
- **Access_Token**: A short-lived JWT (configurable TTL, default 60 minutes) returned on successful login and sent as a Bearer token in the `Authorization` header.
- **Refresh_Token**: A longer-lived JWT (configurable TTL, default 7 days) stored in an HTTP-only cookie, used to obtain new Access_Tokens without re-authentication.
- **Protected_Route**: A FastAPI endpoint or Next.js page that requires a valid Access_Token.
- **Admin_Route**: A Protected_Route that additionally requires the `admin` role.
- **Conversation**: A MongoDB document representing one chat session. Stored in the `conversations` collection. Fields: `_id`, `user_id`, `conversation_id` (UUID), `title`, `created_at`, `updated_at`, `messages` (array of `{role, content, timestamp}`).
- **Conversation_Service**: The backend module that creates, reads, updates, and deletes Conversation documents for a specific User.
- **Theme**: A colour scheme applied to the frontend. Options: Teal (Admin default), Orange (User default), Blue, Purple, Green.
- **User_Settings**: Per-user preferences stored in MongoDB including display name, profile info, hashed password, selected theme, and appearance mode (light/dark).
- **Settings_Service**: The backend module responsible for reading and updating User_Settings.
- **Knowledge_Base**: The combined set of documents stored in MongoDB GridFS and indexed in ChromaDB that the RAG pipeline queries.
- **Reindex_Operation**: The operation that clears and fully rebuilds the ChromaDB vector index from documents stored in MongoDB.
- **Document_Access_Policy**: The rule that all users may browse, read, and search documents, but only Admins may upload, delete, or trigger reindex operations.
- **Shared_Layout**: The single Next.js layout component that renders either the Admin or User sidebar and theming based on the authenticated user's role.

---

## Requirements

### Requirement 1: User Registration

**User Story:** As a new user, I want to register an account with my email and password, so that I can access the AIPHA platform.

#### Acceptance Criteria

1. WHEN a `POST /api/register` request is received with a valid email (max 254 characters, RFC 5322 format), password (8–128 characters), and display name (1–50 characters), THE Auth_Service SHALL create a new User account with the `user` role, hash the password using Bcrypt with a cost factor of at least 12, and return a 201 response with the user's `id`, `email`, `display_name`, and `role`.
2. WHEN a `POST /api/register` request is received with an email that already exists in the database, THE Auth_Service SHALL return a 409 Conflict response with an error message identifying the email field as the source of the conflict.
3. WHEN a `POST /api/register` request is received with a password shorter than 8 characters or longer than 128 characters, THE Auth_Service SHALL return a 422 Unprocessable Entity response with a field-level validation error identifying the `password` field.
4. WHEN a `POST /api/register` request is received with a malformed email address, THE Auth_Service SHALL return a 422 Unprocessable Entity response with a field-level validation error identifying the `email` field.
5. WHEN a `POST /api/register` request is received with any required field (`email`, `password`, or `display_name`) missing or empty, THE Auth_Service SHALL return a 422 Unprocessable Entity response identifying each missing field.
6. WHEN a `POST /api/register` request is received with a `display_name` exceeding 50 characters, THE Auth_Service SHALL return a 422 Unprocessable Entity response with a field-level validation error identifying the `display_name` field.
7. THE Auth_Service SHALL store user accounts in a MongoDB collection named `users` with fields: `_id`, `email` (unique index), `display_name`, `hashed_password`, `role`, `created_at`, `updated_at`.
8. THE Auth_Service SHALL NOT store plaintext passwords at any point during registration or update operations.
9. WHEN a `POST /api/register` request cannot be completed due to a MongoDB connection failure, THE Auth_Service SHALL return a 503 Service Unavailable response without persisting any partial data.

---

### Requirement 2: User Login and JWT Issuance

**User Story:** As a registered user, I want to log in with my email and password, so that I receive a secure token to access protected features.

#### Acceptance Criteria

1. WHEN a `POST /api/login` request is received with a valid email and matching password for an active account, THE Auth_Service SHALL return a 200 response containing an Access_Token (JWT, signed with HS256, TTL configurable via `JWT_ACCESS_TOKEN_EXPIRE_MINUTES` environment variable, default 60 minutes), a Refresh_Token (JWT, TTL configurable via `JWT_REFRESH_TOKEN_EXPIRE_DAYS`, default 7 days), and the user's `id`, `email`, `display_name`, and `role`.
2. WHEN a `POST /api/login` request is received with a valid email and incorrect password, THE Auth_Service SHALL return a 401 Unauthorized response with a generic error message that does not reveal whether the email or password was wrong.
3. WHEN a `POST /api/login` request is received for an email that does not exist, THE Auth_Service SHALL return a 401 Unauthorized response with the same generic error message used for incorrect passwords.
4. IF an account associated with the submitted email is not in an active state, THEN THE Auth_Service SHALL return a 401 Unauthorized response with the same generic error message, without disclosing the account's status.
5. WHEN a `POST /api/login` request returns a 200 response, THE Auth_Service SHALL set the Refresh_Token as an HTTP-only, Secure, SameSite=Strict cookie with a `Max-Age` (in seconds) matching the configured Refresh_Token TTL.
6. THE Auth_Service SHALL embed the user's `id`, `email`, `role`, `jti` (a unique token identifier), and `exp` (expiry timestamp) as claims within the Access_Token JWT payload.
7. WHEN a `POST /api/token/refresh` request is received with a valid Refresh_Token cookie, THE Auth_Service SHALL issue a new Access_Token, rotate the Refresh_Token (invalidate the old one and issue a new one), and return both in the response.
8. IF the Refresh_Token cookie is absent, expired, or has an invalid signature, or has been previously invalidated, THEN THE Auth_Service SHALL return a 401 Unauthorized response.

---

### Requirement 3: JWT Validation and Protected Route Enforcement

**User Story:** As a platform operator, I want every protected API endpoint to require a valid JWT, so that unauthenticated requests are rejected.

#### Acceptance Criteria

1. WHEN a request to a Protected_Route or Admin_Route is received with a valid, unexpired Access_Token, THE RBAC_Middleware SHALL extract the `sub` and `role` claims and pass the request to the route handler.
2. WHEN a request to a Protected_Route or Admin_Route is received without an `Authorization` header, or with an `Authorization` header that is not in `Bearer <token>` format, THE RBAC_Middleware SHALL return a 401 Unauthorized response.
3. WHEN a request to a Protected_Route or Admin_Route is received with an expired Access_Token, THE RBAC_Middleware SHALL return a 401 Unauthorized response with an `expired_token` error code in the response body.
4. WHEN a request to a Protected_Route or Admin_Route is received with an Access_Token that has an invalid signature or is structurally malformed, THE RBAC_Middleware SHALL return a 401 Unauthorized response with an `invalid_token` error code in the response body.
5. WHEN a request to an Admin_Route is received with a valid Access_Token whose `role` claim is `user`, THE RBAC_Middleware SHALL return a 403 Forbidden response.
6. THE RBAC_Middleware SHALL only read the `sub` and `role` claims from the token payload and SHALL NOT log the token value or any other claims.
7. THE following endpoints SHALL be public (no JWT required): `POST /api/login`, `POST /api/register`, `GET /api/health`, `GET /api/version`.
8. THE following endpoints SHALL be Protected_Routes (valid JWT required, any role): `POST /api/chat`, `GET /api/history`, `GET /api/history/{conversation_id}`, `DELETE /api/history/{conversation_id}`, `GET /api/documents`, `GET /api/documents/{doc_id}`, `GET /api/profile`, `POST /api/logout`, `POST /api/calculator`, `GET /api/metrics`, `GET /api/analytics`, `PUT /api/settings`, `POST /api/token/refresh`.
9. THE following endpoints SHALL be Admin_Routes (valid JWT required, `admin` role): `POST /api/admin/upload`, `DELETE /api/admin/document/{doc_id}`, `POST /api/admin/reindex`, `GET /api/admin/analytics`, `GET /api/admin/system`, `GET /api/workflow`.

---

### Requirement 4: Secure Logout

**User Story:** As an authenticated user, I want to log out securely, so that my session is invalidated and I am redirected to the login page.

#### Acceptance Criteria

1. WHEN a `POST /api/logout` request is received with a valid Access_Token, THE Auth_Service SHALL add the token to a server-side denylist with an expiry matching the token's own `exp` claim, and return a 200 response.
2. WHEN an Access_Token present in the denylist is used on any Protected_Route or Admin_Route, THE RBAC_Middleware SHALL return a 401 Unauthorized response.
3. WHEN a `POST /api/logout` request is received, THE Auth_Service SHALL clear the Refresh_Token HTTP-only cookie, whether or not a Refresh_Token cookie was present in the request.
4. THE Auth_Service SHALL automatically purge denylist entries whose expiry has passed, so that expired tokens no longer occupy storage.
5. IF the logout request contains an already-denylisted token, THEN THE Auth_Service SHALL return a 200 response (idempotent logout).
6. WHEN a `POST /api/logout` request is received with a missing or structurally invalid Access_Token, THE Auth_Service SHALL return a 401 Unauthorized response without modifying the denylist.

---

### Requirement 5: Role-Based API Routing

**User Story:** As an Admin, I want exclusive access to document management and system administration endpoints, and as a User I want exclusive access to my own chat and history, so that each role's privileges are clearly separated.

#### Acceptance Criteria

1. WHEN an Admin sends a `POST /api/admin/upload` request with a valid PDF file (MIME type `application/pdf`, max 50 MB) and metadata, THE RBAC_Middleware SHALL permit the request to proceed to the upload handler.
2. WHEN the upload file is not of MIME type `application/pdf` or exceeds 50 MB, THE upload handler SHALL return a 422 Unprocessable Entity response without storing the file.
3. WHEN a User (role: `user`) sends a `POST /api/admin/upload` request with a valid JWT, THE RBAC_Middleware SHALL return a 403 Forbidden response without processing the file.
4. WHEN an Admin sends a `DELETE /api/admin/document/{doc_id}` request for an existing document, THE RBAC_Middleware SHALL permit the request and the handler SHALL delete the document.
5. WHEN an Admin sends a `DELETE /api/admin/document/{doc_id}` request for a `doc_id` that does not exist, THE handler SHALL return a 404 Not Found response.
6. WHEN a User sends a `DELETE /api/admin/document/{doc_id}` request, THE RBAC_Middleware SHALL return a 403 Forbidden response.
7. WHEN an Admin sends a `POST /api/admin/reindex` request, THE RBAC_Middleware SHALL permit the operation and the handler SHALL initiate the Reindex_Operation.
8. WHEN a User sends a `POST /api/admin/reindex` request, THE RBAC_Middleware SHALL return a 403 Forbidden response.
9. WHEN a request to any Admin_Route is received without a valid JWT, THE RBAC_Middleware SHALL return a 401 Unauthorized response.
10. WHEN an authenticated User sends a `GET /api/history` request, THE Conversation_Service SHALL return only Conversation documents whose `user_id` matches the authenticated user's `id`.
11. WHEN an authenticated Admin sends a `GET /api/history` request, THE Conversation_Service SHALL return only Conversation documents whose `user_id` matches the Admin's own `id`.

---

### Requirement 6: Shared Role-Based Frontend Layout

**User Story:** As a user or admin, I want the frontend to adapt its sidebar, navigation, and colour theme to my role, so that I only see the features I am permitted to use.

#### Acceptance Criteria

1. THE Shared_Layout SHALL render a sidebar whose navigation items are strictly determined by the authenticated user's `role` claim from the Access_Token.
2. WHEN the authenticated user's role is `admin`, THE Shared_Layout SHALL display exactly the following sidebar items: Dashboard, Chat, Medical Calculator, Documents, Analytics, System Dashboard, Settings, Logout.
3. WHEN the authenticated user's role is `user`, THE Shared_Layout SHALL display exactly the following sidebar items: Dashboard, Chat, Medical Calculator, Documents, Settings, Logout.
4. WHEN the authenticated user's role is `admin` and no custom theme has been set, THE Shared_Layout SHALL apply the Teal theme as the default.
5. WHEN the authenticated user's role is `user` and no custom theme has been set, THE Shared_Layout SHALL apply the Orange theme as the default.
6. IF a request reaches a protected page and no valid Access_Token is present in the client session, THEN THE Shared_Layout SHALL redirect to `/login`.
7. WHEN the Access_Token in the client session is expired, THE Shared_Layout SHALL attempt a silent token refresh using the Refresh_Token cookie; if the refresh succeeds, THE Shared_Layout SHALL proceed to the requested page; if the refresh fails, THE Shared_Layout SHALL redirect to `/login`.

---

### Requirement 7: Login and Registration Frontend Pages

**User Story:** As a visitor, I want a login and registration page, so that I can authenticate and access the platform.

#### Acceptance Criteria

1. THE frontend SHALL provide a `/login` page with fields for email and password, a submit button, and a link to the `/register` page.
2. WHEN a user submits valid credentials on the `/login` page, THE frontend SHALL store the Access_Token in memory, redirect Admin users to `/dashboard`, and redirect User-role users to `/dashboard`. The submit button SHALL be disabled while the request is in-flight.
3. WHEN a user submits invalid credentials on the `/login` page, THE frontend SHALL display the error message returned by the Auth_Service without clearing the email field.
4. THE frontend SHALL provide a `/register` page with fields for display name, email, password, and confirm password, plus a submit button and a link to the `/login` page.
5. WHEN a user submits the registration form, THE frontend SHALL validate client-side that all fields are non-empty, the email is correctly formatted, the password is at least 8 characters, and the password and confirm password fields match — and SHALL display field-level errors for any failing constraint before sending any request to the backend.
6. WHEN a user successfully registers on the `/register` page, THE frontend SHALL redirect the user to the `/login` page and display a success notification that remains visible for at least 3 seconds.
7. THE `/login` and `/register` pages SHALL be accessible without authentication and SHALL NOT render the Shared_Layout sidebar.
8. WHEN the Auth_Service is unreachable or returns an unexpected 5xx error during login or registration, THE frontend SHALL display a user-friendly error message without exposing internal error details.

---

### Requirement 8: Role-Specific Dashboard Pages

**User Story:** As an Admin I want a system-health dashboard, and as a User I want a personal activity dashboard, so that each role sees contextually relevant information on login.

#### Acceptance Criteria

1. WHEN an authenticated Admin navigates to `/dashboard`, THE frontend SHALL call `GET /api/admin/system` and display the Admin Dashboard containing: System Health (component statuses), Rule Engine Analytics, Agent Usage, Performance Metrics, Hybrid Search statistics, ChromaDB stats, and MongoDB stats.
2. WHEN an authenticated User navigates to `/dashboard`, THE frontend SHALL display the User Dashboard containing: a Chat shortcut, a Medical Calculator shortcut, the 5 most recently modified documents (from `GET /api/documents`), the 5 most recently updated Conversations (from `GET /api/history`), and the authenticated user's `display_name` (not the label "Patient"). If any individual section fails to load, that section SHALL display a visible error message with a retry control, without preventing the other sections from rendering.
3. IF an authenticated User attempts to navigate to an Admin-only route, THEN THE frontend SHALL redirect the User to `/dashboard` and display an "Access denied" notification that remains visible for at least 3 seconds.
4. THE Admin Dashboard SHALL call `GET /api/admin/system` every 30 seconds to refresh system-health data without a full page reload. Each manual refresh triggered by the user SHALL reset the 30-second timer.

---

### Requirement 9: Document Access Control

**User Story:** As a User I want to browse, read, and search the medical document library, and as an Admin I want exclusive rights to add, remove, and reindex documents, so that the Knowledge_Base is curated and protected.

#### Acceptance Criteria

1. WHEN an authenticated User or Admin sends a `GET /api/documents` request, THE RBAC_Middleware SHALL permit the request and the handler SHALL return the full list of document metadata.
2. WHEN an authenticated User or Admin sends a `GET /api/documents/{doc_id}` request for an existing document, THE handler SHALL return the metadata for that document.
3. IF the `doc_id` in a `GET /api/documents/{doc_id}` request does not correspond to any document in the database, THEN THE handler SHALL return a 404 Not Found response.
4. WHEN an Admin uploads a document via `POST /api/admin/upload`, THE handler SHALL store the document with `uploaded_by` set to the Admin's `id` and `verified` set to `true` in MongoDB. Only documents with `verified: true` SHALL be eligible for inclusion in the RAG pipeline Knowledge_Base.
5. IF a document in MongoDB has `verified: false` or `verified` absent, THEN THE RAG pipeline SHALL exclude it from ChromaDB indexing and retrieval queries.
6. WHEN an Admin sends a `POST /api/admin/reindex` request, THE handler SHALL return a 202 Accepted response immediately and initiate the Reindex_Operation asynchronously. If the Reindex_Operation fails, THE handler SHALL record the failure status on the affected documents.
7. WHEN the Reindex_Operation completes successfully, THE handler SHALL update the `indexed` and `chunk_count` fields on each affected document record in MongoDB.
8. WHEN an unauthenticated request is sent to any document endpoint (including `GET /api/documents`), THE RBAC_Middleware SHALL return a 401 Unauthorized response.

---

### Requirement 10: Persistent Chat History

**User Story:** As a User, I want my chat conversations to be saved and restored after logout and re-login, so that I can continue where I left off.

#### Acceptance Criteria

1. WHEN an authenticated user sends a message via `POST /api/chat` and the AI returns a response, THE Conversation_Service SHALL persist both the user message and AI response as entries in the `messages` array of the active Conversation document and update the `updated_at` timestamp.
2. WHEN no active Conversation exists for the user and a `POST /api/chat` request is received, THE Conversation_Service SHALL create a new Conversation document with a generated UUID `conversation_id`, setting `title` to the first 60 characters of the user's first message, or the full message if it is shorter than 60 characters.
3. WHEN an authenticated user sends a `GET /api/history` request, THE Conversation_Service SHALL return all Conversation documents for that user ordered by `updated_at` descending, each including `conversation_id`, `title`, `created_at`, `updated_at`, and a `message_count` field.
4. WHEN an authenticated user sends a `GET /api/history/{conversation_id}` request for a Conversation they own, THE Conversation_Service SHALL return the full Conversation document including all messages.
5. IF the `conversation_id` in a `GET /api/history/{conversation_id}` or `DELETE /api/history/{conversation_id}` request does not exist, THEN THE Conversation_Service SHALL return a 404 Not Found response.
6. IF the authenticated user's `id` does not match the `user_id` of the requested Conversation, THEN THE Conversation_Service SHALL return a 403 Forbidden response.
7. WHEN an authenticated user sends a `DELETE /api/history/{conversation_id}` request for a Conversation they own, THE Conversation_Service SHALL permanently delete the Conversation document and return a 200 response.
8. WHEN an authenticated user logs out, THE Conversation_Service SHALL NOT delete any Conversation documents belonging to that user.
9. WHEN an authenticated user logs back in and navigates to the Chat page, THE frontend SHALL display the user's Conversation list in the sidebar grouped by date: Today (same calendar day), Yesterday (previous calendar day), This Week (2–7 days ago), and Earlier (8+ days ago), based on each Conversation's `updated_at` timestamp in the user's local timezone.
10. WHEN a user selects a Conversation from the sidebar, THE frontend SHALL load and display all messages in that Conversation in the Chat window.
11. WHEN a user clicks "New Conversation", THE frontend SHALL clear the Chat window; THE Conversation_Service SHALL create a new Conversation document on the next user message.
12. IF the Conversation_Service fails to persist a message due to a database error, THE `POST /api/chat` endpoint SHALL return a 500 response and SHALL NOT return the AI-generated reply to the client, ensuring no message is lost silently.

---

### Requirement 11: User Profile API

**User Story:** As an authenticated user, I want to retrieve my own profile information, so that the UI can display my name and role correctly.

#### Acceptance Criteria

1. WHEN an authenticated user sends a `GET /api/profile` request, THE Auth_Service SHALL return a 200 response with the user's `id`, `email`, `display_name`, `role`, and `created_at`.
2. THE Auth_Service SHALL NOT include the `hashed_password` field in any profile response.
3. WHEN an authenticated user sends a `PUT /api/settings` request with an updated `display_name` or `email`, THE Settings_Service SHALL validate the fields, update the record in the `users` collection, and return the updated profile.
4. WHEN an authenticated user attempts to update their `email` to one already registered by another user, THE Settings_Service SHALL return a 409 Conflict response.
5. WHEN an authenticated user sends a `PUT /api/settings` request with both `current_password` and `new_password` fields, THE Settings_Service SHALL verify `current_password` against the stored Bcrypt hash and, if valid, hash `new_password` with Bcrypt (cost factor ≥ 12) and store the new hash.
6. IF the `current_password` field does not match the stored hash, THEN THE Settings_Service SHALL return a 401 Unauthorized response without modifying the stored password.
7. WHEN an authenticated user sends a `PUT /api/settings` request with a `theme` field containing a valid Theme value (`teal`, `orange`, `blue`, `purple`, or `green`), THE Settings_Service SHALL persist the selected theme in the `users` collection under a `preferences.theme` field.

---

### Requirement 12: User Settings and Personalization Frontend

**User Story:** As a User, I want to change my display name, password, and theme from a settings page, so that I can personalize my experience.

#### Acceptance Criteria

1. THE frontend SHALL provide a `/settings` page accessible to both Admin and User roles.
2. THE `/settings` page SHALL contain a Profile section with editable fields for Display Name and Email pre-populated with the current values, and a Save button that calls `PUT /api/settings`.
3. THE `/settings` page SHALL contain a Security section with fields for Current Password, New Password, and Confirm New Password, and a Save button that calls `PUT /api/settings` with the password fields.
4. WHEN the New Password and Confirm New Password fields do not match, THE frontend SHALL display a client-side validation error and SHALL NOT send any request to the backend.
5. THE `/settings` page SHALL contain an Appearance section with a Theme selector offering exactly: Teal, Orange, Blue, Purple, and Green options, with the user's currently active theme pre-selected.
6. WHEN a user selects a new theme and saves, THE frontend SHALL call `PUT /api/settings` with the `theme` value and, on success, immediately apply the new theme to the Shared_Layout without requiring a page reload.
7. THE `/settings` page SHALL contain a Mode toggle in the Appearance section for Light Mode and Dark Mode.
8. WHEN the mode toggle is changed, THE frontend SHALL persist the selection to `localStorage` and immediately apply the new mode to the Shared_Layout without requiring a page reload.
9. WHEN the authenticated user's role is `admin`, THE `/settings` page SHALL additionally display an Admin Settings section containing: System Configuration, AI Configuration, Backend Information, Version Information, API Configuration, and Service Diagnostics subsections.
10. WHEN the authenticated user's role is `user`, THE `/settings` page SHALL NOT render the Admin Settings section.

---

### Requirement 13: Admin Settings — System Information

**User Story:** As an Admin, I want to view system configuration, AI model details, and service diagnostics from the settings page, so that I can monitor and understand the platform's configuration.

#### Acceptance Criteria

1. WHEN an authenticated Admin navigates to the Admin Settings section of `/settings`, THE frontend SHALL call `GET /api/version` and display Backend Information showing: application name, version, environment, Python version, LangGraph version, startup time, and deployment type.
2. WHEN an authenticated Admin navigates to the Admin Settings section of `/settings`, THE frontend SHALL display AI Configuration showing: the active LLM model name (e.g., `gemini-2.5-flash`), temperature setting, and embedding model name.
3. WHEN an authenticated Admin navigates to the Admin Settings section of `/settings`, THE frontend SHALL call `GET /api/admin/system` and display Service Diagnostics showing each component's name, status, latency, and a health indicator (healthy/degraded/down).
4. WHEN an authenticated Admin navigates to the Admin Settings section of `/settings`, THE frontend SHALL display API Configuration showing the configured CORS origins and the base API URL.
5. WHILE the Service Diagnostics section is visible, THE frontend SHALL refresh the component health data by calling `GET /api/admin/system` at intervals not exceeding 60 seconds.

---

### Requirement 14: Frontend Authentication State Management

**User Story:** As a developer, I want a centralised authentication context in the frontend, so that all components consistently know the current user's identity and role without prop drilling.

#### Acceptance Criteria

1. THE frontend SHALL provide a global `AuthContext` (React Context) that exposes: `user` (object containing `id`, `email`, `display_name`, `role`), `accessToken`, `isAuthenticated`, `login(email, password)`, `logout()`, and `refreshToken()` functions.
2. THE `AuthContext` SHALL store the Access_Token as an in-memory React state variable and rely on the server-managed HTTP-only cookie for the Refresh_Token.
3. WHEN the frontend application first loads, THE `AuthContext` SHALL attempt a silent `POST /api/token/refresh` call; if the call succeeds, THE `AuthContext` SHALL populate `user` and `accessToken` and set `isAuthenticated` to `true`; if the call fails, THE `AuthContext` SHALL set `isAuthenticated` to `false`.
4. WHEN the `AuthContext` `logout()` function is called, THE frontend SHALL clear the in-memory `accessToken` and `user`, call `POST /api/logout` to denylist the token server-side, and redirect to `/login`.
5. THE frontend SHALL protect all routes within the Shared_Layout by redirecting to `/login` when `isAuthenticated` is `false`.
6. WHEN an API call returns a 401 with the `expired_token` error code, THE `AuthContext` SHALL automatically call `refreshToken()` once and retry the original request with the new Access_Token. If the refresh also returns a 401, THE `AuthContext` SHALL redirect to `/login`.

---

### Requirement 15: Security and Compliance Constraints

**User Story:** As a platform operator, I want the authentication and data-access layer to meet baseline security requirements, so that user data is protected.

#### Acceptance Criteria

1. THE Auth_Service SHALL sign all JWTs using a secret key loaded from the `JWT_SECRET_KEY` environment variable. THE application SHALL refuse to start if `JWT_SECRET_KEY` is not set or is fewer than 32 characters, logging a startup error and exiting.
2. THE Auth_Service SHALL use the HS256 algorithm for JWT signing and SHALL reject any token whose `alg` header claim is `none`, returning a 401 Unauthorized response.
3. THE Auth_Service SHALL rate-limit `POST /api/login` requests to a maximum of 10 attempts per IP address per minute, returning a 429 Too Many Requests response with a `Retry-After` header when the limit is exceeded.
4. THE Auth_Service SHALL hash all passwords using Bcrypt with a cost factor of at least 12 and SHALL use a timing-safe comparison function when verifying passwords against stored hashes.
5. WHEN the `JWT_ISSUER` environment variable is set, THE RBAC_Middleware SHALL validate the `iss` claim of every incoming JWT against its value and reject non-matching tokens with a 401 Unauthorized response.
6. THE application SHALL log all failed authentication attempts — including invalid credentials, expired tokens, denylisted tokens, and insufficient role — to the existing analytics logger, recording: UTC timestamp, endpoint path, client IP address, and failure reason. The log entry SHALL NOT include the token value, password, or any credential data.
7. THE Auth_Service SHALL set the `Secure`, `HttpOnly`, and `SameSite=Strict` attributes on the Refresh_Token cookie in all environments where `ENVIRONMENT` is not set to `development`.
