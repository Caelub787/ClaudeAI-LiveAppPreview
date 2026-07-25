import { getEngineToken } from "./storage";

export interface Project {
  id: string;
  name: string;
  template: string;
  dev_command: string;
  build_command: string;
  build_output_dir: string;
  port: number | null;
  claude_session_id: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface Template {
  id: string;
  label: string;
}

class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getEngineToken();
  const res = await fetch(path, {
    ...init,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new ApiError(res.status, body.error ?? `Request failed: ${res.status}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

/** Exchanges the bearer token for the same-origin session cookie the preview iframe needs. */
export function establishSession(): Promise<{ ok: true; expiresAt: number }> {
  return request("/api/auth/session", { method: "POST" });
}

export const api = {
  health: () => request<{ ok: true }>("/api/health"),
  listTemplates: () => request<Template[]>("/api/templates"),
  listProjects: () => request<Project[]>("/api/projects"),
  createProject: (name: string, template: string) =>
    request<Project>("/api/projects", { method: "POST", body: JSON.stringify({ name, template }) }),
  getProject: (id: string) => request<Project>(`/api/projects/${id}`),
  deleteProject: (id: string) => request<void>(`/api/projects/${id}`, { method: "DELETE" }),

  exportZipUrl: (id: string) => `/api/projects/${id}/publish/export/zip`,
  publishGithubExport: (id: string, repoFullName: string, token: string) =>
    request<{ url: string }>(`/api/projects/${id}/publish/github-export`, {
      method: "POST",
      body: JSON.stringify({ repoFullName, token }),
    }),
  publishCloudflarePages: (id: string, accountId: string, apiToken: string, pagesProjectName: string) =>
    request<{ url: string }>(`/api/projects/${id}/publish/cloudflare-pages`, {
      method: "POST",
      body: JSON.stringify({ accountId, apiToken, pagesProjectName }),
    }),
  publishGithubPages: (id: string, repoFullName: string, token: string, branch?: string) =>
    request<{ url: string }>(`/api/projects/${id}/publish/github-pages`, {
      method: "POST",
      body: JSON.stringify({ repoFullName, token, branch }),
    }),
};
