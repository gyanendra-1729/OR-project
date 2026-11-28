import sys
import json
from main import app
from fastapi.testclient import TestClient

client = TestClient(app)

def test_scenario_1():
    print("=" * 60)
    print("SCENARIO 1: Normal Optimization Flow (c = 6, default zones)")
    print("=" * 60)
    r = client.post("/api/optimize", json={"total_ambulances": 6, "on_scene_mins": 20.0})
    assert r.status_code == 200, f"Status code {r.status_code}"
    d = r.json()
    opt = d["optimization"]
    alloc = opt["optimal_allocation"]
    naive = opt["naive_allocation"]
    naive_time = opt["naive_metrics"]["avg_response_mins"]
    opt_time = opt["optimal_metrics"]["avg_response_mins"]
    red_pct = opt["response_time_reduction_pct"]

    print(f"Optimal Allocation: {alloc} (sum={sum(alloc)})")
    print(f"Naive ({naive}) Avg Response: {naive_time} min")
    print(f"Optimal Avg Response: {opt_time} min")
    print(f"Response Time Reduction %: {red_pct}%")

    assert sum(alloc) == 6, f"Optimal allocation sum != 6: {alloc}"
    assert naive == [6, 0, 0, 0, 0, 0]
    assert opt_time < naive_time, "Optimal time is not lower than naive time"
    assert red_pct > 0, "Reduction pct is not positive"
    print(">>> SCENARIO 1 PASSED!\n")


def test_scenario_2():
    print("=" * 60)
    print("SCENARIO 2: High Demand / Overloaded System (rho >= 1.0)")
    print("=" * 60)
    r_zones = client.get("/api/zones").json()
    zones = r_zones["zones"]
    high_zones = [{**z, "lambda_rate": 10.0} for z in zones]

    # Test high lambda
    r = client.post("/api/evaluate", json={
        "zones": high_zones,
        "allocation": [1, 1, 1, 1, 1, 1],
        "on_scene_mins": 20.0,
        "sim_hours": 12.0
    })
    assert r.status_code == 200, f"Overload eval failed: {r.status_code}"
    d = r.json()
    erlang = d["analytical_erlang_c"]
    sim = d["simulation"]

    assert erlang["stable"] is False, f"Expected stable=False, got {erlang['stable']}"
    assert erlang["avg_queue_wait_mins"] is None, f"Expected None for avg_queue_wait_mins, got {erlang['avg_queue_wait_mins']}"
    assert "warning" in erlang, "Missing warning in overloaded erlang_c"
    queued_events = [ev for ev in sim["event_log"] if ev["type"] == "QUEUED"]

    print(f"Erlang-C Stability: {erlang['stable']}")
    print(f"Utilization (rho): {erlang['utilization']}")
    print(f"Warning: {erlang['warning']}")
    print(f"Total Simulation Calls: {sim['total_calls']}")
    print(f"Queued Events Recorded: {len(queued_events)}")
    assert len(queued_events) > 0, "No QUEUED events recorded during overload"

    # Test low ambulances = 1
    r_low = client.post("/api/evaluate", json={
        "allocation": [1, 0, 0, 0, 0, 0],
        "on_scene_mins": 20.0,
        "sim_hours": 10.0
    })
    assert r_low.status_code == 200
    erlang_low = r_low.json()["analytical_erlang_c"]
    assert erlang_low["stable"] is False
    assert erlang_low["avg_queue_wait_mins"] is None

    # Test optimize with c = 1
    r_opt1 = client.post("/api/optimize", json={"total_ambulances": 1, "on_scene_mins": 20.0})
    assert r_opt1.status_code == 200
    d_opt1 = r_opt1.json()
    assert d_opt1["analytical_erlang_c"]["stable"] is False
    assert sum(d_opt1["optimization"]["optimal_allocation"]) == 1
    print(">>> SCENARIO 2 PASSED!\n")


def test_scenario_4():
    print("=" * 60)
    print("SCENARIO 4: Per-Zone Manual Tuning & Live Recalculation")
    print("=" * 60)
    r_zones = client.get("/api/zones").json()
    zones = r_zones["zones"]
    # Boost Teliyarganj (idx 1) from 1.4 to 4.5 and Naini (idx 3) from 1.6 to 5.0
    tuned_zones = [dict(z) for z in zones]
    tuned_zones[1]["lambda_rate"] = 4.5
    tuned_zones[3]["lambda_rate"] = 5.0

    # Custom allocation: station more ambulances at Teliyarganj and Naini
    custom_alloc = [1, 3, 1, 3, 1, 1]  # 10 ambulances total

    r_eval = client.post("/api/evaluate", json={
        "zones": tuned_zones,
        "allocation": custom_alloc,
        "on_scene_mins": 20.0,
        "sim_hours": 48.0
    })
    assert r_eval.status_code == 200
    d = r_eval.json()
    sim = d["simulation"]
    zone_avg = sim["zone_avg_response"]
    print("Custom Allocation:", custom_alloc)
    print("Tuned Per-Zone Response Averages (min):", zone_avg)
    for z in tuned_zones:
        zid_str = str(z["id"])
        # In JSON dictionary keys are strings
        assert zid_str in zone_avg, f"Missing zone {zid_str} in zone_avg_response"
        print(f" - {z['name']}: {zone_avg[zid_str]} min")
    assert sim["avg_response_mins"] > 0
    assert sim["pct_within_8_mins"] >= 0
    print(">>> SCENARIO 4 PASSED!\n")


if __name__ == "__main__":
    test_scenario_1()
    test_scenario_2()
    test_scenario_4()
    print("ALL TEST SCENARIOS PASSED SUCCESSFULLY!")
