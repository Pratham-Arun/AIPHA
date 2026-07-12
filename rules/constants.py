"""
Rule Engine Constants
─────────────────────
Single source of truth for every keyword set, threshold, and static
response template used across the Rule Engine modules.

Adding a new keyword is a one-line change here — no rule file needs editing.
"""

from __future__ import annotations

# ── Greeting keywords ─────────────────────────────────────────────────────────

GREETING_KEYWORDS: frozenset[str] = frozenset({
    "hello",
    "hi",
    "hey",
    "greetings",
    "good morning",
    "good afternoon",
    "good evening",
    "good day",
    "howdy",
    "hiya",
    "what's up",
    "whats up",
    "sup",
    "yo",
    "namaste",
    "salaam",
    "hola",
})

# ── Emergency keywords ────────────────────────────────────────────────────────

EMERGENCY_KEYWORDS: frozenset[str] = frozenset({
    "heart attack",
    "stroke",
    "chest pain",
    "severe chest pain",
    "can't breathe",
    "cannot breathe",
    "difficulty breathing",
    "shortness of breath",
    "overdose",
    "drug overdose",
    "suicide",
    "suicidal",
    "want to die",
    "kill myself",
    "unconscious",
    "passed out",
    "fainted",
    "seizure",
    "convulsion",
    "heavy bleeding",
    "uncontrolled bleeding",
    "severe bleeding",
    "choking",
    "anaphylaxis",
    "allergic reaction severe",
    "extreme allergic",
    "loss of consciousness",
    "not breathing",
    "stopped breathing",
    "cardiac arrest",
    "heart stopped",
})

# ── Calculator keywords ───────────────────────────────────────────────────────

CALCULATOR_KEYWORDS: frozenset[str] = frozenset({
    "bmi",
    "calculate bmi",
    "body mass index",
    "bmr",
    "basal metabolic rate",
    "daily calories",
    "calorie needs",
    "water intake",
    "daily water",
    "hydration",
    "ideal weight",
    "ideal body weight",
    "ibw",
    "bsa",
    "body surface area",
})

# ── Nutrition keywords ────────────────────────────────────────────────────────

NUTRITION_KEYWORDS: frozenset[str] = frozenset({
    "foods rich in",
    "food rich in",
    "rich in iron",
    "rich in vitamin",
    "rich in protein",
    "vitamin d",
    "vitamin c",
    "vitamin b",
    "vitamin a",
    "vitamin e",
    "vitamin k",
    "protein diet",
    "high protein",
    "iron deficiency",
    "calcium rich",
    "omega 3",
    "omega-3",
    "healthy weight gain",
    "healthy weight loss",
    "diet for",
    "nutrition for",
    "nutrients",
    "nutrient",
    "dietary",
    "superfoods",
    "healthy eating",
    "healthy food",
    "healthy foods",
    "balanced diet",
    "meal plan",
    "calorie count",
    "calorie intake",
    "what to eat",
    "foods to eat",
    "food sources of",
    "iron rich",
    "zinc rich",
    "magnesium rich",
    "folate",
    "folic acid",
    "antioxidants",
    "fibre",
    "fiber",
    "carbohydrates",
    "healthy fats",
    "saturated fat",
})

# ── Medicine / drug keywords (disclaimer trigger) ─────────────────────────────

MEDICINE_KEYWORDS: frozenset[str] = frozenset({
    "can i take",
    "should i take",
    "medicine",
    "medication",
    "dosage",
    "dose",
    "tablet",
    "capsule",
    "drug",
    "prescription",
    "over the counter",
    "otc",
    "antibiotic",
    "painkiller",
    "analgesic",
    "anti-inflammatory",
    "antidepressant",
    "antacid",
    "ibuprofen",
    "paracetamol",
    "acetaminophen",
    "aspirin",
    "metformin",
    "insulin",
    "side effect",
    "side effects",
    "drug interaction",
    "medication interaction",
    "contraindication",
    "contraindications",
})

# ── File validation ───────────────────────────────────────────────────────────

ALLOWED_EXTENSIONS: frozenset[str] = frozenset({
    ".pdf",
    ".png",
    ".jpg",
    ".jpeg",
})

BLOCKED_EXTENSIONS: frozenset[str] = frozenset({
    ".exe",
    ".zip",
    ".rar",
    ".mp4",
    ".apk",
    ".bat",
    ".sh",
    ".msi",
    ".dmg",
    ".tar",
    ".gz",
    ".7z",
})

#: Maximum allowed upload size in bytes (20 MB)
MAX_FILE_SIZE_BYTES: int = 20 * 1024 * 1024

# ── Static response templates ─────────────────────────────────────────────────

GREETING_RESPONSE: str = (
    "👋 Hello! I'm **AIPHA**, your AI-Powered Health Assistant.\n\n"
    "How can I assist you today? You can ask me about:\n"
    "- 🏥 Medical questions and symptoms\n"
    "- 💊 Drug and medication information\n"
    "- 🥗 Nutrition and diet advice\n"
    "- 🧠 Mental health support\n"
    "- 🧮 Health calculations (BMI, BMR, water intake)\n"
    "- 📄 Analysis of your medical documents\n\n"
    "*Remember: I'm an AI assistant, not a substitute for professional medical care.*"
)

EMERGENCY_RESPONSE: str = (
    "⚠️ **This may indicate a medical emergency.**\n\n"
    "Please take immediate action:\n\n"
    "1. **Call your local emergency services** (e.g., 911 in the US, 999 in the UK, "
    "112 in the EU, 102 in India) **right now**.\n"
    "2. **Go to the nearest Emergency Department** if you are able to move safely.\n"
    "3. **Do not wait** — emergency situations can deteriorate rapidly.\n\n"
    "---\n"
    "*AIPHA is an AI assistant and **cannot** provide emergency medical care. "
    "For life-threatening situations, always contact professional emergency services immediately.*"
)

EMPTY_INPUT_RESPONSE: str = (
    "Please enter a medical question or health-related query so I can assist you."
)

UNSUPPORTED_FILE_RESPONSE: str = (
    "❌ **Unsupported file format.**\n\n"
    "AIPHA currently supports the following formats:\n"
    "- **PDF** — medical reports, research papers, documents\n"
    "- **Images** — PNG, JPG, JPEG\n\n"
    "Please upload your file in one of the supported formats."
)

FILE_TOO_LARGE_RESPONSE: str = (
    "❌ **File exceeds the maximum allowed upload size (20 MB).**\n\n"
    "Please compress your file or split it into smaller parts before uploading."
)

MEDICAL_DISCLAIMER: str = (
    "\n\n---\n"
    "⚕️ *This information is for **educational purposes only** and should not replace "
    "advice from a qualified healthcare professional. Always consult your doctor or "
    "pharmacist before taking, changing, or stopping any medication.*"
)
