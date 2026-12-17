import mongoose from "mongoose";

// Une "Generation" = les MÉTADONNÉES d'une demande de synthèse vocale.
// Le fichier audio lui-même n'est PAS stocké en base : on ne garde que son URL.
const generationSchema = new mongoose.Schema({
  // Propriétaire de la génération (ajouté par le middleware via req.userId)
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  text: { type: String, required: true, trim: true },
  voice: { type: String, default: "default" },
  provider: { type: String, required: true },
  status: {
    type: String,
    enum: ["pending", "completed", "failed"],
    default: "pending",
  },
  audioUrl: { type: String, default: null },
  createdAt: { type: Date, default: Date.now },
});

export default mongoose.model("Generation", generationSchema);
