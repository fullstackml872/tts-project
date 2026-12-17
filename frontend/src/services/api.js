// URL du backend : lue dans frontend/.env (VITE_API_URL), sinon l'API locale
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:4000";

// Tous les appels au backend passent par ici.
// credentials: "include" → le navigateur envoie le cookie HttpOnly (sinon : 401).
export async function apiFetch(path, { method = "GET", body } = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    method,
    credentials: "include", // ← INDISPENSABLE
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}
