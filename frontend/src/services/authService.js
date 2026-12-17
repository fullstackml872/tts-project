import { apiFetch } from "./api";

// Chaque fonction renvoie { ok, status, data }
export const signup = (email, password) =>
  apiFetch("/api/auth/signup", { method: "POST", body: { email, password } });

export const login = (email, password) =>
  apiFetch("/api/auth/login", { method: "POST", body: { email, password } });

export const logout = () => apiFetch("/api/auth/logout", { method: "POST" });

// Utilisateur connecté (grâce au cookie), sinon 401
export const getMe = () => apiFetch("/api/auth/me");
