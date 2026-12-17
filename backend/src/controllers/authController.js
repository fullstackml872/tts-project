import * as authService from "../services/authService.js";

// Options du cookie qui transporte le JWT
const cookieOptions = {
  httpOnly: true, // invisible pour le JavaScript du navigateur (protection XSS)
  secure: process.env.NODE_ENV === "production", // HTTPS obligatoire en prod ; en dev on est en HTTP
  sameSite: "strict", // pas envoyé depuis un autre site (protection CSRF)
};

// POST /api/auth/signup
export async function signup(req, res) {
  const utilisateur = await authService.inscrire(req.body.email, req.body.password);
  if (!utilisateur) {
    return res.status(409).json({ message: "Cet email est déjà utilisé." });
  }
  // On ne renvoie jamais le mot de passe, même haché
  res.status(201).json({ message: "Compte créé avec succès." });
}

// POST /api/auth/login
export async function login(req, res) {
  const token = await authService.connecter(req.body.email, req.body.password);
  if (!token) {
    // Même message que l'email soit inconnu ou le mot de passe faux
    return res.status(401).json({ message: "Email ou mot de passe incorrect." });
  }
  // Le JWT voyage dans un cookie HttpOnly
  res.cookie("token", token, { ...cookieOptions, maxAge: 24 * 60 * 60 * 1000 });
  res.status(200).json({ message: "Connexion réussie." });
}

// POST /api/auth/logout
export function logout(req, res) {
  res.clearCookie("token", cookieOptions);
  res.status(200).json({ message: "Déconnexion réussie." });
}

// GET /api/auth/me
export async function me(req, res) {
  const utilisateur = await authService.trouverUtilisateur(req.userId);
  if (!utilisateur) {
    return res.status(401).json({ message: "Utilisateur introuvable." });
  }
  res.status(200).json({ user: { id: utilisateur._id, email: utilisateur.email } });
}
