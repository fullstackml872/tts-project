"""Partie 5 : tester ElevenLabs seul, sans frontend ni backend."""
import os
import requests

API_KEY = os.environ["ELEVENLABS_API_KEY"]
VOICE_ID = "JBFqnCBsd6RMkjVDRZzb"  # George (voix "default" du projet)
URL = f"https://api.elevenlabs.io/v1/text-to-speech/{VOICE_ID}"

headers = {
    "xi-api-key": API_KEY,
    "Content-Type": "application/json",
    "Accept": "audio/mpeg",
}

payload = {
    "text": "Bonjour, ceci est un test",
    "model_id": "eleven_multilingual_v2",
}

response = requests.post(
    URL,
    json=payload,
    headers=headers,
    params={"output_format": "mp3_44100_128"},
    timeout=30,
)

# 1. Le code HTTP
print("Status       :", response.status_code)
if response.status_code != 200:
    print("Erreur       :", response.text)
    raise SystemExit(1)

# 2. Le type de contenu : on attend de l'audio, pas du JSON
content_type = response.headers.get("Content-Type", "")
print("Content-Type :", content_type)
assert content_type.startswith("audio/"), "La réponse n'est pas un fichier audio"

# 3. La taille : un vrai MP3 fait plusieurs Ko
print("Taille       :", len(response.content), "octets")
assert len(response.content) > 1000, "Fichier audio vide ou trop petit"

# 4. L'écoute : on sauvegarde le fichier pour vérifier à l'oreille
with open("test_output.mp3", "wb") as f:
    f.write(response.content)
print("✅ Provider OK : écoute test_output.mp3")
