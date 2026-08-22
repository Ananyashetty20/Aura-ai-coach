/**
 * Single place where the frontend talks to the AURA FastAPI backend.
 *
 * Every call funnels through `request()` so the UI gets a friendly message
 * instead of an unhandled rejection when the backend is down or an endpoint
 * returns an error.
 */

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

export const OFFLINE_MESSAGE =
  "Cannot reach the AURA backend. Start it with: uvicorn main:app --reload";

export class ApiError extends Error {
  readonly offline: boolean;
  readonly status: number;

  constructor(message: string, status = 0) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.offline = status === 0;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;

  try {
    response = await fetch(`${API_BASE}${path}`, {
      headers: { "Content-Type": "application/json" },
      ...init,
    });
  } catch {
    throw new ApiError(OFFLINE_MESSAGE, 0);
  }

  if (!response.ok) {
    let detail = `Request failed (${response.status})`;

    try {
      const body = await response.json();
      if (typeof body?.detail === "string") detail = body.detail;
    } catch {
      /* keep the generic message */
    }

    throw new ApiError(detail, response.status);
  }

  return (await response.json()) as T;
}

/* ---------------------------------------------------------------- types */

export interface Profile {
  name: string | null;
  age: string | number | null;
  weight: string | number | null;
  height: string | number | null;
  goal: string | null;
  diet_type: string | null;
  activity_level: string | null;
}

export interface Metrics {
  bmi: number | null;
  bmi_category: string | null;
  protein_target: number | null;
  maintenance_calories: number | null;
  fat_loss_calories: number | null;
}

export interface ChatReply {
  response: string;
  agent: string;
  agent_label: string;
  agent_icon: string;
  rag_used: boolean;
}

export interface HistoryMessage {
  role: "user" | "assistant";
  message: string;
  timestamp?: string;
  agent?: string;
}

export interface Status {
  status: string;
  gemini: { available: boolean; verified: boolean | null; model: string };
  rag: { available: boolean; documents: number };
  voice: { tts_voice: string };
  agents: string[];
}

/* -------------------------------------------------------------- methods */

export const getStatus = () => request<Status>("/status");

export const getProfile = () => request<Profile>("/profile");

export const saveProfile = (updates: Partial<Profile>) =>
  request<Profile>("/profile", {
    method: "POST",
    body: JSON.stringify(updates),
  });

export const getMetrics = () =>
  request<{ profile: Profile; metrics: Metrics; workouts: number }>("/metrics");

export const getHistory = (limit = 100) =>
  request<{ messages: HistoryMessage[] }>(`/history?limit=${limit}`);

export const clearHistory = () =>
  request<{ messages: HistoryMessage[] }>("/history", { method: "DELETE" });

export const sendChat = (message: string) =>
  request<ChatReply>("/chat", {
    method: "POST",
    body: JSON.stringify({ message }),
  });

/** Returns an object URL for the spoken audio. Caller must revoke it. */
export async function speak(text: string, signal?: AbortSignal) {
  const response = await fetch(`${API_BASE}/speak`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
    signal,
  });

  if (!response.ok) {
    throw new ApiError("Voice playback is unavailable.", response.status);
  }

  return URL.createObjectURL(await response.blob());
}
