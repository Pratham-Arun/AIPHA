"""
Greeting Rule
─────────────
Handles simple salutations without invoking the LLM.

The rule matches exact greeting words/phrases (case-insensitive) from the
curated GREETING_KEYWORDS set.  Both exact matches and greetings embedded in
short phrases (≤ 4 tokens) are detected.
"""

from __future__ import annotations

from .models import RuleResult
from .constants import GREETING_KEYWORDS, GREETING_RESPONSE


def evaluate(query: str) -> RuleResult:
    """
    Detect greeting queries and return a warm, canned welcome message.

    Matching strategy:
    1. Normalise the query to lowercase and strip surrounding whitespace.
    2. Check for an exact match against GREETING_KEYWORDS.
    3. For short queries (≤ 4 words), also check whether any greeting keyword
       appears as a substring — catches "hi there", "hey there", etc.

    Args:
        query: User query string.

    Returns:
        RuleResult with action RETURN_RESPONSE for greetings,
        or a no-match result.
    """
    query_lower = query.lower().strip()

    # Exact match (single-word or exact phrase like "good morning")
    if query_lower in GREETING_KEYWORDS:
        return RuleResult.respond(
            rule_name="Greeting",
            message=GREETING_RESPONSE,
        )

    # Short phrase containing a greeting keyword
    if len(query_lower.split()) <= 4:
        for keyword in GREETING_KEYWORDS:
            # Only match as whole-word prefix/suffix to avoid false positives
            # e.g. "hey" in "hey there" but not "hey" in "they"
            if (
                query_lower == keyword
                or query_lower.startswith(keyword + " ")
                or query_lower.endswith(" " + keyword)
                or f" {keyword} " in query_lower
            ):
                return RuleResult.respond(
                    rule_name="Greeting",
                    message=GREETING_RESPONSE,
                )

    return RuleResult.no_match()
