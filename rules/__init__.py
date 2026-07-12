"""
Rules Package
─────────────
Pre-processing rule engine for the AIPHA health assistant.

Public API:
    RuleEngine   – main orchestrator (call .evaluate(query))
    RuleResult   – structured result returned by every rule
    RuleAction   – enum of possible actions (RETURN_RESPONSE, ROUTE_AGENT, …)

File-validation helpers (used by the upload endpoint):
    file_rules.check_file_type(filename)
    file_rules.check_file_size(size_bytes)
"""

from .engine import RuleEngine
from .models import RuleResult, RuleAction
from . import file_rules

__all__ = [
    "RuleEngine",
    "RuleResult",
    "RuleAction",
    "file_rules",
]
