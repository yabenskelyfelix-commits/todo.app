"use client";

import React, { useState } from "react";
import {
  AuthUser,
  clearAuthSession,
  loginUser,
  registerUser,
  saveAuthSession,
} from "@/lib/api";

interface AuthPanelProps {
  currentUser: AuthUser | null;
  onAuthChange: (user: AuthUser | null) => void;
}

export default function AuthPanel({
  currentUser,
  onAuthChange,
}: AuthPanelProps) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (currentUser) {
    return (
      <div className="flex items-center gap-3 rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-2 text-sm text-slate-200">
        <span>
          Connecté : <strong>{currentUser.username}</strong> ({currentUser.email})
        </span>
        <button
          type="button"
          onClick={() => {
            clearAuthSession();
            onAuthChange(null);
          }}
          className="rounded-md bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700"
        >
          Déconnexion
        </button>
      </div>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const authData =
        mode === "register"
          ? await registerUser({ username: username.trim(), email: email.trim(), password })
          : await loginUser({ email: email.trim(), password });

      saveAuthSession(authData.access_token, authData.user);
      onAuthChange(authData.user);
      setUsername("");
      setEmail("");
      setPassword("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erreur d'authentification."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-4 text-slate-100">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold">
          {mode === "login" ? "Connexion utilisateur" : "Créer un compte"}
        </h3>
        <div className="flex gap-1 rounded-lg bg-slate-800 p-1 text-xs">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError(null);
            }}
            className={`rounded-md px-2.5 py-1 ${
              mode === "login" ? "bg-indigo-600 text-white" : "text-slate-300"
            }`}
          >
            Connexion
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("register");
              setError(null);
            }}
            className={`rounded-md px-2.5 py-1 ${
              mode === "register" ? "bg-indigo-600 text-white" : "text-slate-300"
            }`}
          >
            Inscription
          </button>
        </div>
      </div>

      {error && (
        <p className="mb-3 rounded-md border border-red-500/40 bg-red-950/50 px-3 py-2 text-xs text-red-200">
          {error}
        </p>
      )}

      <form onSubmit={handleSubmit} className="grid gap-2.5 sm:grid-cols-3">
        {mode === "register" && (
          <input
            type="text"
            required
            placeholder="Nom d'utilisateur"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500"
          />
        )}
        <input
          type="email"
          required
          placeholder="Adresse e-mail"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500"
        />
        <input
          type="password"
          required
          minLength={6}
          placeholder="Mot de passe"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500"
        />
        <button
          type="submit"
          disabled={loading}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50 sm:col-span-3"
        >
          {loading
            ? "Traitement..."
            : mode === "login"
            ? "Se connecter"
            : "Créer mon compte"}
        </button>
      </form>
    </div>
  );
}