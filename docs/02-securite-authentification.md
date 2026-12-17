# Module Sécurité : authentification

> Journal de la leçon. Depuis la leçon « Organisation du projet », le backend est rangé dans `backend/src/` : les **routes** déclarent les endpoints, les **controllers** reçoivent la requête et répondent, les **services** contiennent la logique (bcrypt et JWT, appel ElevenLabs). Les liens pointent vers les fichiers actuels ; les extraits de code montrent le code au moment de la leçon.

```
backend/src/
├── models/User.js                ← Partie 1
├── services/authService.js       ← Partie 2 (bcrypt, JWT)
├── controllers/authController.js ← Partie 2 (signup, login, logout, me)
├── middlewares/auth.js           ← Partie 3
├── models/Generation.js          ← Partie 4 (champ userId)
└── routes/ttsRoutes.js           ← Partie 4 (routes protégées + historique)
frontend/src/
├── App.jsx               ← Partie 5 (routes React Router + état de connexion)
├── services/api.js       ← fetch avec credentials: "include"
├── pages/LoginPage.jsx
├── pages/RegisterPage.jsx
└── pages/TtsPage.jsx     ← app TTS + historique + déconnexion
```

Le backend est en modules ES (`import`), comme le reste du projet. La logique est celle de la leçon, seule la syntaxe change (`import` au lieu de `require`).

```bash
cd backend
npm install bcrypt jsonwebtoken cookie-parser
```

Dans `backend/.env`, ajouter une clé générée avec :

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

```
JWT_SECRET=la_cle_generee
```

---

## Partie 1 : Modèle User

Fichier : [backend/src/models/User.js](../backend/src/models/User.js)

```js
const userSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true },
  },
  { timestamps: true } // createdAt + updatedAt
);
```

**Pourquoi `unique: true` sur l'email :** l'email sert d'identifiant de connexion. Deux comptes avec le même email rendraient le login ambigu. `unique: true` crée un **index unique dans MongoDB** : même si deux inscriptions arrivent en même temps et passent toutes les deux le `findOne`, la base refuse la seconde (erreur `11000`, renvoyée en `409`). `lowercase` et `trim` évitent que `Kevin@Mail.com` et `kevin@mail.com` deviennent deux comptes.

**Le champ `password` :** il contient uniquement le hash bcrypt (`$2b$10$…`, 60 caractères), **jamais** le mot de passe en clair. Le hachage est fait dans la route signup, avant le `save()`.

---

## Partie 2 : Routes Signup et Login

Fichier : [backend/src/routes/authRoutes.js](../backend/src/routes/authRoutes.js)

Dans [app.js](../backend/src/app.js) :

```js
import cookieParser from "cookie-parser";
app.use(cookieParser()); // remplit req.cookies
app.use("/api/auth", authRoutes);
```

**POST /api/auth/signup**

```js
const utilisateurExistant = await User.findOne({ email });
if (utilisateurExistant) return res.status(409).json({ message: "Cet email est déjà utilisé." });

const salt = await bcrypt.genSalt(10);
const motDePasseHache = await bcrypt.hash(password, salt);

await new User({ email, password: motDePasseHache }).save();
res.status(201).json({ message: "Compte créé avec succès." }); // pas de mot de passe dans la réponse
```

**POST /api/auth/login**

```js
const utilisateur = await User.findOne({ email });
if (!utilisateur) return res.status(401).json({ message: "Email ou mot de passe incorrect." });

const motDePasseValide = await bcrypt.compare(password, utilisateur.password);
if (!motDePasseValide) return res.status(401).json({ message: "Email ou mot de passe incorrect." });

const token = jwt.sign({ userId: utilisateur._id }, process.env.JWT_SECRET, { expiresIn: "24h" });

res.cookie("token", token, {
  httpOnly: true,                                  // illisible par le JavaScript (XSS)
  secure: process.env.NODE_ENV === "production",   // HTTPS en prod, HTTP accepté en dev
  sameSite: "strict",                              // pas envoyé depuis un autre site (CSRF)
  maxAge: 24 * 60 * 60 * 1000,                     // 24h
});
res.status(200).json({ message: "Connexion réussie." });
```

**`secure` :** la leçon met `secure: true`. En développement on est en HTTP (`http://localhost`), et certains navigateurs refusent alors le cookie. Il est donc activé seulement quand `NODE_ENV=production`, pour ne pas avoir à le retirer puis le remettre à la main.

**Le message d'erreur identique :** que l'email n'existe pas ou que le mot de passe soit faux, la réponse est la même : `401 "Email ou mot de passe incorrect."`. Si on répondait « Aucun compte avec cet email », un attaquant pourrait tester une liste d'emails et savoir lesquels sont inscrits (énumération de comptes).

**Ajouts :**
- **Vérification de type :** `email` et `password` doivent être des chaînes non vides, sinon `400`. Cela bloque une injection du type `{"email": {"$gt": ""}}`, qui ferait sinon chercher « n'importe quel utilisateur ».
- **`POST /api/auth/logout` :** supprime le cookie avec `res.clearCookie`.
- **`GET /api/auth/me` :** route protégée qui renvoie `{ user: { id, email } }`. Le frontend s'en sert pour savoir si l'utilisateur est connecté.

---

## Partie 3 : Middleware d'authentification

Fichier : [backend/src/middlewares/auth.js](../backend/src/middlewares/auth.js)

```js
const authentifier = (req, res, next) => {
  try {
    const token = req.cookies?.token;                               // 1. cookie
    if (!token) return res.status(401).json({ message: "Accès refusé. Token manquant." });

    const decoded = jwt.verify(token, process.env.JWT_SECRET);      // 2. signature + expiration
    req.userId = decoded.userId;                                    // 3. qui fait la requête
    next();                                                         // 4. on laisse passer
  } catch (error) {
    res.status(401).json({ message: "Token invalide ou expiré." });
  }
};
```

1. **Cookie :** `cookie-parser` a lu le header `Cookie` et rempli `req.cookies`. Pas de token = pas connecté = `401`.
2. **`jwt.verify` :** recalcule la signature avec `JWT_SECRET` et contrôle `exp`. Un token modifié (par exemple `userId` changé) ou expiré lève une erreur, et le `catch` renvoie `401`.
3. **`req.userId` :** le middleware dit aux routes suivantes **qui** fait la requête. C'est ce qui permet de filtrer les données par utilisateur.
4. **`next()` :** passe la main au handler de la route.

---

## Partie 4 : Routes TTS protégées et rattachées aux utilisateurs

**A. Modèle Generation** ([backend/src/models/Generation.js](../backend/src/models/Generation.js))

```js
userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
```

**B. Routes protégées** ([backend/src/routes/ttsRoutes.js](../backend/src/routes/ttsRoutes.js)) : le middleware est placé sur **chaque** route.

```js
router.post("/generate", authentifier, async (req, res) => {
  const generation = await Generation.create({ userId: req.userId, text, voice, provider: "elevenlabs", status: "pending" });
  ...
});
```

**C. Historique filtré**

```js
router.get("/history", authentifier, async (req, res) => {
  const generations = await Generation.find({ userId: req.userId }).sort({ createdAt: -1 });
  res.status(200).json({ success: true, generations });
});
```

**Ajout : les fichiers audio aussi.** Avant, les MP3 étaient servis en statique (`/audio/<id>.mp3`) : n'importe qui ayant l'URL pouvait les écouter. Ils passent maintenant par une route protégée qui vérifie le propriétaire :

```js
router.get("/audio/:id", authentifier, async (req, res) => {
  const generation = await Generation.findOne({ _id: req.params.id, userId: req.userId, status: "completed" });
  if (!generation) return res.status(404).json({ success: false, error: "Audio introuvable." });
  res.sendFile(path.join(AUDIO_DIR, `${generation._id}.mp3`));
});
```

La route renvoie `404` et non `403`, pour ne pas révéler qu'un audio existe chez un autre utilisateur. Le lecteur `<audio>` du frontend envoie le cookie automatiquement, car le frontend et l'API sont sur le même site (`localhost`).

---

## Partie 5 : Frontend : Login, Register et routing

**CORS côté backend** ([app.js](../backend/src/app.js)) :

```js
app.use(cors({ origin: "http://localhost:5173", credentials: true }));
```

**`credentials: "include"` sur tous les fetch :** centralisé dans [frontend/src/services/api.js](../frontend/src/services/api.js) :

```js
export async function apiFetch(path, { method = "GET", body } = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    method,
    credentials: "include", // ← sans ça, le navigateur n'envoie pas le cookie
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  return { ok: res.ok, status: res.status, data: await res.json().catch(() => ({})) };
}
```

**Routing et état de connexion** ([frontend/src/App.jsx](../frontend/src/App.jsx), React Router) :

```jsx
useEffect(() => { refreshUser().finally(() => setChecking(false)); }, []); // GET /api/auth/me

<Routes>
  <Route path="/"         element={user ? <TtsPage user={user} onLogout={logout} /> : <Navigate to="/login" />} />
  <Route path="/login"    element={user ? <Navigate to="/" /> : <LoginPage onLogin={refreshUser} />} />
  <Route path="/register" element={user ? <Navigate to="/" /> : <RegisterPage />} />
</Routes>
```

- **Au chargement :** `GET /api/auth/me`. Si la réponse est 200, l'utilisateur est connecté et on affiche l'app TTS. Si c'est 401, on redirige vers `/login`.
- **[RegisterPage](../frontend/src/pages/RegisterPage.jsx) :** `POST /api/auth/signup`, puis redirection vers `/login` avec le message « Compte créé ». En cas d'erreur (409…), le message s'affiche.
- **[LoginPage](../frontend/src/pages/LoginPage.jsx) :** `POST /api/auth/login` (le cookie est posé), puis `GET /me`, puis redirection vers `/`. En cas d'erreur, on affiche « Email ou mot de passe incorrect. ».
- **[TtsPage](../frontend/src/pages/TtsPage.jsx) :** email et bouton **Déconnexion** en haut (`POST /api/auth/logout`, puis retour sur `/login`), barre de génération, et historique chargé via `GET /api/tts/history`.

---

## Partie 6 : Tests de bout en bout

Testé dans le navigateur avec deux comptes de test, contre le vrai backend, MongoDB Atlas et ElevenLabs. La navigation privée n'était pas disponible : le passage d'un compte à l'autre s'est fait avec **Déconnexion**, ce qui teste aussi le logout.

| # | Étape | Résultat |
|---|---|---|
| 1 | Ouvrir l'app sans être connecté | ✅ Redirigé vers `/login` (`/me` → 401) |
| 2 | Créer le compte de Kévin | ✅ Redirigé vers `/login` avec « Compte créé ! » |
| 3 | Se connecter (après un essai avec un mauvais mot de passe) | ✅ Mauvais mot de passe → « Email ou mot de passe incorrect. ». Bon mot de passe → app TTS, historique vide |
| 4 | Kévin génère « Audio de Kevin. » | ✅ Audio lu (via la route protégée), visible dans l'historique |
| 5 | Déconnexion, puis création du compte de Sarah | ✅ Après logout, `/api/tts/history` → 401 |
| 6 | Connexion de Sarah | ✅ Historique **vide** |
| 7 | Sarah génère « Audio de Sarah. » | ✅ Seul son audio apparaît. L'URL de l'audio de Kévin lui renvoie **404** |
| 8 | Retour sur le compte de Kévin | ✅ Seul « Audio de Kevin. » est visible |

**Vérifications complémentaires :**
- `document.cookie` est vide côté navigateur : le cookie est bien **HttpOnly**.
- En base, `password` vaut `$2b$10$…` (60 caractères) : c'est un **hash bcrypt**, jamais le mot de passe en clair.
- L'index unique sur `email` existe dans Atlas. Une réinscription avec `KEVIN.test@example.com` → `409`.
- Login avec un email inconnu → le même `401 "Email ou mot de passe incorrect."`.
- Token forgé avec une fausse signature → `401 "Token invalide ou expiré."`.
- `{"email": {"$gt": ""}}` au login → `400`.
- Sans cookie : `generate`, `history`, `audio` et `me` répondent tous `401`.

**Erreurs rencontrées et corrections :**
- **Variables d'environnement mal nommées** (`ELEVENLABS_URL`, `MONGODB_URL`) : l'API recevait une clé vide et le serveur ne trouvait pas l'URI. Corrigé en reprenant exactement les noms de `.env.example`.
- **URI Atlas sans nom de base** : les données partaient dans `test`. Corrigé en ajoutant `/tts` dans l'URI.
- **Cookie `secure: true` en HTTP local** : risque de cookie refusé en développement. `secure` dépend donc de `NODE_ENV`.
- **Fichiers audio accessibles sans connexion** (`express.static`) : remplacés par la route protégée `GET /api/tts/audio/:id`, qui vérifie le propriétaire.
- **Ancienne génération sans `userId`** (créée avant l'auth) : elle n'apparaît dans aucun historique, ce qui est normal puisqu'elle n'a pas de propriétaire. On peut la supprimer depuis Atlas.

Les comptes de test et leurs générations ont été supprimés après le test.
