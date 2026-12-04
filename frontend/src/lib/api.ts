import { logger, newRequestId } from "./logger";

export type PriorityType = "normale" | "haute";
export type CategoryType = "Travail" | "Perso" | "Études";
export type FilterByType = "all" | "todo" | "done";
export type TaskStatusType = "todo" | "in_progress" | "done";

export interface Task {
  id: number;
  title: string;
  description: string | null;
  completed: boolean;
  status: TaskStatusType;
  priority: PriorityType;
  category: CategoryType;
  due_date: string | null;
  image_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface TaskCreateInput {
  title: string;
  description?: string | null;
  priority?: PriorityType;
  category?: CategoryType;
  due_date?: string | null;
  image_url?: string | null;
}

export interface TaskUpdateInput {
  title?: string;
  description?: string | null;
  completed?: boolean;
  status?: TaskStatusType;
  priority?: PriorityType;
  category?: CategoryType;
  due_date?: string | null;
  image_url?: string | null;
}

// Adresse du backend. Si elle est écrite sans "http(s)://" (ex. dans la
// variable Railway), le navigateur la prendrait pour un chemin du site
// lui-même et recevrait la page 404 du frontend : on ajoute https://.
function normalizeApiUrl(raw: string | undefined): string {
  const value = (raw || "http://127.0.0.1:8000").trim().replace(/\/+$/, "");
  return /^https?:\/\//i.test(value) ? value : `https://${value}`;
}

const API_BASE_URL = normalizeApiUrl(process.env.NEXT_PUBLIC_API_URL);

function formatErrorMessage(rawText: string, status: number): string {
  // Une page HTML au lieu de JSON : ce n'est pas l'API qui a répondu
  if (/^\s*<!doctype html|^\s*<html/i.test(rawText)) {
    return `L'API ne répond pas à l'adresse ${API_BASE_URL} (erreur ${status}). Vérifie la variable NEXT_PUBLIC_API_URL : elle doit contenir l'adresse du backend, avec https://.`;
  }
  try {
    const parsed = JSON.parse(rawText);
    if (Array.isArray(parsed?.detail) && parsed.detail.length > 0) {
      return parsed.detail
        .map((item: { loc?: string[]; msg?: string; type?: string }) => {
          const field = item.loc?.[item.loc.length - 1];
          if (item.type === "string_too_long" && field === "title") {
            return "Le titre ne doit pas dépasser 255 caractères.";
          }
          return field ? `${field} : ${item.msg}` : item.msg || "Données invalides";
        })
        .join(" | ");
    }
    if (typeof parsed?.detail === "string") {
      return parsed.detail;
    }
  } catch {
    // Texte brut non-JSON
  }
  return rawText || `Erreur HTTP ${status}`;
}

async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const method = init?.method ?? "GET";
  const requestId = newRequestId();
  const start = performance.now();
  logger.debug(`[${requestId}] -> ${method} ${path}`);

  try {
    const res = await fetch(`${API_BASE_URL}${path}`, {
      cache: "no-store",
      ...init,
      headers: {
        "Content-Type": "application/json",
        "X-Request-ID": requestId,
        ...(init?.headers || {}),
      },
    });
    const ms = Math.round(performance.now() - start);

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      const message = formatErrorMessage(text, res.status);
      logger.warn(`[${requestId}] <- ${method} ${path} ${res.status} (${ms} ms)`, message);
      throw new Error(message);
    }

    logger.info(`[${requestId}] <- ${method} ${path} ${res.status} (${ms} ms)`);

    if (res.status === 204) {
      return undefined as T;
    }

    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof TypeError) {
      logger.error(`[${requestId}] API injoignable : ${method} ${API_BASE_URL}${path}`, err);
      throw new Error(
        `Impossible de contacter l'API (${API_BASE_URL}). Vérifie que FastAPI est démarré.`
      );
    }
    throw err;
  }
}

export async function fetchTasks(params?: {
  filterBy?: FilterByType;
  priority?: PriorityType | "";
  category?: CategoryType | "";
}): Promise<Task[]> {
  const search = new URLSearchParams();
  if (params?.filterBy) search.set("filter_by", params.filterBy);
  if (params?.priority) search.set("priority", params.priority);
  if (params?.category) search.set("category", params.category);

  const query = search.toString() ? `?${search.toString()}` : "";
  return apiRequest<Task[]>(`/api/tasks${query}`);
}

export async function createTask(payload: TaskCreateInput): Promise<Task> {
  return apiRequest<Task>("/api/tasks", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateTask(
  id: number,
  payload: TaskUpdateInput
): Promise<Task> {
  return apiRequest<Task>(`/api/tasks/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function deleteTask(id: number): Promise<void> {
  return apiRequest<void>(`/api/tasks/${id}`, {
    method: "DELETE",
  });
}
// Envoie une image (JPG, PNG, WEBP ou GIF, 3 Mo max) pour une tâche.
// Pas de "Content-Type" ici : le navigateur le règle lui-même pour un FormData.
export async function uploadTaskImage(
  taskId: number,
  file: File
): Promise<Task> {
  const formData = new FormData();
  formData.append("file", file);

  const requestId = newRequestId();
  const path = `/api/tasks/${taskId}/image`;
  logger.debug(`[${requestId}] -> POST ${path} (${file.name}, ${Math.round(file.size / 1024)} Ko)`);

  try {
    const res = await fetch(`${API_BASE_URL}${path}`, {
      method: "POST",
      body: formData,
      headers: { "X-Request-ID": requestId },
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      const message = formatErrorMessage(text, res.status);
      logger.warn(`[${requestId}] <- POST ${path} ${res.status}`, message);
      throw new Error(message);
    }

    logger.info(`[${requestId}] <- POST ${path} ${res.status}`);
    return (await res.json()) as Task;
  } catch (err) {
    if (err instanceof TypeError) {
      logger.error(`[${requestId}] API injoignable : POST ${API_BASE_URL}${path}`, err);
      throw new Error(
        `Impossible de contacter l'API (${API_BASE_URL}). Vérifie que FastAPI est démarré.`
      );
    }
    throw err;
  }
}

// Transforme "/uploads/xxx.png" en adresse complète vers le backend.
// Une adresse déjà complète (http/https) ou une image encodée est gardée telle quelle.
export function getTaskImageUrl(imageUrl: string | null): string | null {
  if (!imageUrl) return null;
  if (
    imageUrl.startsWith("http://") ||
    imageUrl.startsWith("https://") ||
    imageUrl.startsWith("data:")
  ) {
    return imageUrl;
  }
  return `${API_BASE_URL}${imageUrl.startsWith("/") ? "" : "/"}${imageUrl}`;
}

// Authentification et forum (fichier séparé : il a son propre API_BASE_URL)
export * from "./authApi";
