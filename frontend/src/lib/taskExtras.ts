export type ThemeMode = "light" | "dark";
export type AccentColor = "blue" | "emerald" | "violet" | "amber";

export interface Subtask {
  id: string;
  title: string;
  done: boolean;
}

export interface TaskExtra {
  subtasks: Subtask[];
  imageUrl: string | null;
  pomodoroSessions: number;
}

export interface UserPreferences {
  theme: ThemeMode;
  accent: AccentColor;
  compactMode: boolean;
  maxTasksPerDay: number;
  maxEstimatedMinutesPerDay: number;
}

export type TaskExtrasMap = Record<number, TaskExtra>;

const EXTRAS_STORAGE_KEY = "todo_app_phase4_task_extras_v1";
const PREFS_STORAGE_KEY = "todo_app_phase4_preferences_v1";

export const DEFAULT_PREFERENCES: UserPreferences = {
  theme: "light",
  accent: "blue",
  compactMode: false,
  maxTasksPerDay: 4,
  maxEstimatedMinutesPerDay: 120,
};

export const DEFAULT_TASK_EXTRA: TaskExtra = {
  subtasks: [],
  imageUrl: null,
  pomodoroSessions: 0,
};

function canUseStorage(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

export function loadTaskExtras(): TaskExtrasMap {
  if (!canUseStorage()) return {};
  try {
    const raw = window.localStorage.getItem(EXTRAS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as TaskExtrasMap;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function saveTaskExtras(extras: TaskExtrasMap): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(EXTRAS_STORAGE_KEY, JSON.stringify(extras));
  } catch {
    // Ignore si le quota localStorage est plein (ex. image très lourde)
  }
}

export function getTaskExtra(extras: TaskExtrasMap, taskId: number): TaskExtra {
  const current = extras[taskId];
  if (!current) {
    return { ...DEFAULT_TASK_EXTRA, subtasks: [] };
  }
  return {
    subtasks: Array.isArray(current.subtasks) ? current.subtasks : [],
    imageUrl: current.imageUrl ?? null,
    pomodoroSessions: typeof current.pomodoroSessions === "number" ? current.pomodoroSessions : 0,
  };
}

export function pruneOrphanTaskExtras(
  extras: TaskExtrasMap,
  validTaskIds: number[]
): TaskExtrasMap {
  const validSet = new Set(validTaskIds);
  const next: TaskExtrasMap = {};
  for (const [key, value] of Object.entries(extras)) {
    const id = Number(key);
    if (validSet.has(id)) {
      next[id] = value;
    }
  }
  return next;
}

export function loadPreferences(): UserPreferences {
  if (!canUseStorage()) return { ...DEFAULT_PREFERENCES };
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFERENCES };
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    return {
      ...DEFAULT_PREFERENCES,
      ...parsed,
      maxTasksPerDay:
        typeof parsed.maxTasksPerDay === "number" && parsed.maxTasksPerDay >= 1
          ? parsed.maxTasksPerDay
          : DEFAULT_PREFERENCES.maxTasksPerDay,
      maxEstimatedMinutesPerDay:
        typeof parsed.maxEstimatedMinutesPerDay === "number" &&
        parsed.maxEstimatedMinutesPerDay >= 15
          ? parsed.maxEstimatedMinutesPerDay
          : DEFAULT_PREFERENCES.maxEstimatedMinutesPerDay,
    };
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}

export function savePreferences(prefs: UserPreferences): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore les erreurs d'accès au stockage
  }
}

export function createSubtaskId(): string {
  return `sub_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}