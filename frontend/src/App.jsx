import { useEffect, useState } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { evaluateAllocation, fetchZones, optimizePlacement, API_BASE } from "./api/emsApi";
import Navbar from "./components/Navbar";
import AnalyticsPage from "./pages/AnalyticsPage";
import OptimizerPage from "./pages/OptimizerPage";

export default function App() {
  const [zones, setZones] = useState([]);
  const [allocation, setAllocation] = useState([]);
  const [totalAmbulances, setTotalAmbulances] = useState(6);
  const [onSceneMins, setOnSceneMins] = useState(20);
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const [erlangC, setErlangC] = useState(null);
  const [simResult, setSimResult] = useState(null);
  const [optSummary, setOptSummary] = useState(null);

  useEffect(() => {
    async function init() {
      setLoading(true);
      setStatusMsg("Connecting to backend & loading initial response metrics...");
      try {
        const data = await fetchZones();
        setZones(data.zones);
        const count = data.zones.length;
        setTotalAmbulances(count);
        const initialAlloc = new Array(count).fill(1);
        setAllocation(initialAlloc);

        // Compute initial response times immediately so metrics are visible on load
        try {
          const optData = await optimizePlacement({
            zones: data.zones,
            total_ambulances: count,
            on_scene_mins: onSceneMins || 20,
          });
          setErlangC(optData.analytical_erlang_c);
          setOptSummary(optData.optimization);
          if (optData.optimization?.optimal_allocation) {
            setAllocation(optData.optimization.optimal_allocation);
          }
          if (optData.optimization?.optimal_metrics) {
            setSimResult(optData.optimization.optimal_metrics);
          }
          setStatusMsg("Ready. Initial response metrics loaded.");
        } catch {
          // Fallback to evaluation if optimize takes too long or fails
          try {
            const evalData = await evaluateAllocation({
              zones: data.zones,
              allocation: initialAlloc,
              on_scene_mins: onSceneMins || 20,
              sim_hours: 48,
            });
            setErlangC(evalData.analytical_erlang_c);
            setSimResult(evalData.simulation);
            setStatusMsg("Ready. Baseline metrics loaded.");
          } catch (evalErr) {
            console.warn("Initial evaluation fallback failed:", evalErr);
          }
        }
      } catch {
        setErrorMsg(
          `Could not reach backend API at ${API_BASE}. Make sure the server is running.`
        );
      } finally {
        setLoading(false);
      }
    }
    init();
  }, []);

  function handleTotalChange(newTotal) {
    const clamped = Math.max(1, Math.min(15, Number(newTotal) || 1));
    setTotalAmbulances(clamped);

    if (!allocation || allocation.length === 0) return;

    const currentSum = allocation.reduce((a, b) => a + b, 0);
    let next;
    if (currentSum === 0) {
      next = new Array(allocation.length).fill(0);
      for (let i = 0; i < clamped; i++) {
        next[i % next.length] += 1;
      }
    } else {
      next = allocation.map((c) => Math.floor((c * clamped) / currentSum));
      let diff = clamped - next.reduce((a, b) => a + b, 0);
      let idx = 0;
      while (diff > 0) {
        next[idx % next.length] += 1;
        idx += 1;
        diff -= 1;
      }
      while (diff < 0) {
        const i = next.findIndex((v) => v > 0);
        if (i === -1) break;
        next[i] -= 1;
        diff += 1;
      }
    }
    setAllocation(next);
  }

  function handleAdjustAmb(zoneIdx, delta) {
    const next = [...allocation];
    next[zoneIdx] = Math.max(0, (next[zoneIdx] || 0) + delta);
    setAllocation(next);
    setTotalAmbulances(next.reduce((a, b) => a + b, 0));
  }

  function handleLambdaChange(zoneIdx, val) {
    setZones((prev) =>
      prev.map((z, i) => (i === zoneIdx ? { ...z, lambda_rate: val } : z))
    );
  }

  async function handleOptimize() {
    if (totalAmbulances <= 0) {
      setErrorMsg("Total ambulances must be at least 1 to optimize.");
      return;
    }
    setLoading(true);
    setErrorMsg("");
    setStatusMsg("Running multi-seed simulation & local search optimizer...");
    try {
      const sanitizedZones = zones.map((z) => ({
        ...z,
        lambda_rate: Math.max(0.1, parseFloat(z.lambda_rate) || 0.1),
      }));
      const sanitizedOnScene = Math.max(5, Math.min(120, parseFloat(onSceneMins) || 20));

      const data = await optimizePlacement({
        zones: sanitizedZones,
        total_ambulances: totalAmbulances,
        on_scene_mins: sanitizedOnScene,
      });
      setErlangC(data.analytical_erlang_c);
      setOptSummary(data.optimization);
      if (data.optimization?.optimal_allocation) {
        setAllocation(data.optimization.optimal_allocation);
      }
      if (data.optimization?.optimal_metrics) {
        setSimResult(data.optimization.optimal_metrics);
      }
      setStatusMsg("Optimized ambulance stations applied.");
    } catch {
      setErrorMsg("Optimization request failed. Check backend terminal logs.");
    } finally {
      setLoading(false);
    }
  }

  async function handleEvaluateCurrent() {
    const currentSum = allocation.reduce((a, b) => a + b, 0);
    if (currentSum === 0) {
      setErrorMsg("Please allocate at least 1 ambulance before evaluating.");
      return;
    }
    setLoading(true);
    setErrorMsg("");
    setStatusMsg("Evaluating current station allocation...");
    try {
      const sanitizedZones = zones.map((z) => ({
        ...z,
        lambda_rate: Math.max(0.1, parseFloat(z.lambda_rate) || 0.1),
      }));
      const sanitizedOnScene = Math.max(5, Math.min(120, parseFloat(onSceneMins) || 20));

      const data = await evaluateAllocation({
        zones: sanitizedZones,
        allocation,
        on_scene_mins: sanitizedOnScene,
        sim_hours: 48,
      });
      setErlangC(data.analytical_erlang_c);
      setSimResult(data.simulation);
      setStatusMsg("Evaluated custom placement.");
    } catch {
      setErrorMsg("Evaluation request failed. Check backend terminal logs.");
    } finally {
      setLoading(false);
    }
  }

  const totalLambda = zones
    .reduce((acc, z) => acc + (parseFloat(z.lambda_rate) || 0), 0)
    .toFixed(1);

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-slate-950 text-slate-100 p-6">
        <div className="max-w-6xl mx-auto space-y-6">
          <Navbar />

          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-950/70 border border-red-800 text-red-200 text-sm">
              {errorMsg}
            </div>
          )}
          {statusMsg && !errorMsg && (
            <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 text-sm">
              {statusMsg}
            </div>
          )}

          <Routes>
            <Route
              path="/"
              element={
                <OptimizerPage
                  zones={zones}
                  allocation={allocation}
                  totalAmbulances={totalAmbulances}
                  onSceneMins={onSceneMins}
                  setOnSceneMins={setOnSceneMins}
                  totalLambda={totalLambda}
                  loading={loading}
                  erlangC={erlangC}
                  simResult={simResult}
                  optSummary={optSummary}
                  onTotalChange={handleTotalChange}
                  onAdjustAmb={handleAdjustAmb}
                  onLambdaChange={handleLambdaChange}
                  onOptimize={handleOptimize}
                  onEvaluate={handleEvaluateCurrent}
                />
              }
            />
            <Route
              path="/analytics"
              element={
                <AnalyticsPage
                  zones={zones}
                  erlangC={erlangC}
                  simResult={simResult}
                  optSummary={optSummary}
                />
              }
            />
          </Routes>
        </div>
      </div>
    </BrowserRouter>
  );
}