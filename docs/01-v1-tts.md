# Projet TTS : V1

> Journal de la leçon. Depuis la leçon « Organisation du projet », le backend est rangé dans `backend/src/` : les **routes** déclarent les endpoints, les **controllers** reçoivent la requête et répondent, les **services** contiennent la logique (bcrypt et JWT, appel ElevenLabs). Les liens pointent vers les fichiers actuels ; les extraits de code montrent le code au moment de la leçon.

Flux de la V1 :

```
React (textarea + Generate)
   │  POST /api/tts/generate  { text, voice }
   ▼
Express ──► MongoDB Atlas : crée le document (status "pending")
   │
   ├──► ElevenLabs : envoie le texte, reçoit un MP3
   │
   ├──► disque : backend/audio/<id>.mp3
   ├──► MongoDB : met à jour (status "completed", audioUrl)
   ▼
React ◄── { success, generationId, status, audioUrl } → lecteur <audio>
```

```
tts-project/
├── frontend/src/components/TextToSpeechForm.jsx   ← Partie 1 (+ appel backend, Partie 6)
├── backend/src/models/Generation.js               ← Partie 2
├── backend/src/app.js                             ← Partie 3
├── backend/src/services/ttsService.js             ← Partie 6 (+ routes/ et controllers/)
└── provider-test/test_elevenlabs.py               ← Partie 5
```

---

## Partie 1 : Composant frontend

Fichier : [frontend/src/components/TextToSpeechForm.jsx](../frontend/src/components/TextToSpeechForm.jsx)

Interface centrée façon ChatGPT, construite avec Tailwind CSS et les composants **shadcn/ui** `Input` et `Button` :

- un `Input` relié au state `text` ;
- un bouton bleu `Generate` (flèche vers le haut) à droite du champ, désactivé si le texte est vide. `Entrée` envoie aussi le formulaire ;
- un choix de voix relié au state `voice` (`default`, `sarah`, `charlie`), sous forme de boutons.

Installation de shadcn dans le projet Vite :

```bash
npm install tailwindcss @tailwindcss/vite   # + alias "@" dans vite.config.js et jsconfig.json
npx shadcn@latest init -t vite -b radix -p nova
npx shadcn@latest add input                  # button est ajouté par init
```

```jsx
const [text, setText] = useState("")
const [voice, setVoice] = useState("default")
```

Le clic sur `Generate` envoie `{ text, voice }` au backend (branchement fait en Partie 6).

---

## Partie 2 : MongoDB Atlas et schéma Mongoose

### Créer la base sur Atlas

1. Créer un compte sur [cloud.mongodb.com](https://cloud.mongodb.com) puis un **projet** (ex. `tts-project`).
2. **Create cluster** → choisir le niveau gratuit **M0 (Free)**, un provider et une région proches (ex. AWS / Paris ou Frankfurt).
3. **Database Access** → créer un utilisateur de base de données (identifiant + mot de passe) avec le rôle *Read and write to any database*.
4. **Network Access** → ajouter son IP (*Add current IP address*). En formation, `0.0.0.0/0` dépanne, mais c'est ouvert à tous.
5. **Connect → Drivers → Node.js** → copier l'URI de connexion :
   ```
   mongodb+srv://<user>:<password>@<cluster>.mongodb.net/?retryWrites=true&w=majority
   ```
6. Ajouter le nom de la base (`tts`) après `.mongodb.net/` et coller l'URI dans `backend/.env` (variable `MONGODB_URI`).
   La base `tts` et la collection `generations` sont créées automatiquement au premier enregistrement.

### Schéma retenu

Fichier : [backend/src/models/Generation.js](../backend/src/models/Generation.js)

```js
const generationSchema = new mongoose.Schema({
  text:      { type: String, required: true, trim: true },
  voice:     { type: String, default: "default" },
  provider:  { type: String, required: true },          // "elevenlabs"
  status:    { type: String, enum: ["pending", "completed", "failed"], default: "pending" },
  audioUrl:  { type: String, default: null },
  createdAt: { type: Date, default: Date.now },
});
```

| Champ | Rôle |
|---|---|
| `text` | le texte saisi par l'utilisateur |
| `voice` | la voix choisie dans le frontend |
| `provider` | le service TTS utilisé (permet d'en changer plus tard) |
| `status` | `pending` → `completed` ou `failed` : on sait où en est chaque génération |
| `audioUrl` | où trouver le fichier audio, `null` tant qu'il n'existe pas |
| `createdAt` | date de la demande |

### Métadonnées et fichier audio

MongoDB ne stocke que des **données structurées** (les métadonnées). Le MP3 est un fichier binaire : il n'a rien à faire dans un document.
En V1, il est écrit sur le disque du backend (`backend/audio/`) et servi en statique. La base ne garde que son **URL**.
Plus tard, on remplacera le disque par un stockage adapté (S3, Cloudinary, Vercel Blob…) sans toucher au schéma : seule la valeur de `audioUrl` changera.

---

## Partie 3 : API Express

### Dépendances

```bash
cd backend
npm install express mongoose dotenv axios cors
```

| Paquet | Rôle |
|---|---|
| `express` | serveur HTTP et routes |
| `mongoose` | connexion MongoDB et modèles |
| `dotenv` | lit le fichier `.env` (URI Mongo, clé API) |
| `axios` | appels HTTP vers le provider TTS |
| `cors` | autorise le frontend (port 5173) à appeler l'API (port 4000) |

### Squelette du serveur

Fichier : [backend/src/app.js](../backend/src/app.js)

```js
import "dotenv/config";
import path from "node:path";
import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import ttsRoutes from "./routes/tts.js";

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors({ origin: process.env.CLIENT_URL || "http://localhost:5173" }));
app.use(express.json());                                   // lit le body JSON
app.use("/audio", express.static(path.join(import.meta.dirname, "audio")));  // sert les MP3
app.use("/api/tts", ttsRoutes);                            // → POST /api/tts/generate

try {
  await mongoose.connect(process.env.MONGODB_URI);
  app.listen(PORT, () => console.log(`API TTS sur http://localhost:${PORT}`));
} catch (err) {
  console.error("Connexion MongoDB impossible :", err.message);
  process.exit(1);
}
```

Le serveur ne démarre **qu'une fois MongoDB connecté** : pas de route qui tourne sans base.

### Structure de la route principale

```js
router.post("/generate", async (req, res) => {
  // 1. valider text / voice
  // 2. créer le document en base (pending)
  // 3. appeler le provider TTS
  // 4. enregistrer le MP3
  // 5. mettre à jour le document (completed + audioUrl)
  // 6. répondre au frontend
});
```

(Code complet en Partie 6.)

---

## Partie 4 : Provider TTS : ElevenLabs

| | |
|---|---|
| **Provider** | [ElevenLabs](https://elevenlabs.io) |
| **Free tier** | Oui : **10 000 crédits / mois** (1 crédit ≈ 1 caractère avec `eleven_multilingual_v2`), sans carte bancaire. Attribution obligatoire, pas d'usage commercial. |
| **Endpoint** | `POST https://api.elevenlabs.io/v1/text-to-speech/{voice_id}` |

**Pourquoi ce choix pour la V1 :**
- une seule requête HTTP, une clé API, et c'est tout : pas de compte cloud ni de facturation à configurer (contrairement à Google Cloud ou Azure) ;
- un free tier suffisant pour développer et tester ;
- un modèle multilingue qui parle bien français ;
- des voix prêtes à l'emploi, identifiées par un `voice_id`, qui collent à notre champ `voice`.

**Entrée :**
- URL : le `voice_id` dans le chemin, `output_format=mp3_44100_128` en paramètre ;
- header : `xi-api-key: <clé API>` ;
- body JSON :
  ```json
  { "text": "Bonjour, ceci est un test", "model_id": "eleven_multilingual_v2" }
  ```

**Sortie :**
- en cas de succès : `200` avec le **fichier audio brut** (binaire, `Content-Type: audio/mpeg`), pas du JSON ;
- en cas d'erreur : un JSON d'erreur (`401` clé invalide, `422` body invalide, `429` quota dépassé…).

C'est pour ça que côté Node on appelle l'API avec `responseType: "arraybuffer"`.

---

## Partie 5 : Tester le provider seul (Python)

Fichier : [provider-test/test_elevenlabs.py](../provider-test/test_elevenlabs.py)

On valide ElevenLabs **avant** de le brancher : si ça ne marche pas ici, inutile de déboguer le frontend ou Express.

### La requête

```python
URL = "https://api.elevenlabs.io/v1/text-to-speech/JBFqnCBsd6RMkjVDRZzb"

headers = {
    "xi-api-key": API_KEY,               # authentification
    "Content-Type": "application/json",  # on envoie du JSON
    "Accept": "audio/mpeg",              # on attend du MP3
}

payload = {
    "text": "Bonjour, ceci est un test",
    "model_id": "eleven_multilingual_v2",
}

response = requests.post(URL, json=payload, headers=headers,
                         params={"output_format": "mp3_44100_128"}, timeout=30)
```

### Ce qu'on vérifie dans la réponse

1. **Status** = `200` (sinon on affiche le message d'erreur : clé, quota, voix…) ;
2. **Content-Type** commence par `audio/` : on a bien reçu du son, pas une erreur JSON ;
3. **Taille** > 1 Ko : le fichier n'est pas vide ;
4. **Écoute** : le MP3 est sauvegardé dans `test_output.mp3` et on vérifie à l'oreille que la phrase est bien dite.

### Lancer le test

```bash
cd provider-test
python3 -m venv .venv
source .venv/bin/activate
pip install requests
export ELEVENLABS_API_KEY="ta_cle_api"
python test_elevenlabs.py
```

Résultat attendu :
```
Status       : 200
Content-Type : audio/mpeg
Taille       : 30000+ octets
✅ Provider OK : écoute test_output.mp3
```

---

## Partie 6 : Route complète `POST /api/tts/generate`

Fichier : [backend/src/routes/ttsRoutes.js](../backend/src/routes/ttsRoutes.js)

### Contrat

```
POST /api/tts/generate

Body reçu :
{ "text": "Bonjour, ceci est un test", "voice": "default" }

Réponse 201 :
{
  "success": true,
  "generationId": "6761...",
  "status": "completed",
  "audioUrl": "http://localhost:4000/audio/6761....mp3"
}

Réponse 400 (texte vide ou voix inconnue) :
{ "success": false, "error": "Le champ 'text' est requis." }

Réponse 502 (le provider a échoué) :
{ "success": false, "generationId": "6761...", "status": "failed", "error": "La génération audio a échoué." }
```

### Logique

```js
router.post("/generate", async (req, res) => {
  const { text, voice = "default" } = req.body ?? {};

  // 1. Valider ce que le frontend envoie
  if (typeof text !== "string" || !text.trim()) return res.status(400).json({ success: false, error: "..." });
  const voiceId = VOICES[voice];                       // "default" → voice_id ElevenLabs
  if (!voiceId) return res.status(400).json({ success: false, error: "..." });

  // 2. Créer le document en base
  const generation = await Generation.create({ text, voice, provider: "elevenlabs", status: "pending" });

  try {
    // 3. Appeler l'API TTS
    const response = await axios.post(`${ELEVENLABS_URL}/${voiceId}`,
      { text, model_id: "eleven_multilingual_v2" },
      { params: { output_format: "mp3_44100_128" },
        headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY },
        responseType: "arraybuffer" });

    // 4. Récupérer le son → fichier backend/audio/<id>.mp3
    const fileName = `${generation._id}.mp3`;
    await fs.writeFile(path.join(AUDIO_DIR, fileName), response.data);

    // 5. Mettre à jour le document
    generation.status = "completed";
    generation.audioUrl = `${req.protocol}://${req.get("host")}/audio/${fileName}`;
    await generation.save();

    // 6. Renvoyer le résultat au frontend
    return res.status(201).json({ success: true, generationId: generation._id,
                                  status: generation.status, audioUrl: generation.audioUrl });
  } catch (err) {
    // Échec provider → document "failed", erreur claire pour le frontend
    generation.status = "failed";
    await generation.save();
    return res.status(502).json({ success: false, generationId: generation._id,
                                  status: "failed", error: "La génération audio a échoué." });
  }
});
```

Pourquoi créer le document **avant** l'appel au provider : chaque demande laisse une trace, même si ElevenLabs échoue. On voit en base les générations `pending`, `completed` et `failed`.

### Côté frontend

Le composant de la Partie 1 appelle la route et lit le son :

```jsx
const res = await fetch("http://localhost:4000/api/tts/generate", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ text, voice }),
});
const data = await res.json();
if (!data.success) throw new Error(data.error);
setAudioUrl(data.audioUrl);   // → <audio src={audioUrl} controls autoPlay />
```

---

## Lancer la V1

```bash
# Backend
cd backend
cp .env.example .env        # puis remplir MONGODB_URI et ELEVENLABS_API_KEY
npm install
npm run dev                 # http://localhost:4000

# Frontend (autre terminal)
cd frontend
npm install
npm run dev                 # http://localhost:5173
```

Depuis le module Sécurité, `POST /api/tts/generate` demande d'être connecté (voir [02-securite-authentification.md](02-securite-authentification.md)).
