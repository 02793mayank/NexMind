"""
NexMind — BERTopic Topic Prediction Service
Maintainer: Kuldeep

This Flask service loads the pre-trained BERTopic model and exposes a /predict endpoint
that takes user text and returns the predicted topic ID.
"""

import os
import sys
from flask import Flask, request, jsonify
from flask_cors import CORS

app = Flask(__name__)
CORS(app)

# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------
def find_model_path() -> str:
    """Locate the saved BERTopic model relative to the script or project root."""
    candidates = [
        os.environ.get("BERTOPIC_MODEL_PATH", ""),
        os.path.join(os.path.dirname(__file__), "..", "..", "saved_models", "user_BERT_model"),
        os.path.join(os.path.dirname(__file__), "..", "saved_models", "user_BERT_model"),
        "saved_models/user_BERT_model",
    ]
    for path in candidates:
        if path and os.path.isdir(path):
            return os.path.abspath(path)
    raise FileNotFoundError(
        "Could not locate saved_models/user_BERT_model. "
        "Set BERTOPIC_MODEL_PATH environment variable or ensure the model directory exists."
    )


# Load BERTopic model at startup
model = None
model_load_error = None

try:
    from bertopic import BERTopic
    model_path = find_model_path()
    print(f"[NexMind BERTopic] Loading model from: {model_path}")
    model = BERTopic.load(model_path)
    print("[NexMind BERTopic] Model loaded successfully.")
except ImportError:
    model_load_error = "bertopic package is not installed. Run: pip install bertopic"
    print(f"[NexMind BERTopic] ERROR: {model_load_error}")
except FileNotFoundError as e:
    model_load_error = str(e)
    print(f"[NexMind BERTopic] ERROR: {model_load_error}")
except Exception as e:
    model_load_error = f"Failed to load BERTopic model: {str(e)}"
    print(f"[NexMind BERTopic] ERROR: {model_load_error}")


@app.route("/health", methods=["GET"])
def health():
    """Health check endpoint."""
    if model is not None:
        return jsonify({"status": "ok", "model": "loaded"})
    return jsonify({"status": "error", "model": "not loaded", "reason": model_load_error}), 503


@app.route("/predict", methods=["POST"])
def predict():
    """
    POST /predict — Predict BERTopic topic for user-supplied text.

    Request JSON:
        {"sample_text": "I feel anxious about my job..."}

    Response JSON:
        {"predicted_topic": "Predicted Topic: [42]", "topic_id": 42, "probability": 0.95}
    """
    if model is None:
        return jsonify({"error": "Model not loaded.", "reason": model_load_error}), 503

    data = request.get_json()
    if not data:
        return jsonify({"error": "Request body must be JSON."}), 400

    sample_text = data.get("sample_text")
    if not sample_text:
        return jsonify({"error": "sample_text is required."}), 400

    try:
        topics, probs = model.transform([sample_text])
        topic_id = int(topics[0])
        probability = float(probs[0]) if hasattr(probs[0], '__float__') else 0.0
        predicted_str = f"Predicted Topic: [{topic_id}]"
        return jsonify({
            "predicted_topic": predicted_str,
            "topic_id": topic_id,
            "probability": probability,
        })
    except Exception as e:
        return jsonify({"error": f"Prediction failed: {str(e)}"}), 500


if __name__ == "__main__":
    port = int(os.environ.get("BERTOPIC_PORT", 9000))
    print(f"[NexMind BERTopic] Starting on http://127.0.0.1:{port}")
    app.run(debug=True, port=port, use_reloader=False)

