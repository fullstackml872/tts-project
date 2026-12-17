import { body, validationResult } from "express-validator";
import { VOICES } from "../config/voices.js";

// S'exécute après les règles : s'il y a une erreur, on répond 400 et la route ne s'exécute pas.
export const valider = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ message: errors.array()[0].msg, errors: errors.array() });
  }
  next();
};

// ========================
//          AUTH
// ========================
// email : une chaîne, nettoyée (espaces, majuscules), au format email
const regleEmail = () =>
  body("email")
    .isString().withMessage("Email invalide.").bail()
    .trim()
    .toLowerCase()
    .isEmail().withMessage("Email invalide.");

// Inscription : on impose la règle de longueur du mot de passe
export const reglesSignup = [
  regleEmail(),
  body("password")
    .isString().withMessage("Le mot de passe doit être une chaîne de caractères.").bail()
    .isLength({ min: 6 }).withMessage("Le mot de passe doit faire au moins 6 caractères."),
];

// Connexion : on vérifie juste le type (un compte ancien peut avoir un mot de passe plus court)
export const reglesLogin = [
  regleEmail(),
  body("password")
    .isString().withMessage("Mot de passe requis.").bail()
    .notEmpty().withMessage("Mot de passe requis."),
];

// ========================
//           TTS
// ========================
export const reglesGenerate = [
  body("text")
    .isString().withMessage("Le texte doit être une chaîne de caractères.").bail()
    .trim()
    .isLength({ min: 1, max: 5000 }).withMessage("Le texte doit faire entre 1 et 5000 caractères."),
  body("voice")
    .default("default")
    .isString().withMessage("La voix doit être une chaîne de caractères.").bail()
    .isIn(Object.keys(VOICES)).withMessage("Voix non reconnue."),
];
