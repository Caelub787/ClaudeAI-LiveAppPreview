const TOKEN_KEY = "vibe.engineToken";

export function getEngineToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setEngineToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearEngineToken() {
  localStorage.removeItem(TOKEN_KEY);
}

export function isConfigured(): boolean {
  return !!getEngineToken();
}
