"""
Rule-Based Decision Engine
───────────────────────────
Pre-processing layer that sits between FastAPI and the LangGraph workflow.

``RuleEngine.evaluate(query)`` runs all rules in the prescribed priority order
and returns the first matching ``RuleResult``.  If no rule matches, it returns
``RuleResult.no_match()`` with action ``CONTINUE``.

Priority Order
──────────────
1. Empty Input Validation   (BLOCK before wasting any resources)
2. Emergency Detection      (safety-critical — always second)
3. Greeting                 (common, deterministic)
4. Calculator Routing       (EXECUTE_TOOL or CONTINUE)
5. Nutrition Routing        (ROUTE_AGENT)
6. Medicine Disclaimer      (CONTINUE + append_disclaimer flag)
7. → CONTINUE to LangGraph  (default when no rule fires)

File rules (type/size) are NOT evaluated here — they are called directly
from the upload endpoint via ``rules.file_rules.check_file_type/check_file_size``.

Usage
─────
    from rules import RuleEngine

    engine = RuleEngine()
    result = engine.evaluate(user_query)

    if result.action == RuleAction.BLOCK:
        raise HTTPException(400, result.response)
    elif result.action == RuleAction.RETURN_RESPONSE:
        return build_direct_response(result.response)
    elif result.action == RuleAction.EXECUTE_TOOL:
        # result.target_tool and result.metadata contain details
        ...
    elif result.action == RuleAction.ROUTE_AGENT:
        # result.target_agent is the preferred agent key
        # still call LangGraph — the hint is advisory in Phase 1
        ...
    # CONTINUE → call _workflow.invoke(query, thread_id) as normal
    # If result.append_disclaimer is True, append MEDICAL_DISCLAIMER afterwards.
"""

from __future__ import annotations

import time
from typing import Callable, List, Tuple

from .models import RuleAction, RuleResult
from .logger import log_rule_evaluation, log_rule_error

# Rule modules
from . import validation
from . import emergency
from . import greetings
from . import calculator
from . import nutrition
from . import disclaimer


class RuleEngine:
    """
    Orchestrates the rule chain and returns the first matching RuleResult.

    Each rule is a callable ``(query: str) -> RuleResult``.  Rules are
    executed sequentially in priority order; the first match wins.
    """

    def __init__(self) -> None:
        # Ordered list of (rule_module_name, evaluate_callable) pairs.
        # Priority is determined by position — earlier = higher priority.
        self._rules: List[Tuple[str, Callable[[str], RuleResult]]] = [
            ("validation",  validation.evaluate),
            ("emergency",   emergency.evaluate),
            ("greeting",    greetings.evaluate),
            ("calculator",  calculator.evaluate),
            ("nutrition",   nutrition.evaluate),
            ("disclaimer",  disclaimer.evaluate),
        ]

    # ── Public API ────────────────────────────────────────────────────────────

    def evaluate(self, query: str) -> RuleResult:
        """
        Evaluate all rules against the query in priority order.

        Args:
            query: Raw user message.

        Returns:
            The first matching ``RuleResult``, or ``RuleResult.no_match()``
            if no rule fires.
        """
        t0 = time.perf_counter()

        for rule_name, rule_fn in self._rules:
            try:
                result = rule_fn(query)
            except Exception as exc:
                log_rule_error(rule_name, exc)
                continue  # Never let a faulty rule crash the request

            if result.matched:
                elapsed_ms = (time.perf_counter() - t0) * 1000
                log_rule_evaluation(result, elapsed_ms, query[:60])
                try:
                    from analytics.logger import log_and_record_evaluation
                    log_and_record_evaluation(query, result, elapsed_ms)
                except Exception as exc:
                    print(f"⚠️ [RuleEngine] Analytics recording failed: {exc}")
                return result

        # ── No rule matched → proceed to LangGraph ────────────────────────
        elapsed_ms = (time.perf_counter() - t0) * 1000
        no_match = RuleResult.no_match()
        log_rule_evaluation(no_match, elapsed_ms, query[:60])
        try:
            from analytics.logger import log_and_record_evaluation
            log_and_record_evaluation(query, no_match, elapsed_ms)
        except Exception as exc:
            print(f"⚠️ [RuleEngine] Analytics recording failed: {exc}")
        return no_match

    # ── Introspection helpers ─────────────────────────────────────────────────

    @property
    def rule_names(self) -> List[str]:
        """Return the list of active rule names in priority order."""
        return [name for name, _ in self._rules]

    def __repr__(self) -> str:
        return f"RuleEngine(rules={self.rule_names})"
