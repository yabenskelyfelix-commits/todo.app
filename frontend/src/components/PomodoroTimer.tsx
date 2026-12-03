"use client";

import React, { useEffect, useMemo, useState } from "react";
import type { Task } from "@/lib/api";

type PomodoroMode = "focus" | "short_break" | "long_break";

const MODES: PomodoroMode[] = ["focus", "short_break", "long_break"];

const STORAGE_SESSIONS_KEY = "todo_app_pomodoro_sessions_v1";

function formatSeconds(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

// Deux façons d'utiliser le minuteur :
// - avec `tasks` + `selectedTaskId` + `onSelectTask` : liste déroulante de tâches ;
// - avec `activeTask` (+ `onClearActiveTask`) : tâche choisie ailleurs dans la page.
interface PomodoroTimerProps {
  tasks?: Task[];
  selectedTaskId?: number | null;
  onSelectTask?: (id: number | null) => void;
  activeTask?: Task | null;
  onClearActiveTask?: () => void;
  focusMinutes?: number;
  breakMinutes?: number;
  longBreakMinutes?: number;
  // Appelé quand un Focus se termine sur une tâche choisie
  onFocusCompleted?: (taskId: number) => void;
}

export default function PomodoroTimer({
  tasks,
  selectedTaskId,
  onSelectTask,
  activeTask = null,
  onClearActiveTask,
  focusMinutes = 25,
  breakMinutes = 5,
  longBreakMinutes = 15,
  onFocusCompleted,
}: PomodoroTimerProps) {
  const modeSeconds: Record<PomodoroMode, number> = {
    focus: focusMinutes * 60,
    short_break: breakMinutes * 60,
    long_break: longBreakMinutes * 60,
  };
  const modeLabels: Record<PomodoroMode, string> = {
    focus: `Focus (${focusMinutes} min)`,
    short_break: `Pause courte (${breakMinutes} min)`,
    long_break: `Pause longue (${longBreakMinutes} min)`,
  };
  const showTaskSelect = Array.isArray(tasks) && typeof onSelectTask === "function";
  const targetTaskId = showTaskSelect ? selectedTaskId ?? null : activeTask?.id ?? null;

  const [mode, setMode] = useState<PomodoroMode>("focus");
  const [secondsLeft, setSecondsLeft] = useState<number>(focusMinutes * 60);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [completedSessions, setCompletedSessions] = useState<number>(0);
  // Vrai une fois le compteur relu depuis localStorage
  const [sessionsLoaded, setSessionsLoaded] = useState(false);

  // Charger le compteur de sessions depuis localStorage (côté client uniquement)
  useEffect(() => {
    try {
      const parsed = Number(localStorage.getItem(STORAGE_SESSIONS_KEY));
      if (!Number.isNaN(parsed) && parsed > 0) {
        setCompletedSessions(parsed);
      }
    } catch {
      // localStorage indisponible : on garde 0
    }
    setSessionsLoaded(true);
  }, []);

  // Sauvegarder le compteur, seulement après l'avoir relu
  // (sinon le 0 du départ écraserait la valeur enregistrée)
  useEffect(() => {
    if (!sessionsLoaded) return;
    try {
      localStorage.setItem(STORAGE_SESSIONS_KEY, String(completedSessions));
    } catch {
      // Ignorer
    }
  }, [completedSessions, sessionsLoaded]);

  // Si les durées changent (réglages), on repart de la durée du mode actuel
  useEffect(() => {
    setIsRunning(false);
    setSecondsLeft(
      (mode === "focus" ? focusMinutes : mode === "short_break" ? breakMinutes : longBreakMinutes) * 60
    );
  }, [mode, focusMinutes, breakMinutes, longBreakMinutes]);

  // Boucle du minuteur : enlève une seconde chaque seconde (côté client)
  useEffect(() => {
    if (!isRunning) return;
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isRunning]);

  // Fin d'une session : arrêt, +1 session si c'était un Focus, remise à zéro
  useEffect(() => {
    if (!isRunning || secondsLeft > 0) return;
    setIsRunning(false);
    if (mode === "focus") {
      setCompletedSessions((c) => c + 1);
      if (targetTaskId !== null && onFocusCompleted) {
        onFocusCompleted(targetTaskId);
      }
    }
    setSecondsLeft(
      (mode === "focus" ? focusMinutes : mode === "short_break" ? breakMinutes : longBreakMinutes) * 60
    );
  }, [secondsLeft, isRunning, mode, targetTaskId, onFocusCompleted, focusMinutes, breakMinutes, longBreakMinutes]);

  const switchMode = (nextMode: PomodoroMode) => {
    setIsRunning(false);
    setMode(nextMode);
    setSecondsLeft(modeSeconds[nextMode]);
  };

  const resetTimer = () => {
    setIsRunning(false);
    setSecondsLeft(modeSeconds[mode]);
  };

  const activeTasks = useMemo(
    () => (tasks ?? []).filter((t) => !t.completed),
    [tasks]
  );

  return (
    <div className="space-y-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {MODES.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => switchMode(m)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                mode === m
                  ? "bg-blue-600 text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              {modeLabels[m]}
            </button>
          ))}
        </div>
        <span className="text-xs text-gray-500">
          Sessions Focus terminées : <strong>{completedSessions}</strong>
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="font-mono text-3xl font-bold tracking-tight text-gray-900">
          {formatSeconds(secondsLeft)}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsRunning((r) => !r)}
            className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-emerald-700"
          >
            {isRunning ? "Pause" : "Démarrer"}
          </button>
          <button
            type="button"
            onClick={resetTimer}
            className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Réinitialiser
          </button>
        </div>
      </div>

      {showTaskSelect ? (
        <div>
          <label
            htmlFor="pomodoro-task-select"
            className="mb-1 block text-xs text-gray-600"
          >
            Tâche associée au focus :
          </label>
          <select
            id="pomodoro-task-select"
            value={selectedTaskId ?? ""}
            onChange={(e) =>
              onSelectTask?.(e.target.value ? Number(e.target.value) : null)
            }
            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-800"
          >
            <option value="">-- Aucune tâche (travail libre) --</option>
            {activeTasks.map((t) => (
              <option key={t.id} value={t.id}>
                [{t.category}] {t.title} ({t.priority})
              </option>
            ))}
          </select>
        </div>
      ) : (
        <p className="text-xs text-gray-600">
          Tâche associée au focus :{" "}
          {activeTask ? (
            <span className="font-semibold text-gray-900">
              {activeTask.title}{" "}
              {onClearActiveTask && (
                <button
                  type="button"
                  onClick={onClearActiveTask}
                  className="ml-1 text-[11px] font-normal text-gray-400 underline hover:text-gray-700"
                >
                  (retirer)
                </button>
              )}
            </span>
          ) : (
            <span className="italic text-gray-400">
              Travail libre (clique sur « Focus » sur une tâche pour la cibler)
            </span>
          )}
        </p>
      )}
    </div>
  );
}
