"""
Validation Rule
───────────────
Highest-priority rule in the chain.

Rejects empty, whitespace-only, or trivially invalid queries before any
further processing takes place.  This prevents meaningless requests from
reaching the LLM or any downstream rule.
"""

from __future__ import annotations

from .models import RuleResult
from .constants import EMPTY_INPUT_RESPONSE


def evaluate(query: str) -> RuleResult:
    """
    Check whether the query is non-empty and contains printable content.

    Args:
        query: Raw user query string.

    Returns:
        RuleResult with action BLOCK if the input is empty/whitespace,
        or a no-match result to continue evaluation.
    """
    if not query or not query.strip():
        return RuleResult.block(
            rule_name="Empty Input Validation",
            message=EMPTY_INPUT_RESPONSE,
        )
    return RuleResult.no_match()
