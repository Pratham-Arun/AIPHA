"""
Analytics Package
─────────────────
Telemetry and metrics dashboard backend for the AIPHA Rule-Based Decision Engine.
"""

from .metrics import collector
from .models import RuleEvaluationMetric

__all__ = [
    "collector",
    "RuleEvaluationMetric",
]
