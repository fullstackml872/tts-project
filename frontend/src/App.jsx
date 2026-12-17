import { useEffect, useState } from "react";
import { Navigate, Route, Routes } from "react-router";
import { Loader2 } from "lucide-react";
import * as authService from "@/services/authService";
import LoginPage from "@/pages/LoginPage";
import RegisterPage from "@/pages/RegisterPage";
import TtsPage from "@/pages/TtsPage";

export default function App() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);

  // Demande au backend qui est connecté (grâce au cookie)
  async function refreshUser() {
    const { ok, data } = await authService.getMe();
    setUser(ok ? data.user : null);
  }

  // Au chargement : est-ce que l'utilisateur est déjà connecté ?
  useEffect(() => {
    refreshUser().finally(() => setChecking(false));
  }, []);

  async function logout() {
    await authService.logout();
    setUser(null);
  }

  if (checking) {
    return (
      <div className="flex min-h-svh items-center justify-center">
        <Loader2 className="animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <Routes>
      {/* App TTS : réservée aux utilisateurs connectés */}
      <Route
        path="/"
        element={user ? <TtsPage user={user} onLogout={logout} /> : <Navigate to="/login" replace />}
      />
      {/* Pages publiques : inutiles si on est déjà connecté */}
      <Route
        path="/login"
        element={user ? <Navigate to="/" replace /> : <LoginPage onLogin={refreshUser} />}
      />
      <Route path="/register" element={user ? <Navigate to="/" replace /> : <RegisterPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
