"use client";

import React from "react";
import { AccentColor, ThemeMode, UserPreferences } from "@/lib/taskExtras";

interface CustomizationDrawerProps {
  isOpen: boolean;
  preferences: UserPreferences;
  focusMinutes: number;
  breakMinutes: number;
  onClose: () => void;
  onChangePreferences: (next: UserPreferences) => void;
  onChangeTimerDurations: (focus: number, rest: number) => void;
  onResetDefaults: () => void;
}

const ACCENTS: { id: AccentColor; label: string; swatchClass: string }[] = [
  { id: "blue", label: "Bleu", swatchClass: "bg-blue-600" },
  { id: "emerald", label: "Émeraude", swatchClass: "bg-emerald-600" },
  { id: "violet", label: "Violet", swatchClass: "bg-violet-600" },
  { id: "amber", label: "Ambre", swatchClass: "bg-amber-600" },
];

export default function CustomizationDrawer({
  isOpen,
  preferences,
  focusMinutes,
  breakMinutes,
  onClose,
  onChangePreferences,
  onChangeTimerDurations,
  onResetDefaults,
}: CustomizationDrawerProps) {
  if (!isOpen) return null;

  function updatePref<K extends keyof UserPreferences>(
    key: K,
    value: UserPreferences[K]
  ) {
    onChangePreferences({
      ...preferences,
      [key]: value,
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40">
      <div className="w-full max-w-md bg-white h-full overflow-y-auto p-6 shadow-xl flex flex-col justify-between gap-6 text-slate-900">
        <div className="space-y-6">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Personnalisation avancée
              </h2>
              <p className="text-xs text-slate-500">
                Apparence, densité, seuils de surcharge et Pomodoro
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Fermer ✕
            </button>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-800">
              Thème de l&apos;interface
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(["light", "dark"] as ThemeMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => updatePref("theme", mode)}
                  className={`rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer ${
                    preferences.theme === mode
                      ? "border-blue-600 bg-blue-50 text-blue-800"
                      : "border-slate-200 text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {mode === "light" ? "☀️ Clair" : "🌙 Sombre"}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-800">
              Couleur d&apos;accentuation
            </label>
            <div className="grid grid-cols-2 gap-2">
              {ACCENTS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => updatePref("accent", item.id)}
                  className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer ${
                    preferences.accent === item.id
                      ? "border-slate-900 bg-slate-50 text-slate-900 ring-1 ring-slate-900"
                      : "border-slate-200 text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <span className={`h-3.5 w-3.5 rounded-full ${item.swatchClass}`} />
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-slate-200 p-3">
            <div>
              <p className="text-xs font-semibold text-slate-800">
                Mode compact
              </p>
              <p className="text-[11px] text-slate-500">
                Réduit les marges et la hauteur des cartes
              </p>
            </div>
            <input
              type="checkbox"
              checked={preferences.compactMode}
              onChange={(e) => updatePref("compactMode", e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 cursor-pointer"
            />
          </div>

          <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50/50 p-3.5">
            <h3 className="text-xs font-semibold text-amber-950">
              Seuils d&apos;alerte de surcharge journalière
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  Tâches max / jour
                </label>
                <input
                  type="number"
                  min={1}
                  max={25}
                  value={preferences.maxTasksPerDay}
                  onChange={(e) =>
                    updatePref(
                      "maxTasksPerDay",
                      Math.max(1, Number(e.target.value) || 1)
                    )
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  Minutes max / jour
                </label>
                <input
                  type="number"
                  min={15}
                  max={720}
                  step={15}
                  value={preferences.maxEstimatedMinutesPerDay}
                  onChange={(e) =>
                    updatePref(
                      "maxEstimatedMinutesPerDay",
                      Math.max(15, Number(e.target.value) || 15)
                    )
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                />
              </div>
            </div>
          </div>

          <div className="space-y-3 rounded-lg border border-slate-200 p-3.5">
            <h3 className="text-xs font-semibold text-slate-900">
              Durées du minuteur Pomodoro
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  Focus (minutes)
                </label>
                <input
                  type="number"
                  min={1}
                  max={90}
                  value={focusMinutes}
                  onChange={(e) =>
                    onChangeTimerDurations(
                      Math.max(1, Number(e.target.value) || 25),
                      breakMinutes
                    )
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  Pause (minutes)
                </label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={breakMinutes}
                  onChange={(e) =>
                    onChangeTimerDurations(
                      focusMinutes,
                      Math.max(1, Number(e.target.value) || 5)
                    )
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 pt-4">
          <button
            type="button"
            onClick={onResetDefaults}
            className="text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            Réinitialiser par défaut
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
          >
            Appliquer
          </button>
        </div>
      </div>
    </div>
  );
}