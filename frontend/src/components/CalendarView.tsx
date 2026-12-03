"use client";

import React from "react";
import { Task, updateTask } from "../lib/api";
import { TaskExtrasMap, getTaskExtra } from "../lib/taskExtras";
import { DailyWorkload, getDateKeyFromIso } from "../lib/workload";

interface CalendarViewProps {
  tasks: Task[];
  extras: TaskExtrasMap;
  workloads: Record<string, DailyWorkload>;
  activeTaskId: number | null;
  onSelectPomodoroTask: (task: Task) => void;
  onTasksChange: (updater: (prev: Task[]) => Task[]) => void;
  onError: (message: string | null) => void;
}

const WEEKDAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

function formatDateKey(year: number, monthIndex: number, day: number): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${year}-${pad(monthIndex + 1)}-${pad(day)}`;
}

function getTodayKey(): string {
  const now = new Date();
  return formatDateKey(now.getFullYear(), now.getMonth(), now.getDate());
}

export default function CalendarView({
  tasks,
  extras,
  workloads,
  activeTaskId,
  onSelectPomodoroTask,
  onTasksChange,
  onError,
}: CalendarViewProps) {
  const todayKey = getTodayKey();
  const [cursorDate, setCursorDate] = React.useState<Date>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDateKey, setSelectedDateKey] = React.useState<string>(todayKey);
  const [busyTaskId, setBusyTaskId] = React.useState<number | null>(null);

  const year = cursorDate.getFullYear();
  const month = cursorDate.getMonth();

  const firstDayOfMonth = new Date(year, month, 1);
  // Lundi = 0, Dimanche = 6
  const startOffset = (firstDayOfMonth.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const calendarCells: { dateKey: string; dayNumber: number; inCurrentMonth: boolean }[] = [];

  // Jours du mois précédent pour compléter la première ligne
  const prevMonthDays = new Date(year, month, 0).getDate();
  for (let i = startOffset - 1; i >= 0; i--) {
    const d = prevMonthDays - i;
    const prevMonthDate = new Date(year, month - 1, d);
    calendarCells.push({
      dateKey: formatDateKey(
        prevMonthDate.getFullYear(),
        prevMonthDate.getMonth(),
        prevMonthDate.getDate()
      ),
      dayNumber: d,
      inCurrentMonth: false,
    });
  }

  // Jours du mois courant
  for (let d = 1; d <= daysInMonth; d++) {
    calendarCells.push({
      dateKey: formatDateKey(year, month, d),
      dayNumber: d,
      inCurrentMonth: true,
    });
  }

  // Jours du mois suivant pour compléter des lignes de 7 jours
  const remainder = calendarCells.length % 7;
  if (remainder !== 0) {
    const needed = 7 - remainder;
    for (let d = 1; d <= needed; d++) {
      const nextMonthDate = new Date(year, month + 1, d);
      calendarCells.push({
        dateKey: formatDateKey(
          nextMonthDate.getFullYear(),
          nextMonthDate.getMonth(),
          nextMonthDate.getDate()
        ),
        dayNumber: d,
        inCurrentMonth: false,
      });
    }
  }

  const unscheduledTasks = tasks.filter((t) => !getDateKeyFromIso(t.due_date));
  const selectedDayTasks =
    selectedDateKey === "unscheduled"
      ? unscheduledTasks
      : tasks.filter((t) => getDateKeyFromIso(t.due_date) === selectedDateKey);

  async function handleToggleComplete(task: Task) {
    setBusyTaskId(task.id);
    onError(null);
    const nextCompleted = !task.completed;
    try {
      const updated = await updateTask(task.id, {
        completed: nextCompleted,
        status: nextCompleted ? "done" : "todo",
      });
      onTasksChange((prev) =>
        prev.map((item) => (item.id === task.id ? updated : item))
      );
    } catch (err) {
      onError(
        err instanceof Error ? err.message : "Impossible de mettre à jour la tâche."
      );
    } finally {
      setBusyTaskId(null);
    }
  }

  const monthLabel = cursorDate.toLocaleDateString("fr-FR", {
    month: "long",
    year: "numeric",
  });

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-gray-900 capitalize">
            {monthLabel}
          </h2>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const now = new Date();
                setCursorDate(new Date(now.getFullYear(), now.getMonth(), 1));
                setSelectedDateKey(todayKey);
              }}
              className="rounded-lg border border-gray-200 px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50 cursor-pointer"
            >
              Aujourd&apos;hui
            </button>
            <button
              type="button"
              onClick={() => setCursorDate(new Date(year, month - 1, 1))}
              className="rounded-lg border border-gray-200 px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50 cursor-pointer"
            >
              ← Mois préc.
            </button>
            <button
              type="button"
              onClick={() => setCursorDate(new Date(year, month + 1, 1))}
              className="rounded-lg border border-gray-200 px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50 cursor-pointer"
            >
              Mois suiv. →
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-semibold text-gray-500">
          {WEEKDAYS.map((day) => (
            <div key={day} className="py-1">
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-1.5">
          {calendarCells.map((cell) => {
            const dayTasks = tasks.filter(
              (t) => getDateKeyFromIso(t.due_date) === cell.dateKey
            );
            const wl = workloads[cell.dateKey];
            const isSelected = selectedDateKey === cell.dateKey;
            const isToday = cell.dateKey === todayKey;
            const isOverloaded = Boolean(wl?.isOverloaded);

            return (
              <button
                key={cell.dateKey}
                type="button"
                onClick={() => setSelectedDateKey(cell.dateKey)}
                className={`min-h-[86px] rounded-lg border p-2 text-left flex flex-col justify-between transition cursor-pointer ${
                  isSelected
                    ? "border-blue-600 ring-2 ring-blue-100 bg-blue-50/30"
                    : isOverloaded
                    ? "border-amber-300 bg-amber-50/60 hover:bg-amber-50"
                    : cell.inCurrentMonth
                    ? "border-gray-200 bg-white hover:bg-gray-50"
                    : "border-gray-100 bg-gray-50/50 text-gray-400"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                      isToday
                        ? "bg-blue-600 text-white"
                        : cell.inCurrentMonth
                        ? "text-gray-900"
                        : "text-gray-400"
                    }`}
                  >
                    {cell.dayNumber}
                  </span>

                  {isOverloaded && (
                    <span
                      title={wl?.reasons.join(" · ")}
                      className="rounded bg-amber-200 px-1.5 py-0.5 text-[10px] font-bold text-amber-950"
                    >
                      Surcharge
                    </span>
                  )}
                </div>

                <div className="mt-1 space-y-1">
                  {dayTasks.slice(0, 2).map((t) => (
                    <div
                      key={t.id}
                      className={`truncate rounded px-1.5 py-0.5 text-[11px] ${
                        t.completed || t.status === "done"
                          ? "bg-emerald-50 text-emerald-700 line-through"
                          : t.priority === "haute"
                          ? "bg-red-50 text-red-700 font-medium"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {t.title}
                    </div>
                  ))}
                  {dayTasks.length > 2 && (
                    <div className="text-[10px] font-medium text-gray-500 px-1">
                      +{dayTasks.length - 2} autre(s)
                    </div>
                  )}
                </div>

                {wl && wl.activeTaskCount > 0 && (
                  <div className="mt-1 text-[10px] text-gray-500">
                    {wl.activeTaskCount} active(s) · {wl.estimatedMinutes} min
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {unscheduledTasks.length > 0 && (
          <div className="pt-2 border-t border-gray-100 flex items-center justify-between text-xs">
            <span className="text-gray-600">
              {unscheduledTasks.length} tâche(s) sans date limite définie
            </span>
            <button
              type="button"
              onClick={() => setSelectedDateKey("unscheduled")}
              className={`font-medium cursor-pointer ${
                selectedDateKey === "unscheduled"
                  ? "text-blue-700 underline"
                  : "text-blue-600 hover:underline"
              }`}
            >
              Voir les tâches sans date
            </button>
          </div>
        )}
      </div>

      {/* Détail du jour sélectionné */}
      <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-2xs space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-gray-900">
            {selectedDateKey === "unscheduled"
              ? "Tâches sans date limite"
              : `Tâches du ${new Date(`${selectedDateKey}T12:00:00`).toLocaleDateString(
                  "fr-FR",
                  { weekday: "long", day: "numeric", month: "long", year: "numeric" }
                )}`}
          </h3>
          <span className="text-xs text-gray-500">
            {selectedDayTasks.length} tâche(s)
          </span>
        </div>

        {selectedDayTasks.length === 0 ? (
          <p className="text-xs text-gray-400">
            Aucune tâche prévue sur cette sélection.
          </p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {selectedDayTasks.map((task) => {
              const extra = getTaskExtra(extras, task.id);
              const isFocused = activeTaskId === task.id;
              return (
                <li
                  key={task.id}
                  className="py-2.5 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={Boolean(task.completed || task.status === "done")}
                      disabled={busyTaskId === task.id}
                      onChange={() => handleToggleComplete(task)}
                      className="h-4 w-4 rounded border-gray-300 cursor-pointer"
                    />
                    <div>
                      <p
                        className={`text-sm font-medium ${
                          task.completed || task.status === "done"
                            ? "line-through text-gray-400"
                            : "text-gray-900"
                        }`}
                      >
                        {task.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-gray-500">
                        <span>{task.category}</span>
                        <span>•</span>
                        <span>Priorité : {task.priority}</span>
                        {extra.subtasks.length > 0 && (
                          <>
                            <span>•</span>
                            <span>
                              Sous-tâches :{" "}
                              {extra.subtasks.filter((s) => s.done).length}/
                              {extra.subtasks.length}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectPomodoroTask(task)}
                    className={`text-xs px-2.5 py-1 rounded font-medium cursor-pointer ${
                      isFocused
                        ? "bg-blue-600 text-white"
                        : "bg-gray-100 hover:bg-gray-200 text-gray-700"
                    }`}
                  >
                    {isFocused ? "Actif 🍅" : "Focus"}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}