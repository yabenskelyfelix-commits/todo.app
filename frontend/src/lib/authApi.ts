export interface AuthUser {
  id: number;
  username: string;
  email: string;
  role?: string;
}

export interface AuthResponse {
  access_token: string;
  token_type?: string;
  user: AuthUser;
}

export interface ForumThread {
  id: number;
  title: string;
  category: string;
  author_name: string;
  author_id?: number;
  created_at: string;
  posts_count?: number;
}

export interface ForumPost {
  id: number;
  thread_id: number;
  author_name: string;
  author_id?: number;
  content: string;
  created_at: string;
}

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  "https://backend-production-7be4a1af.up.railway.app";

const TOKEN_STORAGE_KEY = "todo_app_auth_token";
const USER_STORAGE_KEY = "todo_app_auth_user";

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function getStoredUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(USER_STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

export function saveAuthSession(token: string, user: AuthUser): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
}

export function clearAuthSession(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  window.localStorage.removeItem(USER_STORAGE_KEY);
}

function buildHeaders(extraHeaders?: HeadersInit): HeadersInit {
  const token = getStoredToken();
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extraHeaders,
  };
}

async function parseApiResponse<T>(res: Response, fallbackMessage: string): Promise<T> {
  if (!res.ok) {
    let detail = fallbackMessage;
    try {
      const data = await res.json();
      if (typeof data?.detail === "string") {
        detail = data.detail;
      }
    } catch {
      // Ignore JSON parsing errors on non-JSON responses
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

// --- Authentification ---

export async function registerUser(payload: {
  username: string;
  email: string;
  password: string;
}): Promise<AuthResponse> {
  const res = await fetch(`${API_BASE_URL}/api/auth/register`, {
    method: "POST",
    headers: buildHeaders(),
    body: JSON.stringify(payload),
  });
  return parseApiResponse<AuthResponse>(res, "Impossible de créer le compte.");
}

export async function loginUser(payload: {
  email: string;
  password: string;
}): Promise<AuthResponse> {
  const res = await fetch(`${API_BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: buildHeaders(),
    body: JSON.stringify(payload),
  });
  return parseApiResponse<AuthResponse>(res, "Identifiants invalides.");
}

export async function fetchCurrentUser(): Promise<AuthUser> {
  const res = await fetch(`${API_BASE_URL}/api/auth/me`, {
    method: "GET",
    headers: buildHeaders(),
  });
  return parseApiResponse<AuthUser>(res, "Session expirée ou invalide.");
}

// --- Forum de discussion ---

export async function fetchForumThreads(): Promise<ForumThread[]> {
  const res = await fetch(`${API_BASE_URL}/api/forum/threads`, {
    method: "GET",
    headers: buildHeaders(),
    cache: "no-store",
  });
  return parseApiResponse<ForumThread[]>(
    res,
    "Impossible de charger les sujets du forum."
  );
}

export async function createForumThread(payload: {
  title: string;
  category: string;
  content: string;
}): Promise<ForumThread> {
  const res = await fetch(`${API_BASE_URL}/api/forum/threads`, {
    method: "POST",
    headers: buildHeaders(),
    body: JSON.stringify(payload),
  });
  return parseApiResponse<ForumThread>(
    res,
    "Impossible de créer le sujet."
  );
}

export async function fetchForumPosts(threadId: number): Promise<ForumPost[]> {
  const res = await fetch(`${API_BASE_URL}/api/forum/threads/${threadId}/posts`, {
    method: "GET",
    headers: buildHeaders(),
    cache: "no-store",
  });
  return parseApiResponse<ForumPost[]>(
    res,
    "Impossible de charger les messages du sujet."
  );
}

export async function createForumPost(
  threadId: number,
  payload: { content: string }
): Promise<ForumPost> {
  const res = await fetch(`${API_BASE_URL}/api/forum/threads/${threadId}/posts`, {
    method: "POST",
    headers: buildHeaders(),
    body: JSON.stringify(payload),
  });
  return parseApiResponse<ForumPost>(
    res,
    "Impossible de publier la réponse."
  );
}