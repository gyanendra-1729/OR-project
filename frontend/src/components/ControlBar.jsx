export default function ControlBar({
  totalAmbulances,
  onTotalChange,
  onSceneMins,
  onSceneChange,
  totalLambda,
  loading,
  onEvaluate,
  onOptimize,
}) {
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap justify-end gap-3">
        <button
          onClick={onEvaluate}
          disabled={loading}
          className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-sm font-medium border border-slate-700 cursor-pointer"
        >
          Evaluate Current
        </button>
        <button
          onClick={onOptimize}
          disabled={loading}
          className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-sm font-semibold text-white cursor-pointer"
        >
          {loading ? "Computing..." : "Optimize Placement"}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-900/80 border border-slate-800 rounded-xl p-4">
        <div>
          <label className="block text-xs uppercase tracking-wider text-slate-400 mb-1">
            Total Ambulances (c):{" "}
            <span className="text-white font-semibold">{totalAmbulances}</span>
          </label>
          <input
            type="range"
            min="1"
            max="15"
            value={totalAmbulances}
            onChange={(e) => onTotalChange(e.target.value)}
            className="w-full accent-emerald-500 cursor-pointer"
          />
        </div>
        <div>
          <label className="block text-xs uppercase tracking-wider text-slate-400 mb-1">
            Avg On-Scene + Handover (mins)
          </label>
          <input
            type="number"
            min="5"
            max="60"
            value={onSceneMins ?? ""}
            onChange={(e) => onSceneChange(e.target.value)}
            onBlur={() => {
              if (!onSceneMins || isNaN(Number(onSceneMins))) {
                onSceneChange(20);
              }
            }}
            className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-sm text-white"
          />
        </div>
        <div className="flex flex-col justify-center">
          <span className="text-xs uppercase tracking-wider text-slate-400">
            Total City Call Rate (Λ)
          </span>
          <span className="text-lg font-bold text-emerald-400">
            {totalLambda} calls / hr
          </span>
        </div>
      </div>
    </section>
  );
}