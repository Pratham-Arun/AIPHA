"""
Admin Router — document management and system administration endpoints.
All routes require admin role (Depends(require_admin)).
"""
from __future__ import annotations

import asyncio
import os
import tempfile
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status

from auth.dependencies import require_admin
from auth.models import UserInDB
from database import MongoConnection

router = APIRouter(tags=["admin"])

_MAX_UPLOAD_BYTES = 50 * 1024 * 1024  # 50 MB


def _get_db():
    return MongoConnection().get_database()


# ── POST /api/admin/upload ───────────────────────────────────────────────────


@router.post("/api/admin/upload")
async def admin_upload_document(
    file: UploadFile = File(...),
    title: str = Form(""),
    category: str = Form("General"),
    organization: str = Form("General"),
    current_user: UserInDB = Depends(require_admin),
):
    """
    Upload a PDF document to the knowledge base (admin only).
    Sets verified=True and uploaded_by=admin's user id.
    """
    # Import singletons lazily to avoid circular imports
    from api_server import _doc_service, _rag, _workflow

    if not _doc_service or not _rag:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Backend not initialised")

    # Validate MIME type
    if file.content_type != "application/pdf":
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={"error": "invalid_file_type", "message": "Only PDF files (application/pdf) are accepted."},
        )

    try:
        content = await file.read()
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=f"File read error: {exc}")

    if len(content) > _MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={"error": "file_too_large", "message": "File exceeds the 50 MB size limit."},
        )

    # Save to temp file
    try:
        suffix = Path(file.filename or "upload.pdf").suffix or ".pdf"
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
            tmp.write(content)
            tmp_path = tmp.name
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=f"File save error: {exc}")

    try:
        doc_title = title or Path(file.filename or "document").stem
        doc_id = _doc_service.upload_document(
            file_path=tmp_path,
            title=doc_title,
            category=category,
            organization=organization,
            source="Admin Upload",
            version="1.0",
            uploaded_by=current_user.id,
            verified=True,
        )
        _rag.index_new()

        if hasattr(_workflow, "_kr_tool"):
            _workflow._kr_tool.invalidate_bm25_cache()

        return {
            "success": True,
            "document_id": str(doc_id),
            "title": doc_title,
            "filename": file.filename,
            "message": "Document uploaded and indexed successfully",
        }
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=f"Upload failed: {exc}")
    finally:
        try:
            os.unlink(tmp_path)
        except OSError:
            pass


# ── DELETE /api/admin/document/{doc_id} ─────────────────────────────────────


@router.delete("/api/admin/document/{doc_id}")
async def admin_delete_document(
    doc_id: str,
    current_user: UserInDB = Depends(require_admin),
):
    """Delete a document from the knowledge base (admin only)."""
    from api_server import _doc_service

    if not _doc_service:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Backend not initialised")

    success = _doc_service.delete_document(doc_id)
    if not success:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error": "not_found", "message": "Document not found."},
        )
    return {"success": True, "message": "Document deleted successfully"}


# ── POST /api/admin/reindex ──────────────────────────────────────────────────


@router.post("/api/admin/reindex", status_code=status.HTTP_202_ACCEPTED)
async def admin_reindex(current_user: UserInDB = Depends(require_admin)):
    """
    Trigger a full ChromaDB reindex from all verified documents.
    Returns 202 immediately; operation runs asynchronously.
    """
    from api_server import _doc_service, _rag

    if not _doc_service or not _rag:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Backend not initialised")

    async def _run_reindex():
        try:
            # Rebuild the index from verified documents only
            _rag.rebuild_index()
        except Exception as exc:
            print(f"❌ Reindex failed: {exc}")

    asyncio.create_task(_run_reindex())
    return {"message": "Reindex operation started.", "status": "accepted"}


# ── GET /api/admin/system ────────────────────────────────────────────────────


@router.get("/api/admin/system")
async def admin_system_status(current_user: UserInDB = Depends(require_admin)):
    """Get system health diagnostics (admin only)."""
    from api_server import _status_tool
    from analytics import collector

    if not _status_tool:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Backend not initialised")

    result = _status_tool.run()
    components = []
    for comp in result.components.values():
        components.append({
            "name": comp.name,
            "status": comp.status,
            "detail": comp.detail,
            "latency_ms": comp.latency_ms,
            "is_healthy": comp.is_healthy,
        })

    rule_engine_data = collector.get_summary()

    return {
        "components": components,
        "document_count": result.document_count,
        "chunk_count": result.chunk_count,
        "agent_count": result.agent_count,
        "tool_count": result.tool_count,
        "overall_healthy": result.overall_healthy,
        "check_time_ms": result.check_time_ms,
        "rule_engine": rule_engine_data,
    }


# ── GET /api/admin/analytics ─────────────────────────────────────────────────


@router.get("/api/admin/analytics")
async def admin_analytics(current_user: UserInDB = Depends(require_admin)):
    """Get admin analytics (same as /api/analytics but admin-gated)."""
    import json
    from pathlib import Path as Pth

    metrics_file = Pth(__file__).parent.parent / "metrics.json"
    if not metrics_file.exists():
        return {"total_queries": 0, "avg_response_time": 0.0}

    try:
        with open(metrics_file, "r") as f:
            data = json.load(f)
        return data if isinstance(data, (list, dict)) else {}
    except Exception:
        return {}
