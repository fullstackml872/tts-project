import jwt from "jsonwebtoken";

// Le "videur" de l'API : s'exécute AVANT le handler des routes protégées.
const authentifier = (req, res, next) => {
  try {
    // 1. Récupérer le token depuis le cookie (lu par cookie-parser)
    const token = req.cookies?.token;
    if (!token) {
      return res.status(401).json({ message: "Accès refusé. Token manquant." });
    }

    // 2. Vérifier la signature et l'expiration du token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // 3. Attacher l'identité de l'utilisateur à la requête
    req.userId = decoded.userId;

    // 4. Laisser passer vers la route
    next();
  } catch (error) {
    // Signature invalide, token modifié ou expiré
    res.status(401).json({ message: "Token invalide ou expiré." });
  }
};

export default authentifier;
