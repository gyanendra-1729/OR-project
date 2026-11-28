const API_BASE = "http://127.0.0.1:8000/api";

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