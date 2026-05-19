export function compactText(raw: unknown, max = 180): string {
  return String(raw ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

export function providerLabel(provider: unknown): string {
  const value = String(provider || "").toLowerCase();
  if (value === "xai") return "xAI";
  if (value === "gemini") return "Gemini";
  if (value === "featherless") return "Featherless";
  if (value === "openai") return "OpenAI";
  if (value === "ollama") return "Ollama";
  return compactText(provider || "Provider", 48);
}

export function formatDuration(ms: number | undefined | null): string {
  const seconds = Math.max(0, Math.round(Number(ms || 0) / 1000));
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;
  return remaining ? `${minutes}m ${remaining}s` : `${minutes}m`;
}

export function defaultId(prefix = "stage"): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(16).slice(2)}`;
}
