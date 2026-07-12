"""
Analytics Logger Wrapper
────────────────────────
Wraps standard logger messages and records metrics in MongoDB simultaneously.
This makes telemetry tracking extremely clean.
"""

from __future__ import annotations

import logging
from typing import Optional

from rules.models import RuleResult
from .metrics import collector

_logger = logging.getLogger("RuleEngineAnalytics")


def log_and_record_evaluation(
    query: str,
    result: RuleResult,
    execution_time_ms: float,
    error: Optional[str] = None,
) -> None:
    """Log to Python standard logging and save metric to MongoDB."""
    # 1. Store in DB
    collector.log_evaluation(query, result, execution_time_ms, error=error)

    # 2. Output structured log line
    matched_str = "Yes" if result.matched else "No"
    msg = (
        f"[Rule Engine Analytics] Rule: {result.rule_name:<30} | "
        f"Matched: {matched_str:<3} | "
        f"Action: {result.action.value:<20} | "
        f"Time: {execution_time_ms:.2f}ms"
    )
    if result.append_disclaimer:
        msg += " | Disclaimer: Appended"

    _logger.info(msg)


def log_and_record_upload(
    filename: str,
    size_bytes: int,
    result: RuleResult,
) -> None:
    """Log file checks and save upload outcome metric to MongoDB."""
    # 1. Store in DB
    collector.log_file_upload(filename, size_bytes, result)

    # 2. Log outcome
    if result.matched and result.action == "BLOCK":
        _logger.warning(
            f"[Rule Engine Analytics] File upload blocked: {filename} "
            f"({size_bytes / (1024 * 1024):.2f} MB) | Reason: {result.rule_name}"
        )
