import axios from "axios";
import mongoose from "mongoose";
import fs from "node:fs/promises";
import path from "node:path";
import Generation from "../models/Generation.js";
import { VOICES } from "../config/voices.js";

const ELEVENLABS_URL = "https://api.elevenlabs.io/v1/text-to-speech";

// Les MP3 sont rangés dans backend/audio/ (ignoré par Git)
const AUDIO_DIR = path.join(import.meta.dirname, "..", "..", "audio");
const cheminAudio = (id) => path.join(AUDIO_DIR, `${id}.mp3`);

// Appelle ElevenLabs et renvoie le MP3 (binaire)
async function synthetiser(text, voiceId) {
  const response = await axios.post(
    `${ELEVENLABS_URL}/${voiceId}`,
    { text, model_id: "eleven_multilingual_v2" },
    {
      params: { output_format: "mp3_44100_128" },
      headers: {
        "xi-api-key": process.env.ELEVENLABS_API_KEY,
        "Content-Type": "application/json",
        Accept: "audio/mpeg",
      },
      responseType: "arraybuffer", // on reçoit du binaire (MP3), pas du JSON
    }
  );
  return response.data;
}

// Génération complète : document "pending" → ElevenLabs → fichier MP3 → "completed" (ou "failed")
export async function genererAudio({ userId, text, voice, baseUrl }) {
  // 1. Créer le document en base, rattaché à l'utilisateur connecté
  const generation = await Generation.create({
    userId,
    text,
    voice,
    provider: "elevenlabs",
    status: "pending",
  });

  try {
    // 2. Appeler l'API TTS puis enregistrer le son sur le disque
    const mp3 = await synthetiser(text, VOICES[voice]);
    await fs.mkdir(AUDIO_DIR, { recursive: true });
    await fs.writeFile(cheminAudio(generation._id), mp3);

    generation.status = "completed";
    generation.audioUrl = `${baseUrl}/api/tts/audio/${generation._id}`;
  } catch (err) {
    // En cas d'échec : on trace l'erreur et on passe le document en "failed"
    const detail = err.response
      ? `${err.response.status} ${Buffer.from(err.response.data).toString()}`
      : err.message;
    console.error("❌ Erreur génération TTS :", detail);
    generation.status = "failed";
  }

  // 3. Mettre à jour le document en base
  await generation.save();
  return generation;
}

// Uniquement les générations de l'utilisateur connecté
export function listerGenerations(userId) {
  return Generation.find({ userId }) // ← le filtre clé
    .sort({ createdAt: -1 })
    .select("text voice status audioUrl createdAt");
}

// Chemin du MP3 si la génération existe ET appartient à l'utilisateur, sinon null
export async function trouverAudio(id, userId) {
  if (!mongoose.isValidObjectId(id)) return null;
  const generation = await Generation.findOne({ _id: id, userId, status: "completed" });
  return generation ? cheminAudio(generation._id) : null;
}
