const RAW_API_URL = import.meta.env.VITE_API_URL || "https://or-project-tj4g.onrender.com/api";
const CLEAN_URL = RAW_API_URL.replace(/\/+$/, "");
export const API_BASE = CLEAN_URL.endsWith("/api") ? CLEAN_URL : `${CLEAN_URL}/api`;

export async function fetchZones() {
  const res = await fetch(`${API_BASE}/zones`);
  if (!res.ok) throw new Error("Failed to fetch zones");
  return res.json();
}

export async function evaluateAllocation(payload) {
  const res = await fetch(`${API_BASE}/evaluate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error("Failed to evaluate placement");
  return res.json();
}

export async function optimizePlacement(payload) {
  const res = await fetch(`${API_BASE}/optimize`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error("Failed to optimize placement");
  return res.json();
}