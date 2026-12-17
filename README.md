# tts-project : application Text-to-Speech

Application web qui transforme un texte en audio. On crée un compte, on écrit un texte, on choisit une voix et l'API ElevenLabs génère un MP3, que l'on retrouve ensuite dans son historique.

## Stack technique

- Frontend : React + Vite, Tailwind CSS, shadcn/ui, React Router
- Backend : Express.js 5 (Node.js)
- Base de données : MongoDB Atlas (Mongoose)
- TTS : API ElevenLabs
- Sécurité : JWT en cookie HttpOnly, bcrypt, Helmet, rate limiting, express-validator

## Prérequis

- Node.js 22 ou plus récent, et npm
- Un compte MongoDB Atlas (le cluster gratuit M0 suffit)
- Une clé API ElevenLabs (l'offre gratuite donne 10 000 caractères par mois)
- Optionnel : Python 3, pour tester ElevenLabs seul ([provider-test](provider-test/test_elevenlabs.py))

## Installation

1. Cloner le dépôt et se placer sur `dev`

   ```bash
   git clone https://github.com/fullstackml872/tts-project.git
   cd tts-project
   git checkout dev
   ```

2. Installer les dépendances

   ```bash
   cd backend && npm install
   cd ../frontend && npm install
   cd ..
   ```

3. Configurer l'environnement

   ```bash
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env
   ```

   Puis remplir les valeurs de `backend/.env` (voir le tableau plus bas).

4. Lancer le projet

   ```bash
   # Terminal 1 : backend → http://localhost:4000
   cd backend && npm run dev

   # Terminal 2 : frontend → http://localhost:5173
   cd frontend && npm run dev
   ```

   Ouvrir http://localhost:5173, créer un compte, se connecter et générer un premier audio.

## Variables d'environnement

| Fichier | Variable | Rôle |
|---|---|---|
| `backend/.env` | `PORT` | Port de l'API (4000) |
| | `CLIENT_URL` | Adresse du frontend autorisée par CORS (`http://localhost:5173`) |
| | `MONGODB_URI` | URI de connexion MongoDB Atlas (base `tts`) |
| | `ELEVENLABS_API_KEY` | Clé API ElevenLabs |
| | `JWT_SECRET` | Clé de signature des JWT (commande pour la générer dans `.env.example`) |
| `frontend/.env` | `VITE_API_URL` | Adresse de l'API. Publique : elle finit dans le JavaScript envoyé au navigateur |

Les fichiers `.env` ne sont jamais commités (ils sont dans le `.gitignore`). Les `.env.example` listent les variables sans les vraies valeurs.

## Structure du projet

```
tts-project/
├── frontend/
│   ├── src/
│   │   ├── components/      ← composants React (formulaire TTS, composants shadcn dans ui/)
│   │   ├── pages/           ← LoginPage, RegisterPage, TtsPage
│   │   ├── services/        ← appels à l'API Express (fetch)
│   │   ├── hooks/           ← hooks React personnalisés
│   │   ├── utils/           ← fonctions utilitaires
│   │   ├── lib/             ← utilitaire cn() de shadcn
│   │   ├── App.jsx          ← routes React Router
│   │   └── main.jsx
│   ├── package.json
│   ├── vite.config.js
│   └── .env.example
│
├── backend/
│   ├── src/
│   │   ├── routes/          ← déclaration des endpoints
│   │   ├── controllers/     ← reçoivent la requête, appellent le service, répondent
│   │   ├── models/          ← schémas Mongoose (User, Generation)
│   │   ├── middlewares/     ← auth, validation, rate limiting, sanitize, erreurs
│   │   ├── services/        ← logique métier (bcrypt et JWT, appel ElevenLabs)
│   │   ├── config/          ← connexion MongoDB, liste des voix
│   │   └── app.js           ← point d'entrée : middlewares dans l'ordre, routes, démarrage
│   ├── audio/               ← MP3 générés (ignoré par Git)
│   ├── package.json
│   └── .env.example
│
├── provider-test/           ← test Python de l'API ElevenLabs, sans backend
├── docs/                    ← journal des leçons
├── .gitignore
└── README.md
```

## API

| Méthode | Route | Connexion requise | Rôle |
|---|---|---|---|
| POST | `/api/auth/signup` | non | Créer un compte `{ email, password }` |
| POST | `/api/auth/login` | non | Se connecter : pose le cookie JWT (5 échecs max en 15 min) |
| POST | `/api/auth/logout` | non | Se déconnecter |
| GET | `/api/auth/me` | oui | Utilisateur connecté |
| POST | `/api/tts/generate` | oui | `{ text, voice }` → génère le MP3 |
| GET | `/api/tts/history` | oui | Historique de l'utilisateur connecté |
| GET | `/api/tts/audio/:id` | oui | Fichier MP3, servi seulement à son propriétaire |

## Workflow Git

- `main` : code stable. Il ne reçoit que des Pull Requests depuis `dev`.
- `dev` : branche de travail commune.
- Une branche par tâche, créée depuis `dev` : `feature/...`, `fix/...`, `refactor/...` (en kebab-case).
- Commits au format Conventional Commits : `feat:`, `fix:`, `docs:`, `style:`, `refactor:`, `chore:`.
- Chaque Pull Request a un titre clair, une description et des étapes de test. Elle est relue par quelqu'un d'autre avant d'être mergée.

```bash
git checkout dev && git pull origin dev
git checkout -b feature/ma-feature
git commit -m "feat: ajouter ..."
git push origin feature/ma-feature     # puis Pull Request feature/ma-feature → dev
```

## Documentation des leçons

- [V1 : génération TTS](docs/01-v1-tts.md)
- [Sécurité, leçon 1 : authentification](docs/02-securite-authentification.md)
- [Sécurité, leçon 2 : failles courantes](docs/03-securite-failles-courantes.md)

## Équipe

- Ahmed-Yassine Lamrabat : développeur full-stack
