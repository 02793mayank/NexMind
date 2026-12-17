"""
NexMind — TF-IDF Reranking Service
Maintainer: Kuldeep

This Flask service:
  - Queries SQLite database for therapist responses matching a predicted BERTopic topic ID.
  - Reranks them using TF-IDF + cosine similarity to return the top-N most relevant responses.
  - Filters out responses with low similarity to prevent injecting unrelated context into the RAG pipeline.
"""

import os
import re
import sqlite3
import logging
from flask import Flask, request, jsonify
from flask_cors import CORS
from sklearn.metrics.pairwise import cosine_similarity
from sklearn.feature_extraction.text import TfidfVectorizer

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] [NexMind Reranker] %(message)s"
)
logger = logging.getLogger("NexMindReranker")

app = Flask(__name__)
CORS(app)

# ---------------------------------------------------------------------------
# Configuration — set DB_FILE in environment or use auto-detected default.
# The database lives at the project root or at data_preprocessing/database/.
# ---------------------------------------------------------------------------
def find_database() -> str:
    """Locate the database file relative to the script or project root."""
    candidates = [
        os.environ.get("SQLITE_DB_PATH", ""),
        os.path.join(os.path.dirname(__file__), "..", "..", "database.db"),
        os.path.join(os.path.dirname(__file__), "..", "database", "database.db"),
        "database.db",
    ]
    for path in candidates:
        if path and os.path.isfile(path):
            return os.path.abspath(path)
    raise FileNotFoundError(
        "Could not locate database.db. Set SQLITE_DB_PATH environment variable "
        "or place database.db in the project root."
    )


db_file = find_database()
logger.info("Using database: %s", db_file)

# Connect to SQLite database (check_same_thread=False for Flask multi-thread)
conn = sqlite3.connect(db_file, check_same_thread=False)
cursor = conn.cursor()

TABLE_NAME = "processed_data"

# Minimum similarity threshold to prevent injecting completely unrelated context into RAG
MIN_SIMILARITY_THRESHOLD = float(os.environ.get("MIN_SIMILARITY_THRESHOLD", 0.08))


def get_response(num: int) -> list:
    """Retrieve all therapist responses for a given topic ID from the database."""
    responses = []
    query = f"SELECT Response FROM {TABLE_NAME} WHERE user_topic = ?"
    cursor.execute(query, (num,))
    rows = cursor.fetchall()
    for row in rows:
        if row[0]:
            responses.append(row[0].strip())
    return responses


# Words representing specific relationships or critical scenarios. If present in a candidate
# response but absent from the user's input, the candidate is discarded to prevent hallucination.
UNMENTIONED_ENTITY_TERMS = {
    "husband", "wife", "boyfriend", "girlfriend", "spouse", "partner",
    "marriage", "married", "marital", "divorce", "fiancé", "fiancée",
    "child", "children", "son", "daughter", "suicide", "suicidal"
}


def has_unmentioned_entity(candidate_text: str, user_input: str) -> str | None:
    """Check if candidate response references entities not in user input."""
    cand_lower = candidate_text.lower()
    user_lower = user_input.lower()
    for term in UNMENTIONED_ENTITY_TERMS:
        if re.search(r"\b" + re.escape(term) + r"\b", cand_lower):
            if not re.search(r"\b" + re.escape(term) + r"\b", user_lower):
                return term
    return None


def reranking(input_str: str, num: int, rank: int = 3) -> list:
    """
    Rerank therapist responses for a given topic using TF-IDF cosine similarity.

    Args:
        input_str: The user's original input text.
        num: The predicted BERTopic topic ID.
        rank: Number of top responses to return.

    Returns:
        List of the top-N most relevant therapist responses that meet the minimum similarity threshold
        and do not introduce unmentioned relationships/entities.
    """
    responses = get_response(num)

    if not responses:
        logger.info("No responses found in database for topic %d", num)
        return []

    all_texts = [input_str] + responses

    vectorizer = TfidfVectorizer(stop_words='english')
    tfidf_matrix = vectorizer.fit_transform(all_texts)

    # Compute cosine similarity between user input and each therapist response
    input_vector = tfidf_matrix[0]
    response_vectors = tfidf_matrix[1:]
    similarities = cosine_similarity(input_vector, response_vectors).flatten()

    # Sort responses by similarity (descending)
    sorted_indices = similarities.argsort()[::-1]

    # Diagnostic logging in development mode
    top_indices = sorted_indices[:rank]
    logger.info(
        "Reranking for '%s' (topic %d). Top %d similarity scores: %s",
        input_str[:40], num, rank,
        [f"{similarities[i]:.4f}" for i in top_indices]
    )

    filtered_responses = []
    for idx in sorted_indices:
        sim = float(similarities[idx])
        if sim < MIN_SIMILARITY_THRESHOLD:
            logger.info(
                "Filtered out candidate response with low similarity (%.4f < %.4f)",
                sim, MIN_SIMILARITY_THRESHOLD
            )
            break  # Sorted descending, remaining will be lower

        candidate_text = responses[idx]
        unmentioned = has_unmentioned_entity(candidate_text, input_str)
        if unmentioned:
            logger.info(
                "Filtered out candidate response containing unmentioned entity '%s'",
                unmentioned
            )
            continue

        filtered_responses.append(candidate_text)
        if len(filtered_responses) >= rank:
            break

    logger.info("Retained %d relevant responses above threshold %.4f",
                len(filtered_responses), MIN_SIMILARITY_THRESHOLD)
    return filtered_responses


@app.route("/health", methods=["GET"])
def health():
    """Health check endpoint."""
    return jsonify({
        "status": "ok",
        "service": "reranking",
        "database": db_file,
        "table": TABLE_NAME,
        "min_similarity_threshold": MIN_SIMILARITY_THRESHOLD
    })


@app.route("/rerank", methods=["POST"])
def rerank_endpoint():
    """POST /rerank — Return top-N therapist responses for a given user input and topic ID."""
    data = request.get_json(silent=True)
    if not data or not isinstance(data, dict):
        return jsonify({"error": "Request body must be JSON."}), 400

    input_str = data.get("input_str")
    num = data.get("num")
    rank = data.get("rank", 3)

    if not input_str or num is None:
        return jsonify({"error": "Both 'input_str' and 'num' are required."}), 400

    try:
        result = reranking(input_str, int(num), int(rank))
        return jsonify(result)
    except Exception as e:
        logger.error("Reranking exception: %s", str(e))
        return jsonify({"error": str(e)}), 500


if __name__ == "__main__":
    port = int(os.environ.get("RERANKING_PORT", 5000))
    logger.info("Starting on http://127.0.0.1:%d", port)
    app.run(debug=True, port=port, use_reloader=False)