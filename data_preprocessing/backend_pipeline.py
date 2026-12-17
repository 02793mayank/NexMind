"""
NexMind — Legacy Backend Pipeline (kept for reference)
Maintainer: Kuldeep

NOTE: This file is a legacy pipeline script. The primary backend is test_backend.py.
All credentials are now read from environment variables.
"""

import os
from flask import Flask, request, jsonify
import requests

app = Flask(__name__)

# Read API URLs from environment variables
FIRST_API_URL = os.environ.get("BERTOPIC_API_URL", "http://127.0.0.1:9000/predict")
SECOND_API_URL = os.environ.get("RERANKING_API_URL", "http://127.0.0.1:5000/rerank")


@app.route('/api/process', methods=['POST'])
def process_request():
    try:
        data = request.json
        user_input = data.get("user_input") if data else None
        if not user_input:
            return jsonify({"error": "Missing user_input"}), 400

        first_api_payload = {"sample_text": user_input}
        first_response = requests.post(FIRST_API_URL, json=first_api_payload, timeout=60)
        if first_response.status_code != 200:
            return jsonify({"error": "Error calling first API", "details": first_response.text}), 500
        first_api_result = first_response.json()

        num = first_api_result.get("topic_id", 1)

        second_api_payload = {"input_str": user_input, "num": num, "rank": 3}
        second_response = requests.post(
            SECOND_API_URL, json=second_api_payload,
            headers={"Content-Type": "application/json"}, timeout=30
        )
        if second_response.status_code != 200:
            return jsonify({"error": "Error calling second API", "details": second_response.text}), 500
        second_api_result = second_response.json()

        return jsonify({
            "user_input": user_input,
            "num": num,
            "responses": second_api_result
        })

    except Exception as e:
        return jsonify({"error": "An unexpected error occurred", "details": str(e)}), 500


if __name__ == '__main__':
    port = int(os.environ.get("PIPELINE_PORT", 8000))
    app.run(debug=True, port=port)