import mongoSanitize from "express-mongo-sanitize";

// Supprime les clés qui commencent par "$" (opérateurs MongoDB) dans le body : {"$ne": ""} → {}
// app.use(mongoSanitize()) plante avec Express 5 (req.query y est en lecture seule),
// on utilise donc directement sa fonction de nettoyage.
// (Express 5 ne crée pas d'objets imbriqués depuis l'URL, donc req.query n'est pas exposé.)
const sanitize = (req, res, next) => {
  if (req.body) mongoSanitize.sanitize(req.body);
  next();
};

export default sanitize;
