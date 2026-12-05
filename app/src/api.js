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

export async function askQuestion(payload) {
  return post('/api/ai/ask/', payload);
}

export async function draftReport({ text, audioFile }) {
  if (audioFile) {
    const formData = new FormData();
    formData.append('audio', audioFile);
    if (text) formData.append('text', text);
    const res = await fetch(`${BASE}/api/ai/draft/`, {
      method: 'POST',
      body: formData,
    });
    const data = await res.json();
    return { ok: res.ok, status: res.status, data };
  }
  return post('/api/ai/draft/', { text });
}

export async function fetchProviderMe(providerKey) {
  const res = await fetch(`${BASE}/api/provider/me/`, {
    headers: { 'X-Provider-Key': providerKey },
  });
  const data = await res.json();
  return { ok: res.ok, status: res.status, data };
}

export async function fetchProviderReports(providerKey) {
  const res = await fetch(`${BASE}/api/provider/reports/`, {
    headers: { 'X-Provider-Key': providerKey },
  });
  const data = await res.json();
  return { ok: res.ok, status: res.status, data };
}

export async function updateProviderReport(providerKey, caseCode, payload) {
  const res = await fetch(`${BASE}/api/provider/reports/${encodeURIComponent(caseCode)}/`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'X-Provider-Key': providerKey,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  return { ok: res.ok, status: res.status, data };
}
