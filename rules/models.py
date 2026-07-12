"""
Rule Engine Models
──────────────────
Defines the standard return contract for every rule in the Rule-Based
Decision Engine.  All rule modules return a ``RuleResult`` instance;
``RuleEngine.evaluate()`` always returns exactly one.

Actions
-------
RETURN_RESPONSE  – Return ``response`` directly to the caller; skip LangGraph.
ROUTE_AGENT      – Forward to the agent named in ``target_agent``; LangGraph still runs
                   but the preferred agent is recorded in metadata.
EXECUTE_TOOL     – Execute the tool named in ``target_tool`` immediately.
BLOCK            – Reject the request (invalid input / unsupported file).
CONTINUE         – No rule matched; proceed normally through LangGraph.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from enum import Enum
from typing import Any, Dict


class RuleAction(str, Enum):
    """Enumeration of actions the Rule Engine can instruct the API to take."""

    RETURN_RESPONSE = "RETURN_RESPONSE"
    ROUTE_AGENT     = "ROUTE_AGENT"
    EXECUTE_TOOL    = "EXECUTE_TOOL"
    BLOCK           = "BLOCK"
    CONTINUE        = "CONTINUE"


@dataclass
class RuleResult:
    """
    Structured result returned by every rule evaluation.

    Attributes
    ----------
    matched          : Whether a rule was triggered.
    rule_name        : Human-readable name of the rule that fired (or "None").
    action           : What the API layer should do next.
    response         : Pre-built response text for RETURN_RESPONSE / BLOCK actions.
    target_agent     : Agent key for ROUTE_AGENT action (e.g. ``"nutrition"``).
    target_tool      : Tool identifier for EXECUTE_TOOL action (e.g. ``"calculator"``).
    metadata         : Optional key-value pairs (e.g. extracted calculator params).
    append_disclaimer: If True, append a medical disclaimer to the LangGraph response.
    http_status_code : HTTP status to use when responding (default 200; BLOCK uses 400).
    """

    matched:           bool
    rule_name:         str
    action:            RuleAction
    response:          str             = ""
    target_agent:      str             = ""
    target_tool:       str             = ""
    metadata:          Dict[str, Any]  = field(default_factory=dict)
    append_disclaimer: bool            = False
    http_status_code:  int             = 200

    # ── Convenience constructors ──────────────────────────────────────────────

    @classmethod
    def no_match(cls) -> "RuleResult":
        """No rule matched — continue to LangGraph."""
        return cls(
            matched=False,
            rule_name="None",
            action=RuleAction.CONTINUE,
        )

    @classmethod
    def block(cls, rule_name: str, message: str) -> "RuleResult":
        """Reject the request immediately (invalid input or unsupported file)."""
        return cls(
            matched=True,
            rule_name=rule_name,
            action=RuleAction.BLOCK,
            response=message,
            http_status_code=400,
        )

    @classmethod
    def respond(cls, rule_name: str, message: str) -> "RuleResult":
        """Return a canned response without touching LangGraph."""
        return cls(
            matched=True,
            rule_name=rule_name,
            action=RuleAction.RETURN_RESPONSE,
            response=message,
        )

    @classmethod
    def route_agent(cls, rule_name: str, agent: str) -> "RuleResult":
        """Flag the preferred agent and continue to LangGraph."""
        return cls(
            matched=True,
            rule_name=rule_name,
            action=RuleAction.ROUTE_AGENT,
            target_agent=agent,
        )

    @classmethod
    def execute_tool(
        cls,
        rule_name: str,
        tool: str,
        response: str = "",
        metadata: Dict[str, Any] | None = None,
    ) -> "RuleResult":
        """Invoke a backend tool directly, bypassing LangGraph."""
        return cls(
            matched=True,
            rule_name=rule_name,
            action=RuleAction.EXECUTE_TOOL,
            target_tool=tool,
            response=response,
            metadata=metadata or {},
        )

    @classmethod
    def continue_with_disclaimer(cls, rule_name: str) -> "RuleResult":
        """Run LangGraph normally but append a medical disclaimer to the response."""
        return cls(
            matched=True,
            rule_name=rule_name,
            action=RuleAction.CONTINUE,
            append_disclaimer=True,
        )
