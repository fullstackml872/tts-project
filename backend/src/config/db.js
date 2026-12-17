import mongoose from "mongoose";

// Connexion à MongoDB Atlas. Sans base, l'API ne peut rien faire : on arrête le serveur.
export default async function connectDB() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log("✅ Connecté à MongoDB");
  } catch (err) {
    console.error("❌ Connexion MongoDB impossible :", err.message);
    process.exit(1);
  }
}
