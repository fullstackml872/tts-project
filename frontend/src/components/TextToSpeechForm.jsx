import { useState } from "react";
import { ArrowUp, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { generateAudio } from "@/services/ttsService";

export const VOICES = [
  { id: "default", label: "George" },
  { id: "sarah", label: "Sarah" },
  { id: "charlie", label: "Charlie" },
];

export default function TextToSpeechForm({ onGenerated }) {
  // Partie 1 : states de base
  const [text, setText] = useState("");
  const [voice, setVoice] = useState("default");

  // Partie 6 : états liés à l'appel backend
  const [loading, setLoading] = useState(false);
  const [audioUrl, setAudioUrl] = useState(null);
  const [error, setError] = useState(null);

  async function handleGenerate(e) {
    e.preventDefault();
    if (!text.trim() || loading) return;

    setLoading(true);
    setError(null);
    setAudioUrl(null);

    try {
      // Le service envoie le cookie (credentials: "include") → la route protégée nous reconnaît
      const { data } = await generateAudio(text, voice);

      if (!data.success) throw new Error(data.error || data.message);
      setAudioUrl(data.audioUrl);
      setText("");
      onGenerated?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="flex flex-col items-center gap-6">
      <h1 className="text-3xl font-semibold tracking-tight">Que voulez-vous entendre ?</h1>

      <form onSubmit={handleGenerate} className="relative w-full">
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Écris ton texte ici..."
          aria-label="Texte à transformer en audio"
          maxLength={5000}
          className="h-14 rounded-full pr-14 pl-5 shadow-sm md:text-base"
        />
        <div className="absolute inset-y-0 right-2.5 flex items-center">
          <Button
            type="submit"
            size="icon"
            aria-label="Generate"
            disabled={loading || !text.trim()}
            className="size-9 rounded-full bg-blue-600 text-white hover:bg-blue-700"
          >
            {loading ? <Loader2 className="animate-spin" /> : <ArrowUp />}
          </Button>
        </div>
      </form>

      <div className="flex items-center gap-1">
        <span className="mr-1 text-sm text-muted-foreground">Voix :</span>
        {VOICES.map((v) => (
          <Button
            key={v.id}
            type="button"
            size="sm"
            variant={voice === v.id ? "secondary" : "ghost"}
            onClick={() => setVoice(v.id)}
            className="rounded-full"
          >
            {v.label}
          </Button>
        ))}
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}
      {audioUrl && <audio src={audioUrl} controls autoPlay className="w-full" />}
    </section>
  );
}
