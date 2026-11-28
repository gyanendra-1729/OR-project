# EMS Ambulance Queuing & Spatial Positioning Optimizer

An Operations Research (OR) full-stack decision-support system that models, simulates, and optimizes emergency medical services (EMS) ambulance allocation across municipal demand zones.

The application combines **M/M/c Erlang-C analytical queuing theory**, **stochastic discrete-event dispatch simulation (DES)**, and a **multi-seed greedy + 1-swap local search heuristic** behind a **FastAPI** backend and an interactive **React + Vite + Tailwind CSS** frontend.

---

## Table of Contents

1. [Problem Statement](#problem-statement)
2. [How the System Works](#how-the-system-works)
   - [1. Spatial Representation & Travel-Time Matrix](#1-spatial-representation--travel-time-matrix)
   - [2. M/M/c Erlang-C Analytical Queuing Model](#2-mmc-erlang-c-analytical-queuing-model)
   - [3. Discrete-Event Simulation (DES)](#3-discrete-event-simulation-des)
   - [4. Optimization Algorithm (Greedy + 1-Swap Local Search)](#4-optimization-algorithm-greedy--1-swap-local-search)
3. [System Architecture](#system-architecture)
4. [Project Structure](#project-structure)
5. [API Specification](#api-specification)
6. [Frontend UI Features & Pages](#frontend-ui-features--pages)
7. [Installation & Setup Guide](#installation--setup-guide)
8. [Testing & Verification](#testing--verification)

---

## Problem Statement

In metropolitan Emergency Medical Services (EMS), ambulance response times are critical for survival rates. Planners face challenging trade-offs:
- **Centralized Hubs**: Concentrating all ambulances at a single central station leads to severe travel delays for peripheral zones.
- **Stochastic Demand**: Emergency calls follow Poisson processes where arrival spikes can saturate capacity, causing emergency callers to wait in queue.
- **Resource Constraints**: Total ambulances ($c$) are limited, requiring strategic distribution across city zones to minimize mean and 90th-percentile (P90) response times.

This project models demand zones (modeled after Prayagraj/Allahabad coordinates), calculates city-wide queuing metrics, simulates individual dispatch events, and automatically computes optimal ambulance allocations.

---

## How the System Works

### 1. Spatial Representation & Travel-Time Matrix

The city is divided into demand zones, each defined by 2D coordinates $(x, y)$ in kilometers and an average call arrival rate $\lambda_i$ (calls/hour):

| ID | Zone Name | Coordinates $(x, y)$ | Default Rate ($\lambda_i$) |
|---|---|---|---|
| `0` | Civil Lines | $(5.0, 5.0)$ | $1.8\text{ calls/hr}$ |
| `1` | Teliyarganj | $(4.2, 9.5)$ | $1.4\text{ calls/hr}$ |
| `2` | Katra | $(5.5, 7.2)$ | $1.5\text{ calls/hr}$ |
| `3` | Naini | $(6.8, 1.2)$ | $1.6\text{ calls/hr}$ |
| `4` | Jhunsi | $(9.5, 6.0)$ | $1.1\text{ calls/hr}$ |
| `5` | Dhoomanganj | $(1.2, 4.8)$ | $1.3\text{ calls/hr}$ |

Travel times between zones $i$ and $j$ are computed in `backend/queuing_math.py`:
- Intra-zone travel ($i = j$): Fixed baseline of $3.0\text{ minutes}$.
- Inter-zone travel ($i \neq j$): Euclidean distance scaled by a $1.3\times$ urban road winding factor at an average emergency speed of $30\text{ km/h}$:
  $$\text{Road Dist (km)} = 1.3 \times \sqrt{(x_i - x_j)^2 + (y_i - y_j)^2}$$
  $$\text{Travel Time (min)} = \frac{\text{Road Dist}}{30} \times 60$$

---

### 2. M/M/c Erlang-C Analytical Queuing Model

Implemented in `backend/queuing_math.py`, the analytical model computes steady-state queuing metrics assuming $c$ identical servers (ambulances):
- **Total Arrival Rate ($\Lambda$)**: $\Lambda = \sum_{i=1}^n \lambda_i$
- **Service Rate ($\mu$)**: Determined by total turnaround time (travel + on-scene stabilization + hospital handover + base return):
  $$\mu = \frac{60}{\text{on\_scene\_mins} + 12.0}\quad \text{(calls/hour/ambulance)}$$
- **Traffic Intensity / Utilization ($\rho$)**:
  $$\rho = \frac{\Lambda}{c \cdot \mu},\quad A = \frac{\Lambda}{\mu}\text{ (offered load)}$$
- **Stability Condition**:
  - If $\rho < 1.0$: The system is stable.
  - If $\rho \ge 1.0$: Arrival rate exceeds capacity. The model cleanly marks `stable: false`, flags a warning, and prevents invalid infinity values from corrupting JSON serialization.
- **Probability of Queuing ($P_w$ / Erlang-C Formula)**:
  $$P_0 = \left[ \sum_{k=0}^{c-1} \frac{A^k}{k!} + \frac{A^c}{c!(1 - \rho)} \right]^{-1}$$
  $$P_w = \frac{A^c}{c!(1 - \rho)} \cdot P_0$$
- **Average Queue Wait Time ($W_q$)** and **Average Queue Length ($L_q$)**:
  $$W_q = \frac{P_w}{c\mu - \Lambda}\text{ (hours)},\quad L_q = \Lambda \cdot W_q$$

---

### 3. Discrete-Event Simulation (DES)

While Erlang-C assumes uniform pooled servers, the **Discrete-Event Simulator** (`backend/simulator.py`) captures spatial heterogeneity, travel times, and stochastic variability:
1. **Event Calendar (Priority Queue / Min-Heap)**:
   - Uses Python's `heapq` with unique event counters: `(time_min, event_counter, event_type, payload)`.
   - Event types:
     - `CALL_ARRIVAL`: Generated per-zone according to an exponential inter-arrival distribution $t \sim \text{Exp}(\lambda_i / 60)$.
     - `DISPATCH`: Triggers immediately if an ambulance is idle, or pops from the queue when an ambulance becomes available.
     - `QUEUED`: Recorded when an arrival occurs but all ambulances are currently busy.
     - `AMB_FREE`: Ambulance finishes service and either takes the next waiting call or returns to its home station.
2. **Nearest-Idle Dispatch Policy**:
   - When a call arrives in zone $z$, the simulator finds all currently idle ambulances and dispatches the one with the minimum travel time from its home station.
3. **Stochastic Duration**:
   - Travel time is subject to $\pm 15\%$ traffic jitter: $\text{travel} = \text{base\_travel} \times \text{Uniform}(0.85, 1.15)$.
   - Service duration accounts for on-scene care + hospital handover + return trip.
4. **Simulation Outputs**:
   - Mean response time, 90th percentile (P90) response time, percentage of calls reached within 8 minutes, per-zone average response breakdown, unserved call count, and a chronological event log.

---

### 4. Optimization Algorithm (Greedy + 1-Swap Local Search)

Implemented in `backend/optimizer.py`, the optimizer searches for the allocation vector $\mathbf{x} = [x_0, x_1, \dots, x_{n-1}]$ that minimizes average response time subject to $\sum x_i = c$:

```mermaid
flowchart TD
    A["Input: Total Ambulances c, Zones, Travel Matrix"] --> B["1. Evaluate Naive Baseline (All c ambulances at Zone 0)"]
    B --> C["2. Greedy Construction: For k = 1 to c"]
    C --> D["Evaluate candidate placement in each zone using multi-seed simulation"]
    D --> E["Place k-th ambulance in the zone with lowest average response"]
    E --> F{"k == c ?"}
    F -- No --> C
    F -- Yes --> G["3. 1-Swap Local Search"]
    G --> H["For each donor zone i with x_i > 0 and recipient zone j != i"]
    H --> I["Evaluate candidate swap (x_i - 1, x_j + 1) across seeds [10, 20, 30]"]
    I --> J{"Improvement > 0.02 min?"}
    J -- Yes --> K["Accept swap, update best allocation, restart neighborhood sweep"]
    K --> H
    J -- No --> L{"All pairs evaluated without improvement?"}
    L -- No --> H
    L -- Yes --> M["Final Optimal Simulation & Performance Reduction %"]
```

- **Multi-Seed Evaluation**: Simulations run across seeds `[10, 20, 30]` over 48 hours to filter out stochastic noise and prevent overfitting to a single random seed.
- **Fair Comparison**: Both the baseline naive allocation and the final optimal allocation are evaluated under identical 72-hour random seed conditions (`seed=42`).

---

## System Architecture

```mermaid
graph LR
    subgraph Frontend["Frontend (React 19 + Vite + Tailwind CSS)"]
        UI["App.jsx (Root State & Navigation)"]
        OPT["OptimizerPage.jsx"]
        MAP["SpatialZoneMap.jsx (SVG)"]
        GRID["ZoneCardGrid.jsx"]
        CHART["ZoneComparisonChart.jsx"]
        CTRL["ControlBar.jsx"]
        ANL["AnalyticsPage.jsx"]
        API["emsApi.js (Fetch Client)"]

        UI --> CTRL
        UI --> OPT
        OPT --> MAP
        OPT --> GRID
        OPT --> CHART
        UI --> ANL
        UI --> API
    end

    subgraph Backend["Backend (FastAPI)"]
        MAIN["main.py (REST Endpoints)"]
        QM["queuing_math.py (Erlang-C & Matrix)"]
        SIM["simulator.py (Discrete-Event Heap)"]
        OPT_ALG["optimizer.py (Greedy + Local Search)"]

        MAIN --> QM
        MAIN --> SIM
        MAIN --> OPT_ALG
        OPT_ALG --> SIM
    end

    API -- "HTTP REST /api/*" --> MAIN
```

---

## Project Structure

```text
OR/
├── README.md                      # Complete project documentation
├── backend/
│   ├── main.py                    # FastAPI application, CORS, and request schemas
│   ├── queuing_math.py            # Erlang-C formulas and road travel-time matrix
│   ├── simulator.py               # Discrete-event simulation using heapq
│   ├── optimizer.py               # Greedy placement + 1-swap local search
│   ├── test_scenarios.py          # Python integration test suite (scenarios 1, 2, 4)
│   └── venv/                      # Python virtual environment
└── frontend/
    ├── index.html                 # HTML entry point
    ├── vite.config.js             # Vite bundler configuration
    ├── package.json               # Frontend dependencies and npm scripts
    ├── eslint.config.js           # ESLint configuration
    ├── test_frontend_scenarios.js # Node.js test suite for boundary logic (scenarios 3, 5)
    └── src/
        ├── main.jsx               # React DOM entry
        ├── App.jsx                # Main application state and router
        ├── index.css              # Tailwind CSS styles
        ├── api/
        │   └── emsApi.js          # REST client communicating with FastAPI
        ├── components/
        │   ├── Navbar.jsx         # Navigation header
        │   ├── ControlBar.jsx     # Ambulance slider, on-scene input, city rate
        │   ├── SpatialZoneMap.jsx # Interactive 2D SVG map with color indicators
        │   ├── ZoneCardGrid.jsx   # Per-zone cards with lambda tuning & +/- buttons
        │   └── ZoneComparisonChart.jsx # Naive vs. Optimized bar chart
        └── pages/
            ├── OptimizerPage.jsx  # Main optimizer, spatial map, and KPI overview
            └── AnalyticsPage.jsx  # Analytical Erlang-C metrics & simulation event log
```

---

## API Specification

The FastAPI backend runs at `http://127.0.0.1:8000`.

### 1. `GET /api/zones`
Returns the default city demand zones and the precomputed $N \times N$ travel-time matrix.

### 2. `POST /api/evaluate`
Evaluates a specific ambulance allocation vector under current zone arrival rates.
- **Request Body**:
  ```json
  {
    "zones": [
      { "id": 0, "name": "Civil Lines", "x": 5.0, "y": 5.0, "lambda_rate": 1.8 },
      ...
    ],
    "allocation": [2, 1, 1, 1, 1, 0],
    "on_scene_mins": 20.0,
    "sim_hours": 48.0
  }
  ```
- **Response**:
  ```json
  {
    "analytical_erlang_c": {
      "stable": true,
      "utilization": 0.773,
      "prob_wait": 0.452,
      "avg_queue_wait_mins": 4.12,
      "avg_queue_length": 0.597
    },
    "simulation": {
      "total_calls": 418,
      "unserved_calls": 0,
      "avg_response_mins": 19.39,
      "p90_response_mins": 26.8,
      "pct_within_8_mins": 12.4,
      "zone_avg_response": { "0": 16.2, "1": 18.5, ... },
      "event_log": [ ... ]
    }
  }
  ```

### 3. `POST /api/optimize`
Runs the multi-seed greedy construction and 1-swap local search heuristic to determine optimal ambulance placements.
- **Request Body**:
  ```json
  {
    "zones": [ ... ],
    "total_ambulances": 6,
    "on_scene_mins": 20.0
  }
  ```
- **Response**:
  ```json
  {
    "analytical_erlang_c": { ... },
    "optimization": {
      "naive_allocation": [6, 0, 0, 0, 0, 0],
      "naive_metrics": { "avg_response_mins": 20.3, ... },
      "optimal_allocation": [4, 0, 2, 0, 0, 0],
      "optimal_metrics": { "avg_response_mins": 19.39, ... },
      "response_time_reduction_pct": 4.5
    }
  }
  ```

---

## Frontend UI Features & Pages

1. **Optimizer & Map Page (`/`)**:
   - **Interactive Spatial Zone Map (SVG)**: Visualizes zones across a $10 \times 10\text{ km}$ grid. Each node shows the count of stationed ambulances and is dynamically colored based on response time thresholds:
     - 🟢 **Green**: $\le 6\text{ min}$
     - 🟡 **Amber**: $\le 10\text{ min}$
     - 🔴 **Rose**: $> 10\text{ min}$
   - **Control Bar**: Slider to adjust total city ambulances ($1$ to $15$), input for average on-scene/handover duration, and live city-wide arrival rate ($\Lambda$).
   - **Zone Card Grid**: Allows fine-grained tuning of individual zone arrival rates ($\lambda$) and instant ambulance redistribution using `+` and `-` buttons.
   - **KPI Cards**: Displays city-wide Average Response Time, P90 Response Time, % Calls $\le 8\text{ min}$, and Erlang-C Utilization ($\rho$).
   - **Zone Comparison Chart**: Side-by-side bar chart showing Naive (Central Hub) vs. Optimized placement response times for each zone.

2. **Analytics & Logs Page (`/analytics`)**:
   - **M/M/c Erlang-C Summary**: Stability status, server utilization, queuing probability ($P_w$), and theoretical wait time ($W_q$).
   - **Optimization Impact**: Quantifies the percentage reduction in response time achieved by decentralized positioning.
   - **Simulation Event Trace Table**: Inspects the first 20 chronological simulation events with color-coded status badges (`DISPATCH` vs `QUEUED`), origin station, destination zone, queue wait times, and total response times.

---

## Installation & Setup Guide

### Prerequisites
- **Python 3.10+** (with `fastapi`, `uvicorn`, `numpy`, `pydantic`, `httpx`)
- **Node.js 18+** and **npm**

### 1. Backend Setup
```bash
# Navigate to the backend directory
cd backend

# Activate the virtual environment
source venv/bin/activate

# (Optional) If installing dependencies into a new environment:
# pip install fastapi uvicorn numpy pydantic httpx

# Start the FastAPI server
uvicorn main:app --reload --port 8000
```
The API documentation is available at `http://127.0.0.1:8000/docs`.

### 2. Frontend Setup
```bash
# Open a new terminal and navigate to the frontend directory
cd frontend

# Install npm dependencies (if not already installed)
npm install

# Start the Vite development server
npm run dev
```
Open your browser at `http://localhost:5173`.

---

## Testing & Verification

Automated test suites verify all queuing formulas, simulator mechanics, and edge cases:

### Run Backend Integration Tests
```bash
backend/venv/bin/python backend/test_scenarios.py
```
*Covers:*
- **Scenario 1**: Normal optimization flow ($c = 6$) verifying valid allocations and positive response time reduction over naive placement.
- **Scenario 2**: Overloaded system conditions ($\rho \ge 1.0$) verifying clean JSON responses without serialization errors and logging of `QUEUED` events.
- **Scenario 4**: Manual zone tuning with live re-evaluation and per-zone metric updates.

### Run Frontend Boundary & Input Tests
```bash
node frontend/test_frontend_scenarios.js
```
*Covers:*
- **Scenario 3**: Boundary ambulance counts ($c = 1$ and $c = 15$) ensuring total counts never drift, become negative, or produce `NaN`.
- **Scenario 5**: Input edge cases (empty strings, `NaN`, negative numbers) ensuring proper sanitization and no UI crashes.

### Run Frontend Lint & Build
```bash
cd frontend
npm run lint
npm run build
```
Ensures zero linter errors and confirms production bundle compilation.
# OR-project
