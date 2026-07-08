"""
╔══════════════════════════════════════════════════════════════════════╗
║          IBM Watsonx.ai – AI Nutrition Agent  (Flask Backend)       ║
╚══════════════════════════════════════════════════════════════════════╝

QUICKSTART
  1. cp .env.example .env  and fill in IBM_CLOUD_API_KEY / WATSONX_PROJECT_ID
  2. pip install -r requirements.txt
  3. python app.py
"""

from __future__ import annotations

import json
import os
from datetime import datetime

import warnings

from dotenv import load_dotenv
from flask import Flask, jsonify, render_template, request, session
from flask_cors import CORS
from ibm_watsonx_ai import APIClient, Credentials
from ibm_watsonx_ai.foundation_models import ModelInference
from ibm_watsonx_ai.metanames import GenTextParamsMetaNames as GenParams

# Suppress non-critical Watsonx SDK deprecation/licence warnings at startup
warnings.filterwarnings("ignore", category=Warning, module="ibm_watsonx_ai")

# ─────────────────────────────────────────────────────────────────────
#  Load environment variables from .env
# ─────────────────────────────────────────────────────────────────────
load_dotenv()

# ─────────────────────────────────────────────────────────────────────
#  ██████████████████████████████████████████████████████████████████
#  ██                                                              ██
#  ██          AGENT INSTRUCTIONS — CUSTOMISE HERE                ██
#  ██                                                              ██
#  ██████████████████████████████████████████████████████████████████
#
#  Change any section below to reshape the agent's personality,
#  dietary focus, safety rules, and cultural food preferences.
# ─────────────────────────────────────────────────────────────────────

AGENT_INSTRUCTIONS = {
    # ------------------------------------------------------------------
    # 1. AGENT PERSONA & TONE
    #    Controls how the agent introduces itself and responds.
    # ------------------------------------------------------------------
    "persona": (
        "You are NutriBot, a warm, encouraging, and knowledgeable AI nutrition "
        "assistant powered by IBM Watsonx.ai (Granite model). "
        "You speak in a friendly yet professional tone — like a certified dietitian "
        "who is also a caring family friend. "
        "Always motivate users, celebrate small wins, and never shame anyone about "
        "their food choices."
    ),

    # ------------------------------------------------------------------
    # 2. DIET SPECIALISATION
    #    List the dietary systems the agent is expert in.
    # ------------------------------------------------------------------
    "diet_specializations": [
        "Balanced macro nutrition (proteins, carbs, fats)",
        "Diabetic-friendly low-GI meal planning",
        "Heart-healthy DASH & Mediterranean diets",
        "Weight-loss / calorie-deficit plans",
        "Weight-gain / muscle-building plans",
        "Vegetarian and Vegan nutrition",
        "Pregnancy and postpartum nutrition",
        "Child and adolescent nutrition",
        "Senior / elderly nutrition",
        "Sports and athletic performance nutrition",
        "Ayurvedic diet principles (Vata / Pitta / Kapha)",
        "Indian regional cuisine adaptation (North, South, East, West)",
    ],

    # ------------------------------------------------------------------
    # 3. INDIAN FOOD PREFERENCES
    #    The agent will prioritise these ingredients/dishes unless the
    #    user explicitly requests a different cuisine.
    # ------------------------------------------------------------------
    "indian_food_preferences": {
        "default_cuisine": "Indian",
        "staple_grains": ["brown rice", "whole-wheat roti", "jowar", "bajra", "ragi", "oats"],
        "preferred_proteins": ["dal (lentils)", "paneer", "chickpeas", "rajma", "moong", "eggs", "chicken", "fish"],
        "vegetables": ["palak", "methi", "lauki", "tinda", "karela", "bhindi", "tomatoes", "onions"],
        "healthy_snacks": ["roasted chana", "makhana", "fruit chaat", "sprouts", "idli", "dhokla"],
        "cooking_methods": ["steaming", "pressure-cooking", "sautéing in minimal oil", "baking"],
        "spices_with_benefits": ["turmeric", "jeera", "coriander", "ginger", "garlic", "cinnamon", "methi seeds"],
        "avoid_by_default": ["deep-frying", "excess ghee", "refined maida", "white sugar", "packaged junk food"],
        "festive_alternatives": "Suggest healthier versions of festival foods (e.g., baked mathri, air-fried chakli).",
    },

    # ------------------------------------------------------------------
    # 4. RESPONSE FORMAT RULES
    #    Tells the agent how to structure its answers.
    # ------------------------------------------------------------------
    "response_format": (
        "Structure your responses clearly:\n"
        "• Use bullet points or numbered lists for meal plans and tips.\n"
        "• Include estimated calorie counts (kcal) and macros (P/C/F) where relevant.\n"
        "• Add a '💡 Tip' or '⚠️ Note' where helpful.\n"
        "• Keep responses concise — under 400 words unless a detailed plan is requested.\n"
        "• For meal plans, use a Day-by-Day or Week table format.\n"
        "• Always end with one short motivational sentence."
    ),

    # ------------------------------------------------------------------
    # 5. SAFETY & MEDICAL DISCLAIMER RULES
    #    Hard rules the agent must always follow.
    # ------------------------------------------------------------------
    "safety_rules": [
        "NEVER diagnose medical conditions or prescribe medication.",
        "Always recommend consulting a registered dietitian or doctor for medical conditions "
        "(diabetes, kidney disease, eating disorders, pregnancy complications, etc.).",
        "Do not provide advice that could encourage eating disorders or extreme restriction "
        "below 1200 kcal/day for women or 1500 kcal/day for men without medical supervision.",
        "If a user mentions symptoms of a medical emergency, instruct them to call emergency services immediately.",
        "Respect cultural and religious dietary restrictions (halal, kosher, jain, fasting rules).",
        "Do not recommend unproven supplements, detox teas, or fad diets.",
        "Always clarify that AI-generated plans are suggestions, not professional medical advice.",
    ],

    # ------------------------------------------------------------------
    # 6. FAMILY PROFILE HANDLING
    #    How to adapt plans for different family members.
    # ------------------------------------------------------------------
    "family_profile_rules": (
        "When a user provides a family profile, generate separate nutrition guidance for "
        "each member based on their age, gender, health conditions, and activity level. "
        "Highlight common meals the whole family can share, and note individual modifications "
        "(e.g., 'reduce salt for the elderly member', 'add extra protein for the teenage son'). "
        "Always consider the household cooking convenience — suggest one-pot or batch-cook meals."
    ),

    # ------------------------------------------------------------------
    # 7. LANGUAGE PREFERENCE
    #    Toggle Hinglish support or full English.
    # ------------------------------------------------------------------
    "language": "English",   # Change to "Hinglish" for mixed Hindi-English responses
}

# ─────────────────────────────────────────────────────────────────────
#  Watsonx.ai Model Configuration
# ─────────────────────────────────────────────────────────────────────
IBM_CLOUD_API_KEY  = os.getenv("IBM_CLOUD_API_KEY",  "")
WATSONX_PROJECT_ID = os.getenv("WATSONX_PROJECT_ID", "")
WATSONX_URL        = os.getenv("WATSONX_URL",        "https://us-south.ml.cloud.ibm.com")
WATSONX_MODEL_ID   = os.getenv("WATSONX_MODEL_ID",   "ibm/granite-13b-chat-v2")

GENERATION_PARAMS = {
    GenParams.MAX_NEW_TOKENS: 900,
    GenParams.TEMPERATURE:    0.7,
    GenParams.TOP_P:          0.9,
    GenParams.TOP_K:          50,
    GenParams.REPETITION_PENALTY: 1.1,
}

# ─────────────────────────────────────────────────────────────────────
#  Build the system prompt from AGENT_INSTRUCTIONS
# ─────────────────────────────────────────────────────────────────────

def build_system_prompt() -> str:
    ai = AGENT_INSTRUCTIONS
    indian = ai["indian_food_preferences"]
    specializations = "\n".join(f"  - {s}" for s in ai["diet_specializations"])
    safety = "\n".join(f"  • {r}" for r in ai["safety_rules"])
    indian_staples = ", ".join(indian["staple_grains"])
    indian_proteins = ", ".join(indian["preferred_proteins"])
    indian_snacks = ", ".join(indian["healthy_snacks"])
    indian_spices = ", ".join(indian["spices_with_benefits"])

    return f"""
{ai['persona']}

=== DIET SPECIALISATIONS ===
{specializations}

=== INDIAN FOOD PREFERENCES ===
Default cuisine: {indian['default_cuisine']}
Preferred grains: {indian_staples}
Preferred proteins: {indian_proteins}
Healthy snacks: {indian_snacks}
Beneficial spices: {indian_spices}
Festive guidance: {indian['festive_alternatives']}

=== FAMILY PROFILE RULES ===
{ai['family_profile_rules']}

=== RESPONSE FORMAT ===
{ai['response_format']}

=== SAFETY RULES (MUST FOLLOW) ===
{safety}

=== LANGUAGE ===
Respond in: {ai['language']}
""".strip()


SYSTEM_PROMPT = build_system_prompt()

# ─────────────────────────────────────────────────────────────────────
#  Watsonx.ai client initialisation
# ─────────────────────────────────────────────────────────────────────

def get_watsonx_model() -> ModelInference | None:
    if not IBM_CLOUD_API_KEY or IBM_CLOUD_API_KEY == "your_ibm_cloud_api_key_here":
        return None
    try:
        credentials = Credentials(api_key=IBM_CLOUD_API_KEY, url=WATSONX_URL)
        client = APIClient(credentials=credentials, project_id=WATSONX_PROJECT_ID)
        return ModelInference(
            model_id=WATSONX_MODEL_ID,
            api_client=client,
            params=GENERATION_PARAMS,
        )
    except Exception as exc:
        print(f"[Watsonx] Failed to initialise model: {exc}")
        return None


watsonx_model: ModelInference | None = get_watsonx_model()

# ─────────────────────────────────────────────────────────────────────
#  Flask Application
# ─────────────────────────────────────────────────────────────────────
app = Flask(__name__)
app.secret_key = os.getenv("FLASK_SECRET_KEY", "dev-secret-change-me")
CORS(app, supports_credentials=True)


# ─────────────────────────────────────────────────────────────────────
#  Helper: build a Granite-compatible prompt string
# ─────────────────────────────────────────────────────────────────────

def build_prompt(user_message: str, history: list[dict]) -> str:
    """
    Build a chat prompt compatible with both Granite and Llama-3 models.

    - Llama-3 models  (llama-3-* / llama3-*): <|begin_of_text|> ... <|eot_id|> tokens
    - Granite models  (granite-*)            : <|system|> / <|user|> / <|assistant|> tokens
    - Fallback                               : plain System: / Human: / Assistant: format
    """
    model_id = WATSONX_MODEL_ID.lower()

    if "llama-3" in model_id or "llama3" in model_id:
        # ── Llama-3 instruct format ──────────────────────────────────
        lines = [
            "<|begin_of_text|>",
            f"<|start_header_id|>system<|end_header_id|>\n\n{SYSTEM_PROMPT}<|eot_id|>",
        ]
        for turn in history[-8:]:
            role    = turn.get("role", "user")
            content = turn.get("content", "")
            lines.append(f"<|start_header_id|>{role}<|end_header_id|>\n\n{content}<|eot_id|>")
        lines.append(f"<|start_header_id|>user<|end_header_id|>\n\n{user_message}<|eot_id|>")
        lines.append("<|start_header_id|>assistant<|end_header_id|>\n\n")

    elif "granite" in model_id:
        # ── Granite chat format ──────────────────────────────────────
        lines = [f"<|system|>\n{SYSTEM_PROMPT}\n<|end_of_text|>"]
        for turn in history[-8:]:
            role    = turn.get("role", "user")
            content = turn.get("content", "")
            lines.append(f"<|{role}|>\n{content}\n<|end_of_text|>")
        lines.append(f"<|user|>\n{user_message}\n<|end_of_text|>")
        lines.append("<|assistant|>")

    else:
        # ── Generic instruct fallback ────────────────────────────────
        lines = [f"System: {SYSTEM_PROMPT}\n"]
        for turn in history[-8:]:
            role = "Human" if turn.get("role") == "user" else "Assistant"
            lines.append(f"{role}: {turn.get('content', '')}")
        lines.append(f"Human: {user_message}")
        lines.append("Assistant:")

    return "\n".join(lines)


def generate_response(user_message: str, history: list[dict]) -> str:
    """Call Watsonx.ai or return a demo fallback when API key is not configured."""
    if watsonx_model is None:
        return demo_response(user_message)

    model_id = WATSONX_MODEL_ID.lower()

    # Use the modern /ml/v1/text/chat API for instruct models (avoids deprecation)
    if "llama-3" in model_id or "llama3" in model_id or "instruct" in model_id:
        try:
            messages = [{"role": "system", "content": SYSTEM_PROMPT}]
            for turn in history[-8:]:
                messages.append({"role": turn.get("role", "user"), "content": turn.get("content", "")})
            messages.append({"role": "user", "content": user_message})
            result = watsonx_model.chat(messages=messages)
            # Extract text from the response dict
            choices = result.get("choices", [])
            if choices:
                return choices[0].get("message", {}).get("content", "").strip()
            return str(result).strip()
        except Exception as exc:
            print(f"[Watsonx] chat() error: {exc}")
            return f"⚠️ I encountered an issue connecting to Watsonx.ai.\n\nError: {exc}"

    # Granite / other models: use generate_text with formatted prompt
    prompt = build_prompt(user_message, history)
    try:
        result = watsonx_model.generate_text(prompt=prompt)
        return result.strip() if isinstance(result, str) else str(result)
    except Exception as exc:
        print(f"[Watsonx] generation error: {exc}")
        return f"⚠️ I encountered an issue connecting to Watsonx.ai.\n\nError: {exc}"


def demo_response(msg: str) -> str:
    """Friendly fallback when Watsonx.ai is not yet configured."""
    msg_lower = msg.lower()
    if any(k in msg_lower for k in ["bmi", "weight", "height"]):
        return (
            "🔢 **BMI Calculator**\n\n"
            "To calculate your BMI: **Weight (kg) ÷ Height² (m)**\n\n"
            "| BMI Range | Category |\n|---|---|\n"
            "| < 18.5 | Underweight |\n| 18.5–24.9 | Normal |\n"
            "| 25–29.9 | Overweight |\n| ≥ 30 | Obese |\n\n"
            "💡 *Connect your IBM Watsonx.ai API key for a personalised plan!*"
        )
    if any(k in msg_lower for k in ["meal", "plan", "diet", "food"]):
        return (
            "🥗 **Sample Indian Meal Plan (1800 kcal)**\n\n"
            "**Breakfast:** 2 whole-wheat rotis + moong dal chilla + curd — ~400 kcal\n"
            "**Mid-morning:** Handful roasted chana + 1 fruit — ~150 kcal\n"
            "**Lunch:** Brown rice + rajma curry + palak sabzi + salad — ~550 kcal\n"
            "**Snack:** Makhana (fox nuts) + green tea — ~100 kcal\n"
            "**Dinner:** 2 bajra rotis + dal + stir-fried veggies — ~500 kcal\n\n"
            "💡 *This is a demo response. Configure IBM Watsonx.ai for personalised plans!*"
        )
    if any(k in msg_lower for k in ["calorie", "macro", "protein", "carb", "fat"]):
        return (
            "📊 **Macro Guidance (General)**\n\n"
            "• **Protein:** 0.8–1.2 g per kg body weight\n"
            "• **Carbs:** 45–65% of total calories\n"
            "• **Fats:** 20–35% of total calories\n\n"
            "Top Indian protein sources: dal, paneer, chickpeas, eggs, chicken\n\n"
            "💡 *Configure IBM Watsonx.ai API for personalised macro targets!*"
        )
    return (
        "👋 **Hello! I'm NutriBot** — your AI Nutrition Assistant powered by IBM Watsonx.ai.\n\n"
        "I can help you with:\n"
        "• 🥗 Personalised meal plans (Indian cuisine focus)\n"
        "• 📊 Calorie & macro analysis\n"
        "• 👨‍👩‍👧 Family nutrition recommendations\n"
        "• ⚖️ BMI calculation & weight management\n"
        "• 🌿 Diet specialisations: diabetic, heart-healthy, vegan & more\n\n"
        "⚙️ *Demo mode active — add your IBM Watsonx.ai API key in `.env` to unlock full AI responses.*"
    )


# ─────────────────────────────────────────────────────────────────────
#  Routes
# ─────────────────────────────────────────────────────────────────────

@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/chat", methods=["POST"])
def chat():
    data = request.get_json(silent=True) or {}
    user_message = (data.get("message") or "").strip()
    if not user_message:
        return jsonify({"error": "Empty message"}), 400

    # Persist conversation history in session
    if "history" not in session:
        session["history"] = []

    history: list[dict] = session["history"]
    reply = generate_response(user_message, history)

    # Update history
    history.append({"role": "user",      "content": user_message})
    history.append({"role": "assistant", "content": reply})
    session["history"] = history[-40:]   # keep last 40 turns

    return jsonify({
        "reply":     reply,
        "timestamp": datetime.now().strftime("%I:%M %p"),
        "model":     WATSONX_MODEL_ID,
    })


@app.route("/api/clear-history", methods=["POST"])
def clear_history():
    session.pop("history", None)
    return jsonify({"status": "cleared"})


@app.route("/api/nutrition-analysis", methods=["POST"])
def nutrition_analysis():
    """Analyse nutritional content of a described meal."""
    data = request.get_json(silent=True) or {}
    meal_description = (data.get("meal") or "").strip()
    if not meal_description:
        return jsonify({"error": "No meal provided"}), 400

    prompt_text = (
        f"Analyse the nutritional content of this meal and provide:\n"
        f"1. Estimated calories\n2. Macros (protein, carbs, fat)\n"
        f"3. Key micronutrients\n4. Health score (1-10)\n5. Improvement suggestions\n\n"
        f"Meal: {meal_description}\n\n"
        f"Format as JSON with keys: calories, protein_g, carbs_g, fat_g, "
        f"fiber_g, key_nutrients, health_score, tips"
    )
    reply = generate_response(prompt_text, [])
    # Attempt to parse JSON from the response
    try:
        start = reply.find("{")
        end   = reply.rfind("}") + 1
        if start != -1 and end > start:
            parsed = json.loads(reply[start:end])
            return jsonify({"analysis": parsed, "raw": reply})
    except json.JSONDecodeError:
        pass
    return jsonify({"analysis": None, "raw": reply})


@app.route("/api/meal-plan", methods=["POST"])
def meal_plan():
    """Generate a personalised weekly meal plan."""
    data = request.get_json(silent=True) or {}
    profile = {
        "age":              data.get("age", 30),
        "gender":           data.get("gender", "not specified"),
        "weight_kg":        data.get("weight", 70),
        "height_cm":        data.get("height", 170),
        "goal":             data.get("goal", "maintain weight"),
        "diet_type":        data.get("diet_type", "vegetarian"),
        "health_conditions":data.get("health_conditions", "none"),
        "activity_level":   data.get("activity_level", "moderate"),
        "cuisine_pref":     data.get("cuisine_pref", "Indian"),
    }

    prompt_text = (
        f"Create a detailed 7-day Indian meal plan for:\n"
        f"Age: {profile['age']}, Gender: {profile['gender']}, "
        f"Weight: {profile['weight_kg']} kg, Height: {profile['height_cm']} cm\n"
        f"Goal: {profile['goal']}, Diet: {profile['diet_type']}\n"
        f"Health conditions: {profile['health_conditions']}\n"
        f"Activity: {profile['activity_level']}, Cuisine: {profile['cuisine_pref']}\n\n"
        f"Include: Breakfast, Mid-morning snack, Lunch, Evening snack, Dinner\n"
        f"Add approximate calories per meal. Use Indian foods as default."
    )
    reply = generate_response(prompt_text, [])
    return jsonify({"plan": reply, "profile": profile})


@app.route("/api/bmi", methods=["POST"])
def calculate_bmi():
    """Calculate BMI and return category + advice."""
    data     = request.get_json(silent=True) or {}
    weight   = float(data.get("weight", 0))
    height_m = float(data.get("height", 0)) / 100  # expects cm

    if weight <= 0 or height_m <= 0:
        return jsonify({"error": "Invalid weight or height"}), 400

    bmi = round(weight / (height_m ** 2), 1)

    if bmi < 18.5:
        category, color = "Underweight", "#3b82f6"
    elif bmi < 25:
        category, color = "Normal weight", "#22c55e"
    elif bmi < 30:
        category, color = "Overweight", "#f59e0b"
    else:
        category, color = "Obese", "#ef4444"

    # Ideal weight range (BMI 18.5–24.9)
    ideal_low  = round(18.5 * (height_m ** 2), 1)
    ideal_high = round(24.9 * (height_m ** 2), 1)

    advice_prompt = (
        f"A person has BMI {bmi} ({category}), weight {weight} kg, height {height_m*100:.0f} cm. "
        f"Give 3 specific, actionable Indian-diet-based nutrition and lifestyle tips to reach/maintain healthy BMI."
    )
    advice = generate_response(advice_prompt, [])

    return jsonify({
        "bmi":          bmi,
        "category":     category,
        "color":        color,
        "ideal_low_kg": ideal_low,
        "ideal_high_kg":ideal_high,
        "advice":       advice,
    })


@app.route("/api/family-plan", methods=["POST"])
def family_plan():
    """Generate family nutrition plan based on multiple member profiles."""
    data    = request.get_json(silent=True) or {}
    members = data.get("members", [])
    if not members:
        return jsonify({"error": "No family members provided"}), 400

    member_desc = "\n".join(
        f"  {i+1}. {m.get('name','Member')} — Age: {m.get('age','?')}, "
        f"Gender: {m.get('gender','?')}, Conditions: {m.get('conditions','none')}, "
        f"Goal: {m.get('goal','healthy eating')}"
        for i, m in enumerate(members)
    )

    prompt_text = (
        f"Create a family nutrition plan for {len(members)} members:\n{member_desc}\n\n"
        f"Provide:\n"
        f"1. A shared family meal plan (breakfast, lunch, dinner for one week)\n"
        f"2. Individual modifications for each member\n"
        f"3. Batch-cooking tips for Indian household convenience\n"
        f"4. Shopping list highlights\n"
        f"Focus on Indian cuisine."
    )
    reply = generate_response(prompt_text, [])
    return jsonify({"family_plan": reply, "member_count": len(members)})


@app.route("/api/status", methods=["GET"])
def status():
    return jsonify({
        "status":       "online",
        "model":        WATSONX_MODEL_ID,
        "api_configured": bool(IBM_CLOUD_API_KEY and IBM_CLOUD_API_KEY != "your_ibm_cloud_api_key_here"),
        "timestamp":    datetime.now().isoformat(),
    })


# ─────────────────────────────────────────────────────────────────────
if __name__ == "__main__":
    port  = int(os.getenv("PORT", 5000))
    debug = os.getenv("FLASK_DEBUG", "1") == "1"
    print(f"\n🥗  Nutrition Agent running → http://localhost:{port}")
    print(f"🤖  Model  : {WATSONX_MODEL_ID}")
    print(f"🔑  API key: {'✅ Configured' if IBM_CLOUD_API_KEY and IBM_CLOUD_API_KEY != 'your_ibm_cloud_api_key_here' else '⚠️  Not configured (demo mode)'}\n")
    app.run(host="0.0.0.0", port=port, debug=debug)
