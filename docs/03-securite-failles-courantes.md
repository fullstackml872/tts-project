# Module Sécurité : leçon 2, failles courantes

> Journal de la leçon. Depuis la leçon « Organisation du projet », le backend est rangé dans `backend/src/` : les **routes** déclarent les endpoints, les **controllers** reçoivent la requête et répondent, les **services** contiennent la logique (bcrypt et JWT, appel ElevenLabs). Les liens pointent vers les fichiers actuels ; les extraits de code montrent le code au moment de la leçon.

```bash
cd backend
npm install helmet express-rate-limit express-validator express-mongo-sanitize
```

## Partie 1 : Audit de départ

| Question | Avant | Constat |
|---|---|---|
| Headers de sécurité ? | ❌ | Aucun. En plus, `X-Powered-By: Express` annonce la technologie utilisée. |
| Limite de requêtes ? | ❌ | 10 logins en rafale → 10 traités. Un script pouvait tester des milliers de mots de passe. |
| `text` validé ? | ⚠️ | Le type était vérifié (chaîne non vide), mais **sans longueur max** : 90 000 caractères partaient chez ElevenLabs. |
| Body géant ? | ⚠️ | Refusé au-delà de 100 Ko (limite par défaut), mais avec une **page HTML contenant la stack trace et les chemins du serveur** (fuite d'informations). |
| Opérateurs `$ne`, `$gt` ? | ⚠️ | Login et signup vérifiaient le type (leçon 1) et `bcrypt.compare` refuse les objets, mais il n'y avait aucun nettoyage global. |
| `.env` / `.env.example` ? | ✅ | `.env` dans le `.gitignore`, `.env.example` sans vraies valeurs. |

## Partie 2 : Helmet

Placé **en premier** dans [app.js](../backend/src/app.js), pour que toutes les réponses (erreurs comprises) portent les headers :

```js
app.use(helmet({ crossOriginResourcePolicy: { policy: "same-site" } }));
```

Headers observés après l'ajout (`curl -D - http://localhost:4000/api/auth/me`) :

```
Content-Security-Policy: default-src 'self';base-uri 'self';font-src 'self' https: data:;form-action 'self';frame-ancestors 'self';img-src 'self' data:;object-src 'none';script-src 'self';script-src-attr 'none';style-src 'self' https: 'unsafe-inline';upgrade-insecure-requests
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Resource-Policy: same-site
Origin-Agent-Cluster: ?1
Referrer-Policy: no-referrer
Strict-Transport-Security: max-age=31536000; includeSubDomains
X-Content-Type-Options: nosniff
X-DNS-Prefetch-Control: off
X-Download-Options: noopen
X-Frame-Options: SAMEORIGIN
X-Permitted-Cross-Domain-Policies: none
X-XSS-Protection: 0
```

`X-Powered-By` a disparu.

- **`Content-Security-Policy`** : liste les sources autorisées pour les scripts, styles et images. Un script injecté (XSS) qui ne vient pas d'une source autorisée ne s'exécute pas.
- **`X-Frame-Options: SAMEORIGIN`** : la page ne peut pas être affichée dans une iframe d'un autre site, ce qui bloque le clickjacking.
- **`Strict-Transport-Security`** : une fois le site visité en HTTPS, le navigateur refuse le HTTP pendant un an. Ignoré en HTTP local, il sert en production.
- **`X-Content-Type-Options: nosniff`** : le navigateur respecte le type déclaré et n'exécute pas un fichier texte comme du JavaScript.

**Le réglage `crossOriginResourcePolicy: "same-site"` :** par défaut, Helmet envoie `same-origin`, ce qui interdit à une autre origine de charger les fichiers de l'API. Or le lecteur `<audio>` du frontend (`localhost:5173`) charge les MP3 de l'API (`localhost:4000`) : avec le réglage par défaut, l'audio ne se lirait plus. `same-site` autorise le même site (`localhost`) et bloque les autres. Vérifié dans le navigateur : les MP3 se chargent.

## Partie 3 : Rate limiting

```js
import { rateLimit } from "express-rate-limit";

const limiterGlobal = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 100,
  standardHeaders: "draft-8", legacyHeaders: false,
  message: { message: "Trop de requêtes. Réessayez dans quelques minutes." },
});
app.use("/api", limiterGlobal);

const limiterLogin = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 5,
  skipSuccessfulRequests: true,   // seules les tentatives ratées comptent
  standardHeaders: "draft-8", legacyHeaders: false,
  message: { message: "Trop de tentatives. Réessayez dans 15 minutes." },
});
app.use("/api/auth/login", limiterLogin);
```

- **Placement :** après `cors()`. Sinon, la réponse 429 n'aurait pas les headers CORS et le frontend ne pourrait pas lire le message.
- **`skipSuccessfulRequests` :** un attaquant reste bloqué après 5 échecs, mais un vrai utilisateur qui se connecte plusieurs fois n'est pas pénalisé.
- **`limit` :** c'est le nouveau nom de l'option `max` de la leçon (même rôle).

**Test : 6 logins avec un mauvais mot de passe**

```
Tentative 1 à 5 → 401 {"message":"Email ou mot de passe incorrect."}
Tentative 6     → 429 {"message":"Trop de tentatives. Réessayez dans 15 minutes."}

HTTP/1.1 429 Too Many Requests
RateLimit-Policy: "5-in-15min"; q=5; w=900
Retry-After: 900
```

Dans l'interface, la 6e tentative affiche « Trop de tentatives. Réessayez dans 15 minutes. ».

Les compteurs sont gardés en mémoire : ils repartent à zéro au redémarrage du serveur. En production avec plusieurs serveurs, on utiliserait un store partagé (Redis).

## Partie 4 : Validation avec express-validator

Middleware commun [middlewares/validate.js](../backend/src/middlewares/validate.js) : s'il y a des erreurs, il répond `400 { message, errors }` et la route ne s'exécute pas.

**Route TTS** (règles dans [middlewares/validate.js](../backend/src/middlewares/validate.js), branchées dans [routes/ttsRoutes.js](../backend/src/routes/ttsRoutes.js)) :

```js
const reglesGenerate = [
  body("text")
    .isString().withMessage("Le texte doit être une chaîne de caractères.").bail()
    .trim()
    .isLength({ min: 1, max: 5000 }).withMessage("Le texte doit faire entre 1 et 5000 caractères."),
  body("voice")
    .default("default")
    .isString().withMessage("La voix doit être une chaîne de caractères.").bail()
    .isIn(Object.keys(VOICES)).withMessage("Voix non reconnue."),
];
router.post("/generate", authentifier, reglesGenerate, valider, async (req, res) => { ... });
```

**Routes auth** (même fichier [middlewares/validate.js](../backend/src/middlewares/validate.js), branchées dans [routes/authRoutes.js](../backend/src/routes/authRoutes.js)) :

```js
const regleEmail = () => body("email").isString().bail().trim().toLowerCase().isEmail();
const reglesSignup = [regleEmail(), body("password").isString().bail().isLength({ min: 6 })];
const reglesLogin  = [regleEmail(), body("password").isString().bail().notEmpty()];
```

- **Mot de passe ≥ 6 caractères seulement à l'inscription :** si la règle s'appliquait au login, un compte créé avant elle avec un mot de passe plus court ne pourrait plus se connecter.
- **Pas de `normalizeEmail()` :** pour Gmail, il supprime les points (`jean.dupont@gmail.com` devient `jeandupont@gmail.com`), ce qui casserait la connexion des comptes existants. On se limite à `trim` et `toLowerCase`.
- **Côté frontend**, `maxLength={5000}` et `minLength={6}` aident l'utilisateur, mais seul le backend fait autorité.

**Tests :**

| Requête | Résultat |
|---|---|
| signup, body vide | 400 « Email invalide. » |
| signup, `email: "pas-un-email"` | 400 « Email invalide. » |
| signup, `password: "123"` | 400 « Le mot de passe doit faire au moins 6 caractères. » |
| generate, body vide | 400 « Le texte doit être une chaîne de caractères. » |
| generate, `text: {}` / `["a"]` / `12345` | 400 « Le texte doit être une chaîne de caractères. » |
| generate, `text: "     "` | 400 « Le texte doit faire entre 1 et 5000 caractères. » |
| generate, `text` de 50 000 caractères (limite du body à 100 Ko) | 400 « Le texte doit faire entre 1 et 5000 caractères. » |
| generate, `voice: "robot"` | 400 « Voix non reconnue. » |
| generate, `voice: {"$ne":"x"}` | 400 « La voix doit être une chaîne de caractères. » |

Aucune de ces requêtes n'atteint ElevenLabs : 0 crédit dépensé.

## Partie 5 : Injections NoSQL et taille du body

```js
app.use(express.json({ limit: "10kb" }));
app.use(cookieParser());

// app.use(mongoSanitize()) plante avec Express 5 → on utilise sa fonction sanitize() sur le body
app.use((req, res, next) => {
  if (req.body) mongoSanitize.sanitize(req.body);
  next();
});
```

**Pourquoi pas `app.use(mongoSanitize())` :** testé avec Express 5, chaque requête renvoie 500 `Cannot set property query of #<IncomingMessage> which has only a getter`. La librairie remplace `req.query`, qui est en lecture seule depuis Express 5, et elle n'est plus mise à jour depuis 2022. Sa fonction `sanitize()` marche, on l'applique donc au body. Express 5 ne crée plus d'objets imbriqués à partir de l'URL (`?email[$ne]=x` reste une simple chaîne), donc `req.query` n'est pas un vecteur.

**Pourquoi on était déjà en partie protégé :** le mot de passe n'est jamais cherché dans MongoDB. On récupère l'utilisateur par email, puis `bcrypt.compare()` compare le hash. Or `bcrypt.compare({ $ne: "" }, hash)` lève `data and hash must be strings` : impossible de se connecter avec un opérateur. Le sanitize reste une **défense en profondeur** : le jour où une nouvelle route fera un `findOne(req.body…)` direct, il neutralisera l'opérateur.

**Tests :**

| Requête | Avant (leçon 1) | Maintenant |
|---|---|---|
| login, `password: {"$ne": ""}` | 400 (vérification de type) | 400 « Mot de passe requis. » : la validation reçoit `"value": {}`, le `$ne` a été **supprimé** par le sanitize |
| login, `email: {"$gt": ""}` | 400 | 400 « Email invalide. » (`"value": {}`) |
| body de 50 000 caractères (> 10 Ko) | 400 (validation) | **413** « Requête trop volumineuse. », refusé avant même la lecture du JSON |
| body de 200 Ko | 413 en **page HTML avec stack trace** | 413 en JSON, sans détails internes |
| JSON mal formé | page HTML d'erreur | 400 « Requête invalide. » |

Le gestionnaire d'erreurs ([middlewares/errorHandler.js](../backend/src/middlewares/errorHandler.js)), branché en dernier dans `app.js`, répond toujours en JSON et ne renvoie jamais la stack trace ni les chemins du serveur.

## Partie 6 : Configuration finale

Fichier complet : [backend/src/app.js](../backend/src/app.js). Ordre des middlewares :

```
1. helmet()                     ← headers de sécurité
2. cors()                       ← origine autorisée + cookies
3. rateLimit global  (/api)     ← 100 req / 15 min
4. rateLimit login   (/api/auth/login) ← 5 échecs / 15 min
5. express.json({ limit: "10kb" })
6. cookieParser()
7. sanitize du body             ← clés "$..." supprimées
8. routes /api/auth, /api/tts
9. gestionnaire d'erreurs JSON
```

**Checklist :**

- ✅ `helmet()` : 12 headers de sécurité dans chaque réponse, `X-Powered-By` supprimé.
- ✅ Rate limiting global : 100 req / 15 min sur `/api`.
- ✅ Rate limiting login : 5 échecs / 15 min, la 6e tentative renvoie **429** avec `Retry-After: 900`.
- ✅ Opérateurs `$` supprimés du body (`{"$ne": ""}` → `{}`).
- ✅ `express.json({ limit: "10kb" })` : body trop gros → 413.
- ✅ `express-validator` sur `/api/tts/generate`, `/api/auth/signup` et `/api/auth/login`.
- ✅ `.env` dans le `.gitignore` (le projet n'est pas encore un dépôt Git : à vérifier au premier `git status`, `.env` ne doit pas apparaître).
- ✅ `.env.example` sans vraies valeurs.
- ✅ `npm audit` : **0 vulnérabilité**, backend comme frontend.
- ✅ Non-régression : connexion, génération et lecture audio vérifiées dans le navigateur avec Helmet actif.
