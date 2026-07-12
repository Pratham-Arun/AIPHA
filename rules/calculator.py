"""
Calculator Routing Rule
────────────────────────
Detects medical calculation requests and routes them directly to the
MedicalCalculatorTool, bypassing the LLM entirely.

Two-tier detection
──────────────────
1. **Keyword match** — query contains a calculator keyword (e.g. "bmi", "bmr").
2. **Parameter extraction** — relevant numeric values are present in the query.

If both conditions are met, the rule executes the tool and returns
``EXECUTE_TOOL`` with the formatted result in ``metadata``.

If only the keyword matches but parameters are missing, the rule returns
``CONTINUE`` so LangGraph can ask the user for the missing values.

This avoids returning an empty calculation result just because the user
typed "calculate my BMI" without providing height/weight.
"""

from __future__ import annotations

import re
from typing import Optional, Tuple, Dict, Any

from .models import RuleAction, RuleResult
from .constants import CALCULATOR_KEYWORDS

# ── Regex patterns (same as graph/nodes.py for consistency) ──────────────────

_HEIGHT_RE = re.compile(r"(\d+\.?\d*)\s*(cm|centimeter|metre|meter|m\b)", re.I)
_WEIGHT_RE = re.compile(r"(\d+\.?\d*)\s*(kg|kilogram|lb|pound)", re.I)
_AGE_RE    = re.compile(r"(\d+)\s*(year|yr|age)", re.I)
_GENDER_RE = re.compile(r"\b(male|female|man|woman|boy|girl|m|f)\b", re.I)


def _extract_height(text: str) -> Optional[float]:
    m = _HEIGHT_RE.search(text)
    if not m:
        return None
    val  = float(m.group(1))
    unit = m.group(2).lower()
    # Convert metres to cm if needed
    if unit in ("m", "metre", "meter"):
        val *= 100
    return val


def _extract_weight(text: str) -> Optional[float]:
    m = _WEIGHT_RE.search(text)
    if not m:
        return None
    val  = float(m.group(1))
    unit = m.group(2).lower()
    if unit in ("lb", "pound"):
        val *= 0.453592
    return val


def _detect_calc_type(query_lower: str) -> Optional[str]:
    """Return the calculation type or None if no keyword matched."""
    if any(t in query_lower for t in ("bmi", "body mass index")):
        return "bmi"
    if any(t in query_lower for t in ("bmr", "basal metabolic", "daily calorie", "calorie needs")):
        return "bmr"
    if any(t in query_lower for t in ("water intake", "daily water", "hydration")):
        return "water_intake"
    if any(t in query_lower for t in ("ideal weight", "ideal body weight", "ibw")):
        return "ideal_weight"
    if any(t in query_lower for t in ("bsa", "body surface area")):
        return "bsa"
    # Height + weight combo implies BMI even without explicit keyword
    if _HEIGHT_RE.search(query_lower) and _WEIGHT_RE.search(query_lower):
        return "bmi"
    return None


def _has_calculator_keyword(query_lower: str) -> bool:
    return any(kw in query_lower for kw in CALCULATOR_KEYWORDS)


def _run_calculation(
    calc_type: str,
    query: str,
) -> Optional[Tuple[str, str, Dict[str, Any]]]:
    """
    Attempt to execute the calculation.

    Returns (tool_name, formatted_output, result_dict) on success, or None
    if the required parameters are not present in the query.
    """
    # Import here to avoid circular dependencies and keep startup light
    try:
        from tools.calculator_tool import MedicalCalculatorTool
    except ImportError:
        return None

    calculator = MedicalCalculatorTool()
    height = _extract_height(query)
    weight = _extract_weight(query)
    age_m  = _AGE_RE.search(query)
    gen_m  = _GENDER_RE.search(query)
    age    = int(age_m.group(1)) if age_m else None
    gender = gen_m.group(1)     if gen_m else None

    try:
        if calc_type == "bmi" and height and weight:
            r = calculator.bmi(height_cm=height, weight_kg=weight)
            return f"calculator_tool:{calc_type}", str(r), r.to_dict()

        elif calc_type == "bmr" and height and weight and age and gender:
            r = calculator.bmr(age=age, height_cm=height, weight_kg=weight, gender=gender)
            return f"calculator_tool:{calc_type}", str(r), r.to_dict()

        elif calc_type == "water_intake" and weight:
            r = calculator.water_intake(weight_kg=weight)
            return f"calculator_tool:{calc_type}", str(r), r.to_dict()

        elif calc_type == "ideal_weight" and height and gender:
            r = calculator.ideal_body_weight(height_cm=height, gender=gender)
            return f"calculator_tool:{calc_type}", str(r), r.to_dict()

        elif calc_type == "bsa" and height and weight:
            r = calculator.bsa(height_cm=height, weight_kg=weight)
            return f"calculator_tool:{calc_type}", str(r), r.to_dict()

    except (ValueError, AttributeError):
        pass

    return None  # Parameters present but calculation failed


def evaluate(query: str) -> RuleResult:
    """
    Route medical calculator requests.

    Behaviour:
    - Keyword matched + params present  → EXECUTE_TOOL (skip LangGraph)
    - Keyword matched + params missing  → CONTINUE (let LangGraph ask for values)
    - No keyword match                  → no-match (continue chain)

    Args:
        query: User query string.

    Returns:
        Appropriate RuleResult.
    """
    query_lower = query.lower()

    if not _has_calculator_keyword(query_lower):
        return RuleResult.no_match()

    calc_type = _detect_calc_type(query_lower)
    if not calc_type:
        # Keyword present but ambiguous (shouldn't normally happen)
        return RuleResult.no_match()

    outcome = _run_calculation(calc_type, query)
    if outcome:
        tool_name, output_str, result_dict = outcome
        return RuleResult.execute_tool(
            rule_name="Calculator Routing",
            tool=tool_name,
            response=output_str,
            metadata={"calc_type": calc_type, "result": result_dict},
        )

    # Keyword matched but not enough parameters — continue to LangGraph
    # so the AI can prompt the user for the missing values
    return RuleResult(
        matched=True,
        rule_name="Calculator Routing (params missing)",
        action=RuleAction.CONTINUE,
    )
