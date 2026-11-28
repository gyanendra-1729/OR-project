import { useState } from "react";
import ControlBar from "../components/ControlBar";
import SpatialZoneMap from "../components/SpatialZoneMap";
import ZoneCardGrid from "../components/ZoneCardGrid";
import ZoneComparisonChart from "../components/ZoneComparisonChart";

export default function OptimizerPage({
  zones,
  allocation,
  totalAmbulances,
  onSceneMins,
  setOnSceneMins,
  totalLambda,
  loading,
  erlangC,
  simResult,
  optSummary,
  onTotalChange,
  onAdjustAmb,
  onLambdaChange,
  onOptimize,
  onEvaluate,
}) {
  const [selectedZoneIdx, setSelectedZoneIdx] = useState(0);

  return (
    <div className="space-y-6">
      <ControlBar
        totalAmbulances={totalAmbulances}
        onTotalChange={onTotalChange}
        onSceneMins={onSceneMins}
        onSceneChange={setOnSceneMins}
        totalLambda={totalLambda}
        loading={loading}
        onEvaluate={onEvaluate}
        onOptimize={onOptimize}
      />

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5">
          <SpatialZoneMap
            zones={zones}
            allocation={allocation}
            zoneAvgMap={simResult?.zone_avg_response}
            selectedZoneIdx={selectedZoneIdx}
            onSelectZone={setSelectedZoneIdx}
          />
        </div>
        <div className="lg:col-span-7">
          <ZoneCardGrid
            zones={zones}
            allocation={allocation}
            zoneAvgMap={simResult?.zone_avg_response}
            selectedZoneIdx={selectedZoneIdx}
            onSelectZone={setSelectedZoneIdx}
            onAdjustAmb={onAdjustAmb}
            onLambdaChange={onLambdaChange}
          />
        </div>
      </section>

      <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-400">Avg Response Time</p>
          <p className="text-2xl font-bold text-white mt-1">
            {simResult?.avg_response_mins != null
              ? `${simResult.avg_response_mins} min`
              : loading
              ? "Calculating..."
              : "—"}
          </p>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-400">90th Percentile (P90)</p>
          <p className="text-2xl font-bold text-amber-400 mt-1">
            {simResult?.p90_response_mins != null
              ? `${simResult.p90_response_mins} min`
              : loading
              ? "Calculating..."
              : "—"}
          </p>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-400">Calls Within 8 Mins</p>
          <p className="text-2xl font-bold text-emerald-400 mt-1">
            {simResult?.pct_within_8_mins != null
              ? `${simResult.pct_within_8_mins}%`
              : loading
              ? "Calculating..."
              : "—"}
          </p>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-400">Erlang-C Utilization (ρ)</p>
          <p className="text-2xl font-bold text-sky-400 mt-1">
            {erlangC?.utilization != null
              ? erlangC.utilization
              : loading
              ? "Calculating..."
              : "—"}
          </p>
        </div>
      </section>

      <ZoneComparisonChart zones={zones} optSummary={optSummary} />
    </div>
  );
}