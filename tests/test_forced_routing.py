"""
Forced Agent Routing Unit Tests
───────────────────────────────
Verifies that explicit routing directives bypass LLM intent/agent classification
and directly route the query to the correct specialized agent.
"""

from __future__ import annotations

import pytest

from agents.supervisor_agent import SupervisorAgent
from graph.workflow import HealthAssistantWorkflow


class TestForcedAgentRouting:
    @pytest.mark.parametrize(
        "forced_input,expected_agent",
        [
            ("nutrition", "nutrition"),
            ("NUTRITION", "nutrition"),
            (" nutrition ", "nutrition"),
            ("drug", "drug_info"),
            ("DRUG", "drug_info"),
            ("drug_info", "drug_info"),
            ("general", "general_health"),
            ("general_health", "general_health"),
            ("mental_health", "mental_health"),
            ("document", "document_qa"),
            ("document_qa", "document_qa"),
        ],
    )
    def test_supervisor_forced_agent_mapping(self, forced_input, expected_agent):
        """Verify select_agent maps simplified names and returns them immediately."""
        # We pass dummy values for LLM since it shouldn't be called
        sup = SupervisorAgent(llm=None)
        agent = sup.select_agent(
            query="Dummy query that would normally trigger document_qa",
            intent="Medical Question",
            forced_agent=forced_input,
        )
        assert agent == expected_agent

    def test_supervisor_no_forced_agent_fallback(self):
        """Verify normal routing occurs when forced_agent is None or empty."""
        # Use a mock LLM or check that it triggers fallback maps
        sup = SupervisorAgent(llm=None)
        # "Greeting" intent maps directly without LLM
        agent = sup.select_agent(
            query="hello",
            intent="Greeting",
            forced_agent=None,
        )
        assert agent == "general_health"
