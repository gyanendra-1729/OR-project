from typing import Dict, List, Optional
from simulator import run_simulation


def evaluate_multi_seed(
    zones: List[Dict],
    travel_matrix: List[List[float]],
    allocation: List[int],
    on_scene_mins: float,
    seeds: Optional[List[int]] = None,
) -> float:
    """Average response time across multiple seeds to reduce single-run randomness."""
    if seeds is None:
        seeds = [10, 20, 30]
    scores = [
        run_simulation(
            zones, travel_matrix, allocation, on_scene_mins, sim_hours=48.0, seed=s
        ).get("avg_response_mins", 0.0)
        for s in seeds
    ]
    return sum(scores) / len(scores) if scores else 0.0


def optimize_ambulance_positions(
    zones: List[Dict],
    travel_matrix: List[List[float]],
    total_ambulances: int,
    on_scene_mins: float = 20.0,
) -> Dict:
    num_zones = len(zones)
    total_ambulances = max(1, int(total_ambulances))
    on_scene_mins = max(1.0, float(on_scene_mins))

    # 1. Naive baseline: all ambulances stationed at Zone 0
    naive_alloc = [0] * num_zones
    naive_alloc[0] = total_ambulances
    naive_sim = run_simulation(
        zones, travel_matrix, naive_alloc, on_scene_mins, sim_hours=72.0, seed=42
    )

    # 2. Greedy placement
    alloc = [0] * num_zones
    for _ in range(total_ambulances):
        best_zone = 0
        best_score = float("inf")
        for z in range(num_zones):
            candidate = alloc.copy()
            candidate[z] += 1
            score = evaluate_multi_seed(zones, travel_matrix, candidate, on_scene_mins)
            if score < best_score:
                best_score = score
                best_zone = z
        alloc[best_zone] += 1

    # 3. Local search (1-swap neighborhood)
    improved = True
    current_best = evaluate_multi_seed(zones, travel_matrix, alloc, on_scene_mins)
    while improved:
        improved = False
        for src in range(num_zones):
            if alloc[src] == 0:
                continue
            for dst in range(num_zones):
                if src == dst:
                    continue
                candidate = alloc.copy()
                candidate[src] -= 1
                candidate[dst] += 1
                score = evaluate_multi_seed(zones, travel_matrix, candidate, on_scene_mins)
                if score + 0.02 < current_best:
                    current_best = score
                    alloc = candidate
                    improved = True

    optimal_sim = run_simulation(
        zones,
        travel_matrix,
        alloc,
        on_scene_mins,
        sim_hours=72.0,
        seed=42,
        record_events=True,
    )

    reduction_pct = 0.0
    if naive_sim["avg_response_mins"] > 0:
        reduction_pct = round(
            (
                (naive_sim["avg_response_mins"] - optimal_sim["avg_response_mins"])
                / naive_sim["avg_response_mins"]
            )
            * 100.0,
            1,
        )

    return {
        "naive_allocation": naive_alloc,
        "naive_metrics": naive_sim,
        "optimal_allocation": alloc,
        "optimal_metrics": optimal_sim,
        "response_time_reduction_pct": reduction_pct,
    }