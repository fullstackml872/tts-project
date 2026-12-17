import { rateLimit } from "express-rate-limit";

// Global (anti-surcharge, protège aussi les crédits TTS) : 100 requêtes / 15 min par IP
export const limiterGlobal = rateLimit({
  windowMs: 15 * 60 * 1000, // fenêtre de 15 minutes
  limit: 100,
  standardHeaders: "draft-8", // headers RateLimit-* et Retry-After
  legacyHeaders: false,
  message: { message: "Trop de requêtes. Réessayez dans quelques minutes." },
});

// Login (anti brute force) : 5 tentatives ratées / 15 min par IP
export const limiterLogin = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  skipSuccessfulRequests: true, // une connexion réussie ne compte pas
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Trop de tentatives. Réessayez dans 15 minutes." },
});
