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
  created_at: string;
  updated_at: string;
}

export interface TaskCreateInput {
  title: string;
  description?: string | null;
  priority?: PriorityType;
  category?: CategoryType;
  due_date?: string | null;
}

export interface TaskUpdateInput {
  title?: string;
  description?: string | null;
  completed?: boolean;
  status?: TaskStatusType;
  priority?: PriorityType;
  category?: CategoryType;
  due_date?: string | null;
}

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000"
).replace(/\/$/, "");

function formatErrorMessage(rawText: string, status: number): string {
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
  try {
    const res = await fetch(`${API_BASE_URL}${path}`, {
      cache: "no-store",
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers || {}),
      },
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(formatErrorMessage(text, res.status));
    }

    if (res.status === 204) {
      return undefined as T;
    }

    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof TypeError) {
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