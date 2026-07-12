"""
Analytics Models
────────────────
Defines the standard schemas and data structures for rule evaluation
metrics stored in MongoDB and returned to the dashboard.
"""

from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, Optional
from pydantic import BaseModel, Field


class RuleEvaluationMetric(BaseModel):
    """Data model representing a single rule execution or fallthrough event."""

    timestamp: datetime = Field(default_factory=datetime.utcnow)
    query: str
    rule_name: str
    matched: bool
    action: str
    execution_time_ms: float
    target_agent: Optional[str] = None
    target_tool: Optional[str] = None
    append_disclaimer: bool = False
    blocked: bool = False
    metadata: Dict[str, Any] = Field(default_factory=dict)
