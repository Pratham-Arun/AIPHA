"""
Rule Engine Logger
──────────────────
Structured logging for every rule evaluation.

Each log line follows the format:
    [Rule Engine] Rule: <name> | Matched: <Yes|No> | Action: <action> | Time: <n>ms

This keeps rule-engine activity clearly separated from LangGraph node logs.
"""

from __future__ import annotations

import logging
import time
from typing import Optional

from .models import RuleResult

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(name)s | %(levelname)s | %(message)s",
)

_logger = logging.getLogger("RuleEngine")


def log_rule_evaluation(
    result: RuleResult,
    execution_time_ms: float,
    query_preview: str = "",
) -> None:
    """
    Log the outcome of a single rule evaluation.

    Args:
        result:            The RuleResult returned by the rule.
        execution_time_ms: Time taken by the engine to evaluate all rules (ms).
        query_preview:     First ~60 chars of the user query for context.
    """
    matched_str = "Yes" if result.matched else "No"
    msg = (
        f"[Rule Engine] "
        f"Rule: {result.rule_name:<30} | "
        f"Matched: {matched_str:<3} | "
        f"Action: {result.action.value:<20} | "
        f"Time: {execution_time_ms:.1f}ms"
    )
    if query_preview:
        msg += f" | Query: {query_preview!r}"
    if result.append_disclaimer:
        msg += " | Disclaimer: ON"
    _logger.info(msg)


def log_rule_error(rule_name: str, error: Exception) -> None:
    """Log an unexpected error thrown by a rule module."""
    _logger.error(
        f"[Rule Engine] Rule: {rule_name} | ERROR: {error}",
        exc_info=True,
    )
