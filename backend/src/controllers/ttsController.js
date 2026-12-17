import * as ttsService from "../services/ttsService.js";

// POST /api/tts/generate
export async function generate(req, res) {
  // Ici, text est une chaîne de 1 à 5000 caractères et voice une voix autorisée (middleware de validation)
  const { text, voice } = req.body;

  const generation = await ttsService.genererAudio({
    userId: req.userId, // ← ajouté par le middleware d'authentification
    text,
    voice,
    baseUrl: `${req.protocol}://${req.get("host")}`,
  });

  if (generation.status === "failed") {
    return res.status(502).json({
      success: false,
      generationId: generation._id,
      status: generation.status,
      error: "La génération audio a échoué.",
    });
  }

  res.status(201).json({
    success: true,
    generationId: generation._id,
    status: generation.status,
    audioUrl: generation.audioUrl,
  });
}

// GET /api/tts/history
export async function history(req, res) {
  const generations = await ttsService.listerGenerations(req.userId);
  res.status(200).json({ success: true, generations });
}

// GET /api/tts/audio/:id
export async function audio(req, res) {
  const chemin = await ttsService.trouverAudio(req.params.id, req.userId);

  // 404 (et pas 403) : on ne révèle pas que l'audio d'un autre existe
  if (!chemin) {
    return res.status(404).json({ success: false, error: "Audio introuvable." });
  }
  res.sendFile(chemin);
}
