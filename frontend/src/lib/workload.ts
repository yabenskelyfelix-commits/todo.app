import { Task } from "./api";
import { TaskExtrasMap, UserPreferences, getTaskExtra } from "./taskExtras";

export interface DailyWorkload {
  dateKey: string; // YYYY-MM-DD
  tasks: Task[];
  activeTaskCount: number;
  estimatedMinutes: number;
  isOverloaded: boolean;
  reasons: string[];
}

export function getDateKeyFromIso(isoDate: string | null): string | null {
  if (!isoDate) return null;
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    const match = isoDate.match(/^(\d{4}-\d{2}-\d{2})/);
    return match ? match[1] : null;
  }
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(
    parsed.getDate()
  )}`;
}

export function estimateTaskMinutes(task: Task, extras: TaskExtrasMap): number {
  const baseMinutes = task.priority === "haute" ? 45 : 25;
  const extra = getTaskExtra(extras, task.id);
  const remainingSubtasks = extra.subtasks.filter((s) => !s.done).length;
  return baseMinutes + remainingSubtasks * 10;
}

export function computeDailyWorkloads(
  tasks: Task[],
  extras: TaskExtrasMap,
  prefs: UserPreferences
): Record<string, DailyWorkload> {
  const map: Record<string, DailyWorkload> = {};

  for (const task of tasks) {
    const key = getDateKeyFromIso(task.due_date);
    if (!key) continue;

    if (!map[key]) {
      map[key] = {
        dateKey: key,
        tasks: [],
        activeTaskCount: 0,
        estimatedMinutes: 0,
        isOverloaded: false,
        reasons: [],
      };
    }

    map[key].tasks.push(task);

    const isDone = task.completed || task.status === "done";
    if (!isDone) {
      map[key].activeTaskCount += 1;
      map[key].estimatedMinutes += estimateTaskMinutes(task, extras);
    }
  }

  for (const day of Object.values(map)) {
    const reasons: string[] = [];
    if (day.activeTaskCount > prefs.maxTasksPerDay) {
      reasons.push(
        `${day.activeTaskCount} tâches actives (limite : ${prefs.maxTasksPerDay})`
      );
    }
    if (day.estimatedMinutes > prefs.maxEstimatedMinutesPerDay) {
      reasons.push(
        `${day.estimatedMinutes} min estimées (limite : ${prefs.maxEstimatedMinutesPerDay} min)`
      );
    }
    day.reasons = reasons;
    day.isOverloaded = reasons.length > 0;
  }

  return map;
}

export function getOverloadedDays(
  workloads: Record<string, DailyWorkload>
): DailyWorkload[] {
  return Object.values(workloads)
    .filter((d) => d.isOverloaded)
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey));
}