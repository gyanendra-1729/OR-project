import math
from typing import Dict, List

DEFAULT_ZONES = [
    {"id": 0, "name": "Civil Lines", "x": 5.0, "y": 5.0, "lambda_rate": 1.8},
    {"id": 1, "name": "Teliyarganj", "x": 4.2, "y": 9.5, "lambda_rate": 1.4},
    {"id": 2, "name": "Katra",       "x": 5.5, "y": 7.2, "lambda_rate": 1.5},
    {"id": 3, "name": "Naini",       "x": 6.8, "y": 1.2, "lambda_rate": 1.6},
    {"id": 4, "name": "Jhunsi",      "x": 9.5, "y": 6.0, "lambda_rate": 1.1},
    {"id": 5, "name": "Dhoomanganj", "x": 1.2, "y": 4.8, "lambda_rate": 1.3},
]


def build_travel_time_matrix(zones: List[Dict], speed_kmph: float = 30.0) -> List[List[float]]:
    """
    Computes travel time (in minutes) between every pair of zones.
    A 1.3x road factor approximates real city turns over straight-line distance.
    """
    n = len(zones)
    matrix = [[0.0] * n for _ in range(n)]
    for i in range(n):
        for j in range(n):
            if i == j:
                matrix[i][j] = 3.0
            else:
                dx = zones[i]["x"] - zones[j]["x"]
                dy = zones[i]["y"] - zones[j]["y"]
                road_dist_km = 1.3 * math.hypot(dx, dy)
                matrix[i][j] = round((road_dist_km / speed_kmph) * 60.0, 2)
    return matrix


def erlang_c_metrics(total_lambda: float, mu: float, num_ambulances: int) -> Dict:
    """
    Analytical M/M/c Queuing Model (Erlang-C).
    - total_lambda: total emergency calls per hour across all zones
    - mu: service rate per ambulance (calls per hour)
    - num_ambulances (c): total available ambulances
    """
    c = int(num_ambulances)
    total_lambda = max(0.0, float(total_lambda))
    mu = float(mu)

    if c <= 0 or mu <= 0:
        return {
            "stable": False,
            "utilization": None,
            "prob_wait": None,
            "avg_queue_wait_mins": None,
            "avg_queue_length": None,
            "warning": "System Unstable or Invalid: Total ambulances and service rate must be positive.",
            "error": "Invalid server count or service rate",
        }

    rho = total_lambda / (c * mu)
    offered_load = total_lambda / mu

    if rho >= 1.0:
        return {
            "stable": False,
            "utilization": round(rho, 3),
            "prob_wait": 1.0,
            "avg_queue_wait_mins": None,
            "avg_queue_length": None,
            "warning": "System Unstable (rho >= 1): Arrival rate exceeds total ambulance capacity.",
        }

    sum_terms = sum((offered_load ** k) / math.factorial(k) for k in range(c))
    last_term = ((offered_load ** c) / math.factorial(c)) * (1.0 / (1.0 - rho))
    p0 = 1.0 / (sum_terms + last_term)

    prob_wait = last_term * p0
    wq_hours = prob_wait / (c * mu - total_lambda)
    wq_mins = wq_hours * 60.0
    lq = total_lambda * wq_hours

    return {
        "stable": True,
        "utilization": round(rho, 3),
        "prob_wait": round(prob_wait, 4),
        "avg_queue_wait_mins": round(wq_mins, 2),
        "avg_queue_length": round(lq, 3),
    }