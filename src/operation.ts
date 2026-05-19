import type { OperationLike, OperationProfile, OperationSnapshot, OperationStage } from "./types.js";
import { formatDuration } from "./utils.js";

export const DEFAULT_OPERATION_PROFILES: Record<string, OperationProfile> = {
  send: {
    label: "Writing reply",
    estimateMs: 38000,
    stalledMs: 70000,
    phases: ["Preparing context", "Waiting for first token", "Streaming reply", "Finishing reply"]
  },
  retry: {
    label: "Regenerating reply",
    estimateMs: 42000,
    stalledMs: 80000,
    phases: ["Rebuilding context", "Trying a fresh angle", "Streaming variant", "Saving variation"]
  },
  "character-draft": {
    label: "Filling character fields",
    estimateMs: 55000,
    stalledMs: 110000,
    phases: ["Searching for inspiration", "Building the card", "Seeding memory", "Filling the form"]
  }
};

export function operationProfile(kind: string | undefined, overrides: Partial<OperationProfile> = {}, profiles = DEFAULT_OPERATION_PROFILES) {
  const key = String(kind || "default");
  const profile = profiles[key] || {
    label: "Working",
    estimateMs: 30000,
    stalledMs: 65000,
    phases: ["Starting", "Waiting on provider", "Processing result", "Finishing"]
  };
  return {
    key,
    ...profile,
    ...overrides,
    estimateMs: Math.max(1000, Number(overrides.estimateMs ?? profile.estimateMs ?? 30000)),
    stalledMs: Math.max(2000, Number(overrides.stalledMs ?? profile.stalledMs ?? (profile.estimateMs * 2))),
    phases: Array.isArray(overrides.phases) && overrides.phases.length ? overrides.phases : profile.phases
  };
}

export function operationProgress({ startedAt, now = Date.now(), estimateMs = 30000, phases = [] }: {
  startedAt?: number;
  now?: number;
  estimateMs?: number;
  phases?: string[];
} = {}) {
  const elapsedMs = Math.max(0, Number(now) - Number(startedAt ?? now));
  const estimate = Math.max(1000, Number(estimateMs || 30000));
  const ratio = elapsedMs / estimate;
  const percent = Math.max(4, Math.min(96, Math.round((1 - Math.exp(-ratio * 1.65)) * 100)));
  const phaseIndex = phases.length
    ? Math.min(phases.length - 1, Math.floor(Math.min(ratio, 0.999) * phases.length))
    : 0;
  return {
    elapsedMs,
    percent,
    phase: phases[phaseIndex] || "Working",
    overEstimate: elapsedMs > estimate
  };
}

export function operationStageTimeline(operation: OperationLike = {}, now = Date.now()) {
  const profile = operationProfile(operation.kind || operation.key, operation);
  const startedAt = Number(operation.startedAt ?? now);
  const elapsedMs = Math.max(0, Number(now) - startedAt);
  const rawStages = Array.isArray(operation.stages) ? operation.stages : [];
  const explicitStages = rawStages
    .map((stage, index) => {
      const rawAtMs = stage.atMs != null
        ? Number(stage.atMs)
        : stage.at != null
          ? Number(stage.at) - startedAt
          : 0;
      const atMs = Math.max(0, Number.isFinite(rawAtMs) ? rawAtMs : 0);
      const label = String(stage.label || stage.phase || stage.name || "").trim();
      if (!label) return null;
      return {
        id: stage.id || `${index}-${label}`,
        label,
        atMs,
        preview: String(stage.preview || stage.detail || stage.resultPreview || "").trim(),
        elapsedMs: Math.min(elapsedMs, atMs),
        elapsedLabel: formatDuration(Math.min(elapsedMs, atMs)),
        status: stage.status || "completed",
        ...(stage.tool ? { tool: stage.tool } : {}),
        ...(stage.provider ? { provider: stage.provider } : {}),
        ...(stage.model ? { model: stage.model } : {})
      } as OperationStage & { elapsedMs: number; elapsedLabel: string };
    })
    .filter((stage): stage is OperationStage & { elapsedMs: number; elapsedLabel: string } => Boolean(stage));

  if (explicitStages.length) {
    return {
      latest: explicitStages[explicitStages.length - 1] || null,
      stages: explicitStages
    };
  }

  const phases = Array.isArray(profile.phases) && profile.phases.length ? profile.phases : ["Working"];
  const estimate = Math.max(1000, Number(profile.estimateMs || 30000));
  const currentIndex = Math.min(phases.length - 1, Math.floor(Math.min(elapsedMs / estimate, 0.999) * phases.length));
  const stages = phases.slice(0, currentIndex + 1).map((label, index) => {
    const stageAtMs = Math.min(elapsedMs, Math.round((estimate / phases.length) * index));
    return {
      id: `${index}-${label}`,
      label,
      atMs: stageAtMs,
      preview: index === currentIndex && operation.detail ? String(operation.detail) : "",
      elapsedMs: stageAtMs,
      elapsedLabel: formatDuration(stageAtMs),
      status: index === currentIndex ? "active" : "completed"
    } as OperationStage & { elapsedMs: number; elapsedLabel: string };
  });
  return {
    latest: stages[stages.length - 1] || null,
    stages
  };
}

export function operationSnapshot(operation: OperationLike, now = Date.now()): OperationSnapshot | null {
  if (!operation) return null;
  const profile = operationProfile(operation.kind || operation.key, operation);
  const progressInput = {
    now,
    estimateMs: profile.estimateMs,
    phases: profile.phases
  } as { now: number; estimateMs: number; phases: string[]; startedAt?: number };
  if (operation.startedAt !== undefined) progressInput.startedAt = operation.startedAt;
  const progress = operationProgress(progressInput);
  return {
    ...profile,
    ...progress,
    detail: operation.detail || "",
    id: operation.id || "",
    stageTimeline: operationStageTimeline(operation, now),
    stale: progress.elapsedMs > profile.stalledMs,
    elapsedLabel: formatDuration(progress.elapsedMs),
    estimateLabel: formatDuration(profile.estimateMs)
  };
}
