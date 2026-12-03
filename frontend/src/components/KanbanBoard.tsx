"use client";

import React from "react";
import { Task, TaskStatusType, updateTask, deleteTask } from "../lib/api";
import { TaskExtrasMap, getTaskExtra } from "../lib/taskExtras";

interface KanbanBoardProps {
  tasks: Task[];
  extras: TaskExtrasMap;
  activeTaskId: number | null;
  compactMode?: boolean;
  onSelectPomodoroTask: (task: Task) => void;
  onTasksChange: (updater: (prev: Task[]) => Task[]) => void;
  onError: (message: string | null) => void;
}

const COLUMNS: { status: TaskStatusType; label: string; badgeClass: string }[] = [
  {
    status: "todo",
    label: "À faire",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
  },
  {
    status: "in_progress",
    label: "En cours",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
  },
  {
    status: "done",
    label: "Terminé",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
];

export default function KanbanBoard({
  tasks,
  extras,
  activeTaskId,
  compactMode = false,
  onSelectPomodoroTask,
  onTasksChange,
  onError,
}: KanbanBoardProps) {
  const [busyId, setBusyId] = React.useState<number | null>(null);

  async function handleMove(task: Task, nextStatus: TaskStatusType) {
    if (task.status === nextStatus) return;
    setBusyId(task.id);
    onError(null);
    try {
      const updated = await updateTask(task.id, {
        status: nextStatus,
        completed: nextStatus === "done",
      });
      onTasksChange((prev) =>
        prev.map((item) => (item.id === task.id ? updated : item))
      );
    } catch (err) {
      onError(
        err instanceof Error ? err.message : "Impossible de mettre à jour la tâche."
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(taskId: number) {
    setBusyId(taskId);
    onError(null);
    try {
      await deleteTask(taskId);
      onTasksChange((prev) => prev.filter((item) => item.id !== taskId));
    } catch (err) {
      onError(
        err instanceof Error ? err.message : "Impossible de supprimer la tâche."
      );
    } finally {
      setBusyId(null);
    }
  }

  function resolveColumnStatus(task: Task): TaskStatusType {
    if (task.status === "todo" || task.status === "in_progress" || task.status === "done") {
      return task.status;
    }
    return task.completed ? "done" : "todo";
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {COLUMNS.map((col) => {
        const colTasks = tasks.filter((t) => resolveColumnStatus(t) === col.status);

        return (
          <section
            key={col.status}
            className="rounded-xl border border-gray-200 bg-gray-50/80 p-3 flex flex-col gap-3 min-h-[320px]"
          >
            <div className="flex items-center justify-between px-1">
              <span
                className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${col.badgeClass}`}
              >
                {col.label}
              </span>
              <span className="text-xs font-medium text-gray-500">
                {colTasks.length}
              </span>
            </div>

            {colTasks.length === 0 ? (
              <div className="flex-1 flex items-center justify-center rounded-lg border border-dashed border-gray-300 p-4 text-xs text-gray-400 text-center">
                Aucune tâche dans cette colonne
              </div>
            ) : (
              <div className={`flex flex-col ${compactMode ? "gap-2" : "gap-3"}`}>
                {colTasks.map((task) => {
                  const extra = getTaskExtra(extras, task.id);
                  const doneSubs = extra.subtasks.filter((s) => s.done).length;
                  const totalSubs = extra.subtasks.length;
                  const isFocused = activeTaskId === task.id;
                  const isBusy = busyId === task.id;

                  return (
                    <article
                      key={task.id}
                      className={`rounded-lg border bg-white shadow-xs transition ${
                        compactMode ? "p-2.5" : "p-3.5"
                      } ${
                        isFocused
                          ? "border-blue-500 ring-2 ring-blue-100"
                          : "border-gray-200"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h3
                          className={`font-medium text-gray-900 leading-snug ${
                            compactMode ? "text-sm" : "text-base"
                          } ${task.status === "done" ? "line-through text-gray-400" : ""}`}
                        >
                          {task.title}
                        </h3>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDelete(task.id)}
                          title="Supprimer"
                          className="text-xs text-gray-400 hover:text-red-600 px-1.5 py-0.5 rounded cursor-pointer disabled:opacity-50"
                        >
                          ✕
                        </button>
                      </div>

                      {extra.imageUrl && !compactMode && (
                        <div className="mt-2 overflow-hidden rounded-md border border-gray-100">
                          <img
                            src={extra.imageUrl}
                            alt={task.title}
                            className="h-24 w-full object-cover"
                          />
                        </div>
                      )}

                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span
                          className={`px-2 py-0.5 rounded-full font-medium ${
                            task.priority === "haute"
                              ? "bg-red-100 text-red-700"
                              : "bg-blue-50 text-blue-700"
                          }`}
                        >
                          {task.priority === "haute" ? "Haute" : "Normale"}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-700">
                          {task.category}
                        </span>
                        {totalSubs > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                            Sous-tâches : {doneSubs}/{totalSubs}
                          </span>
                        )}
                        {extra.pomodoroSessions > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-orange-50 text-orange-700">
                            🍅 {extra.pomodoroSessions}
                          </span>
                        )}
                      </div>

                      {task.due_date && (
                        <p className="mt-2 text-[11px] text-gray-500">
                          Échéance :{" "}
                          {new Date(task.due_date).toLocaleString("fr-FR", {
                            dateStyle: "short",
                            timeStyle: "short",
                          })}
                        </p>
                      )}

                      <div className="mt-3 pt-2 border-t border-gray-100 flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1">
                          {col.status !== "todo" && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleMove(task, "todo")}
                              className="text-[11px] px-2 py-1 rounded border border-gray-200 hover:bg-gray-50 text-gray-700 cursor-pointer disabled:opacity-50"
                            >
                              ← À faire
                            </button>
                          )}
                          {col.status !== "in_progress" && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleMove(task, "in_progress")}
                              className="text-[11px] px-2 py-1 rounded border border-amber-200 bg-amber-50/60 hover:bg-amber-100/60 text-amber-800 cursor-pointer disabled:opacity-50"
                            >
                              En cours
                            </button>
                          )}
                          {col.status !== "done" && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleMove(task, "done")}
                              className="text-[11px] px-2 py-1 rounded border border-emerald-200 bg-emerald-50/60 hover:bg-emerald-100/60 text-emerald-800 cursor-pointer disabled:opacity-50"
                            >
                              Terminer ✓
                            </button>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => onSelectPomodoroTask(task)}
                          className={`text-[11px] px-2 py-1 rounded font-medium cursor-pointer ${
                            isFocused
                              ? "bg-blue-600 text-white"
                              : "bg-gray-100 hover:bg-gray-200 text-gray-700"
                          }`}
                        >
                          {isFocused ? "Actif 🍅" : "Focus"}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}