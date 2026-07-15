# 🏥 AIPHA – AI-Powered Health Assistant

An intelligent multi-agent healthcare assistant powered by **LangGraph**, **LangChain**, **Retrieval-Augmented Generation (RAG)**, and **Google Gemini**, designed to provide medical guidance, document-based question answering, health calculations, and role-based healthcare management through a secure, scalable architecture.

---

## 📖 Table of Contents

1. [Project Overview](#-project-overview)
2. [Why AIPHA?](#-why-aipha)
3. [Key Features](#-key-features)
4. [Technology Stack](#️-technology-stack)
5. [System Architecture](#️-system-architecture)
6. [Authentication & Authorization](#-authentication--authorization)
7. [User Workflow](#-user-workflow)
8. [Admin Workflow](#-admin-workflow)
9. [Rule-Based Decision Engine](#-rule-based-decision-engine)
10. [LangGraph Multi-Agent Workflow](#-langgraph-multi-agent-workflow)
11. [AI Query Processing & Forced Routing](#-ai-query-processing--forced-routing)
12. [Document Upload & RAG Pipeline](#-document-upload--rag-pipeline)
13. [Database Architecture](#️-database-architecture)
14. [Project Structure](#-project-structure)
15. [API Endpoints](#-api-endpoints)
16. [Installation](#-installation)
17. [Configuration](#️-configuration)
18. [Running the Project](#-running-the-project)
19. [Performance](#-performance)
20. [Testing](#-testing)
21. [Future Enhancements](#-future-enhancements)
22. [License](#-license)

---

## 📌 Project Overview

Healthcare information is often scattered across multiple sources, making it difficult for users to obtain reliable medical guidance quickly. Traditional chatbots struggle with contextual understanding, document retrieval, and deterministic safety handling.

**AIPHA** addresses these limitations by combining a **deterministic Rule-Based Decision Engine** with a **LangGraph-powered multi-agent architecture** and **Hybrid Retrieval-Augmented Generation (RAG)**. The system intelligently routes user queries, retrieves verified medical knowledge from a curated knowledge base (51 CDC/WHO/NIH documents), performs medical calculations, maintains persistent conversations, and provides role-based management for healthcare knowledge bases — all through a modern Next.js frontend backed by a FastAPI server.

---

## 💡 Why AIPHA?

What makes AIPHA different from a basic medical chatbot:

- **Multi-Agent Architecture** — Five specialist agents (Document QA, Drug Information, Nutrition, Mental Health, General Health) instead of one generic LLM, each optimised for its domain.
- **Deterministic Rule Engine** — Safety-critical scenarios (emergencies, greetings, calculator queries) are handled without touching the LLM, reducing latency and eliminating hallucination risk.
- **Hybrid RAG (Vector + BM25)** — Reciprocal Rank Fusion combines ChromaDB semantic search with BM25 keyword search, boosting recall for abbreviations (`HbA1c`), drug names, and org-specific terms (`CDC`, `WHO`) by ~13% over vector-only retrieval.
- **Forced Agent Routing** — Nutrition and other intent-specific queries are deterministically assigned to the correct agent before LangGraph runs, eliminating unnecessary Supervisor LLM calls.
- **Secure JWT Authentication with RBAC** — Separate Admin and User portals, conversation ownership validation, and scoped memory per user.
- **Full Analytics Dashboard** — Real-time monitoring of agent usage, tool executions, Rule Engine bypass rate, retrieval latency, and LLM performance across every request.

---

## ✨ Key Features

### 🤖 AI Features
- **Multi-Agent System** using LangGraph — Supervisor routes every query to the correct specialist agent
- **LangChain Integration** — Prompt templates, output parsers, and chain composition across all agents
- **Google Gemini 2.5 Flash** — Primary LLM for all agent responses
- **Hybrid Retrieval (Vector + BM25)** — ChromaDB semantic search combined with BM25 keyword ranking via Reciprocal Rank Fusion
- **RAG-Based Medical Question Answering** — Responses grounded in a curated knowledge base of 51 medical documents (CDC, WHO, NIH)
- **Forced Agent Routing** — Rule Engine deterministically assigns agents for high-confidence intent matches
- **Rule-Based Decision Engine** — Handles greetings, emergencies, calculator queries, and disclaimers without LLM invocations
- **Medical Calculator** — Deterministic BMI, BMR, Water Intake, Ideal Body Weight (IBW), and Body Surface Area (BSA)
- **Conversation Memory** — Per-user, per-session chat history injected into every agent prompt
- **Persistent Chat History** — Full conversation storage in MongoDB, resumable across sessions

### 🔒 Security
- **JWT Authentication** — Access tokens + refresh tokens with configurable expiry
- **Role-Based Access Control (RBAC)** — Separate Admin and User portals with route-level enforcement
- **Conversation Ownership Validation** — Users can only access their own conversations
- **User-Scoped Memory** — Each user's chat history is isolated by `user_id` + `conversation_id`
- **Protected Routes** — All API endpoints require valid JWT; admin endpoints require `role=admin`
- **Secure Password Hashing** — bcrypt with salt rounds
- **Rate Limiting** — Per-user request throttling via `auth/rate_limiter.py`
- **JWT Denylist** — Revoked tokens are tracked to prevent reuse after logout

### 📚 Knowledge Base Management
- **PDF Upload** (Admin only) — Medical documents uploaded via REST API
- **GridFS Storage** — Raw PDFs stored in MongoDB GridFS with SHA-256 deduplication
- **Automatic Text Extraction** — pypdf-based extraction with page metadata
- **Intelligent Chunking** — Configurable chunk size (1000 chars) and overlap (200 chars)
- **Embedding Generation** — `all-MiniLM-L6-v2` via sentence-transformers
- **ChromaDB Vector Storage** — Persistent local vector store with per-chunk metadata
- **MongoDB Metadata Storage** — Document registry with category, organization, index status, and chunk count

### 📊 Analytics & Observability
- **Rule Engine Analytics** — Total requests checked, bypass rate, rule trigger distribution
- **LLM Bypass Metrics** — Percentage of queries handled without touching the LLM
- **Agent Usage Statistics** — Per-agent query counts and percentages with bar chart visualization
- **Performance Dashboard** — Per-stage latency breakdown (Rule Engine → Retrieval → Gemini → Total)
- **System Health Dashboard** — Real-time component status for MongoDB, GridFS, ChromaDB, LangGraph, Gemini, and BM25
- **Tool Execution Tracking** — Frequency of Knowledge Retrieval, Calculator, and Document Analysis tool invocations

---

## 🛠 Technology Stack

| Category | Technologies |
|---|---|
| **Frontend** | Next.js 14, React, TypeScript, Tailwind CSS, shadcn/ui, Recharts |
| **Backend** | FastAPI, Python 3.11+, Uvicorn |
| **AI Framework** | LangChain, LangGraph |
| **LLM** | Google Gemini 2.5 Flash (`gemini-2.5-flash`) |
| **Vector Database** | ChromaDB (persistent, local) |
| **Database** | MongoDB (Atlas / local) |
| **File Storage** | GridFS (MongoDB) |
| **Authentication** | JWT (HS256), bcrypt |
| **Embedding Model** | `all-MiniLM-L6-v2` (sentence-transformers) |
| **Keyword Search** | rank-bm25 (BM25Okapi) |
| **Hybrid Fusion** | Reciprocal Rank Fusion (RRF) |
| **PDF Processing** | pypdf |
| **Deployment** | Docker, Render (backend), Vercel (frontend) |

---

## 🏗️ System Architecture

The diagram below illustrates the complete flow of authentication, role verification, rule evaluation, multi-agent orchestration, document retrieval, response generation, analytics collection, and persistent storage.

![System Architecture](docs/Ultimate%20AIPHA%20System%20Workflow.png)

```
User / Admin Opens Application
          │
          ▼
    Authenticated?
     ├─ No  → Login / Register → Validate Credentials → MongoDB Users
     │                                   │
     │                            Valid? ├─ No  → Authentication Failed
     │                                   └─ Yes → Generate JWT → Store Access Token
     │
     └─ Yes ─────────────────────────────────────┐
                                                  ▼
                                       Protected API Request
                                                  │
                                          JWT Middleware
                                                  │
                                         Verify Token → Get Current User
                                                  │
                                            Role Check
                               ┌──────────────────┴──────────────────┐
                            Admin                                    User
                               │                                      │
                        Admin Portal                            User Portal
                  ┌────────────┴────────────┐         ┌──────────────┴──────────────┐
          Upload Docs   Delete Docs   Analytics   System   Chat   Calculator   Docs   Settings
```

---

## 🔐 Authentication & Authorization

![Authentication Flow](docs/Authentication%20%26%20Role-Based%20Access%20Workflow.png)

The authentication system uses **JWT (JSON Web Tokens)** with an HS256 algorithm to secure all API endpoints. Every request to a protected route must carry a valid access token in the `Authorization: Bearer <token>` header.

**Flow:**
1. User submits credentials to `POST /api/login`
2. FastAPI validates credentials against the MongoDB `users` collection (bcrypt comparison)
3. On success, an **access token** (60-minute expiry) and **refresh token** (7-day expiry) are issued
4. The client stores tokens and attaches the access token to every subsequent request
5. `JWT Middleware` on the backend verifies the token signature, checks the denylist, and extracts the current user
6. **Role Check** determines whether the request routes to the Admin Portal or User Portal
7. On logout, the token is added to the denylist to prevent reuse

**Role Separation:**

| Capability | Admin | User |
|---|---|---|
| Upload Documents | ✅ | ❌ |
| Delete Documents | ✅ | ❌ |
| Analytics Dashboard | ✅ | ❌ |
| System Dashboard | ✅ | ❌ |
| Chat | ✅ | ✅ |
| Medical Calculator | ✅ | ✅ |
| View Documents | ✅ | ✅ |
| Settings | ✅ | ✅ |

---

## 👤 User Workflow

![User Sequence Diagram](docs/User%20Sequence%20Diagram.png)

A typical user session follows this lifecycle:

1. **Login** — User authenticates via `POST /api/login`, receives JWT access and refresh tokens
2. **JWT Stored** — Access token stored client-side; injected into all subsequent API requests
3. **Ask Medical Question** — User sends a query to `POST /api/chat`
4. **Rule Engine Evaluation** — Query is checked against all deterministic rules before touching LangGraph
   - If a rule matches (greeting, emergency, calculator) → instant response returned, LLM bypassed
5. **LangGraph Execution** — For complex queries, the workflow is invoked with optional `forced_agent` hint
6. **Agent Selection** — Supervisor Agent routes to the correct specialist based on intent and keywords
7. **Hybrid Retrieval** — ChromaDB vector search + BM25 keyword search, fused via RRF
8. **Gemini LLM Response** — Selected agent generates a response grounded in retrieved context
9. **Response Saved** — Conversation persisted to MongoDB; in-memory history updated for context continuity
10. **Display** — Formatted response with citations, confidence level, and agent label shown to user

---

## 👨‍💼 Admin Workflow

![Admin Sequence Diagram](docs/Admin%20Sequence%20Diagram.png)

The admin workflow manages the medical knowledge base and monitors system health:

1. **Login** — Admin authenticates; JWT is issued with `role=admin`
2. **Upload Medical PDF** — Admin sends `POST /api/admin/upload` with file + metadata (title, category, organization)
3. **Verify Admin Role** — `require_admin` dependency checks JWT role claim
4. **Store Original PDF** — Raw binary stored in MongoDB GridFS; file hash (SHA-256) checked for deduplication
5. **Extract Text** — pypdf extracts text content with page-level metadata
6. **Chunk Document** — Text split into 1000-character chunks with 200-character overlap
7. **Generate Embeddings** — `all-MiniLM-L6-v2` generates vector embeddings per chunk
8. **Store Vectors** — Embeddings stored in ChromaDB with chunk ID, source, page, and title metadata
9. **Store Metadata** — Document registry entry created in MongoDB `documents` collection
10. **Open Analytics** — Admin views `GET /api/status` for real-time system diagnostics and Rule Engine metrics

---

## ⚡ Rule-Based Decision Engine

![Rule Engine Flow](docs/Rule-Based%20Decision%20Engine%20Workflow.png)

The Rule Engine is the **first line of processing** for every incoming query. It evaluates queries deterministically before any LLM is invoked, making AIPHA faster and safer for common scenarios.

**Processing Order:**

| Priority | Rule | Action | Description |
|---|---|---|---|
| 1 | **Validation Rule** | `BLOCK` | Rejects empty or excessively long inputs before any processing |
| 2 | **Emergency Rule** | `RETURN_RESPONSE` | Detects crisis keywords (self-harm, chest pain, stroke) and returns immediate emergency guidance + helpline numbers |
| 3 | **Greeting Rule** | `RETURN_RESPONSE` | Handles greetings and small-talk instantly without LLM invocation |
| 4 | **Calculator Rule** | `EXECUTE_TOOL` | Detects BMI/BMR/weight calculation requests and executes the Medical Calculator Tool directly |
| 5 | **Nutrition Rule** | `ROUTE_AGENT` | Detects nutrition/diet queries and sets `forced_agent=nutrition`, bypassing Supervisor routing |
| 6 | **Disclaimer Rule** | `CONTINUE` + flag | Detects medicine-related queries; sets `append_disclaimer=True` so the final response includes a medical disclaimer |
| 7 | **Default** | `CONTINUE` | Query proceeds to LangGraph for full multi-agent processing |

**File Upload Rules** (separate from chat rules):
- **File Type Check** — Rejects non-PDF files with a clear error message
- **File Size Check** — Rejects files exceeding the configured maximum size

> The Rule Engine reduces unnecessary LLM invocations by ~40% by handling deterministic queries (greetings, emergencies, calculator requests) entirely within the pre-processing layer. Average Rule Engine evaluation time: **< 1 ms**.

---

## 🤖 LangGraph Multi-Agent Workflow

![LangGraph Multi-Agent Diagram](docs/LangGraph%20Multi-Agent%20Workflow.png)

The LangGraph workflow is a stateful directed graph compiled from 10 nodes. Each node has a single responsibility and passes a shared `HealthAssistantState` TypedDict between nodes.

```
User Query
    │
    ▼
Input Node          — Validates and prepares the state
    │
    ▼
Intent Detection    — Classifies query intent (Medical Question, Nutrition, Drug Info, etc.)
    │
    ▼
Forced Agent?
├─ Yes ──────────────────────────────────────────┐
│                                                 ▼
└─ No → Supervisor Agent (LLM routing)    Use Forced Agent
              │
        Select Best Agent
         ├── Document QA Agent      — Medical questions grounded in documents
         ├── Drug Information Agent — Medicines, dosage, interactions, side effects
         ├── Nutrition Agent        — Diet plans, food recommendations, vitamins
         ├── Mental Health Agent    — Stress, anxiety, sleep hygiene (educational)
         └── General Health Agent   — Greetings, wellness, lifestyle tips
              │
              ▼
        Retriever Node              — Hybrid Search (Vector + BM25 + RRF)
              │
              ▼
           Need Tool?
         ├─ Yes → Medical Calculator Tool (BMI, BMR, Water, IBW, BSA)
         └─ No  ─────────────────────────────────┐
                                                  ▼
                                          Gemini LLM
                                                  │
                                          Formatter Node   — Citations, confidence, metrics
                                                  │
                                          Final Response → User
```

**Agent Responsibilities:**

| Agent | Handles | Uses Retrieval |
|---|---|---|
| `Document QA` | Diseases, conditions, symptoms, treatments, health statistics | ✅ |
| `Drug Information` | Medicines, dosage, side effects, interactions, contraindications | ✅ |
| `Nutrition` | Diet plans, food recommendations, vitamins, minerals, weight management | ✅ |
| `Mental Health` | Stress, anxiety, depression (educational), sleep hygiene, mindfulness | ❌ |
| `General Health` | Greetings, wellness tips, exercise, preventive healthcare | ❌ |

**Supervisor Routing Priority:**
1. `forced_agent` from Rule Engine (bypasses LLM entirely)
2. Fast-path intent map (`Greeting` → `general_health`, `Medicine Information` → `drug_info`)
3. Document/guideline keyword detection (`WHO`, `CDC`, `guideline`, `evidence` → `document_qa`)
4. Drug keyword matching (50+ medication names, `dosage`, `side effect`, etc.)
5. Nutrition keyword matching (`diet`, `meal`, `food`, `iron`, `calories`, etc.)
6. Mental health keyword matching (`stress`, `anxiety`, `sleep`, `mindfulness`, etc.)
7. LLM-based routing (fallback for ambiguous queries)

---

## 🧠 AI Query Processing & Forced Routing

![AI Query Sequence Diagram](docs/AI%20Query%20Processing%20Sequence.png)

**Forced Routing** is a key optimization that prevents unnecessary LLM calls for high-confidence intent matches.

When the Rule Engine detects a nutrition-related query, it sets `forced_agent="nutrition"` in the request metadata. The LangGraph workflow receives this hint, and the **Supervisor Agent skips its LLM routing step**, directly routing to the Nutrition Agent.

**Example — "Foods rich in Iron":**

```
User: "Foods rich in Iron"
         │
         ▼
Rule Engine → Nutrition Rule Match
         │
   forced_agent = "nutrition"
         │
         ▼
   LangGraph Workflow
         │
   Supervisor: forced_agent present → skip LLM routing
         │
   Route directly to Nutrition Agent
         │
   Nutrition Agent → Retriever Node
         │
   Hybrid Search (ChromaDB + BM25) → Top-K chunks
         │
   Gemini LLM → Generates response
         │
   Final Response → User
```

This pattern eliminates one full Gemini API call per forced-routing match, reducing latency by ~2.4 seconds for these queries.

---

## 📚 Document Upload & RAG Pipeline

![RAG Pipeline Diagram](docs/Document%20Upload%20%26%20RAG%20Pipeline.png)

**Upload Flow (Admin):**

```
Admin Uploads PDF
    │
    ▼
Validate File       — Type check (PDF only), size check, SHA-256 deduplication
    │
    ▼
Store Original PDF  — GridFS binary storage, returns file_id
    │
    ▼
Extract Text        — pypdf page-by-page extraction with metadata
    │
    ▼
Chunk Document      — RecursiveCharacterTextSplitter (1000 chars, 200 overlap)
    │
    ▼
Generate Embeddings — all-MiniLM-L6-v2 (384-dimensional vectors)
    │
    ▼
Store Vectors       — ChromaDB with chunk ID: "{doc_id}_page{page}_chunk{n}"
    │
    ▼
Store Metadata      — MongoDB documents collection (title, category, org, indexed=True, chunk_count)
    │
    ▼
Knowledge Base Ready
```

**Query / Retrieval Flow (User):**

```
User Question
    │
    ▼
Embedding Model     — Query vectorized with all-MiniLM-L6-v2
    │
    ├──► ChromaDB Vector Search  — Top-K semantic chunks (distance threshold: 1.25)
    └──► BM25 Keyword Search     — Top-K keyword-ranked chunks from same corpus
                │
                ▼
    Reciprocal Rank Fusion (RRF)   — Merges ranked lists with k=60
                │
                ▼
    Content Deduplication          — First-200-char fingerprint removes duplicates
                │
                ▼
    Top Relevant Chunks → LLM Prompt → Gemini → AI Response
```

**Why Hybrid Search?**

| Query Type | Vector-Only | Hybrid |
|---|---|---|
| `What causes hypertension?` | ✅ | ✅ |
| `HbA1c level in diabetes` | ❌ | ✅ |
| `WHO hypertension guideline` | ❌ | ✅ |
| `LDL HDL cholesterol` | ❌ | ✅ |
| `CDC cardiovascular statistics` | ❌ | ✅ |

Hybrid Search provides **+12.5% accuracy improvement** over vector-only retrieval across 40 benchmark queries, with the largest gains on abbreviations and organization-specific terminology.

---

## 🗄️ Database Architecture

The system uses a three-layer storage architecture, each optimized for its data type:

**MongoDB Collections:**

| Collection | Contents |
|---|---|
| `users` | User accounts, hashed passwords, roles, display names |
| `conversations` | Persistent chat history with per-message role and content |
| `documents` | Document metadata — title, filename, category, organization, indexed status, chunk count, GridFS reference |
| `analytics` | Per-request metrics — agent type, tool used, retrieval time, LLM time, rule engine result |
| `token_denylist` | Revoked JWT tokens for logout enforcement |

**GridFS:**
- Stores raw PDF binary data
- Each file referenced by `gridfs_id` in the `documents` collection
- SHA-256 hash stored for deduplication on upload

**ChromaDB (Local Persistent):**
- Collection: `medical_documents`
- Each chunk stored with embedding + metadata: `source`, `title`, `organization`, `page`, `chunk_index`
- Chunk ID format: `{doc_id}_page{page}_chunk{n}`
- Distance metric: L2 (threshold: 1.25)

```
MongoDB Atlas / Local
  └── health_assistant (database)
        ├── users              — authentication + RBAC
        ├── conversations      — persistent chat history
        ├── documents          — knowledge base registry
        ├── analytics          — per-request metrics
        └── token_denylist     — revoked JWT tokens

GridFS
  └── Raw PDF binary storage (deduplication via SHA-256)

ChromaDB (local persistent)
  └── medical_documents (collection)
        └── 6,061 vector chunks from 51 medical documents
```

---

## 📁 Project Structure

```
HealthAssistant/
│
├── agents/                        # Specialist AI agents
│   ├── supervisor_agent.py        # Central router — keyword + LLM-based routing
│   ├── document_agent.py          # Medical Q&A grounded in documents
│   ├── drug_agent.py              # Pharmacology, dosage, interactions
│   ├── nutrition_agent.py         # Diet, meal plans, vitamins, BMI/BMR
│   ├── mental_health_agent.py     # Wellness guidance (educational only)
│   ├── general_health_agent.py    # Greetings, wellness, small-talk
│   └── formatter_agent.py         # Response formatting with citations
│
├── analytics/                     # Analytics collection & reporting
│   ├── collector.py               # Per-request metric recording
│   ├── logger.py                  # Analytics logging utilities
│   ├── metrics.py                 # Aggregation and summary computation
│   └── models.py                  # Analytics data models
│
├── auth/                          # JWT authentication & RBAC
│   ├── dependencies.py            # FastAPI dependency injection (get_current_user, require_admin)
│   ├── models.py                  # User data models (UserInDB, Token, etc.)
│   ├── rate_limiter.py            # Per-user request throttling
│   └── service.py                 # Token generation, password hashing, denylist management
│
├── conversations/                 # Persistent conversation management
│   ├── models.py                  # Conversation and message models
│   └── service.py                 # MongoDB conversation CRUD operations
│
├── database/                      # MongoDB & GridFS layer
│   ├── connection.py              # MongoDB singleton connection
│   ├── document_service.py        # High-level document API
│   ├── gridfs_manager.py          # GridFS binary storage operations
│   ├── metadata.py                # Document metadata CRUD
│   ├── uploader.py                # Upload orchestration
│   ├── seed_admin.py              # Initial admin account seeding
│   └── sync_atlas.py              # Local ↔ Atlas synchronization utility
│
├── graph/                         # LangGraph workflow
│   ├── builder.py                 # Graph compilation
│   ├── nodes.py                   # All 10 workflow nodes
│   ├── edges.py                   # Edge definitions
│   ├── router.py                  # Conditional routing logic
│   ├── state.py                   # Shared HealthAssistantState TypedDict
│   ├── workflow.py                # HealthAssistantWorkflow wrapper
│   ├── cache.py                   # In-memory retrieval cache
│   ├── logger.py                  # Structured per-node execution logging
│   ├── metrics.py                 # metrics.json export
│   ├── monitor.py                 # Startup diagnostics
│   └── visualizer.py              # Mermaid workflow diagram export
│
├── memory/                        # Conversation memory management
│   ├── memory_manager.py          # Per-user chat history with LangGraph checkpointer
│   └── session.py                 # User session profile
│
├── prompts/                       # LangChain prompt templates
│   ├── system_prompt.py           # Base system prompt
│   └── templates.py               # Reusable prompt templates
│
├── rag/                           # RAG pipeline
│   ├── pipeline.py                # RAGPipeline orchestrator
│   ├── vectorstore.py             # ChromaDB interface
│   ├── retriever.py               # Hybrid retriever + result formatter
│   ├── indexer.py                 # Incremental indexing
│   ├── loader.py                  # PDF loader
│   ├── splitter.py                # Text chunking (RecursiveCharacterTextSplitter)
│   └── embeddings.py              # HuggingFace sentence-transformers embeddings
│
├── routers/                       # FastAPI route handlers
│   ├── auth_router.py             # /api/login, /api/register, /api/logout, /api/refresh
│   ├── user_router.py             # /api/history, /api/me, /api/settings
│   └── admin_router.py            # /api/admin/upload, /api/admin/system, /api/admin/users
│
├── rules/                         # Deterministic Rule Engine
│   ├── engine.py                  # RuleEngine orchestrator
│   ├── models.py                  # RuleResult, RuleAction models
│   ├── constants.py               # Keyword lists (NUTRITION_KEYWORDS, GREETING_PATTERNS, etc.)
│   ├── validation.py              # Input validation (empty, length)
│   ├── emergency.py               # Emergency / crisis detection
│   ├── greetings.py               # Greeting detection and instant response
│   ├── calculator.py              # Calculator query detection + tool execution
│   ├── nutrition.py               # Nutrition routing rule
│   ├── disclaimer.py              # Medicine disclaimer injection
│   ├── file_rules.py              # Upload file type and size validation
│   └── logger.py                  # Rule Engine analytics logging
│
├── tools/                         # LangGraph tool layer
│   ├── knowledge_retrieval_tool.py  # Hybrid search (Vector + BM25 + RRF)
│   ├── calculator_tool.py           # BMI, BMR, Water Intake, IBW, BSA
│   ├── document_analysis_tool.py    # PDF structural analysis & classification
│   ├── system_status_tool.py        # Real-time component health checks
│   └── tool_result.py               # Standardized ToolResult data class
│
├── utils/                         # Utility scripts
│   ├── evaluation_metrics.py      # Aggregate metrics from metrics.json
│   └── benchmark.py               # 40-query hybrid vs vector-only benchmark
│
├── tests/                         # Automated test suites
│   ├── test_rule_engine.py        # Rule Engine validation
│   ├── test_forced_routing.py     # Forced agent routing tests
│   ├── test_phase9_auth.py        # JWT + RBAC tests (45 checks)
│   ├── test_analytics.py          # Analytics pipeline tests
│   ├── test_security.py           # Security validation tests
│   └── test_final_validation.py   # Full integration suite (100 checks)
│
├── frontend/                      # Next.js 14 frontend
│   └── src/
│       └── app/
│           ├── (auth)/            # Login, Register pages
│           └── (app)/             # Authenticated app pages
│               ├── chat/          # Chat interface with conversation history
│               ├── dashboard/     # Admin system dashboard / User overview
│               ├── analytics/     # Admin analytics page
│               ├── documents/     # Knowledge base document viewer
│               ├── calculator/    # Medical calculator UI
│               └── settings/      # User profile and settings
│
├── Medical Documents/             # Source PDFs (51 CDC/WHO/NIH documents)
├── data/chroma_db/                # ChromaDB persistent vector store
├── api_server.py                  # FastAPI application entry point
├── app.py                         # CLI entry point (development/testing)
├── config.py                      # Configuration and environment variables
├── Dockerfile                     # Container image definition
├── render.yaml                    # Render.com deployment configuration
├── requirements.txt               # Python dependencies
├── metrics.json                   # Auto-generated per-request metrics
└── .env.example                   # Environment variable template
```

---

## 🔌 API Endpoints

### Authentication

| Method | Endpoint | Description | Auth Required |
|---|---|---|---|
| `POST` | `/api/login` | Authenticate user, returns access + refresh tokens | No |
| `POST` | `/api/register` | Register a new user account | No |
| `POST` | `/api/logout` | Revoke access token (denylist) | JWT |
| `POST` | `/api/refresh` | Exchange refresh token for new access token | Refresh Token |

### Chat & Conversations

| Method | Endpoint | Description | Auth Required |
|---|---|---|---|
| `POST` | `/api/chat` | Send message to multi-agent workflow, returns full response | JWT |
| `GET` | `/api/history` | List all conversations for current user | JWT |
| `GET` | `/api/history/{id}` | Get full message history for a conversation | JWT |
| `DELETE` | `/api/history/{id}` | Delete a conversation | JWT |

### Documents

| Method | Endpoint | Description | Auth Required |
|---|---|---|---|
| `GET` | `/api/documents` | List all documents in knowledge base | JWT |
| `GET` | `/api/documents/{id}` | Get metadata for a specific document | JWT |
| `POST` | `/api/upload` | Upload a PDF document | Admin JWT |
| `DELETE` | `/api/documents/{id}` | Delete a document from knowledge base | Admin JWT |

### Admin

| Method | Endpoint | Description | Auth Required |
|---|---|---|---|
| `POST` | `/api/admin/upload` | Upload and index a verified medical PDF | Admin JWT |
| `GET` | `/api/admin/system` | Full system diagnostics with Rule Engine metrics | Admin JWT |
| `GET` | `/api/admin/users` | List all user accounts | Admin JWT |

### System

| Method | Endpoint | Description | Auth Required |
|---|---|---|---|
| `GET` | `/api/status` | System health diagnostics (all components) | JWT |
| `GET` | `/api/version` | Backend metadata, versions, component states | No |
| `GET` | `/api/health` | Simple liveness probe | No |
| `GET` | `/api/analytics` | Aggregated usage statistics and performance metrics | Admin JWT |
| `POST` | `/api/calculator` | Execute a medical calculation directly | JWT |

---

## 🚀 Installation

### Prerequisites

- Python 3.11+
- Node.js 18+ and npm
- MongoDB (local `mongodb://localhost:27017` or MongoDB Atlas URI)
- Google Gemini API key ([get one here](https://aistudio.google.com/))

### Backend Setup

```bash
# 1. Clone the repository
git clone <repo-url>
cd HealthAssistant

# 2. Create a virtual environment
python -m venv .venv

# Windows
.venv\Scripts\activate

# macOS / Linux
# source .venv/bin/activate

# 3. Install Python dependencies
pip install -r requirements.txt

# 4. Configure environment variables
cp .env.example .env
# Edit .env — set GOOGLE_API_KEY, MONGODB_URI, and JWT_SECRET_KEY

# 5. Seed the initial admin account
python database/seed_admin.py
```

### Frontend Setup

```bash
cd frontend
npm install
cp .env.example .env.local
# Edit .env.local — set NEXT_PUBLIC_API_URL=http://localhost:8000
```

---

## ⚙️ Configuration

Edit `.env` in the project root:

```env
# ── Required ──────────────────────────────────────────────────────────────────
GOOGLE_API_KEY=your_google_gemini_api_key_here
MONGODB_URI=mongodb://localhost:27017
DATABASE_NAME=health_assistant

# ── JWT Authentication ─────────────────────────────────────────────────────────
# Generate with: python -c "import secrets; print(secrets.token_hex(32))"
JWT_SECRET_KEY=replace-with-at-least-32-random-characters

# ── Optional — defaults shown ──────────────────────────────────────────────────
JWT_ACCESS_TOKEN_EXPIRE_MINUTES=60
JWT_REFRESH_TOKEN_EXPIRE_DAYS=7
JWT_ISSUER=aipha

# ── Admin Seeding ──────────────────────────────────────────────────────────────
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=your-strong-admin-password

# ── App Environment ────────────────────────────────────────────────────────────
APP_ENV=development
CORS_ALLOW_ORIGINS=http://localhost:3000
```

> **Security note:** The application will refuse to start if `JWT_SECRET_KEY` is missing or fewer than 32 characters.

**All configurable settings in `config.py`:**

| Setting | Default | Description |
|---|---|---|
| `LLM_MODEL` | `gemini-2.5-flash` | Gemini model identifier |
| `LLM_TEMPERATURE` | `0.3` | Response determinism (0 = deterministic) |
| `EMBEDDING_MODEL` | `all-MiniLM-L6-v2` | HuggingFace embedding model |
| `RETRIEVER_TOP_K` | `6` | Chunks retrieved per query |
| `RETRIEVER_DISTANCE_THRESHOLD` | `1.25` | Maximum ChromaDB L2 distance |
| `CHUNK_SIZE` | `1000` | Characters per text chunk |
| `CHUNK_OVERLAP` | `200` | Character overlap between chunks |

---

## ▶ Running the Project

### Backend (FastAPI)

```bash
# Development (with auto-reload)
uvicorn api_server:app --reload --port 8000

# Production
uvicorn api_server:app --host 0.0.0.0 --port 8000 --workers 4
```

The API will be available at `http://localhost:8000`.  
Interactive API docs (Swagger UI): `http://localhost:8000/docs`

### Frontend (Next.js)

```bash
cd frontend
npm run dev
```

The frontend will be available at `http://localhost:3000`.

### CLI Mode (Development / Testing)

```bash
python app.py
```

Available CLI commands:

| Command | Description |
|---|---|
| `status` | Display full system diagnostics (all components) |
| `docs` | List all uploaded medical documents |
| `upload` | Upload a new medical PDF to the knowledge base |
| `verify_index` | Verify ChromaDB index health (duplicates, ghost docs) |
| `rebuild` | Force a full index rebuild from GridFS |
| `clear` | Reset current conversation memory |
| `exit` | Quit |

### Docker

```bash
docker build -t aipha .
docker run -p 8000:8000 --env-file .env aipha
```

---

## 📊 Performance

Measured on a local development machine with **51 documents / 6,061 vector chunks**:

| Operation | Average Time |
|---|---|
| Rule Engine Evaluation | < 1 ms |
| Intent Detection | ~0.8 s |
| Hybrid Search (Vector + BM25) | ~150 ms |
| Retrieval Cache Hit | ~5 ms |
| Medical Calculator Tool | < 1 ms |
| Document Analysis Tool | ~400 ms |
| Gemini LLM Response | ~2.4 s |
| Total Workflow (RAG query) | ~3.4 s |
| Total (Rule Engine bypass) | ~0.1 ms |

**LLM Bypass Rate: ~40%** — Greetings, emergencies, and calculator queries are handled entirely by the Rule Engine without any LLM invocation.

**Hybrid Search Benchmark (40 queries):**

| Metric | Value |
|---|---|
| Vector-Only Accuracy | 80.0% |
| Hybrid Accuracy | 92.5% |
| Improvement | **+12.5%** |
| Average Vector Search Time | ~122 ms |
| Average Hybrid Search Time | ~141 ms |

Hybrid Search has the largest advantage for **abbreviation queries** (`HbA1c`, `LDL/HDL`) and **organization-specific queries** (`WHO guidelines`, `CDC statistics`) where BM25 keyword matching complements pure semantic similarity.

---

## 🧪 Testing

The project includes **283 automated checks** across 6 test files:

| Test Suite | Checks | Coverage |
|---|---|---|
| `test_phase7.py` | 120 | Multi-agent routing, intent detection, agent selection |
| `test_phase71.py` | 45 | Tool layer — Calculator, Document Analysis, Knowledge Retrieval |
| `test_phase72.py` | 120 | Hybrid search accuracy, RRF fusion, BM25 re-ranking |
| `test_phase9_auth.py` | 45 | JWT authentication, RBAC, token refresh, denylist |
| `test_rule_engine.py` | — | All rule types, edge cases, action routing |
| `test_forced_routing.py` | — | Forced agent routing for nutrition and other intents |
| `test_security.py` | — | Auth bypass attempts, unauthorized access, input injection |
| `test_analytics.py` | — | Analytics collection, metric aggregation |
| `test_final_validation.py` | 100 | Full integration — end-to-end workflow validation |

**Run all test suites:**

```bash
# Multi-agent routing (120 checks)
.venv\Scripts\python.exe test_phase7.py

# Tool layer (45 checks)
.venv\Scripts\python.exe test_phase71.py

# Hybrid search (120 checks)
.venv\Scripts\python.exe test_phase72.py

# JWT + RBAC (45 checks)
.venv\Scripts\python.exe tests/test_phase9_auth.py

# Full integration (100 checks)
.venv\Scripts\python.exe tests/test_final_validation.py

# Hybrid vs vector-only benchmark (live database required)
.venv\Scripts\python.exe utils/benchmark.py
```

---

## 🚀 Future Enhancements

The architecture is designed to accept new agents and tools without redesigning the core workflow:

- **OCR Agent** — Text extraction from scanned prescriptions and lab reports
- **Medical Report Feedback** — CBC, liver function, kidney function interpretation
- **Doctor Portal** — Separate role with patient management capabilities
- **Appointment Scheduling** — Integration with calendar and booking systems
- **Health Risk Prediction** — Diabetes, hypertension, and cardiovascular risk scoring
- **Voice Interaction** — Speech-to-text input and text-to-speech response
- **Full-corpus BM25** — Elasticsearch or MongoDB Atlas Search for broader keyword recall
- **CI/CD Pipeline** — Automated testing and deployment on merge
- **Multi-language Support** — Multilingual query handling and responses

---

## 👥 Contributors

- **Pratham Arun** — Architecture, Backend, AI Pipeline, Frontend

---

## 📄 License

This project is licensed under the terms of the [LICENSE](LICENSE) file.

---

> **Medical Disclaimer:** AIPHA is an educational tool only. It does not provide medical diagnoses, professional medical advice, or treatment recommendations. Always consult a qualified healthcare professional for medical decisions.
