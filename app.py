from flask import Flask, render_template, jsonify, request
import json
import math
from datetime import datetime

app = Flask(__name__)

DATA_FILE = "data/drains.json"


# =========================================================
# DATA
# =========================================================

def load_drains():
    with open(DATA_FILE, "r", encoding="utf-8") as file:
        return json.load(file)


def calculate_risk(stress):
    if stress >= 100:
        return "CRITICAL"
    elif stress >= 75:
        return "HIGH"
    elif stress >= 50:
        return "MODERATE"
    return "LOW"


def calculate_drain(drain, rainfall):
    """
    Demo digital-twin model.

    rainfall:
        simulated rainfall intensity in mm/hr

    The model combines rainfall, blockage and capacity
    to estimate drainage stress.
    """

    rainfall_factor = rainfall / 50

    blockage_factor = 1 - drain["blockage"]

    effective_capacity = (
        drain["capacity"] * blockage_factor
    )

    incoming_flow = (
        drain["base_flow"]
        + rainfall_factor * drain["rain_factor"]
    )

    stress = (
        incoming_flow /
        max(effective_capacity, 1)
    ) * 100

    stress = round(stress, 1)

    risk = calculate_risk(stress)

    # Estimated flood depth for demonstration
    if stress <= 70:
        depth = 0
    else:
        depth = round(
            (stress - 70) * 0.018,
            2
        )

    # Estimated time to impact
    if stress >= 100:
        time_to_flood = 10
    elif stress >= 90:
        time_to_flood = 20
    elif stress >= 75:
        time_to_flood = 35
    elif stress >= 50:
        time_to_flood = 60
    else:
        time_to_flood = None

    return {
        **drain,
        "effective_capacity": round(
            effective_capacity,
            1
        ),
        "incoming_flow": round(
            incoming_flow,
            1
        ),
        "stress": stress,
        "risk": risk,
        "flood_depth": depth,
        "time_to_flood": time_to_flood
    }


# =========================================================
# MAIN PAGE
# =========================================================

@app.route("/")
def index():
    return render_template("index.html")


# =========================================================
# DRAIN API
# =========================================================

@app.route("/api/drains")
def api_drains():

    rainfall = float(
        request.args.get(
            "rainfall",
            50
        )
    )

    drains = load_drains()

    results = [
        calculate_drain(
            drain,
            rainfall
        )
        for drain in drains
    ]

    return jsonify({
        "drains": results,
        "rainfall": rainfall,
        "updated": datetime.now().strftime(
            "%H:%M:%S"
        ),
        "mode": "SIMULATION"
    })


# =========================================================
# FORECAST API
# =========================================================

@app.route("/api/forecast")
def api_forecast():

    rainfall = float(
        request.args.get(
            "rainfall",
            50
        )
    )

    drains = load_drains()

    forecast = []

    for minutes in [30, 60, 120]:

        if minutes == 30:
            multiplier = 1.10

        elif minutes == 60:
            multiplier = 1.25

        else:
            multiplier = 1.40

        max_stress = 0

        for drain in drains:

            result = calculate_drain(
                drain,
                rainfall * multiplier
            )

            max_stress = max(
                max_stress,
                result["stress"]
            )

        forecast.append({
            "minutes": minutes,
            "rainfall": round(
                rainfall * multiplier,
                1
            ),
            "max_stress": round(
                max_stress,
                1
            )
        })

    return jsonify(forecast)


# =========================================================
# WHAT-IF API
# =========================================================

@app.route("/api/whatif", methods=["POST"])
def api_whatif():

    data = request.get_json()

    drain_id = data.get(
        "drain_id"
    )

    rainfall = float(
        data.get(
            "rainfall",
            50
        )
    )

    drains = load_drains()

    selected = next(
        (
            drain
            for drain in drains
            if drain["id"] == drain_id
        ),
        None
    )

    if selected is None:
        return jsonify({
            "error": "Drain not found"
        }), 404

    before = calculate_drain(
        selected,
        rainfall
    )

    # Simulate 60% blockage reduction
    improved = selected.copy()

    improved["blockage"] = (
        selected["blockage"] * 0.4
    )

    after = calculate_drain(
        improved,
        rainfall
    )

    improvement = round(
        before["stress"] -
        after["stress"],
        1
    )

    return jsonify({
        "drain": selected["name"],
        "before": before["stress"],
        "after": after["stress"],
        "before_risk": before["risk"],
        "after_risk": after["risk"],
        "improvement": improvement
    })


# =========================================================
# FLOOD HOTSPOTS API
# =========================================================

@app.route("/api/hotspots")
def api_hotspots():

    rainfall = float(
        request.args.get(
            "rainfall",
            50
        )
    )

    drains = load_drains()

    hotspots = []

    for drain in drains:

        result = calculate_drain(
            drain,
            rainfall
        )

        if result["stress"] >= 50:

            lat, lng = (
                drain["coordinates"][0]
            )

            # Offset creates a flood accumulation
            # zone around the drainage point.
            hotspots.append({
                "lat": lat,
                "lng": lng,
                "intensity": min(
                    result["stress"] / 100,
                    1
                ),
                "depth": result[
                    "flood_depth"
                ],
                "risk": result["risk"],
                "name": result["name"]
            })

    return jsonify({
        "hotspots": hotspots,
        "mode": "SIMULATION"
    })


# =========================================================
# SENSOR API
# =========================================================

@app.route("/api/sensors")
def api_sensors():

    drains = load_drains()

    sensors = []

    for index, drain in enumerate(drains):

        if index % 4 == 0:
            status = "ONLINE"
        elif index % 4 == 1:
            status = "ONLINE"
        elif index % 4 == 2:
            status = "WARNING"
        else:
            status = "ONLINE"

        sensors.append({
            "id": f"S-{index + 1:02}",
            "location": drain["name"],
            "status": status,
            "battery": 72 + (index * 5) % 25,
            "water_level": round(
                1.2 + index * 0.18,
                2
            ),
            "last_update": "just now"
        })

    return jsonify({
        "sensors": sensors,
        "mode": "SIMULATION"
    })


# =========================================================
# WEATHER API
# =========================================================

@app.route("/api/weather")
def api_weather():

    rainfall = float(
        request.args.get(
            "rainfall",
            50
        )
    )

    return jsonify({
        "rainfall": rainfall,
        "temperature": 29,
        "humidity": 84,
        "wind": 14,
        "condition": "Heavy cloud / simulated rain",
        "source": "FloodTwin Demo Weather Model",
        "mode": "SIMULATION"
    })


# =========================================================
# SYSTEM SUMMARY
# =========================================================

@app.route("/api/summary")
def api_summary():

    rainfall = float(
        request.args.get(
            "rainfall",
            50
        )
    )

    drains = load_drains()

    results = [
        calculate_drain(
            drain,
            rainfall
        )
        for drain in drains
    ]

    critical = sum(
        1
        for drain in results
        if drain["risk"] == "CRITICAL"
    )

    high = sum(
        1
        for drain in results
        if drain["risk"] == "HIGH"
    )

    moderate = sum(
        1
        for drain in results
        if drain["risk"] == "MODERATE"
    )

    flooded = sum(
        1
        for drain in results
        if drain["flood_depth"] > 0
    )

    max_depth = max(
        [
            drain["flood_depth"]
            for drain in results
        ],
        default=0
    )

    return jsonify({
        "total_drains": len(results),
        "critical": critical,
        "high": high,
        "moderate": moderate,
        "flooded_zones": flooded,
        "max_depth": max_depth,
        "rainfall": rainfall,
        "mode": "SIMULATION"
    })


# =========================================================
# CITIZEN REPORT API
# =========================================================

reports = []


@app.route(
    "/api/report",
    methods=["POST"]
)
def api_report():

    data = request.get_json()

    report = {
        "id": len(reports) + 1,
        "type": data.get(
            "type",
            "Flood"
        ),
        "location": data.get(
            "location",
            "Unknown"
        ),
        "description": data.get(
            "description",
            ""
        ),
        "time": datetime.now().strftime(
            "%H:%M:%S"
        )
    }

    reports.append(report)

    return jsonify({
        "success": True,
        "report": report
    })


# =========================================================
# ROUTE SIMULATION API
# =========================================================

@app.route("/api/routes")
def api_routes():

    rainfall = float(
        request.args.get(
            "rainfall",
            50
        )
    )

    drains = load_drains()

    results = [
        calculate_drain(
            drain,
            rainfall
        )
        for drain in drains
    ]

    critical_count = sum(
        1
        for drain in results
        if drain["stress"] >= 100
    )

    if critical_count >= 3:

        route = {
            "status": "CAUTION",
            "message": (
                "Multiple flood-risk zones detected. "
                "Avoid low-lying roads."
            ),
            "risk": "HIGH"
        }

    elif critical_count >= 1:

        route = {
            "status": "CAUTION",
            "message": (
                "Some drainage zones are overloaded. "
                "Use alternate roads where possible."
            ),
            "risk": "MODERATE"
        }

    else:

        route = {
            "status": "SAFE",
            "message": (
                "No major simulated flood obstruction "
                "detected."
            ),
            "risk": "LOW"
        }

    return jsonify(route)


# =========================================================
# RUN
# =========================================================

if __name__ == "__main__":
    app.run(
        debug=True,
        host="127.0.0.1",
        port=5000
    )