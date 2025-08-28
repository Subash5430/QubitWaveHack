from flask import Flask, request, jsonify
from flask_cors import CORS
from energy_calc import compute_both_energies

app = Flask(__name__)
CORS(app)

@app.route("/ground_state_energy")
def ground_state_energy():
    geometry = request.args.get("geometry")
    if not geometry:
        return jsonify({"error": "geometry parameter required"}), 400
    result = compute_both_energies(geometry)
    return jsonify({"energy": result})

if __name__ == "__main__":
    app.run(port=5000)
