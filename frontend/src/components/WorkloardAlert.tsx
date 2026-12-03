"use client";

import React from "react";
import { Task } from "../lib/api";
import {
  DEFAULT_PREFERENCES,
  TaskExtrasMap,
  UserPreferences,
} from "../lib/taskExtras";
import { computeDailyWorkloads, getOverloadedDays } from "../lib/workload";

interface WorkloadAlertProps {
  tasks: Task[];
  extras: TaskExtrasMap;
  preferences?: UserPreferences;
}

// "2026-12-05" -> "vendredi 5 décembre"
function formatDay(dateKey: string): string {
  const date = new Date(`${dateKey}T00:00:00`);
  if (Number.isNaN(date.getTime())) return dateKey;
  return date.toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

// Alerte de surcharge journalière : signale les jours où il y a trop de
// tâches actives ou trop de minutes estimées (limites dans les préférences).
export default function WorkloadAlert({
  tasks,
  extras,
  preferences = DEFAULT_PREFERENCES,
}: WorkloadAlertProps) {
  const overloadedDays = React.useMemo(
    () => getOverloadedDays(computeDailyWorkloads(tasks, extras, preferences)),
    [tasks, extras, preferences]
  );

  if (overloadedDays.length === 0) return null;

  return (
    <div
      role="alert"
      className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
    >
      <p className="font-semibold">
        Attention : {overloadedDays.length} journée
        {overloadedDays.length > 1 ? "s" : ""} surchargée
        {overloadedDays.length > 1 ? "s" : ""}
      </p>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        {overloadedDays.map((day) => (
          <li key={day.dateKey}>
            <span className="font-medium">{formatDay(day.dateKey)}</span> :{" "}
            {day.reasons.join(" et ")}.
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-amber-800">
        Pense à reporter ou alléger certaines tâches.
      </p>
    </div>
  );
}
