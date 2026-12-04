"use client";

import React, { useEffect, useState } from "react";
import AuthPanel from "@/components/AuthPanel";
import ForumSection from "@/components/ForumSection";
import { AuthUser, fetchCurrentUser, getStoredUser } from "@/lib/api";

// Gardez ici vos imports et votre composant existant des tâches :
import TaskBoard from "@/components/TaskBoard";

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<"tasks" | "forum">("tasks");
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    const cached = getStoredUser();
    if (cached) {
      setCurrentUser(cached);
    }
    fetchCurrentUser()
      .then((user) => setCurrentUser(user))
      .catch(() => {
        // Garde la session locale si l'API n'est pas encore prête
      });
  }, []);

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-bold text-white">todo.app</h1>
          <nav className="flex gap-1 rounded-lg bg-slate-900 p-1 text-sm">
            <button
              type="button"
              onClick={() => setActiveTab("tasks")}
              className={`rounded-md px-3 py-1.5 font-medium ${
                activeTab === "tasks"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              Tâches
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("forum")}
              className={`rounded-md px-3 py-1.5 font-medium ${
                activeTab === "forum"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              Forum
            </button>
          </nav>
        </div>

        <AuthPanel currentUser={currentUser} onAuthChange={setCurrentUser} />
      </header>

      {activeTab === "tasks" ? (
        <section>
          {/* Placez ici votre composant existant d'affichage des tâches sans le modifier */}
          <TaskBoard />
        </section>
      ) : (
        <ForumSection currentUser={currentUser} />
      )}
    </main>
  );
}
