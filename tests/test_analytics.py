"""
Rule Engine Analytics Unit Tests
────────────────────────────────
Verifies that evaluating rules increments request/match counts in MongoDB,
blocked uploads are tracked correctly, and stats are computed accurately.
"""

from __future__ import annotations

import pytest

from analytics import collector
from rules import RuleEngine, file_rules
from rules.models import RuleAction, RuleResult


class TestRuleEngineAnalytics:
    @pytest.fixture(autouse=True)
    def setup_and_teardown(self):
        """Clear metrics before and after each test."""
        collector.clear_metrics()
        yield
        collector.clear_metrics()

    def test_log_evaluation_inserts_to_db(self):
        """Test logging standard query evaluations."""
        # Log a match
        res_match = RuleResult(
            matched=True,
            rule_name="Greeting",
            action=RuleAction.RETURN_RESPONSE,
            response="Hello!",
        )
        collector.log_evaluation("hi", res_match, 1.2)

        # Log a continue (no match)
        res_continue = RuleResult.no_match()
        collector.log_evaluation("what is diabetes", res_continue, 0.8)

        # Get summary
        summary = collector.get_summary()
        assert summary["total_requests"] == 2
        assert summary["matches"]["greeting"] == 1
        assert summary["average_time_ms"] == 1.0  # (1.2 + 0.8) / 2
        assert summary["bypass_rate"] == 50.0      # 1 out of 2 queries bypassed LLM (RETURN_RESPONSE)

    def test_log_file_upload_blocked(self):
        """Test logging blocked file uploads."""
        res_type = RuleResult.block("File Type Validation", "Unsupported format")
        collector.log_file_upload("virus.exe", 1024, res_type)

        res_size = RuleResult.block("File Size Validation", "File too large")
        collector.log_file_upload("movie.pdf", 30 * 1024 * 1024, res_size)

        summary = collector.get_summary()
        # Uploads are not counted as chat requests
        assert summary["total_requests"] == 0
        assert summary["blocked_uploads"]["unsupported_files"] == 1
        assert summary["blocked_uploads"]["oversized_files"] == 1

    def test_disclaimer_and_emergency_queries(self):
        """Test disclaimer append flags and emergency logs."""
        res_disclaimer = RuleResult.continue_with_disclaimer("Medicine Disclaimer")
        collector.log_evaluation("can I take aspirin", res_disclaimer, 0.5)

        res_emergency = RuleResult.respond("Emergency Detection", "Safety Response")
        collector.log_evaluation("chest pain", res_emergency, 2.1)

        summary = collector.get_summary()
        assert summary["total_requests"] == 2
        assert summary["disclaimer_count"] == 1
        assert summary["emergency_queries_count"] == 1
        assert summary["matches"]["disclaimer"] == 1
        assert summary["matches"]["emergency"] == 1

    def test_evaluate_rule_engine_triggers_db_write(self):
        """Test that evaluating query through RuleEngine automatically writes to DB."""
        engine = RuleEngine()
        
        # Trigger greeting match
        engine.evaluate("hello")
        
        # Trigger validation match
        engine.evaluate("")

        # Trigger normal fallthrough
        engine.evaluate("What are the symptoms of hypertension?")

        summary = collector.get_summary()
        # Empty input validation (BLOCK) is not a chat request that goes to LangGraph,
        # but it is evaluated. Let's see total requests
        assert summary["total_requests"] == 3
        assert summary["matches"]["greeting"] == 1
        assert summary["matches"]["validation"] == 1
        assert summary["matches"]["emergency"] == 0
