"""
NexMind — Backend Orchestration Service
Maintainer: Kuldeep

This Flask service orchestrates the full RAG pipeline and journal persistence:
  1. BERTopic predicts topic for user input.
  2. Reranking service retrieves relevant therapist responses from SQLite with similarity filtering.
  3. Llama 3.2 (via Ollama) generates a focused, context-aware mental wellness response without hallucinating unmentioned circumstances.
  4. Mood is classified and entry is persisted in SQLite time_series_database.
  5. Provides /api/reports and /api/history for the live dashboard and journal history.
"""

import os
import re
import sqlite3
import logging
from datetime import datetime, timedelta
from flask import Flask, request, jsonify
import requests
from flask_cors import CORS

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] [NexMind Orchestrator] %(message)s"
)
logger = logging.getLogger("NexMindOrchestrator")

# Initialize Flask app
app = Flask(__name__)
CORS(app)  # Enable CORS for all routes

# ---------------------------------------------------------------------------
# Configuration — read from environment variables with local defaults
# ---------------------------------------------------------------------------
FIRST_API_URL = os.environ.get("BERTOPIC_API_URL", "http://127.0.0.1:9000/predict")
SECOND_API_URL = os.environ.get("RERANKING_API_URL", "http://127.0.0.1:5000/rerank")
OLLAMA_BASE_URL = os.environ.get("OLLAMA_BASE_URL", "http://127.0.0.1:11434")
OLLAMA_API_URL = os.environ.get("OLLAMA_API_URL", f"{OLLAMA_BASE_URL}/api/generate")
OLLAMA_MODEL = os.environ.get("OLLAMA_MODEL", "llama3.2")

# Timeouts in seconds
BERTOPIC_TIMEOUT = int(os.environ.get("BERTOPIC_TIMEOUT", 30))
RERANKING_TIMEOUT = int(os.environ.get("RERANKING_TIMEOUT", 20))
OLLAMA_TIMEOUT = int(os.environ.get("OLLAMA_TIMEOUT", 120))


def get_time_series_db_path() -> str:
    """Locate the time-series database file."""
    candidates = [
        os.environ.get("TIME_SERIES_DB_PATH", ""),
        os.path.join(os.path.dirname(__file__), "database", "time_series_database.db"),
        os.path.join(os.path.dirname(__file__), "..", "data_preprocessing", "database", "time_series_database.db"),
        "data_preprocessing/database/time_series_database.db",
        "time_series_database.db",
    ]
    for p in candidates:
        if p and os.path.exists(p):
            return os.path.abspath(p)
    # Default path if none exists yet
    default_p = os.path.join(os.path.dirname(__file__), "database", "time_series_database.db")
    return os.path.abspath(default_p)


def init_db():
    """Ensure the time_series_data table exists with all required columns."""
    db_path = get_time_series_db_path()
    os.makedirs(os.path.dirname(db_path), exist_ok=True)
    with sqlite3.connect(db_path) as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS time_series_data (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                date DATETIME DEFAULT CURRENT_TIMESTAMP,
                mood TEXT NOT NULL,
                intensity INTEGER,
                topic_name FLOAT NOT NULL,
                summary TEXT NOT NULL,
                journal_text TEXT,
                ai_response TEXT
            )
        """)
        cursor = conn.cursor()
        cursor.execute("PRAGMA table_info(time_series_data)")
        cols = {row[1] for row in cursor.fetchall()}
        if "intensity" not in cols:
            cursor.execute("ALTER TABLE time_series_data ADD COLUMN intensity INTEGER")
        if "journal_text" not in cols:
            cursor.execute("ALTER TABLE time_series_data ADD COLUMN journal_text TEXT")
        if "ai_response" not in cols:
            cursor.execute("ALTER TABLE time_series_data ADD COLUMN ai_response TEXT")
        conn.commit()
    logger.info("Initialized time-series database at %s", db_path)


init_db()


def get_db_connection():
    """Create a SQLite connection to time_series_database.db with row factory."""
    db_path = get_time_series_db_path()
    conn = sqlite3.connect(db_path, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


def classify_mood_and_intensity(text: str) -> tuple[str, int]:
    """
    Classify mood and intensity based on journal content.
    Returns (mood_label, intensity_score).
    """
    t = text.lower().strip()

    # 1. Stressed / Anxious
    if any(w in t for w in ["stressed", "stress", "anxious", "anxiety", "worried", "worry", "panic", "nervous", "exam", "exams", "pressure", "overwhelmed", "deadline", "scared", "fear"]):
        return "anxious", 8

    # 2. Angry / Conflict / Frustrated
    if any(w in t for w in ["argued", "argue", "argument", "fight", "fighting", "angry", "mad", "furious", "annoyed", "frustrated", "yelled", "shouted", "pissed", "conflict"]):
        return "angry", 7

    # 3. Sad / Lonely / Low
    if any(w in t for w in ["sad", "depressed", "depression", "crying", "cried", "unhappy", "heartbroken", "grief", "miserable", "lonely", "hopeless"]):
        return "sad", 7

    # 4. Happy / Great / Joyful
    if any(w in t for w in ["great", "happy", "excited", "wonderful", "amazing", "awesome", "fantastic", "joy", "loved", "blessed", "proud", "delighted"]):
        return "happy", 8

    # 5. Calm / Peaceful / Relaxed
    if any(w in t for w in ["calm", "peaceful", "relaxed", "serene", "chill", "meditation"]):
        return "calm", 6

    # 6. Okay / Neutral / Moderate
    if any(w in t for w in ["okaish", "okay", "ok", "fine", "average", "alright", "so-so", "normal", "not bad"]):
        return "calm", 5

    # Fallback to calm
    return "calm", 5


UNMENTIONED_ENTITY_TERMS = {
    "husband", "wife", "boyfriend", "girlfriend", "spouse", "partner",
    "marriage", "married", "marital", "divorce", "fiancé", "fiancée",
    "child", "children", "son", "daughter", "suicide", "suicidal"
}


def is_reference_safe(ref: str, user_input: str) -> bool:
    """Ensure candidate reference doesn't introduce unmentioned relationships or severe topics."""
    ref_lower = ref.lower()
    user_lower = user_input.lower()
    for term in UNMENTIONED_ENTITY_TERMS:
        if re.search(r"\b" + re.escape(term) + r"\b", ref_lower):
            if not re.search(r"\b" + re.escape(term) + r"\b", user_lower):
                return False
    return True


def generate_prompt_for_RAG(user_input: str, sentiment: str, top_3_responses: list) -> str:
    """
    Build a tightly guarded Llama 3 RAG prompt that prevents hallucination of unmentioned circumstances
    and adapts length to user input.
    """
    valid_responses = [
        r.strip() for r in top_3_responses
        if isinstance(r, str) and len(r.strip()) > 0 and is_reference_safe(r, user_input)
    ]
    reference_block = ""
    if valid_responses:
        reference_block = (
            "\nCOUNSELING PRINCIPLES REFERENCE (For general guidance only. Strictly DO NOT adopt or mention any external characters, partners, or scenarios from these notes):\n" +
            "\n".join(f"- {r}" for r in valid_responses)
        )

    return f"""<|begin_of_text|><|start_header_id|>system<|end_header_id|>

You are NexMind, a compassionate, supportive, and grounded mental wellness companion.
Strictly adhere to these core directives:
1. FOCUS ONLY on what the user explicitly stated in their journal entry. Never introduce outside characters, relationships, medical events, or situations.
2. ABSOLUTE PROHIBITION: Do NOT mention any relationship (e.g. boyfriend, girlfriend, husband, wife, partner, spouse, parent, child, coworker, boss) unless that EXACT word was written in the user's entry.
3. If the user mentions an argument with a friend, speak ONLY about the user and their friend.
4. ADAPT YOUR LENGTH TO THE INPUT:
   - For short, casual, or brief entries (e.g. "today's day was Okaish", "I had a great day today"), keep your reply brief, warm, natural, and conversational (2 to 4 sentences). Do NOT give an elaborate lecture or forced clinical therapy. Acknowledge how they feel and ask a gentle, friendly open-ended question to invite them to share more if they want.
   - For specific concerns (e.g. "I feel stressed about my exams", "I argued with my friend today"), offer targeted empathy, validate their feelings, and provide 1 or 2 practical, calming reflections.
5. If reference notes are provided below, use them ONLY for general counseling wisdom. Completely ignore any external characters, scenarios, or storylines in the reference notes.<|eot_id|><|start_header_id|>user<|end_header_id|>

USER JOURNAL ENTRY: "{user_input}"
{reference_block}<|eot_id|><|start_header_id|>assistant<|end_header_id|>
"""


def verify_ollama_model() -> tuple[bool, str]:
    """Check if Ollama is reachable and if the configured model is available."""
    try:
        resp = requests.get(f"{OLLAMA_BASE_URL}/api/tags", timeout=5)
        if resp.status_code != 200:
            return False, f"Ollama returned HTTP {resp.status_code} on tags check"
        data = resp.json()
        models = [m.get("name", "") for m in data.get("models", [])]
        model_exists = any(
            m == OLLAMA_MODEL or m.startswith(f"{OLLAMA_MODEL}:") or m.split(":")[0] == OLLAMA_MODEL
            for m in models
        )
        if not model_exists:
            return False, f"Model '{OLLAMA_MODEL}' not found in Ollama models: {models}. Run: ollama pull {OLLAMA_MODEL}"
        return True, "Model verified"
    except requests.exceptions.ConnectionError:
        return False, f"Ollama is unreachable at {OLLAMA_BASE_URL}. Ensure Ollama is running (`ollama serve`)."
    except Exception as e:
        return False, f"Failed to check Ollama models: {str(e)}"


def call_ollama(prompt: str) -> str:
    """
    Call local Ollama instance for LLM inference.
    Raises exceptions on errors so caller can map to appropriate HTTP status codes.
    """
    payload = {
        "model": OLLAMA_MODEL,
        "prompt": prompt,
        "stream": False
    }
    logger.info("Calling Ollama (%s) at %s", OLLAMA_MODEL, OLLAMA_API_URL)
    response = requests.post(OLLAMA_API_URL, json=payload, timeout=OLLAMA_TIMEOUT)
    response.raise_for_status()

    resp_data = response.json()
    generated_text = resp_data.get("response")
    if not generated_text:
        raise ValueError(f"Ollama returned an empty response: {resp_data}")

    return generated_text.strip()


def call_bertopic(user_input: str) -> dict:
    """Call BERTopic predict API. Raises exceptions on failure."""
    logger.info("Calling BERTopic at %s", FIRST_API_URL)
    first_api_payload = {"sample_text": user_input}
    response = requests.post(FIRST_API_URL, json=first_api_payload, timeout=BERTOPIC_TIMEOUT)
    response.raise_for_status()
    return response.json()


def call_reranking(num: int, user_input: str) -> list:
    """Call reranking API to get relevant therapist responses. Raises exceptions on failure."""
    logger.info("Calling Reranking (topic %d) at %s", num, SECOND_API_URL)
    payload = {"input_str": user_input, "num": num, "rank": 3}
    response = requests.post(
        SECOND_API_URL,
        json=payload,
        headers={"Content-Type": "application/json"},
        timeout=RERANKING_TIMEOUT
    )
    response.raise_for_status()
    return response.json()


@app.route("/health", methods=["GET"])
def health():
    """Diagnostic health check verifying all downstream dependencies and database."""
    services = {}

    # Check BERTopic
    try:
        b_res = requests.get(FIRST_API_URL.replace("/predict", "/health"), timeout=3)
        services["bertopic"] = {"status": "ok" if b_res.status_code == 200 else f"HTTP {b_res.status_code}"}
    except Exception as e:
        services["bertopic"] = {"status": "error", "message": str(e)}

    # Check Reranking
    try:
        r_res = requests.get(SECOND_API_URL.replace("/rerank", "/health"), timeout=3)
        services["reranking"] = {"status": "ok" if r_res.status_code == 200 else f"HTTP {r_res.status_code}"}
    except Exception as e:
        services["reranking"] = {"status": "error", "message": str(e)}

    # Check Ollama
    ok, msg = verify_ollama_model()
    services["ollama"] = {"status": "ok" if ok else "error", "message": msg, "model": OLLAMA_MODEL}

    # Check Database
    try:
        with get_db_connection() as conn:
            c = conn.cursor()
            c.execute("SELECT count(*) FROM time_series_data")
            count = c.fetchone()[0]
        services["database"] = {"status": "ok", "entries_count": count}
    except Exception as e:
        services["database"] = {"status": "error", "message": str(e)}

    all_ok = all(s.get("status") == "ok" for s in services.values())
    return jsonify({
        "status": "healthy" if all_ok else "degraded",
        "services": services
    }), (200 if all_ok else 503)


def parse_date_str(val: str | None) -> str | None:
    """Validate and normalize YYYY-MM-DD date parameter."""
    if not val:
        return None
    val = val.strip()
    try:
        dt = datetime.strptime(val[:10], "%Y-%m-%d")
        return dt.strftime("%Y-%m-%d")
    except Exception:
        return None


@app.route("/api/reports", methods=["GET"])
@app.route("/api/entries", methods=["GET"])
@app.route("/api/history", methods=["GET"])
@app.route("/api/moods", methods=["GET"])
def get_reports():
    """Return persisted journal entries and mood statistics with filtering, trends, and period comparisons."""
    try:
        start_date = parse_date_str(request.args.get("start_date"))
        end_date = parse_date_str(request.args.get("end_date"))
        mood_filter = request.args.get("mood")
        view_param = request.args.get("view", "all")

        # Sanitize date ordering if both are present
        if start_date and end_date and start_date > end_date:
            start_date, end_date = end_date, start_date

        query = """
            SELECT id, date, mood,
                   COALESCE(intensity, CASE
                       WHEN LOWER(mood) IN ('happy', 'excited') THEN 8
                       WHEN LOWER(mood) IN ('anxious', 'angry', 'sad') THEN 7
                       WHEN LOWER(mood) IN ('calm', 'neutral') THEN 5
                       ELSE 6
                   END) as computed_intensity,
                   topic_name, summary, journal_text, ai_response
            FROM time_series_data
            WHERE 1=1
        """
        params = []
        if start_date:
            query += " AND substr(date, 1, 10) >= ?"
            params.append(start_date)
        if end_date:
            query += " AND substr(date, 1, 10) <= ?"
            params.append(end_date)
        if mood_filter and mood_filter.lower() != "all":
            query += " AND LOWER(mood) = LOWER(?)"
            params.append(mood_filter.lower().strip())

        query += " ORDER BY date DESC, id DESC"

        with get_db_connection() as conn:
            cur = conn.cursor()
            cur.execute(query, tuple(params))
            rows = cur.fetchall()

        entries = []
        for r in rows:
            entry_mood = r["mood"].strip() if r["mood"] else "unspecified"
            intensity_val = r["computed_intensity"]
            try:
                intensity_val = int(intensity_val)
            except Exception:
                intensity_val = 6

            journal_full = r["journal_text"] or r["summary"] or ""
            summary_text = r["summary"] or (journal_full[:80] + "..." if len(journal_full) > 80 else journal_full)

            entries.append({
                "id": r["id"],
                "date": str(r["date"])[:19],
                "mood": entry_mood,
                "intensity": intensity_val,
                "topic_name": r["topic_name"],
                "summary": summary_text,
                "journal_text": journal_full,
                "ai_response": r["ai_response"] or ""
            })

        # Calculate statistics
        total = len(entries)
        mood_counts = {}
        daily_map = {}
        for e in entries:
            m = e["mood"].lower()
            mood_counts[m] = mood_counts.get(m, 0) + 1
            day_str = e["date"][:10]
            if day_str not in daily_map:
                daily_map[day_str] = {
                    "date": day_str,
                    "count": 0,
                    "intensities": [],
                    "moods": {}
                }
            daily_map[day_str]["count"] += 1
            daily_map[day_str]["intensities"].append(e["intensity"])
            daily_map[day_str]["moods"][m] = daily_map[day_str]["moods"].get(m, 0) + 1

        most_common_mood = ""
        if mood_counts:
            most_common_mood = max(mood_counts.items(), key=lambda x: x[1])[0]

        avg_intensity = 0.0
        if total > 0:
            avg_intensity = round(sum(e["intensity"] for e in entries) / total, 1)

        daily_trends = []
        for d in sorted(daily_map.keys()):
            item = daily_map[d]
            day_avg = round(sum(item["intensities"]) / len(item["intensities"]), 1)
            dominant = max(item["moods"].items(), key=lambda x: x[1])[0] if item["moods"] else "calm"
            daily_trends.append({
                "date": d,
                "count": item["count"],
                "avg_intensity": day_avg,
                "dominant_mood": dominant,
                "moods": item["moods"]
            })

        # Compute period comparison if start_date and end_date are provided
        comparison = {
            "has_previous": False,
            "current_total": total,
            "previous_total": 0,
            "total_change": 0,
            "current_avg_intensity": avg_intensity,
            "previous_avg_intensity": 0.0,
            "intensity_change": 0.0,
            "most_common_mood": most_common_mood,
            "previous_most_common_mood": ""
        }

        if start_date and end_date:
            try:
                sd_dt = datetime.strptime(start_date, "%Y-%m-%d")
                ed_dt = datetime.strptime(end_date, "%Y-%m-%d")
                duration = (ed_dt - sd_dt).days + 1
                if duration > 0:
                    prev_ed_dt = sd_dt - timedelta(days=1)
                    prev_sd_dt = prev_ed_dt - timedelta(days=duration - 1)
                    prev_start_str = prev_sd_dt.strftime("%Y-%m-%d")
                    prev_end_str = prev_ed_dt.strftime("%Y-%m-%d")

                    with get_db_connection() as conn:
                        prev_cur = conn.cursor()
                        prev_cur.execute("""
                            SELECT mood,
                                   COALESCE(intensity, CASE
                                       WHEN LOWER(mood) IN ('happy', 'excited') THEN 8
                                       WHEN LOWER(mood) IN ('anxious', 'angry', 'sad') THEN 7
                                       WHEN LOWER(mood) IN ('calm', 'neutral') THEN 5
                                       ELSE 6
                                   END) as computed_intensity
                            FROM time_series_data
                            WHERE substr(date, 1, 10) >= ? AND substr(date, 1, 10) <= ?
                        """, (prev_start_str, prev_end_str))
                        prev_rows = prev_cur.fetchall()

                    if prev_rows:
                        prev_total = len(prev_rows)
                        prev_intensities = [int(r["computed_intensity"]) for r in prev_rows]
                        prev_avg = round(sum(prev_intensities) / prev_total, 1)
                        p_counts = {}
                        for r in prev_rows:
                            pm = r["mood"].strip().lower() if r["mood"] else "unspecified"
                            p_counts[pm] = p_counts.get(pm, 0) + 1
                        p_most_common = max(p_counts.items(), key=lambda x: x[1])[0] if p_counts else ""

                        comparison = {
                            "has_previous": True,
                            "current_total": total,
                            "previous_total": prev_total,
                            "total_change": total - prev_total,
                            "current_avg_intensity": avg_intensity,
                            "previous_avg_intensity": prev_avg,
                            "intensity_change": round(avg_intensity - prev_avg, 1),
                            "most_common_mood": most_common_mood,
                            "previous_most_common_mood": p_most_common
                        }
            except Exception as e:
                logger.warning("Could not compute period comparison: %s", str(e))

        return jsonify({
            "success": True,
            "entries": entries,
            "stats": {
                "total_entries": total,
                "most_common_mood": most_common_mood,
                "avg_intensity": avg_intensity,
                "mood_counts": mood_counts
            },
            "daily_trends": daily_trends,
            "comparison": comparison,
            "filters": {
                "start_date": start_date,
                "end_date": end_date,
                "mood": mood_filter,
                "view": view_param
            }
        }), 200
    except Exception as e:
        logger.error("Error fetching reports: %s", str(e))
        return jsonify({"error": "Failed to fetch reports", "details": str(e)}), 500


@app.route("/process", methods=["POST"])
def process_input():
    """Main entry point: orchestrate topic prediction → retrieval → RAG generation → persistence."""
    data = request.get_json(silent=True)
    if not data or not isinstance(data, dict):
        return jsonify({"error": "Request body must be a valid JSON object."}), 400

    user_input = data.get("user_input")
    if not user_input or not str(user_input).strip():
        return jsonify({"error": "user_input is required and cannot be empty."}), 400

    user_input = str(user_input).strip()

    # Step 1: Topic prediction via BERTopic
    try:
        first_result = call_bertopic(user_input)
    except requests.exceptions.ConnectionError as e:
        logger.error("BERTopic connection error: %s", str(e))
        return jsonify({
            "error": "BERTopic service is unreachable.",
            "service": "bertopic",
            "url": FIRST_API_URL,
            "details": str(e)
        }), 503
    except requests.exceptions.Timeout as e:
        logger.error("BERTopic timeout: %s", str(e))
        return jsonify({
            "error": "BERTopic service timed out.",
            "service": "bertopic",
            "details": str(e)
        }), 504
    except Exception as e:
        logger.error("BERTopic error: %s", str(e))
        return jsonify({
            "error": "BERTopic service returned an error.",
            "service": "bertopic",
            "details": str(e)
        }), 502

    if not isinstance(first_result, dict) or "predicted_topic" not in first_result:
        logger.error("Invalid BERTopic response schema: %s", first_result)
        return jsonify({
            "error": "BERTopic API did not return a valid predicted_topic.",
            "details": first_result
        }), 502

    num = first_result.get("topic_id")
    predicted_topic_str = first_result.get("predicted_topic", "")
    if num is None:
        try:
            num_str = predicted_topic_str.split("[")[1].split("]")[0]
            num = int(num_str)
        except Exception as e:
            logger.error("Could not parse topic ID from '%s': %s", predicted_topic_str, str(e))
            return jsonify({
                "error": "Failed to parse topic ID from BERTopic output.",
                "details": predicted_topic_str
            }), 502

    sentiment = predicted_topic_str

    # Step 2: Retrieve and rerank therapist responses with similarity filtering
    try:
        top_3_responses = call_reranking(num, user_input)
    except requests.exceptions.ConnectionError as e:
        logger.error("Reranking connection error: %s", str(e))
        return jsonify({
            "error": "Reranking service is unreachable.",
            "service": "reranking",
            "url": SECOND_API_URL,
            "details": str(e)
        }), 503
    except requests.exceptions.Timeout as e:
        logger.error("Reranking timeout: %s", str(e))
        return jsonify({
            "error": "Reranking service timed out.",
            "service": "reranking",
            "details": str(e)
        }), 504
    except Exception as e:
        logger.error("Reranking error: %s", str(e))
        return jsonify({
            "error": "Reranking service returned an error.",
            "service": "reranking",
            "details": str(e)
        }), 502

    if not isinstance(top_3_responses, list):
        logger.error("Reranking API returned non-list response: %s", top_3_responses)
        return jsonify({
            "error": "Reranking API did not return a valid list.",
            "details": top_3_responses
        }), 502

    logger.info("Retrieved %d filtered therapist responses for prompt '%s'", len(top_3_responses), user_input[:40])

    # Step 3: Generate RAG prompt and call Ollama
    prompt = generate_prompt_for_RAG(user_input, sentiment, top_3_responses)
    try:
        llm_response = call_ollama(prompt)
    except requests.exceptions.ConnectionError as e:
        logger.error("Ollama connection error: %s", str(e))
        return jsonify({
            "error": "Ollama service is unreachable.",
            "service": "ollama",
            "url": OLLAMA_API_URL,
            "help": "Ensure Ollama is running via `ollama serve`.",
            "details": str(e)
        }), 503
    except requests.exceptions.Timeout as e:
        logger.error("Ollama generation timed out after %ds: %s", OLLAMA_TIMEOUT, str(e))
        return jsonify({
            "error": f"Ollama generation timed out after {OLLAMA_TIMEOUT}s.",
            "service": "ollama",
            "details": str(e)
        }), 504
    except requests.exceptions.HTTPError as e:
        logger.error("Ollama HTTP error: %s", str(e))
        status_code = e.response.status_code if e.response is not None else 502
        return jsonify({
            "error": f"Ollama API returned HTTP {status_code}.",
            "service": "ollama",
            "details": str(e)
        }), status_code
    except Exception as e:
        logger.error("Ollama generation error: %s", str(e))
        return jsonify({
            "error": "Failed to generate AI response.",
            "service": "ollama",
            "details": str(e)
        }), 502

    # Step 4: Classify Mood and Persist Entry in SQLite
    mood, intensity = classify_mood_and_intensity(user_input)
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    summary_text = user_input[:100] + ("..." if len(user_input) > 100 else "")

    entry_id = None
    try:
        with get_db_connection() as conn:
            cur = conn.cursor()
            cur.execute(
                """
                INSERT INTO time_series_data (date, mood, intensity, topic_name, summary, journal_text, ai_response)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (now_str, mood, intensity, float(num), summary_text, user_input, llm_response)
            )
            conn.commit()
            entry_id = cur.lastrowid
        logger.info("Persisted journal entry #%d [date=%s, mood=%s]", entry_id, now_str, mood)
    except Exception as e:
        logger.error("Failed to persist journal entry to database: %s", str(e))

    # Return successful response
    return jsonify({
        "success": True,
        "entry_id": entry_id,
        "date": now_str,
        "mood": mood,
        "intensity": intensity,
        "final_response": llm_response,
        "topic_id": num,
        "sentiment": sentiment,
        "retrieved_count": len(top_3_responses)
    }), 200


if __name__ == "__main__":
    port = int(os.environ.get("ORCHESTRATOR_PORT", 8003))
    logger.info("NexMind Orchestration API starting on http://127.0.0.1:%d", port)
    logger.info("  BERTopic API:  %s", FIRST_API_URL)
    logger.info("  Reranking API: %s", SECOND_API_URL)
    logger.info("  Ollama API:    %s (model: %s)", OLLAMA_API_URL, OLLAMA_MODEL)
    logger.info("  Database:      %s", get_time_series_db_path())
    app.run(debug=True, port=port)
