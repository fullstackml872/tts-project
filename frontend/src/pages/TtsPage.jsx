import { useEffect, useState } from "react";
import { AudioLines, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import TextToSpeechForm, { VOICES } from "@/components/TextToSpeechForm";
import { getHistory } from "@/services/ttsService";

const STATUS_LABELS = { pending: "En cours", completed: "Terminé", failed: "Échec" };

export default function TtsPage({ user, onLogout }) {
  const [history, setHistory] = useState([]);

  // Historique de l'utilisateur connecté (le backend filtre par userId)
  async function loadHistory() {
    const { ok, data } = await getHistory();
    if (ok) setHistory(data.generations);
  }

  useEffect(() => {
    loadHistory();
  }, []);

  return (
    <div className="min-h-svh">
      <header className="flex items-center justify-between border-b px-6 py-3">
        <span className="flex items-center gap-2 font-semibold">
          <AudioLines className="size-5 text-blue-600" /> TTS
        </span>
        <div className="flex items-center gap-3">
          <span className="text-sm text-muted-foreground">{user.email}</span>
          <Button variant="outline" size="sm" onClick={onLogout}>
            <LogOut /> Déconnexion
          </Button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-col gap-12 px-4 py-16">
        <TextToSpeechForm onGenerated={loadHistory} />

        <section className="flex flex-col gap-3">
          <h2 className="text-sm font-medium text-muted-foreground">
            Historique ({history.length})
          </h2>

          {history.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucune génération pour l'instant.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {history.map((g) => (
                <li key={g._id}>
                  <Card size="sm">
                    <CardContent className="flex flex-col gap-2">
                      <p className="text-sm">{g.text}</p>
                      <p className="text-xs text-muted-foreground">
                        {VOICES.find((v) => v.id === g.voice)?.label ?? g.voice} ·{" "}
                        {new Date(g.createdAt).toLocaleString("fr-FR")} ·{" "}
                        {STATUS_LABELS[g.status] ?? g.status}
                      </p>
                      {g.status === "completed" && (
                        <audio src={g.audioUrl} controls preload="none" className="h-9 w-full" />
                      )}
                    </CardContent>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
