# Technical Design Document

## Overview

This document describes the technical design for transforming AIPHA from an open-access AI health assistant into a secure, role-based healthcare platform (Phases 9–12 and 14).

The implementation extends the existing FastAPI backend and Next.js 14 App Router frontend. No existing functionality is removed — all existing endpoints and components are preserved and wrapped with the new authentication layer.

---

## 1. System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        Browser Client                        │
│                                                              │
│  ┌──────────────┐  ┌─────────────────────────────────────┐  │
│  │  /login      │  │  App Router (Protected Routes)       │  │
│  │  /register   │  │  AuthContext (in-memory token)       │  │
│  │  (no layout) │  │  Shared Layout + Role-Based Sidebar  │  │
│  └──────────────┘  └─────────────────────────────────────┘  │
└────────────────────────────┬────────────────────────────────┘
                             │ HTTP (Bearer token / cookie)
┌────────────────────────────▼────────────────────────────────┐
│                      FastAPI Backend                         │
│                                                              │
│  ┌───────────────┐  ┌──────────────────────────────────┐    │
│  │  Public       │  │  RBAC Middleware                  │    │
│  │  /api/login   │  │  • Validate JWT signature        │    │
│  │  /api/register│  │  • Check expiry & denylist       │    │
│  │  /api/health  │  │  • Enforce role (admin/user)     │    │
│  │  /api/version │  └──────────────┬───────────────────┘    │
│  └───────────────┘                 │                         │
│                         ┌──────────▼──────────┐             │
│                         │  Route Handlers      │             │
│                         │  • Auth Service      │             │
│                         │  • Conversation Svc  │             │
│                         │  • Settings Service  │             │
│                         │  • Existing handlers │             │
│                         └──────────┬──────────┘             │
└────────────────────────────────────┼────────────────────────┘
                                     │
         ┌───────────────────────────┼──────────────────┐
         │                           │                  │
┌────────▼────────┐     ┌────────────▼───────┐  ┌──────▼──────┐
│  MongoDB Atlas  │     │  ChromaDB (local)  │  │  In-Memory  │
│  • users        │     │  (RAG vector store)│  │  Rate Limiter│
│  • conversations│     └────────────────────┘  └─────────────┘
│  • token_denylist                                            
│  • documents    │
│  • GridFS (files)
└─────────────────┘
```

---

## 2. New Backend Module Layout

The following new files are added under the existing project root:

```
HealthAssistant/
├── auth/
│   ├── __init__.py
│   ├── models.py          # Pydantic models: UserCreate, LoginRequest, TokenResponse, etc.
│   ├── service.py         # Auth logic: register, login, logout, token operations
│   ├── dependencies.py    # FastAPI dependencies: get_current_user, require_admin
│   └── rate_limiter.py    # In-memory rate limiter for /api/login
├── conversations/
│   ├── __init__.py
│   ├── models.py          # Pydantic models: ConversationCreate, MessageItem, etc.
│   └── service.py         # CRUD for conversations collection
├── settings_service/
│   ├── __init__.py
│   └── service.py         # Profile + preferences updates
└── routers/
    ├── __init__.py
    ├── auth_router.py      # /api/login, /api/register, /api/logout, /api/token/refresh
    ├── user_router.py      # /api/profile, /api/settings, /api/history, /api/chat (updated)
    └── admin_router.py     # /api/admin/upload, /api/admin/document, /api/admin/reindex
```

`api_server.py` is updated to register all routers and add startup validation of `JWT_SECRET_KEY`.

---

## 3. MongoDB Collections

### 3.1 `users` collection

```json
{
  "_id": "ObjectId",
  "email": "string (unique index)",
  "display_name": "string",
  "hashed_password": "string (bcrypt)",
  "role": "admin | user",
  "is_active": "bool (default: true)",
  "preferences": {
    "theme": "teal | orange | blue | purple | green",
    "mode": "light | dark"
  },
  "created_at": "datetime (UTC)",
  "updated_at": "datetime (UTC)"
}
```

Indexes:
- `email`: unique ascending index
- `role`: ascending index (for admin queries)

### 3.2 `token_denylist` collection

```json
{
  "_id": "ObjectId",
  "jti": "string (unique index — the JWT ID claim)",
  "expires_at": "datetime (UTC)"
}
```

Indexes:
- `jti`: unique ascending index
- `expires_at`: TTL index (MongoDB auto-purges expired docs)

### 3.3 `conversations` collection

```json
{
  "_id": "ObjectId",
  "conversation_id": "string (UUID, unique index)",
  "user_id": "string (references users._id)",
  "title": "string (first 60 chars of first message)",
  "messages": [
    {
      "role": "user | assistant",
      "content": "string",
      "timestamp": "datetime (UTC)"
    }
  ],
  "created_at": "datetime (UTC)",
  "updated_at": "datetime (UTC)"
}
```

Indexes:
- `conversation_id`: unique ascending index
- `user_id + updated_at`: compound descending index (for history queries)

### 3.4 `documents` collection (updated)

Two new fields added to the existing document schema:

```json
{
  "uploaded_by": "string (user _id, set to admin's id on upload)",
  "verified": "bool (true for admin uploads, false otherwise)"
}
```

---

## 4. API Endpoint Design

### 4.1 Public Endpoints (no auth required)

| Method | Path | Description |
|--------|------|-------------|
| POST | /api/register | Create new user account |
| POST | /api/login | Authenticate and receive tokens |
| GET | /api/health | Liveness probe |
| GET | /api/version | Version and build metadata |

### 4.2 Protected Endpoints (any authenticated role)

| Method | Path | Description |
|--------|------|-------------|
| POST | /api/token/refresh | Rotate refresh token, issue new access token |
| POST | /api/logout | Denylist current token, clear cookie |
| GET | /api/profile | Get authenticated user's profile |
| PUT | /api/settings | Update profile, password, or theme |
| POST | /api/chat | Send message (conversation auto-saved) |
| GET | /api/history | List all conversations for current user |
| GET | /api/history/{conversation_id} | Get full conversation |
| DELETE | /api/history/{conversation_id} | Delete a conversation |
| GET | /api/documents | List all verified documents |
| GET | /api/documents/{doc_id} | Get document metadata |
| POST | /api/calculator | Run a medical calculation |
| GET | /api/metrics | Get raw performance metrics |
| GET | /api/analytics | Get aggregated analytics |

### 4.3 Admin-Only Endpoints (admin role required)

| Method | Path | Description |
|--------|------|-------------|
| POST | /api/admin/upload | Upload PDF to knowledge base |
| DELETE | /api/admin/document/{doc_id} | Delete a document |
| POST | /api/admin/reindex | Rebuild ChromaDB index (async) |
| GET | /api/admin/analytics | Admin analytics view |
| GET | /api/admin/system | System health status |
| GET | /api/workflow | LangGraph topology |

### 4.4 Request / Response Schemas

**POST /api/register**
```json
// Request
{ "email": "string", "password": "string", "display_name": "string" }

// Response 201
{ "id": "string", "email": "string", "display_name": "string", "role": "user" }
```

**POST /api/login**
```json
// Request
{ "email": "string", "password": "string" }

// Response 200 (Refresh_Token set as HTTP-only cookie)
{
  "access_token": "string",
  "token_type": "bearer",
  "user": { "id": "string", "email": "string", "display_name": "string", "role": "string" }
}
```

**POST /api/token/refresh**
```json
// No body — reads refresh_token cookie

// Response 200
{
  "access_token": "string",
  "token_type": "bearer"
}
// New refresh_token set as HTTP-only cookie
```

**PUT /api/settings**
```json
// Request (all fields optional — only send what to change)
{
  "display_name": "string",
  "email": "string",
  "current_password": "string",
  "new_password": "string",
  "theme": "teal | orange | blue | purple | green"
}

// Response 200
{ "id": "string", "email": "string", "display_name": "string", "role": "string", "preferences": { "theme": "string" } }
```

**POST /api/chat** (updated — now requires auth)
```json
// Request (same as before, plus optional conversation_id)
{
  "query": "string",
  "thread_id": "string",
  "conversation_id": "string | null"
}
```

---

## 5. Authentication & Security Design

### 5.1 JWT Structure

**Access Token payload:**
```json
{
  "sub": "user_id",
  "email": "user@example.com",
  "role": "admin | user",
  "jti": "uuid4",
  "iss": "aipha",
  "exp": 1234567890,
  "iat": 1234567890
}
```

**Refresh Token payload:**
```json
{
  "sub": "user_id",
  "jti": "uuid4",
  "type": "refresh",
  "exp": 1234567890,
  "iat": 1234567890
}
```

### 5.2 FastAPI Dependencies

```python
# auth/dependencies.py

async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Database = Depends(get_db),
) -> UserDocument:
    """Validates Access_Token; raises 401 if invalid/expired/denylisted."""
    ...

async def require_admin(
    current_user: UserDocument = Depends(get_current_user),
) -> UserDocument:
    """Raises 403 if current_user.role != 'admin'."""
    ...
```

These are used as FastAPI route dependencies:

```python
@router.get("/api/profile")
async def profile(user: UserDocument = Depends(get_current_user)):
    ...

@router.post("/api/admin/upload")
async def upload(user: UserDocument = Depends(require_admin), ...):
    ...
```

### 5.3 Login Flow

```
Client                          FastAPI                       MongoDB
  │                                │                              │
  ├─POST /api/login ──────────────>│                              │
  │  {email, password}             │                              │
  │                                ├─find user by email ─────────>│
  │                                │<─user document ──────────────┤
  │                                │                              │
  │                                ├─bcrypt.verify(password) ────>│ (CPU)
  │                                │                              │
  │                                ├─generate Access_Token (JWT)  │
  │                                ├─generate Refresh_Token (JWT) │
  │                                │                              │
  │<─200 + access_token ──────────┤                              │
  │   Set-Cookie: refresh_token    │                              │
```

### 5.4 Protected Request Flow

```
Client                         RBAC Middleware              Route Handler
  │                                   │                          │
  ├─GET /api/profile ─────────────── >│                          │
  │  Authorization: Bearer <token>    │                          │
  │                                   ├─decode JWT               │
  │                                   ├─verify signature         │
  │                                   ├─check expiry             │
  │                                   ├─check denylist (MongoDB) │
  │                                   ├─extract sub, role        │
  │                                   │                          │
  │                                   ├─pass user to handler ───>│
  │<─200 + profile ──────────────────────────────────────────── ┤
```

### 5.5 Token Refresh Flow

```
Client                         FastAPI                       MongoDB
  │                               │                              │
  ├─POST /api/token/refresh ─────>│                              │
  │  Cookie: refresh_token        │                              │
  │                               ├─decode refresh token         │
  │                               ├─check denylist ─────────────>│
  │                               │<─not found (valid) ──────────┤
  │                               ├─invalidate old refresh token>│
  │                               ├─issue new access_token       │
  │                               ├─issue new refresh_token      │
  │<─200 + new access_token ─────┤                              │
  │   Set-Cookie: new refresh_token                              │
```

### 5.6 Rate Limiting

An in-memory counter (using `collections.defaultdict` + `datetime`) tracks login attempts per IP. Exceeds 10 attempts per 60-second window → 429 with `Retry-After` header. For production, a Redis-backed counter should replace this.

### 5.7 Startup Validation

`config.py` is extended to validate `JWT_SECRET_KEY`:

```python
JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "")

def validate_config():
    ...
    if not JWT_SECRET_KEY or len(JWT_SECRET_KEY) < 32:
        raise ValueError(
            "JWT_SECRET_KEY must be set and at least 32 characters long."
        )
```

---

## 6. Frontend Architecture

### 6.1 New File Structure

```
frontend/src/
├── contexts/
│   └── AuthContext.tsx         # Global auth state + login/logout/refresh
├── components/
│   ├── auth/
│   │   ├── LoginForm.tsx
│   │   └── RegisterForm.tsx
│   ├── layout/
│   │   ├── AdminSidebar.tsx    # Admin nav items (teal theme)
│   │   └── UserSidebar.tsx     # User nav items (orange theme)
│   └── chat/
│       └── ConversationList.tsx  # Sidebar conversation history
├── hooks/
│   ├── useAuth.ts              # Thin wrapper for AuthContext consumption
│   └── useConversations.ts     # Fetch + manage conversations
├── lib/
│   └── apiClient.ts            # Axios/fetch wrapper with auto-refresh interceptor
└── app/
    ├── login/
    │   └── page.tsx
    ├── register/
    │   └── page.tsx
    └── (app)/
        ├── layout.tsx          # UPDATED: wraps with AuthContext + role-based sidebar
        ├── dashboard/
        │   └── page.tsx        # UPDATED: role-conditional dashboard content
        ├── settings/
        │   └── page.tsx        # UPDATED: profile + theme + admin settings sections
        └── chat/
            └── page.tsx        # UPDATED: conversation list in sidebar
```

### 6.2 AuthContext

```typescript
// contexts/AuthContext.tsx

interface User {
  id: string;
  email: string;
  display_name: string;
  role: 'admin' | 'user';
}

interface AuthContextValue {
  user: User | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshToken: () => Promise<string | null>;
}
```

On mount, `AuthContext` calls `POST /api/token/refresh`. If the HTTP-only cookie is valid, a new access token is returned and the session is restored silently. This handles page refreshes without forcing re-login.

### 6.3 API Client with Auto-Refresh

```typescript
// lib/apiClient.ts

// Intercept 401 expired_token responses, call refreshToken() once, retry.
// If retry also fails → clear auth state and redirect to /login.
```

### 6.4 Role-Based Sidebar

The `(app)/layout.tsx` renders either `AdminSidebar` or `UserSidebar` based on `user.role` from `AuthContext`. The sidebar items are static per role — no runtime permission checks needed on each render.

| Item | Admin | User |
|------|-------|------|
| Dashboard | ✅ | ✅ |
| Chat | ✅ | ✅ |
| Medical Calculator | ✅ | ✅ |
| Documents | ✅ | ✅ |
| Analytics | ✅ | ❌ |
| System Dashboard | ✅ | ❌ |
| Settings | ✅ | ✅ |
| Logout | ✅ | ✅ |

### 6.5 Theme System

Themes are CSS custom property sets applied via a `data-theme` attribute on the root `<html>` element. The `ThemeProvider` (already exists) is extended to read the user's `preferences.theme` from the API and apply the matching property set.

```css
/* globals.css additions */
[data-theme="teal"]   { --primary: #0d9488; --primary-foreground: #fff; ... }
[data-theme="orange"] { --primary: #ea580c; --primary-foreground: #fff; ... }
[data-theme="blue"]   { --primary: #2563eb; --primary-foreground: #fff; ... }
[data-theme="purple"] { --primary: #7c3aed; --primary-foreground: #fff; ... }
[data-theme="green"]  { --primary: #16a34a; --primary-foreground: #fff; ... }
```

### 6.6 Conversation History in Chat

The chat page sidebar shows conversations grouped by date. On selecting a conversation, `GET /api/history/{conversation_id}` loads the full message array and renders it in the chat window.

```typescript
// Date grouping helper
function groupConversationsByDate(conversations: Conversation[]) {
  const now = new Date();
  return {
    today: conversations.filter(c => isToday(c.updated_at, now)),
    yesterday: conversations.filter(c => isYesterday(c.updated_at, now)),
    thisWeek: conversations.filter(c => isThisWeek(c.updated_at, now)),
    earlier: conversations.filter(c => isEarlier(c.updated_at, now)),
  };
}
```

---

## 7. Conversation Persistence in Chat Endpoint

The existing `/api/chat` handler is updated to:

1. Accept an optional `conversation_id` in the request body.
2. If no `conversation_id` is provided, create a new `Conversation` document after the AI responds.
3. Append the user message and AI response to `messages` and update `updated_at`.
4. If the database write fails, return HTTP 500 (do not return the AI response to the client).

```python
# Updated ChatRequest
class ChatRequest(BaseModel):
    query: str = Field(..., min_length=1, max_length=2000)
    thread_id: str = Field(default="default")
    conversation_id: Optional[str] = None
```

---

## 8. Document Access Control Updates

The existing `/api/upload` endpoint is **moved** to `/api/admin/upload` and wrapped with `require_admin`. Two fields are added to every uploaded document:

```python
doc_id = _doc_service.upload_document(
    ...,
    uploaded_by=str(current_user["_id"]),
    verified=True,
)
```

The RAG pipeline's `index_new()` method is updated to only index documents where `verified == True`.

The existing public `/api/documents` and `/api/documents/{doc_id}` endpoints are moved to Protected_Routes (require any valid JWT).

---

## 9. Environment Variables

Add to `.env` and `.env.example`:

```env
# Authentication
JWT_SECRET_KEY=<at-least-32-character-random-string>
JWT_ACCESS_TOKEN_EXPIRE_MINUTES=60
JWT_REFRESH_TOKEN_EXPIRE_DAYS=7
JWT_ISSUER=aipha

# App mode (affects Secure cookie flag)
APP_ENV=development
```

---

## 10. Migration and Backwards Compatibility

- All existing endpoints that were previously public (`/api/documents`, `/api/upload`, `/api/status`, `/api/workflow`) are now protected. The frontend is updated simultaneously, so no external consumers are broken.
- The existing `MemoryManager` (in-memory LangGraph thread history) is **not replaced** — it remains for within-session context. MongoDB conversations are the persistent cross-session layer.
- Admin accounts are seeded by running a one-time `database/seed_admin.py` script. No self-registration path creates admin accounts.
