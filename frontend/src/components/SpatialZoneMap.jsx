function getResponseColor(mins) {
  if (mins === undefined || mins === null) return "#64748b";
  if (mins <= 6) return "#10b981";
  if (mins <= 10) return "#f59e0b";
  return "#f43f5e";
}

export default function SpatialZoneMap({
  zones,
  allocation,
  zoneAvgMap,
  selectedZoneIdx,
  onSelectZone,
}) {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-base font-semibold text-white">
            Spatial Zone Map (0–10 km)
          </h2>
          <span className="text-xs text-slate-400">Click node to select</span>
        </div>

        <svg
          viewBox="0 0 400 400"
          className="w-full h-auto bg-slate-950 rounded-lg border border-slate-800"
        >
          {[1, 2, 3, 4].map((g) => (
            <g key={g}>
              <line
                x1={g * 80}
                y1={0}
                x2={g * 80}
                y2={400}
                stroke="#1e293b"
                strokeDasharray="4 4"
              />
              <line
                x1={0}
                y1={g * 80}
                x2={400}
                y2={g * 80}
                stroke="#1e293b"
                strokeDasharray="4 4"
              />
            </g>
          ))}

          {zones.map((z, idx) => {
            const cx = Math.min(365, Math.max(35, (z.x / 10) * 340 + 30));
            const cy = Math.min(365, Math.max(35, 370 - (z.y / 10) * 340));
            const ambCount = allocation[idx] ?? 0;
            const zoneAvg =
              zoneAvgMap?.[z.id] ??
              zoneAvgMap?.[String(z.id)] ??
              zoneAvgMap?.[idx] ??
              zoneAvgMap?.[String(idx)];
            const fillColor = getResponseColor(zoneAvg);
            const isSelected = selectedZoneIdx === idx;

            return (
              <g
                key={z.id}
                onClick={() => onSelectZone(idx)}
                className="cursor-pointer"
              >
                <circle
                  cx={cx}
                  cy={cy}
                  r={isSelected ? 22 : 18}
                  fill={fillColor}
                  fillOpacity={0.25}
                  stroke={isSelected ? "#ffffff" : fillColor}
                  strokeWidth={isSelected ? 2.5 : 2}
                />
                <text
                  x={cx}
                  y={cy + 4}
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="12"
                  fontWeight="bold"
                >
                  {ambCount}
                </text>
                <text
                  x={cx}
                  y={cy - 24}
                  textAnchor="middle"
                  fill="#e2e8f0"
                  fontSize="11"
                  fontWeight="600"
                >
                  {z.name}
                </text>
                {zoneAvg !== undefined && (
                  <text
                    x={cx}
                    y={cy + 33}
                    textAnchor="middle"
                    fill="#94a3b8"
                    fontSize="10"
                  >
                    {zoneAvg}m
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      <div className="flex items-center justify-between text-xs text-slate-400 mt-3 pt-2 border-t border-slate-800">
        <span>Inside number = Stationed Ambs</span>
        <span className="flex items-center gap-2">
          <span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-500" />
          &le;6m
          <span className="inline-block w-2.5 h-2.5 rounded-full bg-amber-500" />
          &le;10m
          <span className="inline-block w-2.5 h-2.5 rounded-full bg-rose-500" />
          &gt;10m
        </span>
      </div>
    </div>
  );
}