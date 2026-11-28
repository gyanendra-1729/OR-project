export default function ZoneComparisonChart({ zones, optSummary }) {
  if (zones.length === 0) return null;

  if (!optSummary || !optSummary.optimal_metrics) {
    return (
      <section className="bg-slate-900 border border-slate-800 rounded-xl p-5 text-center text-slate-400 text-sm">
        <h2 className="text-lg font-semibold text-white mb-2">
          Per-Zone Avg Response Time: Naive vs. Optimized
        </h2>
        <p>
          Click <span className="text-emerald-400 font-semibold">&ldquo;Optimize Placement&rdquo;</span> to generate comparative response time graphs across all municipal zones.
        </p>
      </section>
    );
  }

  const naiveZoneMap = optSummary.naive_metrics?.zone_avg_response || {};
  const optZoneMap = optSummary.optimal_metrics?.zone_avg_response || {};

  const getZoneVal = (map, zone, idx) =>
    map[zone.id] ?? map[String(zone.id)] ?? map[idx] ?? map[String(idx)] ?? 0;

  const maxVal = Math.max(
    12,
    ...zones.map((z, i) =>
      Math.max(getZoneVal(naiveZoneMap, z, i), getZoneVal(optZoneMap, z, i))
    )
  );

  const chartWidth = 640;
  const chartHeight = 230;
  const padLeft = 40;
  const padBottom = 36;
  const padTop = 20;
  const plotW = chartWidth - padLeft - 16;
  const plotH = chartHeight - padTop - padBottom;
  const groupW = plotW / zones.length;
  const barW = Math.min(20, groupW * 0.3);

  return (
    <section className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <h2 className="text-lg font-semibold text-white">
          Per-Zone Avg Response Time: Naive vs. Optimized
        </h2>
        <div className="flex items-center gap-4 text-xs text-slate-300">
          <span className="flex items-center gap-1.5">
            <span className="inline-block w-3 h-3 rounded-sm bg-rose-500" />
            Naive (Central)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block w-3 h-3 rounded-sm bg-emerald-500" />
            Optimized
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${chartWidth} ${chartHeight}`}
        className="w-full h-auto bg-slate-950 rounded-lg border border-slate-800"
      >
        {[0, 0.25, 0.5, 0.75, 1].map((t, idx) => {
          const y = padTop + plotH * (1 - t);
          const val = (maxVal * t).toFixed(0);
          return (
            <g key={idx}>
              <line
                x1={padLeft}
                y1={y}
                x2={chartWidth - 16}
                y2={y}
                stroke="#1e293b"
                strokeDasharray="3 3"
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                fill="#94a3b8"
                fontSize="10"
              >
                {val}m
              </text>
            </g>
          );
        })}

        {zones.map((z, i) => {
          const nVal = getZoneVal(naiveZoneMap, z, i);
          const oVal = getZoneVal(optZoneMap, z, i);
          const nH = (nVal / maxVal) * plotH;
          const oH = (oVal / maxVal) * plotH;
          const centerX = padLeft + i * groupW + groupW / 2;

          return (
            <g key={z.id}>
              <rect
                x={centerX - barW - 2}
                y={padTop + plotH - nH}
                width={barW}
                height={nH}
                rx="2"
                fill="#f43f5e"
              />
              <rect
                x={centerX + 2}
                y={padTop + plotH - oH}
                width={barW}
                height={oH}
                rx="2"
                fill="#10b981"
              />
              <text
                x={centerX}
                y={chartHeight - 12}
                textAnchor="middle"
                fill="#cbd5e1"
                fontSize="10"
              >
                {z.name.slice(0, 8)}
              </text>
            </g>
          );
        })}
      </svg>
    </section>
  );
}