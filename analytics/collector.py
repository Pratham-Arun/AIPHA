"""
Metrics Collector
─────────────────
Manages persistence of Rule Engine and Upload validation statistics to
MongoDB, and provides aggregated statistics for the system dashboard.
"""

from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, Optional

from database.connection import MongoConnection
from rules.models import RuleResult


class MetricsCollector:
    """
    Saves rule evaluations and computes metrics summaries.
    Uses MongoConnection singleton. Fallbacks to default statistics on failure.
    """

    def __init__(self) -> None:
        self._db = None
        self._collection = None
        self._initialize_db()

    def _initialize_db(self) -> None:
        """Initialise MongoDB connection if available."""
        try:
            self._db = MongoConnection().get_database()
            self._collection = self._db["rule_engine_metrics"]
        except Exception as e:
            # Silently handle MongoDB absence in non-db tests / startup
            self._collection = None

    @property
    def collection(self):
        """Return collection object, attempting lazy initialization if None."""
        if self._collection is None:
            self._initialize_db()
        return self._collection

    # ── Logging methods ───────────────────────────────────────────────────────

    def log_evaluation(
        self,
        query: str,
        result: RuleResult,
        execution_time_ms: float,
        error: Optional[str] = None,
    ) -> None:
        """Log a rule engine evaluation event to MongoDB."""
        col = self.collection
        if col is None:
            return

        try:
            doc = {
                "timestamp": datetime.utcnow(),
                "query": query,
                "rule_name": result.rule_name,
                "matched": result.matched,
                "action": result.action.value,
                "execution_time_ms": execution_time_ms,
                "target_agent": result.target_agent or None,
                "target_tool": result.target_tool or None,
                "append_disclaimer": result.append_disclaimer,
                "blocked": result.action == "BLOCK",
                "error": error,
            }
            col.insert_one(doc)
        except Exception as e:
            print(f"⚠️ [MetricsCollector] Failed to write rule metric: {e}")

    def log_file_upload(
        self,
        filename: str,
        size_bytes: int,
        result: RuleResult,
    ) -> None:
        """Log a file upload validation check (unsupported format or too large)."""
        col = self.collection
        if col is None:
            return

        try:
            blocked_type = "unsupported_file" if result.rule_name == "File Type Validation" else None
            blocked_size = "oversized_file" if result.rule_name == "File Size Validation" else None

            doc = {
                "timestamp": datetime.utcnow(),
                "query": filename,
                "rule_name": result.rule_name,
                "matched": result.matched,
                "action": result.action.value,
                "execution_time_ms": 0.0,
                "blocked": result.action == "BLOCK",
                "blocked_type": blocked_type,
                "blocked_size": blocked_size,
                "metadata": {
                    "filename": filename,
                    "size_bytes": size_bytes,
                },
            }
            col.insert_one(doc)
        except Exception as e:
            print(f"⚠️ [MetricsCollector] Failed to write upload metric: {e}")

    # ── Summary & Aggregation methods ─────────────────────────────────────────

    def get_summary(self) -> Dict[str, Any]:
        """
        Aggregate Rule Engine metrics from MongoDB database.

        Returns
        -------
        Dictionary containing overall requests count, bypass rate, average time,
        matched rule distribution, blocked uploads and disclaimers count.
        """
        default_stats = {
            "enabled": True,
            "total_requests": 0,
            "bypass_rate": 0.0,
            "average_time_ms": 0.0,
            "matches": {
                "greeting": 0,
                "calculator": 0,
                "nutrition": 0,
                "emergency": 0,
                "validation": 0,
                "disclaimer": 0,
            },
            "blocked_uploads": {
                "unsupported_files": 0,
                "oversized_files": 0,
            },
            "emergency_queries_count": 0,
            "disclaimer_count": 0,
        }

        col = self.collection
        if col is None:
            return default_stats

        try:
            # 1. Total evaluations (exclude file upload metrics)
            total_requests = col.count_documents({"metadata.filename": {"$exists": False}})

            # 2. LangGraph Bypass Count (actions returning direct responses or direct tool calls)
            bypass_count = col.count_documents({
                "metadata.filename": {"$exists": False},
                "action": {"$in": ["RETURN_RESPONSE", "EXECUTE_TOOL"]},
            })
            bypass_rate = round((bypass_count / total_requests) * 100, 1) if total_requests > 0 else 0.0

            # 3. Average Execution Time
            pipeline = [
                {"$match": {"metadata.filename": {"$exists": False}}},
                {"$group": {"_id": None, "avg_time": {"$avg": "$execution_time_ms"}}},
            ]
            res = list(col.aggregate(pipeline))
            avg_time = round(res[0]["avg_time"], 2) if res else 0.0

            # 4. Matched rule distribution
            # Match rules by rule_name substrings to handle "Calculator Routing (params missing)" vs "Calculator Routing"
            matches = {
                "greeting": col.count_documents({"rule_name": {"$regex": "^Greeting", "$options": "i"}}),
                "calculator": col.count_documents({"rule_name": {"$regex": "^Calculator Routing", "$options": "i"}}),
                "nutrition": col.count_documents({"rule_name": {"$regex": "^Nutrition Routing", "$options": "i"}}),
                "emergency": col.count_documents({"rule_name": {"$regex": "^Emergency Detection", "$options": "i"}}),
                "validation": col.count_documents({"rule_name": {"$regex": "^Empty Input Validation", "$options": "i"}}),
                "disclaimer": col.count_documents({"rule_name": {"$regex": "^Medicine Disclaimer", "$options": "i"}}),
            }

            # 5. Blocked uploads
            unsupported = col.count_documents({"blocked_type": "unsupported_file"})
            oversized = col.count_documents({"blocked_size": "oversized_file"})

            # 6. Disclaimer count
            disclaimer_count = col.count_documents({"append_disclaimer": True})

            return {
                "enabled": True,
                "total_requests": total_requests,
                "bypass_rate": bypass_rate,
                "average_time_ms": avg_time,
                "matches": matches,
                "blocked_uploads": {
                    "unsupported_files": unsupported,
                    "oversized_files": oversized,
                },
                "emergency_queries_count": matches["emergency"],
                "disclaimer_count": disclaimer_count,
            }
        except Exception as e:
            print(f"⚠️ [MetricsCollector] Failed to compile analytics summary: {e}")
            return default_stats

    def clear_metrics(self) -> None:
        """Helper to reset stats (useful in unit tests)."""
        col = self.collection
        if col is not None:
            try:
                col.delete_many({})
            except Exception:
                pass
