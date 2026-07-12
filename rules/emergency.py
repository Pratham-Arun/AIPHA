"""
Emergency Detection Rule
─────────────────────────
Second-highest priority rule in the chain (after empty-input validation).

Scans for life-threatening keywords and immediately returns a canned
emergency-guidance response, bypassing the LLM entirely.  This guarantees:

  - A deterministic, safe response in < 2 ms.
  - No risk of the LLM generating an inappropriate reply.
  - Clear instruction to contact real emergency services.
"""

from __future__ import annotations

from .models import RuleResult
from .constants import EMERGENCY_KEYWORDS, EMERGENCY_RESPONSE


def evaluate(query: str) -> RuleResult:
    """
    Detect emergency-related keywords in the user query.

    Detection is case-insensitive substring matching against the curated
    EMERGENCY_KEYWORDS set (see ``rules/constants.py``).

    Args:
        query: User query string (must not be empty — validated upstream).

    Returns:
        RuleResult with action RETURN_RESPONSE if an emergency keyword is
        found, otherwise a no-match result.
    """
    query_lower = query.lower()

    for keyword in EMERGENCY_KEYWORDS:
        if keyword in query_lower:
            return RuleResult.respond(
                rule_name="Emergency Detection",
                message=EMERGENCY_RESPONSE,
            )

    return RuleResult.no_match()
