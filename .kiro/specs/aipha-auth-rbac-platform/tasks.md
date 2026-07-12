# Implementation Tasks

## Task Overview

These tasks implement Phases 9–12 and 14 of the AIPHA Enhancement Roadmap. They are ordered so each task builds on the previous one with no circular dependencies. Backend tasks come first, followed by frontend tasks, with integration tasks at the end.

---

- [x] 1. Backend — Environment & Config Foundation
  - Add `JWT_SECRET_KEY`, `JWT_ACCESS_TOKEN_EXPIRE_MINUTES`, `JWT_REFRESH_TOKEN_EXPIRE_DAYS`, and `JWT_ISSUER` to `config.py`
  - Extend `validate_config()` to abort startup if `JWT_SECRET_KEY` is missing or fewer than 32 characters
  - Add the new variables to `.env.example` with placeholder values and documentation comments
  - Add `python-jose[cryptography]`, `passlib[bcrypt]`, and `slowapi` to requirements
  - _Requirements: 15.1, 15.2_

- [x] 2. Backend — MongoDB User Collection & Auth Models
  - Create `auth/models.py` with Pydantic models: `UserCreate`, `UserInDB`, `UserPublic`, `LoginRequest`, `TokenResponse`, `RefreshRequest`
  - Create `auth/service.py` with `create_user()` — validates uniqueness, hashes password with bcrypt (cost 12), inserts into `users` collection with `role="user"`, `is_active=True`, timestamps
  - Create a compound unique index on `users.email` in `database/connection.py` or a new `database/indexes.py`
  - Write `database/seed_admin.py` — a one-time script that creates the initial admin account from env vars `ADMIN_EMAIL` / `ADMIN_PASSWORD`
  - _Requirements: 1.1, 1.5, 1.7, 1.8_

- [x] 3. Backend — JWT Issuance & Token Denylist
  - Add `create_access_token(user)` and `create_refresh_token(user)` to `auth/service.py` — embed `sub`, `email`, `role`, `jti` (uuid4), `iss`, `exp`, `iat`; sign with HS256
  - Add `decode_token(token)` — raises typed exceptions for expired vs. invalid
  - Create `token_denylist` collection with a TTL index on `expires_at`
  - Add `denylist_token(jti, expires_at)` and `is_denylisted(jti)` to `auth/service.py`
  - _Requirements: 2.1, 2.5, 2.6, 4.1, 4.4, 15.2_

- [x] 4. Backend — Login, Register & Logout Endpoints
  - Create `routers/auth_router.py`
  - Implement `POST /api/register`: validate fields (422 for missing/invalid), check duplicate email (409), call `create_user()`, return 201
  - Implement `POST /api/login`: verify credentials (401 with generic message on any failure), issue tokens, set Refresh_Token as `HttpOnly; Secure; SameSite=Strict` cookie
  - Implement `POST /api/logout`: require valid Bearer token (401 if missing/invalid), denylist the `jti`, clear the Refresh_Token cookie (idempotent — always return 200 if token was valid)
  - Implement `POST /api/token/refresh`: read cookie, verify refresh token, check denylist, rotate (invalidate old, issue new), return new access token + set new cookie
  - Register `auth_router` in `api_server.py`
  - _Requirements: 1.1–1.9, 2.1–2.8, 4.1–4.6_

- [x] 5. Backend — RBAC Middleware (FastAPI Dependencies)
  - Create `auth/dependencies.py`
  - Implement `get_current_user(credentials)` — parse `Authorization: Bearer` header (401 if missing/malformed), decode JWT (401 `expired_token` / `invalid_token` error codes), check denylist (401), return user dict
  - Implement `require_admin(current_user)` — raise 403 if `role != "admin"`
  - Validate `JWT_ISSUER` claim when `JWT_ISSUER` env var is set
  - Log all failures (invalid creds, expired, denylisted, wrong role) to the existing analytics logger without logging token values
  - _Requirements: 3.1–3.9, 5.9, 15.5, 15.6_

- [x] 6. Backend — Rate Limiting on Login
  - Create `auth/rate_limiter.py` — in-memory sliding window counter keyed by client IP (max 10 attempts per 60 seconds)
  - Apply rate limiter to `POST /api/login`; return 429 with `Retry-After` header when exceeded
  - _Requirement: 15.3_

- [x] 7. Backend — Protect Existing Endpoints & Reorganise Routes
  - Add `Depends(get_current_user)` to: `POST /api/chat`, `GET /api/documents`, `GET /api/documents/{doc_id}`, `POST /api/calculator`, `GET /api/metrics`, `GET /api/analytics`
  - Create `routers/admin_router.py`; move `POST /api/upload` → `POST /api/admin/upload` with `Depends(require_admin)`, validate MIME type `application/pdf` and size ≤ 50 MB (422 otherwise), set `uploaded_by` and `verified=True` on the stored document
  - Move `DELETE /api/documents/{doc_id}` → `DELETE /api/admin/document/{doc_id}` with `Depends(require_admin)`; return 404 if not found
  - Move `GET /api/status` → `GET /api/admin/system` with `Depends(require_admin)`
  - Move `GET /api/workflow` → `GET /api/workflow` with `Depends(require_admin)` (admin only)
  - Add `POST /api/admin/reindex` with `Depends(require_admin)` — returns 202 immediately, runs rebuild asynchronously via `asyncio.create_task`, updates `indexed`/`chunk_count` on completion
  - Update RAG pipeline `index_new()` to only index documents where `verified == True`
  - _Requirements: 3.7–3.9, 5.1–5.8, 9.4–9.7_

- [x] 8. Backend — Profile & Settings Endpoints
  - Create `routers/user_router.py`
  - Implement `GET /api/profile` with `Depends(get_current_user)` — return `id`, `email`, `display_name`, `role`, `created_at` (never `hashed_password`)
  - Implement `PUT /api/settings` with `Depends(get_current_user)` — partial update: update `display_name`/`email` (409 on duplicate email), change password (verify `current_password` with bcrypt timing-safe compare, 401 on mismatch, hash new password at cost 12), save `preferences.theme`
  - Register `user_router` in `api_server.py`
  - _Requirements: 11.1–11.7_

- [x] 9. Backend — Conversation Service & History Endpoints
  - Create `conversations/models.py` — `MessageItem`, `ConversationDocument`, `ConversationSummary`
  - Create `conversations/service.py` — `create_conversation()`, `append_message()`, `get_conversation()`, `list_conversations()`, `delete_conversation()` — all scoped to a `user_id`
  - Create compound index `{user_id: 1, updated_at: -1}` on `conversations` collection; unique index on `conversation_id`
  - Add to `user_router`: `GET /api/history` (list, `updated_at` descending, includes `message_count`), `GET /api/history/{conversation_id}` (403 if wrong owner, 404 if not found), `DELETE /api/history/{conversation_id}` (403/404 guards, 200 on success)
  - _Requirements: 10.1–10.12_

- [x] 10. Backend — Update Chat Endpoint to Persist Conversations
  - Update `ChatRequest` Pydantic model to include optional `conversation_id: Optional[str]`
  - In `POST /api/chat`: extract `user_id` from `Depends(get_current_user)`, resolve or create conversation, get AI response, **then** persist both messages via `Conversation_Service.append_message()`; if the DB write fails, return 500 (do not return the AI response)
  - Return `conversation_id` in `ChatResponse` so the client can track the active conversation
  - _Requirements: 10.1, 10.2, 10.12_

- [x] 11. Frontend — AuthContext & API Client
  - Create `frontend/src/contexts/AuthContext.tsx` — `User` interface, `AuthContextValue` interface, context provider with in-memory `accessToken` state
  - On mount: call `POST /api/token/refresh`; on success populate `user` + `accessToken` + `isAuthenticated=true`; on failure set `isAuthenticated=false`
  - Implement `login(email, password)`: call `POST /api/login`, store access token in state, populate `user`
  - Implement `logout()`: call `POST /api/logout`, clear state, redirect to `/login`
  - Implement `refreshToken()`: call `POST /api/token/refresh`, update in-memory token, return new token
  - Create `frontend/src/lib/apiClient.ts` — fetch/axios wrapper that attaches `Authorization: Bearer` header; intercepts 401 `expired_token`, calls `refreshToken()` once, retries; on second 401 clears auth and redirects to `/login`
  - Wrap `(app)/layout.tsx` with `AuthProvider`
  - Create `frontend/src/hooks/useAuth.ts` — thin wrapper for `useContext(AuthContext)`
  - _Requirements: 14.1–14.6_

- [x] 12. Frontend — Login & Register Pages
  - Create `frontend/src/app/login/page.tsx` — email + password fields, submit button (disabled while in-flight), link to `/register`; call `login()` from `AuthContext`; on success redirect to `/dashboard`; display API error without clearing email field; display user-friendly message on 5xx
  - Create `frontend/src/app/register/page.tsx` — display name + email + password + confirm password fields; client-side validation (non-empty, valid email format, password ≥ 8 chars, passwords match) before any API call; on success redirect to `/login` with toast notification visible ≥ 3 seconds; display user-friendly message on 5xx
  - Both pages use a standalone layout (no Shared_Layout sidebar)
  - Update `frontend/src/app/page.tsx` to redirect to `/login` if not authenticated, `/dashboard` if authenticated
  - _Requirements: 7.1–7.8_

- [x] 13. Frontend — Role-Based Shared Layout & Sidebar
  - Update `frontend/src/app/(app)/layout.tsx` to: check `isAuthenticated` from `AuthContext` (redirect to `/login` if false), attempt silent refresh if token expired before redirecting
  - Create `frontend/src/components/layout/AdminSidebar.tsx` — nav items: Dashboard, Chat, Medical Calculator, Documents, Analytics, System Dashboard, Settings, Logout; uses teal primary colour by default
  - Create `frontend/src/components/layout/UserSidebar.tsx` — nav items: Dashboard, Chat, Medical Calculator, Documents, Settings, Logout; uses orange primary colour by default
  - Update `(app)/layout.tsx` to render `AdminSidebar` when `user.role === "admin"` and `UserSidebar` when `user.role === "user"`
  - Add `data-theme` attribute to root element driven by `user.preferences.theme` (fetched from `GET /api/profile` on auth); apply role default (teal/orange) if no preference is saved
  - Add guard: if a `user`-role user navigates to `/analytics` or `/workflow` or `/system`, redirect to `/dashboard` and show "Access denied" toast for ≥ 3 seconds
  - _Requirements: 6.1–6.7, 8.3_

- [x] 14. Frontend — Theme System
  - Extend `frontend/src/app/globals.css` with CSS custom property blocks for each theme: `[data-theme="teal"]`, `[data-theme="orange"]`, `[data-theme="blue"]`, `[data-theme="purple"]`, `[data-theme="green"]`
  - Update `frontend/src/components/ThemeProvider.tsx` to apply `data-theme` from auth context and persist mode (`light`/`dark`) to `localStorage`; read `localStorage` on mount to restore mode instantly without flash
  - _Requirements: 6.4, 6.5, 12.5, 12.6, 12.7, 12.8_

- [x] 15. Frontend — Role-Specific Dashboard Pages
  - Update `frontend/src/app/(app)/dashboard/page.tsx`:
    - If `user.role === "admin"`: call `GET /api/admin/system` every 30 seconds (reset timer on manual refresh); display System Health, Rule Engine Analytics, Agent Usage, Performance Metrics, Hybrid Search stats, ChromaDB stats, MongoDB stats
    - If `user.role === "user"`: call `GET /api/documents` and `GET /api/history` in parallel; display 5 most recent documents and 5 most recent conversations; show `user.display_name` in the greeting; each section independently shows error + retry if its own fetch fails
  - _Requirements: 8.1, 8.2, 8.4_

- [x] 16. Frontend — Persistent Chat History in Chat Page
  - Create `frontend/src/hooks/useConversations.ts` — fetch `GET /api/history`, expose `conversations`, `activeConversationId`, `setActiveConversation()`, `deleteConversation()`, `startNewConversation()`
  - Create `frontend/src/components/chat/ConversationList.tsx` — renders conversation list grouped by Today / Yesterday / This Week / Earlier using local timezone; clicking a conversation loads `GET /api/history/{id}` and populates chat window; shows "New Conversation" button
  - Update `frontend/src/app/(app)/chat/page.tsx` to mount `ConversationList` in a sidebar panel; pass `conversation_id` in `POST /api/chat` body; update active conversation in state after each response
  - _Requirements: 10.8–10.11_

- [x] 17. Frontend — Settings Page
  - Update `frontend/src/app/(app)/settings/page.tsx`:
    - Profile section: Display Name + Email fields pre-populated from `GET /api/profile`, Save calls `PUT /api/settings`
    - Security section: Current Password + New Password + Confirm New Password; client-side check that new passwords match (422 before any API call); Save calls `PUT /api/settings`
    - Appearance section: Theme selector (Teal/Orange/Blue/Purple/Green, current theme pre-selected) + Light/Dark mode toggle; theme Save calls `PUT /api/settings` and applies immediately; mode toggle persists to `localStorage` and applies immediately
    - If `user.role === "admin"`: render Admin Settings section with subsections for Backend Information (`GET /api/version`), AI Configuration (from version response), Service Diagnostics (`GET /api/admin/system`, auto-refresh ≤ 60 seconds), and API Configuration
    - If `user.role === "user"`: Admin Settings section is not rendered
  - _Requirements: 12.1–12.10, 13.1–13.5_

- [x] 18. Frontend — Document Page Access Control
  - Update `frontend/src/app/(app)/documents/page.tsx` to show upload controls and delete buttons only when `user.role === "admin"` (frontend convenience layer — backend enforces the actual restriction)
  - Upload action calls `POST /api/admin/upload`; delete action calls `DELETE /api/admin/document/{id}`
  - All users see the document list and can search/browse
  - _Requirements: 9.1–9.3, 11 (doc access)_

- [x] 19. Integration — End-to-End Wiring & Cleanup
  - Remove the old `MobileNav` references to now-admin-only routes (upload, workflow) from user navigation
  - Update `frontend/src/services/api.ts` to use `apiClient` (with auto-refresh) for all API calls
  - Add `toast` component (or use existing shadcn `sonner`/`toast`) for notifications (access denied, registration success, theme saved)
  - Verify all existing pages still function correctly when accessed with a valid JWT
  - Add `JWT_SECRET_KEY` placeholder and documentation comments to the project `README.md`
  - _Requirements: 14.4, 14.5, 14.6_
