"use client";

import React from "react";
import { Task } from "../lib/api";

type TimerMode = "focus" | "break";

interface PomodoroTimerProps {
  activeTask: Task | null;
  focusMinutes?: number;
  breakMinutes?: number;
  onFocusCompleted?: (taskId: number) => void;
  onClearActiveTask?: () => void;
}

export default function PomodoroTimer({
  activeTask,
  focusMinutes = 25,
  breakMinutes = 5,
  onFocusCompleted,
  onClearActiveTask,
}: PomodoroTimerProps) {
  const [mode, setMode] = React.useState<TimerMode>("focus");
  const [secondsLeft, setSecondsLeft] = React.useState<number>(focusMinutes * 60);
  const [isRunning, setIsRunning] = React.useState<boolean>(false);
  const [completedSessions, setCompletedSessions] = React.useState<number>(0);

  React.useEffect(() => {
    setIsRunning(false);
    setSecondsLeft((mode === "focus" ? focusMinutes : breakMinutes) * 60);
  }, [mode, focusMinutes, breakMinutes]);

  React.useEffect(() => {
    if (!isRunning) return;

    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev > 1) return prev - 1;

        window.clearInterval(timer);
        setIsRunning(false);

        if (mode === "focus") {
          setCompletedSessions((c) => c + 1);
          if (activeTask && onFocusCompleted) {
            onFocusCompleted(activeTask.id);
          }
          setMode("break");
          return breakMinutes * 60;
        } else {
          setMode("focus");
          return focusMinutes * 60;
        }
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isRunning, mode, activeTask, focusMinutes, breakMinutes, onFocusCompleted]);

  function handleReset() {
    setIsRunning(false);
    setSecondsLeft((mode === "focus" ? focusMinutes : breakMinutes) * 60);
  }

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const formatted = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-gray-900">
            Minuteur Pomodoro
          </span>
          <span className="text-xs px-2 py-0.5 rounded-full bg-orange-50 text-orange-700 font-medium">
            {completedSessions} session{completedSessions > 1 ? "s" : ""} complétée{completedSessions > 1 ? "s" : ""}
          </span>
        </div>

        <p className="text-xs text-gray-600">
          Tâche ciblée :{" "}
          {activeTask ? (
            <span className="font-semibold text-gray-900">
              {activeTask.title}{" "}
              {onClearActiveTask && (
                <button
                  type="button"
                  onClick={onClearActiveTask}
                  className="ml-1 text-[11px] font-normal text-gray-400 hover:text-gray-700 underline cursor-pointer"
                >
                  (retirer)
                </button>
              )}
            </span>
          ) : (
            <span className="italic text-gray-400">
              Aucune tâche sélectionnée (clique sur « Focus » sur une tâche)
            </span>
          )}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <div className="inline-flex rounded-lg border border-gray-200 p-0.5 bg-gray-50 text-xs">
          <button
            type="button"
            onClick={() => setMode("focus")}
            className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
              mode === "focus"
                ? "bg-white text-gray-900 shadow-2xs"
                : "text-gray-500 hover:text-gray-800"
            }`}
          >
            Focus ({focusMinutes}m)
          </button>
          <button
            type="button"
            onClick={() => setMode("break")}
            className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
              mode === "break"
                ? "bg-white text-gray-900 shadow-2xs"
                : "text-gray-500 hover:text-gray-800"
            }`}
          >
            Pause ({breakMinutes}m)
          </button>
        </div>

        <div className="font-mono text-2xl font-bold tracking-tight text-gray-900 min-w-[74px] text-center">
          {formatted}
        </div>

        <button
          type="button"
          onClick={() => setIsRunning((r) => !r)}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer ${
            isRunning
              ? "bg-amber-600 hover:bg-amber-700"
              : "bg-blue-600 hover:bg-blue-700"
          }`}
        >
          {isRunning ? "Pause" : "Démarrer"}
        </button>

        <button
          type="button"
          onClick={handleReset}
          className="px-2.5 py-1.5 rounded-lg text-xs font-medium border border-gray-200 text-gray-700 hover:bg-gray-50 cursor-pointer"
        >
          Reset
        </button>
      </div>
    </div>
  );
}