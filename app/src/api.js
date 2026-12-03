const BASE = import.meta.env.VITE_API_URL ?? '';

async function post(path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  return { ok: res.ok, status: res.status, data };
}

async function get(path) {
  const res = await fetch(`${BASE}${path}`);
  const data = await res.json();
  return { ok: res.ok, status: res.status, data };
}

export async function submitReport(payload) {
  return post('/api/reports/', payload);
}

export async function fetchSuggestions(payload) {
  return post('/api/suggestions/', payload);
}

export async function fetchStatus(caseCode) {
  return get(`/api/reports/${encodeURIComponent(caseCode)}/status/`);
}

export async function fetchDirectory(region) {
  const qs = region ? `?region=${encodeURIComponent(region)}` : '';
  return get(`/api/directory/${qs}`);
}
