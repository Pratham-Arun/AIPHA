"""
AI-Powered Health Assistant – Phase 8
FastAPI REST API Server
═══════════════════════════════════════
Exposes the existing LangGraph multi-agent workflow, document management,
system diagnostics, and medical calculators over HTTP REST.

Usage:
    uvicorn api_server:app --reload --port 8000
"""

from __future__ import annotations

import json
import os
import sys
import tempfile
import time
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from importlib.metadata import PackageNotFoundError, version as pkg_version
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

# ── Project imports ───────────────────────────────────────────────────────────
import config
from database import MongoConnection, DocumentService
from langchain_google_genai import ChatGoogleGenerativeAI
from memory import MemoryManager
from rag import RAGPipeline
from graph.workflow import HealthAssistantWorkflow
from tools.system_status_tool import SystemStatusTool
from tools.calculator_tool import MedicalCalculatorTool

# ── Global singletons (initialised at startup) ───────────────────────────────
_llm: ChatGoogleGenerativeAI | None = None
_memory: MemoryManager | None = None
_doc_service: DocumentService | None = None
_rag: RAGPipeline | None = None
_workflow: HealthAssistantWorkflow | None = None
_status_tool: SystemStatusTool | None = None
_calculator: MedicalCalculatorTool | None = None

METRICS_FILE = Path(__file__).parent / "metrics.json"

_startup_started_at = time.monotonic()
_startup_completed_at: float | None = None
_startup_status = "starting"
_startup_error: str | None = None
_component_state = {
    "mongodb": False,
    "gridfs": False,
    "chromadb": False,
    "gemini": False,
    "langgraph": False,
}


# ── Lifespan ──────────────────────────────────────────────────────────────────

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Initialise all backend components on startup, cleanup on shutdown."""
    global _llm, _memory, _doc_service, _rag, _workflow, _status_tool, _calculator
    global _startup_completed_at, _startup_status, _startup_error, _component_state

    _startup_status = "starting"
    _startup_error = None
    _startup_completed_at = None
    _component_state = {
        "mongodb": False,
        "gridfs": False,
        "chromadb": False,
        "gemini": False,
        "langgraph": False,
    }

    try:
        # Validate config
        config.validate_config()
        api_key = config.GOOGLE_API_KEY
        print(f"[OK] Using Google API Key ending with: ...{api_key[-6:]}")

        _startup_status = "loading_models"

        # MongoDB
        MongoConnection.validate_connection()
        _component_state["mongodb"] = True

        # Core components
        _llm = ChatGoogleGenerativeAI(
            model=config.LLM_MODEL,
            temperature=config.LLM_TEMPERATURE,
            google_api_key=config.GOOGLE_API_KEY,
        )
        _component_state["gemini"] = True
        _memory = MemoryManager()
        _doc_service = DocumentService()
        _component_state["gridfs"] = True

        _startup_status = "loading_vectors"
        _rag = RAGPipeline()
        _rag.initialize()
        _component_state["chromadb"] = True

        # Workflow
        _workflow = HealthAssistantWorkflow(
            llm=_llm, memory=_memory, rag=_rag, doc_service=_doc_service
        )
        _component_state["langgraph"] = True

        # Tools
        _status_tool = SystemStatusTool(
            rag=_rag, doc_service=_doc_service, workflow=_workflow, llm=_llm
        )
        _calculator = MedicalCalculatorTool()

        _startup_status = "ready"
        _startup_completed_at = time.monotonic()
        print("✅ API Server ready — all components initialised")
        yield

        # Shutdown
        if _rag:
            _rag.shutdown()
        print("🛑 API Server shutting down")
    except Exception as exc:
        _startup_status = "error"
        _startup_error = str(exc)
        print(f"❌ API Server startup failed: {exc}")
        raise


# ── FastAPI app ───────────────────────────────────────────────────────────────

app = FastAPI(
    title="AIPHA – AI-Powered Health Assistant API",
    description="Phase 8 REST API for the Multi-Agent Health Assistant",
    version="8.0.0",
    lifespan=lifespan,
)

# CORS — allow localhost during development and explicit production origins
cors_origins = os.getenv("CORS_ALLOW_ORIGINS", "http://localhost:3000").split(",")
cors_origins = [origin.strip() for origin in cors_origins if origin.strip()]
if not cors_origins:
    cors_origins = ["*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Pydantic Models ──────────────────────────────────────────────────────────

class ChatRequest(BaseModel):
    query: str = Field(..., min_length=1, max_length=2000)
    thread_id: str = Field(default="default")


class ChatSource(BaseModel):
    title: str
    page: str
    organization: str
    similarity: float
    confidence: str


class ChatResponse(BaseModel):
    response: str
    agent_type: str
    agent_label: str
    intent: str
    tool_name: str
    tool_label: str
    needs_retrieval: bool
    confidence: str
    avg_similarity: float
    processing_time: float
    sources: List[ChatSource]
    hybrid_search_metrics: Dict[str, Any]
    calculator_output: str
    doc_analysis_output: str


class DocumentResponse(BaseModel):
    id: str
    title: str
    filename: str
    category: str
    organization: str
    indexed: bool
    chunk_count: int
    upload_date: str
    source: str
    version: str


class ComponentStatusResponse(BaseModel):
    name: str
    status: str
    detail: str
    latency_ms: int
    is_healthy: bool


class SystemStatusResponse(BaseModel):
    components: List[ComponentStatusResponse]
    document_count: int
    chunk_count: int
    agent_count: int
    tool_count: int
    overall_healthy: bool
    check_time_ms: int


class CalculatorRequest(BaseModel):
    calculation: str = Field(..., description="One of: bmi, bmr, water_intake, ideal_weight, bsa")
    height_cm: Optional[float] = None
    weight_kg: Optional[float] = None
    age: Optional[int] = None
    gender: Optional[str] = None


class CalculatorResponse(BaseModel):
    calculation: str
    result: Dict[str, Any]
    formatted: str


class WorkflowNodeResponse(BaseModel):
    id: str
    label: str


class WorkflowEdgeResponse(BaseModel):
    source: str
    target: str
    conditional: bool = False


class WorkflowResponse(BaseModel):
    nodes: List[WorkflowNodeResponse]
    edges: List[WorkflowEdgeResponse]


class AnalyticsResponse(BaseModel):
    total_queries: int
    avg_response_time: float
    avg_retrieval_time: float
    agent_usage: Dict[str, int]
    tool_usage: Dict[str, int]
    cache_hits: int
    total_with_retrieval: int


class BuildInfo(BaseModel):
    git_commit: str
    build_date: str
    deployment: str


class VersionResponse(BaseModel):
    name: str
    version: str
    environment: str
    python: str
    langgraph: str
    documents: int
    vectors: int
    components: Dict[str, bool]
    startup_time: str
    build: BuildInfo
    status: str
    warnings: List[str] = Field(default_factory=list)


# ── Display label mappings ────────────────────────────────────────────────────

AGENT_DISPLAY = {
    "document_qa":    "📄 Document QA Agent",
    "drug_info":      "💊 Drug Information Agent",
    "nutrition":      "🥗 Nutrition Agent",
    "mental_health":  "🧠 Mental Health Agent",
    "general_health": "💬 General Health Agent",
}

TOOL_DISPLAY = {
    "knowledge_retrieval_tool":      "🔍 Knowledge Retrieval Tool",
    "retrieval_tool":                "🔍 Knowledge Retrieval Tool",
    "calculator_tool:bmi":           "🧮 Medical Calculator (BMI)",
    "calculator_tool:bmr":           "🧮 Medical Calculator (BMR)",
    "calculator_tool:water_intake":  "🧮 Medical Calculator (Water Intake)",
    "calculator_tool:ideal_weight":  "🧮 Medical Calculator (Ideal Weight)",
    "calculator_tool:bsa":           "🧮 Medical Calculator (BSA)",
    "document_analysis_tool":        "📋 Document Analysis Tool",
}


def _confidence_label(distance: float) -> str:
    if distance < 0.8:
        return "High"
    elif distance < 1.1:
        return "Medium"
    return "Low"


def _build_version_payload() -> VersionResponse:
    document_count = 0
    vector_count = 0
    warnings: List[str] = []

    if _doc_service:
        try:
            documents = _doc_service.list_documents() or []
            document_count = len(documents)
        except Exception:
            document_count = 0

    if _rag:
        try:
            vector_count = _rag.get_document_count() if hasattr(_rag, "get_document_count") else 0
        except Exception:
            vector_count = 0

    if _startup_status == "error":
        status = "error"
        warnings.append(_startup_error or "Critical startup failure")
    elif _startup_status == "ready" and all(
        [
            _component_state.get("mongodb", False),
            _component_state.get("chromadb", False),
            _component_state.get("langgraph", False),
        ]
    ):
        status = "ready"
    elif _startup_status == "ready":
        status = "degraded"
        missing = [
            name for name, healthy in _component_state.items()
            if name in {"mongodb", "chromadb", "langgraph"} and not healthy
        ]
        if missing:
            warnings.append(f"Missing critical components: {', '.join(missing)}")
    elif _startup_status == "loading_vectors":
        status = "loading_vectors"
    elif _startup_status == "loading_models":
        status = "loading_models"
    else:
        status = "starting"

    if _startup_completed_at is None:
        startup_time_seconds = time.monotonic() - _startup_started_at
    else:
        startup_time_seconds = _startup_completed_at - _startup_started_at

    try:
        langgraph_version = pkg_version("langgraph")
    except PackageNotFoundError:
        langgraph_version = "unknown"

    git_commit = (
        os.getenv("GIT_COMMIT")
        or os.getenv("RENDER_GIT_COMMIT")
        or os.getenv("VERCEL_GIT_COMMIT_SHA")
        or "unknown"
    )
    build_date = (
        os.getenv("BUILD_DATE")
        or os.getenv("RENDER_GIT_COMMIT_DATE")
        or datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    )
    deployment = (
        "Render"
        if os.getenv("RENDER") == "true"
        else "Vercel"
        if os.getenv("VERCEL") == "1"
        else "local"
    )

    return VersionResponse(
        name="AIPHA",
        version="1.0.0",
        environment=config.APP_ENV,
        python=f"{sys.version_info.major}.{sys.version_info.minor}",
        langgraph=langgraph_version,
        documents=document_count,
        vectors=vector_count,
        components=_component_state,
        startup_time=f"{startup_time_seconds:.1f}s",
        build=BuildInfo(
            git_commit=git_commit,
            build_date=build_date,
            deployment=deployment,
        ),
        status=status,
        warnings=warnings,
    )


# ── Endpoints ─────────────────────────────────────────────────────────────────

@app.get("/api/health")
async def health_check():
    """Simple liveness probe."""
    return {"status": "ok"}


@app.get("/api/version", response_model=VersionResponse)
async def version_info():
    """Return deployment metadata and resource counts for quick verification."""
    return _build_version_payload()


@app.post("/api/chat", response_model=ChatResponse)
async def chat(request: ChatRequest):
    """Send a message to the multi-agent workflow and get the full response."""
    if not _workflow or not _memory:
        raise HTTPException(status_code=503, detail="Backend not initialised")

    try:
        final_state = _workflow.invoke(request.query, thread_id=request.thread_id)
    except Exception as e:
        import traceback
        error_detail = f"Workflow error: {str(e)}\n\nTraceback:\n{traceback.format_exc()}"
        print(f"❌ Chat endpoint error: {error_detail}")
        raise HTTPException(status_code=500, detail=error_detail)

    # Parse sources
    sources: List[ChatSource] = []
    for doc, score in final_state.get("sources", []):
        metadata = doc.metadata if hasattr(doc, "metadata") else {}
        source_file = metadata.get("source", "Unknown")
        title = metadata.get("title", "")
        org = metadata.get("organization", "")

        if not org or org == "General":
            src_upper = source_file.upper()
            for kw in ["WHO", "CDC", "NIH", "FDA", "AHA"]:
                if kw in src_upper:
                    org = kw
                    break
            else:
                org = "General"

        if not title or title in ("Unknown", "Unknown Document"):
            fname = source_file.replace("\\", "/").split("/")[-1]
            title = fname.rsplit(".", 1)[0] if "." in fname else fname

        sources.append(ChatSource(
            title=title,
            page=str(metadata.get("page", "?")),
            organization=org,
            similarity=round(score, 4),
            confidence=_confidence_label(score),
        ))

    # Save to memory
    response_text = final_state.get("response", "")
    _memory.save_conversation(request.query, response_text)

    agent_type = final_state.get("agent_type", "general_health")
    tool_name = final_state.get("tool_name", "")

    return ChatResponse(
        response=response_text,
        agent_type=agent_type,
        agent_label=AGENT_DISPLAY.get(agent_type, "🤖 AI Health Assistant"),
        intent=final_state.get("intent", "Unknown"),
        tool_name=tool_name,
        tool_label=TOOL_DISPLAY.get(tool_name, "None"),
        needs_retrieval=final_state.get("needs_retrieval", False),
        confidence=final_state.get("confidence", ""),
        avg_similarity=final_state.get("avg_similarity", 0.0),
        processing_time=final_state.get("processing_time", 0.0),
        sources=sources,
        hybrid_search_metrics=final_state.get("hybrid_search_metrics", {}),
        calculator_output=final_state.get("calculator_output", ""),
        doc_analysis_output=final_state.get("doc_analysis_output", ""),
    )


@app.post("/api/upload")
async def upload_document(
    file: UploadFile = File(...),
    title: str = Form(""),
    category: str = Form("General"),
    organization: str = Form("General"),
):
    """Upload a PDF document to the knowledge base."""
    if not _doc_service or not _rag:
        raise HTTPException(status_code=503, detail="Backend not initialised")

    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are supported")

    # Save to temp file
    try:
        suffix = Path(file.filename).suffix
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
            content = await file.read()
            tmp.write(content)
            tmp_path = tmp.name
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"File save error: {str(e)}")

    try:
        doc_title = title or Path(file.filename).stem
        doc_id = _doc_service.upload_document(
            file_path=tmp_path,
            title=doc_title,
            category=category,
            organization=organization,
            source="Web Upload",
            version="1.0",
        )
        _rag.index_new()

        # Invalidate BM25 cache if applicable
        if hasattr(_workflow, '_kr_tool'):
            _workflow._kr_tool.invalidate_bm25_cache()

        return {
            "success": True,
            "document_id": str(doc_id),
            "title": doc_title,
            "filename": file.filename,
            "message": "Document uploaded and indexed successfully",
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Upload failed: {str(e)}")
    finally:
        # Cleanup temp file
        try:
            os.unlink(tmp_path)
        except OSError:
            pass


@app.get("/api/documents", response_model=List[DocumentResponse])
async def list_documents():
    """List all documents in the knowledge base."""
    if not _doc_service:
        raise HTTPException(status_code=503, detail="Backend not initialised")

    docs = _doc_service.list_documents()
    result = []
    for doc in docs:
        result.append(DocumentResponse(
            id=str(doc.get("_id", "")),
            title=doc.get("title", "Unknown"),
            filename=doc.get("filename", ""),
            category=doc.get("category", "General"),
            organization=doc.get("organization", "General"),
            indexed=doc.get("indexed", False),
            chunk_count=doc.get("chunk_count", 0),
            upload_date=str(doc.get("upload_date", "")),
            source=doc.get("source", ""),
            version=doc.get("version", "1.0"),
        ))
    return result


@app.get("/api/documents/{doc_id}", response_model=DocumentResponse)
async def get_document(doc_id: str):
    """Get metadata for a specific document."""
    if not _doc_service:
        raise HTTPException(status_code=503, detail="Backend not initialised")

    doc = _doc_service.get_document(doc_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    return DocumentResponse(
        id=str(doc.get("_id", "")),
        title=doc.get("title", "Unknown"),
        filename=doc.get("filename", ""),
        category=doc.get("category", "General"),
        organization=doc.get("organization", "General"),
        indexed=doc.get("indexed", False),
        chunk_count=doc.get("chunk_count", 0),
        upload_date=str(doc.get("upload_date", "")),
        source=doc.get("source", ""),
        version=doc.get("version", "1.0"),
    )


@app.delete("/api/documents/{doc_id}")
async def delete_document(doc_id: str):
    """Delete a document from the knowledge base."""
    if not _doc_service:
        raise HTTPException(status_code=503, detail="Backend not initialised")

    success = _doc_service.delete_document(doc_id)
    if not success:
        raise HTTPException(status_code=404, detail="Document not found")

    return {"success": True, "message": "Document deleted successfully"}


@app.get("/api/status", response_model=SystemStatusResponse)
async def system_status():
    """Get system health diagnostics."""
    if not _status_tool:
        raise HTTPException(status_code=503, detail="Backend not initialised")

    result = _status_tool.run()

    components = []
    for comp in result.components.values():
        components.append(ComponentStatusResponse(
            name=comp.name,
            status=comp.status,
            detail=comp.detail,
            latency_ms=comp.latency_ms,
            is_healthy=comp.is_healthy,
        ))

    return SystemStatusResponse(
        components=components,
        document_count=result.document_count,
        chunk_count=result.chunk_count,
        agent_count=result.agent_count,
        tool_count=result.tool_count,
        overall_healthy=result.overall_healthy,
        check_time_ms=result.check_time_ms,
    )


@app.get("/api/workflow", response_model=WorkflowResponse)
async def get_workflow():
    """Get the LangGraph workflow topology for visualization."""
    # Return the static structure (matches the graph built in builder.py)
    nodes = [
        WorkflowNodeResponse(id="input_node", label="Input Node"),
        WorkflowNodeResponse(id="intent_detection_node", label="Intent Detection"),
        WorkflowNodeResponse(id="supervisor_node", label="Supervisor"),
        WorkflowNodeResponse(id="memory_node", label="Memory"),
        WorkflowNodeResponse(id="retriever_node", label="Hybrid Search Retriever"),
        WorkflowNodeResponse(id="tool_node", label="Tool Execution"),
        WorkflowNodeResponse(id="agent_execution_node", label="Agent Execution"),
        WorkflowNodeResponse(id="formatter_node", label="Response Formatter"),
    ]

    edges = [
        WorkflowEdgeResponse(source="__start__", target="input_node"),
        WorkflowEdgeResponse(source="input_node", target="intent_detection_node"),
        WorkflowEdgeResponse(source="intent_detection_node", target="supervisor_node"),
        WorkflowEdgeResponse(source="supervisor_node", target="memory_node", conditional=True),
        WorkflowEdgeResponse(source="supervisor_node", target="retriever_node", conditional=True),
        WorkflowEdgeResponse(source="memory_node", target="tool_node"),
        WorkflowEdgeResponse(source="retriever_node", target="tool_node"),
        WorkflowEdgeResponse(source="tool_node", target="agent_execution_node"),
        WorkflowEdgeResponse(source="agent_execution_node", target="formatter_node"),
        WorkflowEdgeResponse(source="formatter_node", target="__end__"),
    ]

    return WorkflowResponse(nodes=nodes, edges=edges)


@app.get("/api/metrics")
async def get_metrics():
    """Get raw performance metrics."""
    if not METRICS_FILE.exists():
        return []

    try:
        with open(METRICS_FILE, "r") as f:
            data = json.load(f)
        return data if isinstance(data, list) else []
    except (json.JSONDecodeError, Exception):
        return []


@app.post("/api/calculator", response_model=CalculatorResponse)
async def calculate(request: CalculatorRequest):
    """Run a medical calculation."""
    if not _calculator:
        raise HTTPException(status_code=503, detail="Backend not initialised")

    # Only pass the fields each calculation actually accepts
    _CALC_FIELDS: Dict[str, list] = {
        "bmi":          ["height_cm", "weight_kg"],
        "bmr":          ["height_cm", "weight_kg", "age", "gender"],
        "water_intake": ["weight_kg"],
        "ideal_weight": ["height_cm", "gender"],
        "ibw":          ["height_cm", "gender"],
        "bsa":          ["height_cm", "weight_kg"],
    }
    allowed = _CALC_FIELDS.get(request.calculation.lower().strip(), [])
    all_fields = {
        "height_cm": request.height_cm,
        "weight_kg": request.weight_kg,
        "age":       request.age,
        "gender":    request.gender,
    }
    kwargs = {k: v for k, v in all_fields.items() if k in allowed and v is not None}

    try:
        result = _calculator.run(request.calculation, **kwargs)
        return CalculatorResponse(
            calculation=request.calculation,
            result=result.to_dict(),
            formatted=str(result),
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        import traceback
        error_detail = f"Calculation error: {str(e)}\n\nTraceback:\n{traceback.format_exc()}"
        print(f"❌ Calculator endpoint error: {error_detail}")
        raise HTTPException(status_code=500, detail=error_detail)


@app.get("/api/analytics", response_model=AnalyticsResponse)
async def get_analytics():
    """Get aggregated analytics from metrics data."""
    if not METRICS_FILE.exists():
        return AnalyticsResponse(
            total_queries=0,
            avg_response_time=0.0,
            avg_retrieval_time=0.0,
            agent_usage={},
            tool_usage={},
            cache_hits=0,
            total_with_retrieval=0,
        )

    try:
        with open(METRICS_FILE, "r") as f:
            metrics = json.load(f)
    except (json.JSONDecodeError, Exception):
        metrics = []

    if not isinstance(metrics, list) or not metrics:
        return AnalyticsResponse(
            total_queries=0,
            avg_response_time=0.0,
            avg_retrieval_time=0.0,
            agent_usage={},
            tool_usage={},
            cache_hits=0,
            total_with_retrieval=0,
        )

    total = len(metrics)
    total_times = [m.get("total_time", 0) for m in metrics if m.get("total_time")]
    retriever_times = [m.get("retriever_time", 0) for m in metrics if m.get("retriever_time")]

    avg_response = sum(total_times) / len(total_times) if total_times else 0.0
    avg_retrieval = sum(retriever_times) / len(retriever_times) if retriever_times else 0.0

    # Agent usage from tool data
    agent_usage: Dict[str, int] = {}
    tool_usage: Dict[str, int] = {}
    cache_hits = 0
    total_with_retrieval = 0

    for m in metrics:
        tool_data = m.get("tool", {})
        if isinstance(tool_data, dict):
            tool_name = tool_data.get("tool_name", "none")
            if tool_name and tool_name != "none":
                tool_usage[tool_name] = tool_usage.get(tool_name, 0) + 1

        if m.get("retriever_time", 0) > 0:
            total_with_retrieval += 1

    return AnalyticsResponse(
        total_queries=total,
        avg_response_time=round(avg_response, 2),
        avg_retrieval_time=round(avg_retrieval, 2),
        agent_usage=agent_usage,
        tool_usage=tool_usage,
        cache_hits=cache_hits,
        total_with_retrieval=total_with_retrieval,
    )


@app.post("/api/clear-memory")
async def clear_memory():
    """Clear conversation memory."""
    if not _memory:
        raise HTTPException(status_code=503, detail="Backend not initialised")

    _memory.clear_all()
    return {"success": True, "message": "Conversation memory cleared"}
