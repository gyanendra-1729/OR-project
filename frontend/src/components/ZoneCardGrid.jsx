export default function ZoneCardGrid({
  zones,
  allocation,
  zoneAvgMap,
  selectedZoneIdx,
  onSelectZone,
  onAdjustAmb,
  onLambdaChange,
}) {
  return (
    <div className="space-y-3">
      <h2 className="text-lg font-semibold text-white">
        City Zones & Station Allocation
      </h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {zones.map((zone, idx) => {
          const ambCount = allocation[idx] ?? 0;
          const zoneAvg =
            zoneAvgMap?.[zone.id] ??
            zoneAvgMap?.[String(zone.id)] ??
            zoneAvgMap?.[idx] ??
            zoneAvgMap?.[String(idx)];
          const isSelected = selectedZoneIdx === idx;

          return (
            <div
              key={zone.id}
              onClick={() => onSelectZone(idx)}
              className={`bg-slate-900 rounded-xl p-4 flex flex-col justify-between gap-3 border cursor-pointer ${
                isSelected ? "border-emerald-500" : "border-slate-800"
              }`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-semibold text-white">{zone.name}</h3>
                  <p className="text-xs text-slate-400">
                    Coords: ({zone.x}, {zone.y}) km
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-950 text-emerald-300 border border-emerald-800">
                  {ambCount} {ambCount === 1 ? "Amb" : "Ambs"}
                </span>
              </div>

              <div
                className="flex items-center justify-between text-sm"
                onClick={(e) => e.stopPropagation()}
              >
                <label className="text-slate-400">Arrival λ (calls/hr):</label>
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  value={zone.lambda_rate ?? ""}
                  onChange={(e) => onLambdaChange(idx, e.target.value)}
                  onBlur={() => {
                    if (!zone.lambda_rate || isNaN(Number(zone.lambda_rate))) {
                      onLambdaChange(idx, 1.0);
                    }
                  }}
                  className="w-20 bg-slate-950 border border-slate-700 rounded px-2 py-1 text-right text-white"
                />
              </div>

              <div
                className="flex items-center justify-between pt-2 border-t border-slate-800"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="text-xs text-slate-400">
                  Avg Response:{" "}
                  <span className="text-white font-semibold">
                    {zoneAvg !== undefined ? `${zoneAvg} min` : "—"}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => onAdjustAmb(idx, -1)}
                    className="w-7 h-7 rounded bg-slate-800 hover:bg-slate-700 text-white font-bold cursor-pointer"
                  >
                    -
                  </button>
                  <button
                    onClick={() => onAdjustAmb(idx, 1)}
                    className="w-7 h-7 rounded bg-slate-800 hover:bg-slate-700 text-white font-bold cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}