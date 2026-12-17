import "dotenv/config";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import connectDB from "./config/db.js";
import { limiterGlobal, limiterLogin } from "./middlewares/rateLimit.js";
import sanitize from "./middlewares/sanitize.js";
import errorHandler from "./middlewares/errorHandler.js";
import authRoutes from "./routes/authRoutes.js";
import ttsRoutes from "./routes/ttsRoutes.js";

const app = express();
const PORT = process.env.PORT || 4000;

// --- 1. SÉCURITÉ : HEADERS ---
// crossOriginResourcePolicy "same-site" : le lecteur <audio> du frontend (localhost:5173)
// doit pouvoir charger les MP3 de l'API (localhost:4000). Par défaut Helmet le bloque.
app.use(helmet({ crossOriginResourcePolicy: { policy: "same-site" } }));

// --- 2. SÉCURITÉ : CORS ---
app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    credentials: true, // autorise l'envoi du cookie depuis le frontend
  })
);

// --- 3. RATE LIMITING : global, puis login ---
app.use("/api", limiterGlobal);
app.use("/api/auth/login", limiterLogin);

// --- 4. PARSING : JSON (body limité à 10 Ko) et cookies ---
app.use(express.json({ limit: "10kb" }));
app.use(cookieParser()); // remplit req.cookies

// --- 5. SÉCURITÉ : INJECTION NoSQL ---
app.use(sanitize);

// --- 6. ROUTES ---
app.use("/api/auth", authRoutes);
app.use("/api/tts", ttsRoutes);

// --- 7. ERREURS (toujours en dernier) ---
app.use(errorHandler);

// Connexion à MongoDB, puis démarrage du serveur
await connectDB();
app.listen(PORT, () => {
  console.log(`🚀 API TTS sur http://localhost:${PORT}`);
});
