"use client";

import React, { FormEvent, useEffect, useState } from "react";
import {
  Calendar,
  Check,
  Columns3,
  ImagePlus,
  ListTodo,
  Pencil,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Timer,
  Trash2,
  X,
} from "lucide-react";
import {
  CategoryType,
  FilterByType,
  PriorityType,
  Task,
  createTask,
  deleteTask,
  fetchTasks,
  updateTask,
} from "@/lib/api";
import {
  DEFAULT_PREFERENCES,
  TaskExtrasMap,
  UserPreferences,
  createSubtaskId,
  getTaskExtra,
  loadPreferences,
  loadTaskExtras,
  pruneOrphanTaskExtras,
  savePreferences,
  saveTaskExtras,
} from "@/lib/taskExtras";
import {
  DailyWorkload,
  computeDailyWorkloads,
  getDateKeyFromIso,
  getOverloadedDays,
} from "@/lib/workload";
import KanbanBoard from "@/components/KanbanBoard";
import CalendarView from "@/components/CalendarView";
import PomodoroTimer from "@/components/PomodoroTimer";
import CustomizationDrawer from "@/components/CustomizationDrawer";

type ViewMode = "list" | "kanban" | "calendar";

const ACCENT_CLASSES: Record<
  UserPreferences["accent"],
  { button: string; ring: string }
> = {
  blue: {
    button: "bg-blue-600 hover:bg-blue-700 text-white",
    ring: "border-blue-500 ring-2 ring-blue-100",
  },
  emerald: {
    button: "bg-emerald-600 hover:bg-emerald-700 text-white",
    ring: "border-emerald-500 ring-2 ring-emerald-100",
  },
  violet: {
    button: "bg-violet-600 hover:bg-violet-700 text-white",
    ring: "border-violet-500 ring-2 ring-violet-100",
  },
  amber: {
    button: "bg-amber-600 hover:bg-amber-700 text-white",
    ring: "border-amber-500 ring-2 ring-amber-100",
  },
};

const WEEKDAY_MAP: Record<string, number> = {
  dimanche: 0,
  lundi: 1,
  mardi: 2,
  mercredi: 3,
  jeudi: 4,
  vendredi: 5,
  samedi: 6,
};

function toLocalDateTimeInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function parseNaturalLanguage(raw: string): {
  title: string;
  priority: PriorityType;
  category: CategoryType;
  dueDate: string | null;
} {
  let text = raw.trim();
  let priority: PriorityType = "normale";
  let category: CategoryType = "Travail";

  if (
    /\b(urgent|urgente|haute|important|importante|prioritaire|vite)\b/i.test(
      text
    )
  ) {
    priority = "haute";
    text = text
      .replace(
        /\b(urgent|urgente|haute|important|importante|prioritaire|vite)\b/gi,
        ""
      )
      .trim();
  }

  if (
    /\b(cours|examen|devoir|tp|isteah|upsej|étude|etude|révision|revision|log3550)\b/i.test(
      text
    )
  ) {
    category = "Études";
  } else if (
    /\b(perso|maison|famille|santé|sante|course|courses|sport)\b/i.test(text)
  ) {
    category = "Perso";
  } else if (
    /\b(travail|client|projet|réunion|reunion|bureau|sprint|demo|démo)\b/i.test(
      text
    )
  ) {
    category = "Travail";
  }

  const now = new Date();
  let targetDate: Date | null = null;

  if (/\baujourd'hui\b|\baujourdhui\b/i.test(text)) {
    targetDate = new Date(now);
    text = text.replace(/\baujourd'hui\b|\baujourdhui\b/gi, "").trim();
  } else if (/\bdemain\b/i.test(text)) {
    targetDate = new Date(now);
    targetDate.setDate(now.getDate() + 1);
    text = text.replace(/\bdemain\b/gi, "").trim();
  } else if (/\baprès-demain\b|\bapres-demain\b/i.test(text)) {
    targetDate = new Date(now);
    targetDate.setDate(now.getDate() + 2);
    text = text.replace(/\baprès-demain\b|\bapres-demain\b/gi, "").trim();
  } else {
    const dayMatch = text.match(
      /\b(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\b/i
    );
    if (dayMatch) {
      const wanted = WEEKDAY_MAP[dayMatch[1].toLowerCase()];
      const current = now.getDay();
      let delta = (wanted - current + 7) % 7;
      if (delta === 0) delta = 7;
      targetDate = new Date(now);
      targetDate.setDate(now.getDate() + delta);
      text = text.replace(dayMatch[0], "").trim();
    }
  }

  const timeMatch = text.match(/\b(?:à|a)\s*(\d{1,2})(?:h|:(\d{2}))?\b/i);
  if (timeMatch) {
    const base = targetDate ?? new Date(now);
    const hours = Math.min(23, Math.max(0, Number(timeMatch[1])));
    const minutes = timeMatch[2]
      ? Math.min(59, Math.max(0, Number(timeMatch[2])))
      : 0;
    base.setHours(hours, minutes, 0, 0);
    targetDate = base;
    text = text.replace(timeMatch[0], "").trim();
  } else if (targetDate) {
    targetDate.setHours(18, 0, 0, 0);
  }

  const cleanedTitle = text
    .replace(/\s{2,}/g, " ")
    .replace(/^[-–—:,]+|[-–—:,]+$/g, "")
    .trim();

  return {
    title: cleanedTitle || raw.trim(),
    priority,
    category,
    dueDate: targetDate ? toLocalDateTimeInput(targetDate) : null,
  };
}

function shiftIsoDateByOneDay(
  isoDate: string | null,
  fallbackDateKey: string
): string {
  const base = isoDate
    ? new Date(isoDate)
    : new Date(`${fallbackDateKey}T09:00:00`);
  if (Number.isNaN(base.getTime())) {
    const [y, m, d] = fallbackDateKey.split("-").map(Number);
    const dt = new Date(y, (m || 1) - 1, (d || 1) + 1, 9, 0, 0);
    return dt.toISOString();
  }
  base.setDate(base.getDate() + 1);
  return base.toISOString();
}

export default function HomePage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Ajout rapide + langage naturel + image
  const [title, setTitle] = useState("");
  const [nlpMode, setNlpMode] = useState(true);
  const [priority, setPriority] = useState<PriorityType>("normale");
  const [category, setCategory] = useState<CategoryType>("Travail");
  const [dueDate, setDueDate] = useState("");
  const [draftImageUrl, setDraftImageUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Sous-tâches
  const [subtaskDrafts, setSubtaskDrafts] = useState<Record<number, string>>(
    {}
  );

  // Filtres et vue active
  const [filterBy, setFilterBy] = useState<FilterByType>("all");
  const [filterCategory, setFilterCategory] = useState<CategoryType | "">("");
  const [viewMode, setViewMode] = useState<ViewMode>("list");

  // Édition inline
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editPriority, setEditPriority] = useState<PriorityType>("normale");
  const [editCategory, setEditCategory] = useState<CategoryType>("Travail");
  const [editDueDate, setEditDueDate] = useState("");

  // Phase 4 : extras, préférences, Pomodoro, surcharge & personnalisation
  const [extras, setExtras] = useState<TaskExtrasMap>({});
  const [preferences, setPreferences] =
    useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [activePomodoroTaskId, setActivePomodoroTaskId] = useState<
    number | null
  >(null);
  const [focusMinutes, setFocusMinutes] = useState<number>(25);
  const [breakMinutes, setBreakMinutes] = useState<number>(5);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [shiftingDayKey, setShiftingDayKey] = useState<string | null>(null);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  useEffect(() => {
    setExtras(loadTaskExtras());
    setPreferences(loadPreferences());
  }, []);

  useEffect(() => {
    saveTaskExtras(extras);
  }, [extras]);

  useEffect(() => {
    savePreferences(preferences);
  }, [preferences]);

  async function loadTasks() {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchTasks({
        filterBy,
        category: filterCategory,
      });
      setTasks(data);
      setExtras((prev) =>
        pruneOrphanTaskExtras(
          prev,
          data.map((t) => t.id)
        )
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Impossible de charger les tâches"
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTasks();
  }, [filterBy, filterCategory]);

  const nlpPreview = React.useMemo(() => {
    if (!nlpMode || !title.trim()) return null;
    return parseNaturalLanguage(title);
  }, [nlpMode, title]);

  function handleImageSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Veuillez sélectionner un fichier image valide.");
      return;
    }
    if (file.size > 800 * 1024) {
      setError("L'image doit faire au maximum 800 Ko.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setDraftImageUrl(reader.result);
        setError(null);
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleAddTask(e: FormEvent) {
    e.preventDefault();
    const rawTitle = title.trim();
    if (!rawTitle) return;

    const parsed = nlpMode ? parseNaturalLanguage(rawTitle) : null;
    const finalTitle = parsed ? parsed.title : rawTitle;
    const finalPriority = parsed ? parsed.priority : priority;
    const finalCategory = parsed ? parsed.category : category;
    const finalDueDate = dueDate
      ? new Date(dueDate).toISOString()
      : parsed?.dueDate
      ? new Date(parsed.dueDate).toISOString()
      : null;

    setSubmitting(true);
    setError(null);
    try {
      const created = await createTask({
        title: finalTitle,
        priority: finalPriority,
        category: finalCategory,
        due_date: finalDueDate,
      });
      setTasks((prev) => [created, ...prev]);

      if (draftImageUrl) {
        setExtras((prev) => ({
          ...prev,
          [created.id]: {
            ...getTaskExtra(prev, created.id),
            imageUrl: draftImageUrl,
          },
        }));
      }

      setTitle("");
      setDueDate("");
      setDraftImageUrl(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erreur lors de la création"
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleCompleted(task: Task) {
    setError(null);
    const nextCompleted = !task.completed;
    try {
      const updated = await updateTask(task.id, {
        completed: nextCompleted,
        status: nextCompleted ? "done" : "todo",
      });
      setTasks((prev) =>
        prev.map((item) => (item.id === task.id ? updated : item))
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erreur lors de la mise à jour"
      );
    }
  }

  function startEditing(task: Task) {
    setEditingId(task.id);
    setEditTitle(task.title);
    setEditPriority(task.priority);
    setEditCategory(task.category);
    setEditDueDate(task.due_date ? task.due_date.slice(0, 16) : "");
  }

  async function handleSaveEdit(id: number) {
    if (!editTitle.trim()) return;
    setError(null);
    try {
      const updated = await updateTask(id, {
        title: editTitle.trim(),
        priority: editPriority,
        category: editCategory,
        due_date: editDueDate ? new Date(editDueDate).toISOString() : null,
      });
      setTasks((prev) => prev.map((item) => (item.id === id ? updated : item)));
      setEditingId(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erreur lors de la modification"
      );
    }
  }

  async function handleDelete(id: number) {
    setError(null);
    try {
      await deleteTask(id);
      setTasks((prev) => prev.filter((item) => item.id !== id));
      if (activePomodoroTaskId === id) {
        setActivePomodoroTaskId(null);
      }
      setExtras((prev) => {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erreur lors de la suppression"
      );
    }
  }

  function handleAddSubtask(taskId: number) {
    const label = (subtaskDrafts[taskId] || "").trim();
    if (!label) return;

    setExtras((prev) => {
      const current = getTaskExtra(prev, taskId);
      return {
        ...prev,
        [taskId]: {
          ...current,
          subtasks: [
            ...current.subtasks,
            { id: createSubtaskId(), title: label, done: false },
          ],
        },
      };
    });
    setSubtaskDrafts((prev) => ({ ...prev, [taskId]: "" }));
  }

  function handleToggleSubtask(taskId: number, subtaskId: string) {
    setExtras((prev) => {
      const current = getTaskExtra(prev, taskId);
      return {
        ...prev,
        [taskId]: {
          ...current,
          subtasks: current.subtasks.map((s) =>
            s.id === subtaskId ? { ...s, done: !s.done } : s
          ),
        },
      };
    });
  }

  function handleRemoveSubtask(taskId: number, subtaskId: string) {
    setExtras((prev) => {
      const current = getTaskExtra(prev, taskId);
      return {
        ...prev,
        [taskId]: {
          ...current,
          subtasks: current.subtasks.filter((s) => s.id !== subtaskId),
        },
      };
    });
  }

  async function handlePostponeOverloadedTask(day: DailyWorkload) {
    const candidate =
      [...day.tasks]
        .reverse()
        .find(
          (t) => !t.completed && t.status !== "done" && t.priority !== "haute"
        ) ||
      [...day.tasks]
        .reverse()
        .find((t) => !t.completed && t.status !== "done");

    if (!candidate) return;

    setShiftingDayKey(day.dateKey);
    setError(null);
    try {
      const nextDueDate = shiftIsoDateByOneDay(
        candidate.due_date,
        day.dateKey
      );
      const updated = await updateTask(candidate.id, { due_date: nextDueDate });
      setTasks((prev) =>
        prev.map((item) => (item.id === candidate.id ? updated : item))
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Impossible de reporter la tâche."
      );
    } finally {
      setShiftingDayKey(null);
    }
  }

  const handlePomodoroCompleted = React.useCallback((taskId: number) => {
    setExtras((prev) => {
      const current = getTaskExtra(prev, taskId);
      return {
        ...prev,
        [taskId]: {
          ...current,
          pomodoroSessions: current.pomodoroSessions + 1,
        },
      };
    });
  }, []);

  const workloads = React.useMemo(
    () => computeDailyWorkloads(tasks, extras, preferences),
    [tasks, extras, preferences]
  );

  const overloadedDays = React.useMemo(
    () => getOverloadedDays(workloads),
    [workloads]
  );

  const activePomodoroTask =
    tasks.find((t) => t.id === activePomodoroTaskId) ?? null;

  const accent = ACCENT_CLASSES[preferences.accent] || ACCENT_CLASSES.blue;
  const isDark = preferences.theme === "dark";

  return (
    <div
      className={`min-h-screen transition-colors ${
        isDark ? "bg-slate-950 text-slate-100" : "bg-slate-50 text-slate-900"
      }`}
    >
      <main className="mx-auto max-w-5xl px-4 py-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">Mes Tâches (To-Do)</h1>
            <p className="text-xs text-slate-500">
              LOG3550 • Phase 4 — Langage naturel, Sous-tâches, Kanban, Calendrier & Pomodoro
            </p>
          </div>

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            Personnaliser
          </button>
        </div>

        {/* Alerte de surcharge journalière */}
        {overloadedDays.length > 0 && (
          <div
            role="alert"
            className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950 shadow-sm space-y-2.5"
          >
            <h2 className="text-sm font-semibold">
              Alerte de surcharge journalière ({overloadedDays.length}{" "}
              {overloadedDays.length > 1 ? "jours concernés" : "jour concerné"})
            </h2>
            <ul className="space-y-2 text-xs">
              {overloadedDays.map((day) => {
                const formattedDate = new Date(
                  `${day.dateKey}T12:00:00`
                ).toLocaleDateString("fr-FR", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                });
                const hasMovableTask = day.tasks.some(
                  (t) =>
                    !t.completed &&
                    t.status !== "done" &&
                    getDateKeyFromIso(t.due_date) === day.dateKey
                );

                return (
                  <li
                    key={day.dateKey}
                    className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 rounded-lg border border-amber-200 bg-white/90 px-3 py-2"
                  >
                    <div>
                      <span className="font-semibold capitalize">
                        {formattedDate}
                      </span>{" "}
                      : <span>{day.reasons.join(" · ")}</span>
                    </div>
                    {hasMovableTask && (
                      <button
                        type="button"
                        disabled={shiftingDayKey === day.dateKey}
                        onClick={() => handlePostponeOverloadedTask(day)}
                        className="shrink-0 rounded-md border border-amber-300 bg-amber-100 px-2.5 py-1 text-[11px] font-medium text-amber-950 hover:bg-amber-200 cursor-pointer disabled:opacity-50"
                      >
                        {shiftingDayKey === day.dateKey
                          ? "Report..."
                          : "Reporter 1 tâche (+1j)"}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {/* Minuteur Pomodoro */}
        <PomodoroTimer
          activeTask={activePomodoroTask}
          focusMinutes={focusMinutes}
          breakMinutes={breakMinutes}
          onFocusCompleted={handlePomodoroCompleted}
          onClearActiveTask={() => setActivePomodoroTaskId(null)}
        />

        {/* Ajout rapide + langage naturel + image */}
        <form
          onSubmit={handleAddTask}
          className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm text-slate-900 space-y-3"
        >
          <div className="flex gap-2">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                nlpMode
                  ? 'Ex: "Réviser LOG3550 urgent demain à 14h"'
                  : "Nouvelle tâche... (Entrée pour ajouter)"
              }
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={submitting}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-50 cursor-pointer ${accent.button}`}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              {submitting ? "Ajout..." : "Ajouter"}
            </button>
          </div>

          {nlpPreview && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700">
              <Sparkles className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
              <span className="font-medium text-slate-900">
                « {nlpPreview.title} »
              </span>
              <span>• Priorité : {nlpPreview.priority}</span>
              <span>• Catégorie : {nlpPreview.category}</span>
              {nlpPreview.dueDate && (
                <span>
                  • Échéance :{" "}
                  {new Date(nlpPreview.dueDate).toLocaleString("fr-FR", {
                    dateStyle: "short",
                    timeStyle: "short",
                  })}
                </span>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 text-sm">
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={nlpMode}
                onChange={(e) => setNlpMode(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300"
              />
              <span>Langage naturel</span>
            </label>

            <label className="flex items-center gap-1.5 text-slate-600">
              <span>Priorité :</span>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as PriorityType)}
                className="rounded-md border border-slate-300 px-2 py-1 text-slate-800"
              >
                <option value="normale">Normale</option>
                <option value="haute">Haute</option>
              </select>
            </label>

            <label className="flex items-center gap-1.5 text-slate-600">
              <span>Catégorie :</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as CategoryType)}
                className="rounded-md border border-slate-300 px-2 py-1 text-slate-800"
              >
                <option value="Travail">Travail</option>
                <option value="Perso">Perso</option>
                <option value="Études">Études</option>
              </select>
            </label>

            <label className="flex items-center gap-1.5 text-slate-600">
              <span>Date limite :</span>
              <input
                type="datetime-local"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="rounded-md border border-slate-300 px-2 py-1 text-slate-800"
              />
            </label>

            <label className="inline-flex items-center gap-1.5 rounded-md border border-dashed border-slate-300 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-50 cursor-pointer">
              <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{draftImageUrl ? "Changer image" : "Ajouter image"}</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleImageSelect}
                className="hidden"
              />
            </label>

            {draftImageUrl && (
              <div className="flex items-center gap-2">
                <img
                  src={draftImageUrl}
                  alt="Aperçu"
                  className="h-8 w-8 rounded object-cover border border-slate-200"
                />
                <button
                  type="button"
                  onClick={() => setDraftImageUrl(null)}
                  className="text-xs text-red-600 hover:underline cursor-pointer"
                >
                  Retirer
                </button>
              </div>
            )}
          </div>
        </form>

        {/* Filtres + sélecteur de vue (Liste / Kanban / Calendrier) */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { key: "all", label: "Toutes" },
                { key: "todo", label: "À faire" },
                { key: "done", label: "Terminées" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilterBy(tab.key)}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium cursor-pointer ${
                  filterBy === tab.key
                    ? "bg-slate-900 text-white"
                    : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-100"
                }`}
              >
                {tab.label}
              </button>
            ))}

            <select
              value={filterCategory}
              onChange={(e) =>
                setFilterCategory(e.target.value as CategoryType | "")
              }
              aria-label="Filtrer par catégorie"
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800"
            >
              <option value="">Toutes catégories</option>
              <option value="Travail">Travail</option>
              <option value="Perso">Perso</option>
              <option value="Études">Études</option>
            </select>
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs text-slate-800">
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 font-medium cursor-pointer ${
                viewMode === "list"
                  ? accent.button
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <ListTodo className="h-3.5 w-3.5" aria-hidden="true" />
              Liste
            </button>
            <button
              type="button"
              onClick={() => setViewMode("kanban")}
              className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 font-medium cursor-pointer ${
                viewMode === "kanban"
                  ? accent.button
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Columns3 className="h-3.5 w-3.5" aria-hidden="true" />
              Kanban
            </button>
            <button
              type="button"
              onClick={() => setViewMode("calendar")}
              className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 font-medium cursor-pointer ${
                viewMode === "calendar"
                  ? accent.button
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              Calendrier
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700 flex items-center justify-between">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              className="text-xs font-semibold hover:underline cursor-pointer"
            >
              Fermer
            </button>
          </div>
        )}

        {/* Contenu principal selon la vue */}
        {loading ? (
          <p className="text-sm text-slate-500">Chargement des tâches...</p>
        ) : viewMode === "kanban" ? (
          <KanbanBoard
            tasks={tasks}
            extras={extras}
            activeTaskId={activePomodoroTaskId}
            compactMode={preferences.compactMode}
            onSelectPomodoroTask={(t) => setActivePomodoroTaskId(t.id)}
            onTasksChange={setTasks}
            onError={setError}
          />
        ) : viewMode === "calendar" ? (
          <CalendarView
            tasks={tasks}
            extras={extras}
            workloads={workloads}
            activeTaskId={activePomodoroTaskId}
            onSelectPomodoroTask={(t) => setActivePomodoroTaskId(t.id)}
            onTasksChange={setTasks}
            onError={setError}
          />
        ) : tasks.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
            Aucune tâche à afficher.
          </p>
        ) : (
          <ul className={preferences.compactMode ? "space-y-2" : "space-y-2.5"}>
            {tasks.map((task) => {
              const isEditing = editingId === task.id;
              const extra = getTaskExtra(extras, task.id);
              const isFocused = activePomodoroTaskId === task.id;
              const doneSubs = extra.subtasks.filter((s) => s.done).length;

              return (
                <li
                  key={task.id}
                  className={`rounded-xl border bg-white text-slate-900 shadow-sm ${
                    preferences.compactMode ? "p-3" : "p-4"
                  } ${isFocused ? accent.ring : "border-slate-200"}`}
                >
                  {isEditing ? (
                    <div className="space-y-2.5">
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                      />
                      <div className="flex flex-wrap gap-2 text-sm">
                        <select
                          value={editPriority}
                          onChange={(e) =>
                            setEditPriority(e.target.value as PriorityType)
                          }
                          className="rounded-md border border-slate-300 px-2 py-1"
                        >
                          <option value="normale">Normale</option>
                          <option value="haute">Haute</option>
                        </select>
                        <select
                          value={editCategory}
                          onChange={(e) =>
                            setEditCategory(e.target.value as CategoryType)
                          }
                          className="rounded-md border border-slate-300 px-2 py-1"
                        >
                          <option value="Travail">Travail</option>
                          <option value="Perso">Perso</option>
                          <option value="Études">Études</option>
                        </select>
                        <input
                          type="datetime-local"
                          value={editDueDate}
                          onChange={(e) => setEditDueDate(e.target.value)}
                          className="rounded-md border border-slate-300 px-2 py-1"
                        />
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleSaveEdit(task.id)}
                          className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-3 py-1 text-xs font-medium text-white hover:bg-emerald-700 cursor-pointer"
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          Enregistrer
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200 cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                          Annuler
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <input
                            type="checkbox"
                            checked={task.completed}
                            onChange={() => handleToggleCompleted(task)}
                            className="mt-1 h-4 w-4 cursor-pointer rounded border-slate-300"
                          />
                          <div>
                            <p
                              className={`text-sm font-medium ${
                                task.completed
                                  ? "text-slate-400 line-through"
                                  : "text-slate-900"
                              }`}
                            >
                              {task.title}
                            </p>
                            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700">
                                {task.category}
                              </span>
                              <span
                                className={`rounded-full px-2.5 py-0.5 font-medium ${
                                  task.priority === "haute"
                                    ? "bg-red-100 text-red-700"
                                    : "bg-blue-100 text-blue-700"
                                }`}
                              >
                                Priorité : {task.priority}
                              </span>
                              {extra.subtasks.length > 0 && (
                                <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 font-medium text-indigo-700">
                                  Sous-tâches : {doneSubs}/{extra.subtasks.length}
                                </span>
                              )}
                              {extra.pomodoroSessions > 0 && (
                                <span className="rounded-full bg-orange-50 px-2.5 py-0.5 font-medium text-orange-700">
                                  🍅 {extra.pomodoroSessions}
                                </span>
                              )}
                              {task.due_date && (
                                <span className="text-slate-500">
                                  Échéance :{" "}
                                  {new Date(task.due_date).toLocaleString(
                                    "fr-FR",
                                    {
                                      dateStyle: "short",
                                      timeStyle: "short",
                                    }
                                  )}
                                </span>
                              )}
                            </div>

                            {extra.imageUrl && (
                              <img
                                src={extra.imageUrl}
                                alt={task.title}
                                onClick={() => setLightboxImage(extra.imageUrl)}
                                title="Cliquer pour agrandir"
                                className="mt-2 h-24 w-36 rounded-lg object-cover border border-slate-200 cursor-zoom-in"
                              />
                            )}
                          </div>
                        </div>

                        <div className="flex shrink-0 flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => setActivePomodoroTaskId(task.id)}
                            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs cursor-pointer ${
                              isFocused
                                ? accent.button
                                : "border border-slate-200 text-slate-700 hover:bg-slate-50"
                            }`}
                          >
                            <Timer className="h-3.5 w-3.5" aria-hidden="true" />
                            {isFocused ? "Actif" : "Focus"}
                          </button>
                          <button
                            type="button"
                            onClick={() => startEditing(task)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            Modifier
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(task.id)}
                            className="inline-flex items-center gap-1 rounded-md border border-red-200 px-2.5 py-1 text-xs text-red-600 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Supprimer
                          </button>
                        </div>
                      </div>

                      {/* Sous-tâches */}
                      <div className="pl-7 pt-2 border-t border-slate-100 space-y-2">
                        {extra.subtasks.length > 0 && (
                          <ul className="space-y-1">
                            {extra.subtasks.map((sub) => (
                              <li
                                key={sub.id}
                                className="flex items-center justify-between gap-2 text-xs"
                              >
                                <label className="flex items-center gap-2 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={sub.done}
                                    onChange={() =>
                                      handleToggleSubtask(task.id, sub.id)
                                    }
                                    className="h-3.5 w-3.5 rounded border-slate-300"
                                  />
                                  <span
                                    className={
                                      sub.done
                                        ? "line-through text-slate-400"
                                        : "text-slate-700"
                                    }
                                  >
                                    {sub.title}
                                  </span>
                                </label>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleRemoveSubtask(task.id, sub.id)
                                  }
                                  className="text-[11px] text-slate-400 hover:text-red-600 cursor-pointer"
                                >
                                  ✕
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}

                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={subtaskDrafts[task.id] || ""}
                            onChange={(e) =>
                              setSubtaskDrafts((prev) => ({
                                ...prev,
                                [task.id]: e.target.value,
                              }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleAddSubtask(task.id);
                              }
                            }}
                            placeholder="Ajouter une sous-tâche..."
                            className="flex-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs focus:border-blue-500 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleAddSubtask(task.id)}
                            className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                          >
                            + Sous-tâche
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </main>

      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 cursor-zoom-out"
        >
          <img
            src={lightboxImage}
            alt="Aperçu agrandi"
            className="max-h-[85vh] max-w-[90vw] rounded-xl shadow-2xl"
          />
        </div>
      )}

      <CustomizationDrawer
        isOpen={drawerOpen}
        preferences={preferences}
        focusMinutes={focusMinutes}
        breakMinutes={breakMinutes}
        onClose={() => setDrawerOpen(false)}
        onChangePreferences={setPreferences}
        onChangeTimerDurations={(f: number, b: number) => {
          setFocusMinutes(f);
          setBreakMinutes(b);
        }}
        onResetDefaults={() => {
          setPreferences(DEFAULT_PREFERENCES);
          setFocusMinutes(25);
          setBreakMinutes(5);
        }}
      />
    </div>
  );
}