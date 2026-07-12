"""
Nutrition Routing Rule
───────────────────────
Detects nutrition-related queries and routes them to the Nutrition Agent.

This rule resolves a historical routing issue where nutrition questions
were sometimes handled by the General Health Agent.  By explicitly flagging
nutrition queries at the rule-engine level, the API layer can either:

  1. Log the preferred agent and continue to LangGraph (Phase 1 — non-invasive).
  2. Force-route directly to NutritionAgent without LangGraph overhead (future).

Action returned: ``ROUTE_AGENT`` with ``target_agent="nutrition"``.
LangGraph still runs — the supervisor will see the routing hint in the
request metadata.
"""

from __future__ import annotations

from .models import RuleResult
from .constants import NUTRITION_KEYWORDS


def evaluate(query: str) -> RuleResult:
    """
    Detect nutrition-related queries.

    Uses substring matching against the NUTRITION_KEYWORDS set (case-insensitive).

    Args:
        query: User query string.

    Returns:
        RuleResult with action ROUTE_AGENT and target_agent="nutrition",
        or a no-match result.
    """
    query_lower = query.lower()

    for keyword in NUTRITION_KEYWORDS:
        if keyword in query_lower:
            return RuleResult.route_agent(
                rule_name="Nutrition Routing",
                agent="nutrition",
            )

    return RuleResult.no_match()
