import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    // unique: true → MongoDB crée un index unique : impossible d'avoir deux comptes
    // avec le même email, même si deux inscriptions arrivent en même temps.
    // lowercase + trim → "Kevin@Mail.com " et "kevin@mail.com" sont le même compte.
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },

    // Contient le HASH bcrypt ("$2b$10$..."), JAMAIS le mot de passe en clair.
    password: { type: String, required: true },
  },
  { timestamps: true } // ajoute createdAt et updatedAt automatiquement
);

export default mongoose.model("User", userSchema);
