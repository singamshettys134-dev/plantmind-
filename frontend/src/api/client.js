const BASE = "/api";

function getToken() {
  return localStorage.getItem("plantmind_token");
}

async function request(path, options = {}) {
  const token = getToken();
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      ...(options.body && !(options.body instanceof FormData) ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export const api = {
  demoLogin: () => request("/auth/demo-login", { method: "POST" }),
  register: (payload) => request("/auth/register", { method: "POST", body: JSON.stringify(payload) }),
  login: (payload) => request("/auth/login", { method: "POST", body: JSON.stringify(payload) }),

  listDocuments: () => request("/documents"),
  getDocument: (docId) => request(`/documents/${docId}`),
  uploadDocument: (formData) => request("/documents", { method: "POST", body: formData }),
  ingestText: (payload) => request("/documents", { method: "POST", body: JSON.stringify(payload) }),

  ask: (question) => request("/query", { method: "POST", body: JSON.stringify({ question }) }),
  queryHistory: () => request("/query/history"),

  listClauses: () => request("/compliance/clauses"),
  checkCompliance: (payload) => request("/compliance/check", { method: "POST", body: JSON.stringify(payload) }),
  listComplianceFlags: () => request("/compliance"),

  getGraph: () => request("/graph"),
  getStats: () => request("/stats"),
};

export { getToken };
export function setToken(token) {
  if (token) localStorage.setItem("plantmind_token", token);
  else localStorage.removeItem("plantmind_token");
}
