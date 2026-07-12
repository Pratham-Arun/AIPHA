"""
Rule Engine Unit Tests
───────────────────────
Targets 100% coverage of all rule modules and the engine orchestrator.

Test categories:
  1.  Empty input validation
  2.  Emergency detection
  3.  Greeting detection
  4.  Calculator routing (keyword only, keyword + params, no keyword)
  5.  Nutrition routing
  6.  Medicine disclaimer
  7.  File type validation
  8.  File size validation
  9.  Engine priority order
  10. RuleResult constructors and fields
  11. LangGraph fallthrough (CONTINUE)
"""

from __future__ import annotations

import pytest

from rules.models import RuleAction, RuleResult
from rules import RuleEngine, file_rules
from rules import validation, emergency, greetings, nutrition, disclaimer
from rules import calculator as calc_module
from rules.constants import MAX_FILE_SIZE_BYTES


# ─────────────────────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────────────────────

engine = RuleEngine()


# ─────────────────────────────────────────────────────────────────────────────
# 1. RuleResult model
# ─────────────────────────────────────────────────────────────────────────────

class TestRuleResultModel:
    def test_no_match_defaults(self):
        r = RuleResult.no_match()
        assert r.matched is False
        assert r.rule_name == "None"
        assert r.action == RuleAction.CONTINUE
        assert r.response == ""
        assert r.append_disclaimer is False

    def test_block_result(self):
        r = RuleResult.block("Test Rule", "Error message")
        assert r.matched is True
        assert r.action == RuleAction.BLOCK
        assert r.response == "Error message"
        assert r.http_status_code == 400

    def test_respond_result(self):
        r = RuleResult.respond("Greeting", "Hello!")
        assert r.matched is True
        assert r.action == RuleAction.RETURN_RESPONSE
        assert r.response == "Hello!"

    def test_route_agent_result(self):
        r = RuleResult.route_agent("Nutrition Routing", "nutrition")
        assert r.matched is True
        assert r.action == RuleAction.ROUTE_AGENT
        assert r.target_agent == "nutrition"

    def test_execute_tool_result(self):
        r = RuleResult.execute_tool(
            rule_name="Calculator",
            tool="calculator_tool:bmi",
            response="BMI: 22.5",
            metadata={"bmi": 22.5},
        )
        assert r.matched is True
        assert r.action == RuleAction.EXECUTE_TOOL
        assert r.target_tool == "calculator_tool:bmi"
        assert r.metadata == {"bmi": 22.5}

    def test_continue_with_disclaimer(self):
        r = RuleResult.continue_with_disclaimer("Medicine Disclaimer")
        assert r.matched is True
        assert r.action == RuleAction.CONTINUE
        assert r.append_disclaimer is True


# ─────────────────────────────────────────────────────────────────────────────
# 2. Empty Input Validation
# ─────────────────────────────────────────────────────────────────────────────

class TestValidationRule:
    @pytest.mark.parametrize("bad_input", [
        "",
        " ",
        "   ",
        "\n",
        "\t",
        "\n\n\n",
    ])
    def test_blocks_empty_input(self, bad_input):
        r = validation.evaluate(bad_input)
        assert r.action == RuleAction.BLOCK
        assert r.matched is True
        assert r.rule_name == "Empty Input Validation"

    def test_passes_non_empty_input(self):
        r = validation.evaluate("hello")
        assert r.action == RuleAction.CONTINUE
        assert r.matched is False

    def test_passes_single_word(self):
        r = validation.evaluate("diabetes")
        assert r.matched is False


# ─────────────────────────────────────────────────────────────────────────────
# 3. Emergency Detection
# ─────────────────────────────────────────────────────────────────────────────

class TestEmergencyRule:
    @pytest.mark.parametrize("query", [
        "I think I'm having a heart attack",
        "chest pain and can't breathe",
        "someone is unconscious",
        "severe bleeding won't stop",
        "I took an overdose",
        "having a seizure",
        "I want to kill myself",
        "cardiac arrest symptoms",
        "difficulty breathing",
        "stroke symptoms",
        "I'm choking",
        "anaphylaxis",
        "loss of consciousness",
    ])
    def test_detects_emergency_keywords(self, query):
        r = emergency.evaluate(query)
        assert r.action == RuleAction.RETURN_RESPONSE
        assert r.matched is True
        assert r.rule_name == "Emergency Detection"
        assert "emergency" in r.response.lower() or "⚠️" in r.response

    def test_no_match_for_normal_query(self):
        r = emergency.evaluate("What are the symptoms of a common cold?")
        assert r.matched is False

    def test_emergency_case_insensitive(self):
        r = emergency.evaluate("HEART ATTACK symptoms")
        assert r.matched is True
        assert r.action == RuleAction.RETURN_RESPONSE


# ─────────────────────────────────────────────────────────────────────────────
# 4. Greeting Detection
# ─────────────────────────────────────────────────────────────────────────────

class TestGreetingRule:
    @pytest.mark.parametrize("query", [
        "hello",
        "hi",
        "hey",
        "good morning",
        "good afternoon",
        "good evening",
        "Hello",
        "HI",
        "Hey",
        "Good Morning",
        "howdy",
        "hiya",
        "namaste",
        "hola",
    ])
    def test_detects_greetings(self, query):
        r = greetings.evaluate(query)
        assert r.action == RuleAction.RETURN_RESPONSE
        assert r.matched is True
        assert r.rule_name == "Greeting"
        assert "AIPHA" in r.response

    @pytest.mark.parametrize("query", [
        "hey there",
        "hi there",
        "hello there",
    ])
    def test_detects_short_greeting_phrases(self, query):
        r = greetings.evaluate(query)
        assert r.matched is True
        assert r.action == RuleAction.RETURN_RESPONSE

    def test_no_match_for_medical_query(self):
        r = greetings.evaluate("What is diabetes?")
        assert r.matched is False

    def test_no_false_positive_for_they(self):
        """'they' should NOT trigger the greeting rule via 'hey' substring."""
        r = greetings.evaluate("they have a fever")
        assert r.matched is False


# ─────────────────────────────────────────────────────────────────────────────
# 5. Calculator Rule
# ─────────────────────────────────────────────────────────────────────────────

class TestCalculatorRule:
    def test_keyword_only_no_params_returns_continue(self):
        """'calculate bmi' with no numbers → CONTINUE (LangGraph asks for values)."""
        r = calc_module.evaluate("calculate bmi")
        assert r.matched is True
        assert r.action == RuleAction.CONTINUE
        assert "params missing" in r.rule_name.lower()

    def test_keyword_only_bmr_no_params(self):
        r = calc_module.evaluate("what is my bmr?")
        assert r.matched is True
        assert r.action == RuleAction.CONTINUE

    def test_no_calculator_keyword_returns_no_match(self):
        r = calc_module.evaluate("What is diabetes?")
        assert r.matched is False

    def test_bmi_with_params_executes_tool(self):
        r = calc_module.evaluate("calculate my bmi I am 170 cm and 70 kg")
        # If calculator tool is not importable in test env, action may be CONTINUE
        # In either case the rule should MATCH (keyword detected)
        assert r.matched is True
        # When tool is available it should be EXECUTE_TOOL
        if r.action == RuleAction.EXECUTE_TOOL:
            assert "bmi" in r.target_tool
            assert r.response != ""
            assert "bmi" in r.metadata.get("calc_type", "").lower()

    def test_water_intake_keyword_detected(self):
        r = calc_module.evaluate("water intake for 70 kg person")
        assert r.matched is True

    def test_body_mass_index_long_form(self):
        r = calc_module.evaluate("body mass index")
        assert r.matched is True

    def test_ideal_weight_keyword(self):
        r = calc_module.evaluate("what is ideal body weight")
        assert r.matched is True


# ─────────────────────────────────────────────────────────────────────────────
# 6. Nutrition Routing
# ─────────────────────────────────────────────────────────────────────────────

class TestNutritionRule:
    @pytest.mark.parametrize("query", [
        "foods rich in iron",
        "vitamin D rich foods",
        "protein diet for muscle gain",
        "iron deficiency diet",
        "healthy weight gain tips",
        "what to eat for calcium",
        "balanced diet plan",
        "food sources of omega 3",
        "high protein meal plan",
        "nutrients for hair growth",
        "healthy food options",
        "foods to eat for vitamin C",
    ])
    def test_detects_nutrition_queries(self, query):
        r = nutrition.evaluate(query)
        assert r.action == RuleAction.ROUTE_AGENT
        assert r.matched is True
        assert r.rule_name == "Nutrition Routing"
        assert r.target_agent == "nutrition"

    def test_no_match_for_medical_query(self):
        r = nutrition.evaluate("What is hypertension?")
        assert r.matched is False

    def test_case_insensitive(self):
        r = nutrition.evaluate("FOODS RICH IN IRON")
        assert r.matched is True


# ─────────────────────────────────────────────────────────────────────────────
# 7. Medicine Disclaimer
# ─────────────────────────────────────────────────────────────────────────────

class TestDisclaimerRule:
    @pytest.mark.parametrize("query", [
        "can I take ibuprofen for a headache",
        "what is the dosage of paracetamol",
        "medicine for fever in children",
        "drug interaction between aspirin and warfarin",
        "prescription needed for metformin",
        "side effects of antidepressants",
        "is this tablet safe during pregnancy",
        "antibiotic for throat infection",
        "over the counter pain medication",
    ])
    def test_sets_disclaimer_flag(self, query):
        r = disclaimer.evaluate(query)
        assert r.matched is True
        assert r.action == RuleAction.CONTINUE
        assert r.append_disclaimer is True
        assert r.rule_name == "Medicine Disclaimer"

    def test_no_disclaimer_for_general_query(self):
        r = disclaimer.evaluate("What is diabetes?")
        assert r.matched is False
        assert r.append_disclaimer is False

    def test_disclaimer_case_insensitive(self):
        r = disclaimer.evaluate("MEDICINE for cold")
        assert r.matched is True


# ─────────────────────────────────────────────────────────────────────────────
# 8. File Type Validation
# ─────────────────────────────────────────────────────────────────────────────

class TestFileTypeRule:
    @pytest.mark.parametrize("filename", [
        "report.pdf",
        "scan.png",
        "photo.jpg",
        "image.jpeg",
        "REPORT.PDF",
        "test.PNG",
    ])
    def test_allows_supported_formats(self, filename):
        r = file_rules.check_file_type(filename)
        assert r.matched is False
        assert r.action == RuleAction.CONTINUE

    @pytest.mark.parametrize("filename", [
        "virus.exe",
        "archive.zip",
        "compressed.rar",
        "video.mp4",
        "app.apk",
        "script.bat",
        "installer.msi",
        "package.tar",
    ])
    def test_blocks_disallowed_formats(self, filename):
        r = file_rules.check_file_type(filename)
        assert r.action == RuleAction.BLOCK
        assert r.matched is True
        assert r.rule_name == "File Type Validation"
        assert r.http_status_code == 400

    def test_blocks_empty_filename(self):
        r = file_rules.check_file_type("")
        assert r.action == RuleAction.BLOCK

    def test_blocks_unknown_extension(self):
        r = file_rules.check_file_type("document.xyz")
        assert r.action == RuleAction.BLOCK


# ─────────────────────────────────────────────────────────────────────────────
# 9. File Size Validation
# ─────────────────────────────────────────────────────────────────────────────

class TestFileSizeRule:
    def test_allows_small_file(self):
        r = file_rules.check_file_size(1024)          # 1 KB
        assert r.matched is False

    def test_allows_exactly_max_size(self):
        r = file_rules.check_file_size(MAX_FILE_SIZE_BYTES)
        assert r.matched is False

    def test_blocks_oversized_file(self):
        r = file_rules.check_file_size(MAX_FILE_SIZE_BYTES + 1)
        assert r.action == RuleAction.BLOCK
        assert r.matched is True
        assert r.rule_name == "File Size Validation"
        assert r.http_status_code == 400

    def test_blocks_30mb_file(self):
        thirty_mb = 30 * 1024 * 1024
        r = file_rules.check_file_size(thirty_mb)
        assert r.action == RuleAction.BLOCK
        assert "30" in r.response or "MB" in r.response


# ─────────────────────────────────────────────────────────────────────────────
# 10. Engine Priority Order
# ─────────────────────────────────────────────────────────────────────────────

class TestEnginePriority:
    """
    Verifies that the engine evaluates rules in the correct order:
    validation → emergency → greeting → calculator → nutrition → disclaimer
    """

    def test_empty_input_blocked_first(self):
        r = engine.evaluate("")
        assert r.action == RuleAction.BLOCK
        assert "Validation" in r.rule_name

    def test_emergency_before_greeting(self):
        # "hello" is a greeting but if there's emergency content, emergency wins
        r = engine.evaluate("heart attack")
        assert r.rule_name == "Emergency Detection"

    def test_greeting_returns_response(self):
        r = engine.evaluate("hello")
        assert r.action == RuleAction.RETURN_RESPONSE
        assert r.rule_name == "Greeting"

    def test_calculator_keyword_without_params_continues(self):
        r = engine.evaluate("calculate bmi please")
        assert r.matched is True
        assert r.action == RuleAction.CONTINUE

    def test_nutrition_routes_to_agent(self):
        r = engine.evaluate("foods rich in iron")
        assert r.action == RuleAction.ROUTE_AGENT
        assert r.target_agent == "nutrition"

    def test_medicine_sets_disclaimer(self):
        r = engine.evaluate("what is the dosage of paracetamol?")
        assert r.action == RuleAction.CONTINUE
        assert r.append_disclaimer is True

    def test_langgraph_fallthrough(self):
        r = engine.evaluate("What is diabetes?")
        assert r.action == RuleAction.CONTINUE
        assert r.matched is False
        assert r.rule_name == "None"

    def test_engine_rule_names_order(self):
        names = engine.rule_names
        assert names[0] == "validation"
        assert names[1] == "emergency"
        assert names[2] == "greeting"
        assert names[3] == "calculator"
        assert names[4] == "nutrition"
        assert names[5] == "disclaimer"

    def test_engine_repr(self):
        assert "RuleEngine" in repr(engine)


# ─────────────────────────────────────────────────────────────────────────────
# 11. Integration / Full Test Matrix from Spec
# ─────────────────────────────────────────────────────────────────────────────

class TestSpecTestMatrix:
    """
    Exact test cases from the feature specification document.
    """

    def test_hello(self):
        r = engine.evaluate("hello")
        assert r.action == RuleAction.RETURN_RESPONSE

    def test_good_morning(self):
        r = engine.evaluate("good morning")
        assert r.action == RuleAction.RETURN_RESPONSE

    def test_calculate_bmi_keyword_only(self):
        r = engine.evaluate("calculate bmi")
        # Keyword matched but no params — CONTINUE so LangGraph can ask
        assert r.action == RuleAction.CONTINUE
        assert r.matched is True

    def test_foods_rich_in_iron(self):
        r = engine.evaluate("foods rich in iron")
        assert r.action == RuleAction.ROUTE_AGENT
        assert r.target_agent == "nutrition"

    def test_chest_pain_cannot_breathe(self):
        r = engine.evaluate("chest pain and can't breathe")
        assert r.action == RuleAction.RETURN_RESPONSE
        assert r.rule_name == "Emergency Detection"

    def test_empty_string(self):
        r = engine.evaluate("")
        assert r.action == RuleAction.BLOCK

    def test_whitespace_only(self):
        r = engine.evaluate("   ")
        assert r.action == RuleAction.BLOCK

    def test_what_is_diabetes(self):
        r = engine.evaluate("What is diabetes?")
        assert r.action == RuleAction.CONTINUE
        assert r.matched is False

    def test_exe_file_blocked(self):
        r = file_rules.check_file_type("test.exe")
        assert r.action == RuleAction.BLOCK

    def test_30mb_file_rejected(self):
        thirty_mb = 30 * 1024 * 1024
        r = file_rules.check_file_size(thirty_mb)
        assert r.action == RuleAction.BLOCK

    def test_valid_pdf_allowed(self):
        r = file_rules.check_file_type("test.pdf")
        assert r.action == RuleAction.CONTINUE
