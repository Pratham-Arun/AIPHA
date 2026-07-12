"""
Medicine Disclaimer Rule
─────────────────────────
Detects medication/drug-related queries and sets a flag instructing the
API layer to append a standard medical disclaimer to the final response.

Unlike the emergency or greeting rules, this rule does **not** short-circuit
the workflow.  It returns ``CONTINUE`` with ``append_disclaimer=True`` so:

  - LangGraph still processes the query and generates a full AI response.
  - The API appends the MEDICAL_DISCLAIMER constant after the LangGraph response.

This ensures users always see a safety notice when asking about medications,
dosages, drug interactions, or prescriptions — without degrading response quality.
"""

from __future__ import annotations

from .models import RuleResult
from .constants import MEDICINE_KEYWORDS


def evaluate(query: str) -> RuleResult:
    """
    Detect medication-related queries and request disclaimer appending.

    Args:
        query: User query string.

    Returns:
        RuleResult with action CONTINUE and append_disclaimer=True if a
        medicine keyword is found; otherwise a no-match result.
    """
    query_lower = query.lower()

    for keyword in MEDICINE_KEYWORDS:
        if keyword in query_lower:
            return RuleResult.continue_with_disclaimer(
                rule_name="Medicine Disclaimer",
            )

    return RuleResult.no_match()
