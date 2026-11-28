import heapq
from typing import Dict, List
import numpy as np


def run_simulation(
    zones: List[Dict],
    travel_matrix: List[List[float]],
    station_allocation: List[int],
    on_scene_hospital_mins: float = 20.0,
    sim_hours: float = 24.0,
    seed: int = 42,
    record_events: bool = False,
) -> Dict:
    """
    Discrete-Event Simulation for ambulance dispatch and queuing.
    station_allocation[z] = number of ambulances stationed at zone z.
    """
    rng = np.random.default_rng(seed)
    sim_hours = max(1.0, float(sim_hours or 24.0))
    on_scene_hospital_mins = max(1.0, float(on_scene_hospital_mins or 20.0))
    sim_mins = sim_hours * 60.0

    ambulances = []
    amb_id = 0
    for zone_idx, count in enumerate(station_allocation):
        for _ in range(max(0, count)):
            ambulances.append({
                "id": amb_id,
                "home_zone": zone_idx,
                "busy": False,
            })
            amb_id += 1

    if not ambulances:
        return {
            "error": "At least 1 ambulance is required.",
            "total_calls": 0,
            "unserved_calls": 0,
            "avg_response_mins": 0.0,
            "p90_response_mins": 0.0,
            "avg_queue_wait_mins": 0.0,
            "avg_travel_mins": 0.0,
            "pct_within_8_mins": 0.0,
            "zone_avg_response": {z["id"]: 0.0 for z in zones},
            "event_log": [],
        }

    # Min-heap events: (time_mins, event_id, event_type, payload)
    # event_id prevents Python comparing payload dicts when times match
    event_counter = 0
    events = []
    for z in zones:
        lam_rate = float(z.get("lambda_rate", 0.0))
        lam_per_min = max(0.0, lam_rate) / 60.0
        if lam_per_min <= 0:
            continue
        t = rng.exponential(1.0 / lam_per_min)
        while t < sim_mins:
            event_counter += 1
            heapq.heappush(events, (t, event_counter, "CALL_ARRIVAL", {"zone_id": z["id"]}))
            t += rng.exponential(1.0 / lam_per_min)

    waiting_calls = []  # FIFO queue of (arrival_time, zone_id)
    response_times = []
    queue_waits = []
    travel_times = []
    zone_response_times = {z["id"]: [] for z in zones}
    event_log = []

    def dispatch(amb: Dict, call_arrival_time: float, call_zone_id: int, current_time: float) -> None:
        nonlocal event_counter
        amb["busy"] = True
        base_travel = travel_matrix[amb["home_zone"]][call_zone_id]
        actual_travel = max(1.0, base_travel * rng.uniform(0.85, 1.15))
        wait_in_queue = current_time - call_arrival_time
        total_resp = wait_in_queue + actual_travel

        response_times.append(total_resp)
        queue_waits.append(wait_in_queue)
        travel_times.append(actual_travel)
        zone_response_times[call_zone_id].append(total_resp)

        service_duration = (
            actual_travel
            + rng.exponential(on_scene_hospital_mins)
            + (0.7 * actual_travel)
        )
        free_time = current_time + service_duration
        event_counter += 1
        heapq.heappush(events, (free_time, event_counter, "AMB_FREE", {"amb_id": amb["id"]}))

        if record_events and len(event_log) < 120:
            event_log.append({
                "time_min": round(current_time, 1),
                "type": "DISPATCH",
                "amb_id": amb["id"],
                "from_zone": amb["home_zone"],
                "to_zone": call_zone_id,
                "wait_min": round(wait_in_queue, 2),
                "travel_min": round(actual_travel, 2),
                "response_min": round(total_resp, 2),
                "queue_len": len(waiting_calls),
            })

    while events:
        curr_time, _, ev_type, payload = heapq.heappop(events)

        if ev_type == "CALL_ARRIVAL":
            c_zone = payload["zone_id"]
            idle_ambs = [a for a in ambulances if not a["busy"]]

            if idle_ambs:
                nearest_amb = min(
                    idle_ambs,
                    key=lambda a: travel_matrix[a["home_zone"]][c_zone],
                )
                dispatch(nearest_amb, curr_time, c_zone, curr_time)
            else:
                waiting_calls.append((curr_time, c_zone))
                if record_events and len(event_log) < 120:
                    event_log.append({
                        "time_min": round(curr_time, 1),
                        "type": "QUEUED",
                        "to_zone": c_zone,
                        "queue_len": len(waiting_calls),
                    })

        elif ev_type == "AMB_FREE":
            amb = ambulances[payload["amb_id"]]
            amb["busy"] = False
            if waiting_calls:
                call_arr_time, c_zone = waiting_calls.pop(0)
                dispatch(amb, call_arr_time, c_zone, curr_time)

    if not response_times:
        return {
            "total_calls": 0,
            "unserved_calls": len(waiting_calls),
            "avg_response_mins": 0.0,
            "p90_response_mins": 0.0,
            "avg_queue_wait_mins": 0.0,
            "avg_travel_mins": 0.0,
            "pct_within_8_mins": 0.0,
            "zone_avg_response": {z["id"]: 0.0 for z in zones},
            "event_log": event_log if record_events else [],
        }

    resp_arr = np.array(response_times)
    per_zone_avg = {
        z_id: round(float(np.mean(times)), 2) if times else 0.0
        for z_id, times in zone_response_times.items()
    }

    return {
        "total_calls": len(response_times),
        "unserved_calls": len(waiting_calls),
        "avg_response_mins": round(float(np.mean(resp_arr)), 2),
        "p90_response_mins": round(float(np.percentile(resp_arr, 90)), 2),
        "avg_queue_wait_mins": round(float(np.mean(queue_waits)), 2),
        "avg_travel_mins": round(float(np.mean(travel_times)), 2),
        "pct_within_8_mins": round(float(np.mean(resp_arr <= 8.0) * 100.0), 1),
        "zone_avg_response": per_zone_avg,
        "event_log": event_log if record_events else [],
    }