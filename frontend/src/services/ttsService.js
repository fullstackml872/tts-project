import { apiFetch } from "./api";

// Chaque fonction renvoie { ok, status, data }
export const generateAudio = (text, voice) =>
  apiFetch("/api/tts/generate", { method: "POST", body: { text, voice } });

// Historique de l'utilisateur connecté (le backend filtre par userId)
export const getHistory = () => apiFetch("/api/tts/history");
