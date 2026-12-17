import { Router } from "express";
import authentifier from "../middlewares/auth.js";
import { valider, reglesGenerate } from "../middlewares/validate.js";
import * as ttsController from "../controllers/ttsController.js";

const router = Router();

// Toutes les routes TTS sont protégées : il faut être connecté
router.post("/generate", authentifier, reglesGenerate, valider, ttsController.generate);
router.get("/history", authentifier, ttsController.history);
router.get("/audio/:id", authentifier, ttsController.audio);

export default router;
