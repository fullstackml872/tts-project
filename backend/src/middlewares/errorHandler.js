// Dernier middleware : toujours du JSON, jamais de stack trace ni de chemins du serveur.
// Express 5 y envoie aussi les erreurs des fonctions async (ex. base de données indisponible).
const errorHandler = (err, req, res, next) => {
  const status = err.status || err.statusCode || 500;
  if (status >= 500) console.error(err);

  const messages = { 400: "Requête invalide.", 413: "Requête trop volumineuse." };
  res
    .status(status)
    .json({ message: messages[status] || (status < 500 ? "Requête refusée." : "Erreur serveur.") });
};

export default errorHandler;
