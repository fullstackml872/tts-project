import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import User from "../models/User.js";

// Crée un compte. Renvoie null si l'email est déjà utilisé.
export async function inscrire(email, password) {
  // 1. Vérifier que l'email n'est pas déjà utilisé
  const utilisateurExistant = await User.findOne({ email });
  if (utilisateurExistant) return null;

  // 2. Hacher le mot de passe (bcrypt ajoute le sel automatiquement)
  const salt = await bcrypt.genSalt(10);
  const motDePasseHache = await bcrypt.hash(password, salt);

  // 3. Créer l'utilisateur en base avec le HASH
  try {
    return await User.create({ email, password: motDePasseHache });
  } catch (error) {
    // Deux inscriptions simultanées : l'index unique bloque la 2e
    if (error.code === 11000) return null;
    throw error;
  }
}

// Vérifie les identifiants. Renvoie un JWT valable 24h, ou null si l'email ou le mot de passe est faux.
export async function connecter(email, password) {
  // 1. Chercher l'utilisateur par email
  const utilisateur = await User.findOne({ email });
  if (!utilisateur) return null;

  // 2. Comparer le mot de passe avec le hash stocké
  const motDePasseValide = await bcrypt.compare(password, utilisateur.password);
  if (!motDePasseValide) return null;

  // 3. Générer un JWT signé
  return jwt.sign({ userId: utilisateur._id }, process.env.JWT_SECRET, { expiresIn: "24h" });
}

// Utilisateur connecté, sans son mot de passe
export function trouverUtilisateur(userId) {
  return User.findById(userId).select("-password");
}
