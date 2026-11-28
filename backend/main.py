from typing import List, Optional
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from optimizer import optimize_ambulance_positions
from queuing_math import DEFAULT_ZONES, build_travel_time_matrix, erlang_c_metrics
from simulator import run_simulation

app = FastAPI(title="EMS Ambulance Queuing & Positioning API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class ZoneInput(BaseModel):
    id: int
    name: str
    x: float
    y: float
    lambda_rate: float


class EvaluateRequest(BaseModel):
    zones: Optional[List[ZoneInput]] = None
    allocation: List[int]
    on_scene_mins: float = 20.0
    sim_hours: float = 48.0


class OptimizeRequest(BaseModel):
    zones: Optional[List[ZoneInput]] = None
    total_ambulances: int = 6
    on_scene_mins: float = 20.0


@app.get("/api/zones")
def get_default_zones():
    matrix = build_travel_time_matrix(DEFAULT_ZONES)
    return {"zones": DEFAULT_ZONES, "travel_matrix": matrix}


@app.post("/api/evaluate")
def evaluate_placement(req: EvaluateRequest):
    zones = [z.model_dump() for z in req.zones] if req.zones else DEFAULT_ZONES
    matrix = build_travel_time_matrix(zones)

    # Sanitize allocation length and non-negativity
    alloc = [max(0, int(c)) for c in req.allocation]
    if len(alloc) < len(zones):
        alloc.extend([0] * (len(zones) - len(alloc)))
    elif len(alloc) > len(zones):
        alloc = alloc[:len(zones)]

    total_ambs = sum(alloc)
    total_lambda = sum(max(0.0, float(z.get("lambda_rate", 0.0))) for z in zones)

    avg_service_mins = max(1.0, float(req.on_scene_mins) + 12.0)
    mu = 60.0 / avg_service_mins

    analytical = erlang_c_metrics(total_lambda, mu, total_ambs)
    simulation = run_simulation(
        zones,
        matrix,
        alloc,
        req.on_scene_mins,
        req.sim_hours,
        record_events=True,
    )

    return {
        "analytical_erlang_c": analytical,
        "simulation": simulation,
    }


@app.post("/api/optimize")
def optimize_placement(req: OptimizeRequest):
    zones = [z.model_dump() for z in req.zones] if req.zones else DEFAULT_ZONES
    matrix = build_travel_time_matrix(zones)
    total_ambs = max(1, int(req.total_ambulances))
    total_lambda = sum(max(0.0, float(z.get("lambda_rate", 0.0))) for z in zones)

    avg_service_mins = max(1.0, float(req.on_scene_mins) + 12.0)
    mu = 60.0 / avg_service_mins

    analytical = erlang_c_metrics(total_lambda, mu, total_ambs)
    optimization = optimize_ambulance_positions(
        zones, matrix, total_ambs, req.on_scene_mins
    )

    return {
        "analytical_erlang_c": analytical,
        "optimization": optimization,
    }