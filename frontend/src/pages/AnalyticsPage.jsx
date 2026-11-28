export default function AnalyticsPage({ zones, erlangC, simResult, optSummary }) {
  return (
    <div className="space-y-6">
      {/* Analytical Erlang-C Section */}
      <section className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
        <h2 className="text-lg font-semibold text-white">
          M/M/c Erlang-C Analytical Queuing Metrics
        </h2>
        {erlangC ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <div>
              <span className="text-slate-400 block text-xs">Stability</span>
              <span className="font-semibold text-white">
                {erlangC.stable ? "Stable (ρ < 1)" : "Unstable (ρ ≥ 1)"}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block text-xs">Utilization (ρ)</span>
              <span className="font-semibold text-sky-400">
                {erlangC.utilization ?? "—"}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block text-xs">Prob. of Wait (Pw)</span>
              <span className="font-semibold text-amber-400">
                {erlangC.prob_wait != null ? erlangC.prob_wait : "—"}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block text-xs">Avg Queue Wait (Wq)</span>
              <span className="font-semibold text-emerald-400">
                {erlangC.avg_queue_wait_mins != null
                  ? `${erlangC.avg_queue_wait_mins} min`
                  : "∞ (Overloaded)"}
              </span>
            </div>
          </div>
        ) : (
          <p className="text-sm text-slate-400">
            Run &ldquo;Evaluate Current&rdquo; or &ldquo;Optimize Placement&rdquo; on the Optimizer page first.
          </p>
        )}
        {erlangC?.warning && (
          <p className="text-sm text-amber-400">{erlangC.warning}</p>
        )}
      </section>

      {/* Baseline vs Optimized */}
      {optSummary && optSummary.optimal_allocation ? (
        <section className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-2">
          <h2 className="text-lg font-semibold text-white">
            Baseline (Central Hub) vs. Optimized Placement
          </h2>
          <p className="text-sm text-slate-300">
            Naive allocation{" "}
            <code className="text-slate-400">
              [{optSummary.naive_allocation?.join(", ")}]
            </code>{" "}
            gave{" "}
            <span className="font-semibold text-rose-400">
              {optSummary.naive_metrics?.avg_response_mins} min
            </span>{" "}
            avg response → Optimized{" "}
            <code className="text-emerald-300">
              [{optSummary.optimal_allocation?.join(", ")}]
            </code>{" "}
            gave{" "}
            <span className="font-semibold text-emerald-400">
              {optSummary.optimal_metrics?.avg_response_mins} min
            </span>{" "}
            (
            <span className="font-semibold text-white">
              {optSummary.response_time_reduction_pct}% reduction
            </span>
            ).
          </p>
        </section>
      ) : (
        <section className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-2">
          <h2 className="text-lg font-semibold text-white">
            Baseline (Central Hub) vs. Optimized Placement
          </h2>
          <p className="text-sm text-slate-400">
            Comparative response analysis will appear here once optimization is executed.
          </p>
        </section>
      )}

      {/* Simulation Event Trace */}
      {simResult?.event_log?.length > 0 && (
        <section className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
          <h2 className="text-lg font-semibold text-white">
            Simulation Event Trace (First 20 Events)
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="py-2 pr-4">Time (min)</th>
                  <th className="py-2 pr-4">Event</th>
                  <th className="py-2 pr-4">Amb ID</th>
                  <th className="py-2 pr-4">From Zone</th>
                  <th className="py-2 pr-4">To Zone</th>
                  <th className="py-2 pr-4">Wait (min)</th>
                  <th className="py-2 pr-4">Response (min)</th>
                </tr>
              </thead>
              <tbody>
                {simResult.event_log.slice(0, 20).map((ev, i) => (
                  <tr key={i} className="border-b border-slate-800/60">
                    <td className="py-1.5 pr-4">{ev.time_min}</td>
                    <td className="py-1.5 pr-4">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[11px] font-semibold ${
                          ev.type === "QUEUED"
                            ? "bg-amber-950 text-amber-300 border border-amber-800"
                            : "bg-emerald-950 text-emerald-300 border border-emerald-800"
                        }`}
                      >
                        {ev.type}
                      </span>
                    </td>
                    <td className="py-1.5 pr-4">
                      {ev.amb_id !== undefined ? `#${ev.amb_id}` : "—"}
                    </td>
                    <td className="py-1.5 pr-4">
                      {ev.from_zone !== undefined
                        ? zones.find((z) => z.id === ev.from_zone)?.name ||
                          zones[ev.from_zone]?.name ||
                          "—"
                        : "—"}
                    </td>
                    <td className="py-1.5 pr-4">
                      {zones.find((z) => z.id === ev.to_zone)?.name ||
                        zones[ev.to_zone]?.name ||
                        "—"}
                    </td>
                    <td className="py-1.5 pr-4">
                      {ev.wait_min !== undefined
                        ? ev.wait_min
                        : ev.queue_len !== undefined
                        ? `Queue #${ev.queue_len}`
                        : "—"}
                    </td>
                    <td className="py-1.5 pr-4">
                      {ev.response_min !== undefined ? ev.response_min : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}