"use client";

import React, { useEffect, useState } from "react";
import {
  AuthUser,
  ForumPost,
  ForumThread,
  createForumPost,
  createForumThread,
  fetchForumPosts,
  fetchForumThreads,
} from "@/lib/api";

interface ForumSectionProps {
  currentUser: AuthUser | null;
}

export default function ForumSection({ currentUser }: ForumSectionProps) {
  const [threads, setThreads] = useState<ForumThread[]>([]);
  const [selectedThreadId, setSelectedThreadId] = useState<number | null>(null);
  const [posts, setPosts] = useState<ForumPost[]>([]);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Général");
  const [threadContent, setThreadContent] = useState("");
  const [replyContent, setReplyContent] = useState("");

  const [loadingThreads, setLoadingThreads] = useState(true);
  const [loadingPosts, setLoadingPosts] = useState(false);
  const [submittingThread, setSubmittingThread] = useState(false);
  const [submittingReply, setSubmittingReply] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadThreads() {
    setLoadingThreads(true);
    setError(null);
    try {
      const data = await fetchForumThreads();
      setThreads(data);
      if (data.length > 0 && selectedThreadId === null) {
        setSelectedThreadId(data[0].id);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger les discussions."
      );
    } finally {
      setLoadingThreads(false);
    }
  }

  async function loadPosts(threadId: number) {
    setLoadingPosts(true);
    setError(null);
    try {
      const data = await fetchForumPosts(threadId);
      setPosts(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger les réponses."
      );
    } finally {
      setLoadingPosts(false);
    }
  }

  useEffect(() => {
    loadThreads();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (selectedThreadId !== null) {
      loadPosts(selectedThreadId);
    } else {
      setPosts([]);
    }
  }, [selectedThreadId]);

  async function handleCreateThread(e: React.FormEvent) {
    e.preventDefault();
    if (!currentUser) {
      setError("Connectez-vous ou créez un compte pour publier un sujet.");
      return;
    }
    setSubmittingThread(true);
    setError(null);
    try {
      const created = await createForumThread({
        title: title.trim(),
        category: category.trim() || "Général",
        content: threadContent.trim(),
      });
      setTitle("");
      setThreadContent("");
      setThreads((prev) => [created, ...prev]);
      setSelectedThreadId(created.id);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erreur lors de la création."
      );
    } finally {
      setSubmittingThread(false);
    }
  }

  async function handleCreateReply(e: React.FormEvent) {
    e.preventDefault();
    if (!currentUser) {
      setError("Connectez-vous ou créez un compte pour répondre.");
      return;
    }
    if (selectedThreadId === null) return;

    setSubmittingReply(true);
    setError(null);
    try {
      const createdPost = await createForumPost(selectedThreadId, {
        content: replyContent.trim(),
      });
      setReplyContent("");
      setPosts((prev) => [...prev, createdPost]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erreur lors de l'envoi."
      );
    } finally {
      setSubmittingReply(false);
    }
  }

  const selectedThread =
    threads.find((t) => t.id === selectedThreadId) || null;

  return (
    <section className="space-y-6 text-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">Forum de discussion</h2>
          <p className="text-xs text-slate-400">
            Échangez autour des tâches, priorités et retours d&apos;équipe.
          </p>
        </div>
        <button
          type="button"
          onClick={loadThreads}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
        >
          Actualiser
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/40 bg-red-950/50 px-4 py-2.5 text-sm text-red-200">
          {error}
        </div>
      )}

      {/* Création d'un nouveau sujet */}
      <form
        onSubmit={handleCreateThread}
        className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/80 p-4"
      >
        <h3 className="text-sm font-semibold">Nouveau sujet</h3>
        <div className="grid gap-3 sm:grid-cols-3">
          <input
            type="text"
            required
            placeholder="Titre du sujet"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500 sm:col-span-2"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
          >
            <option value="Général">Général</option>
            <option value="Organisation">Organisation</option>
            <option value="Aide">Aide</option>
            <option value="Idées">Idées</option>
          </select>
        </div>
        <textarea
          required
          rows={3}
          placeholder="Décrivez votre sujet ou votre question..."
          value={threadContent}
          onChange={(e) => setThreadContent(e.target.value)}
          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500"
        />
        <button
          type="submit"
          disabled={submittingThread || !currentUser}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
        >
          {!currentUser
            ? "Connexion requise pour publier"
            : submittingThread
            ? "Publication..."
            : "Publier le sujet"}
        </button>
      </form>

      {/* Liste des sujets + fil de discussion */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/70 p-3 lg:col-span-1">
          <h3 className="px-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Sujets ({threads.length})
          </h3>

          {loadingThreads ? (
            <p className="px-1 py-4 text-xs text-slate-400">
              Chargement des sujets...
            </p>
          ) : threads.length === 0 ? (
            <p className="px-1 py-4 text-xs text-slate-400">
              Aucun sujet pour le moment.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {threads.map((thread) => {
                const active = thread.id === selectedThreadId;
                return (
                  <li key={thread.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedThreadId(thread.id)}
                      className={`w-full rounded-lg border p-2.5 text-left transition ${
                        active
                          ? "border-indigo-500 bg-indigo-950/50 text-white"
                          : "border-slate-800 bg-slate-950/60 text-slate-200 hover:border-slate-700"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-indigo-300">
                          {thread.category}
                        </span>
                        <span>{thread.author_name}</span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-sm font-medium">
                        {thread.title}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/70 p-4 lg:col-span-2">
          {!selectedThread ? (
            <p className="py-8 text-center text-sm text-slate-400">
              Sélectionnez un sujet pour afficher les messages.
            </p>
          ) : (
            <>
              <div className="border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <span className="rounded bg-slate-800 px-2 py-0.5 text-indigo-300">
                    {selectedThread.category}
                  </span>
                  <span>Par {selectedThread.author_name}</span>
                </div>
                <h3 className="mt-1 text-base font-semibold">
                  {selectedThread.title}
                </h3>
              </div>

              {loadingPosts ? (
                <p className="py-4 text-xs text-slate-400">
                  Chargement des messages...
                </p>
              ) : (
                <div className="space-y-2.5">
                  {posts.map((post) => (
                    <div
                      key={post.id}
                      className="rounded-lg border border-slate-800 bg-slate-950/80 p-3"
                    >
                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <strong className="text-slate-200">
                          {post.author_name}
                        </strong>
                        <span>{post.created_at}</span>
                      </div>
                      <p className="mt-1.5 whitespace-pre-line text-sm text-slate-200">
                        {post.content}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={handleCreateReply} className="space-y-2 pt-2">
                <textarea
                  required
                  rows={2}
                  placeholder="Écrire une réponse..."
                  value={replyContent}
                  onChange={(e) => setReplyContent(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500"
                />
                <button
                  type="submit"
                  disabled={submittingReply || !currentUser}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  {!currentUser
                    ? "Connexion requise pour répondre"
                    : submittingReply
                    ? "Envoi..."
                    : "Répondre"}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </section>
  );
}