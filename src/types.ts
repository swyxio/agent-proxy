export type OperationStageStatus = "active" | "waiting" | "completed" | "retrying" | "error" | "cancelled" | string;

export type OperationStage = {
  id: string;
  label: string;
  atMs: number;
  preview?: string;
  status?: OperationStageStatus;
  tool?: string;
  loopIndex?: number;
  attempt?: number;
  provider?: string;
  model?: string;
};

export type ProviderName = "openai" | "xai" | "gemini" | "featherless" | "ollama" | string;

export type ProviderStageTrackerOptions = {
  provider?: ProviderName;
  model?: string;
  startedAt?: number;
  now?: () => number;
  id?: () => string;
};

export type UsageLike = {
  totalTokens?: number;
  total_tokens?: number;
  inputTokens?: number;
  outputTokens?: number;
  prompt_tokens?: number;
  completion_tokens?: number;
  [key: string]: unknown;
} | null | undefined;

export type NormalizedProviderEvent =
  | { type: "stage"; stage: OperationStage }
  | { type: "delta"; delta: string }
  | { type: "reasoning"; delta: string }
  | { type: "done"; [key: string]: unknown }
  | { type: "error"; error: Error; stage?: OperationStage }
  | { type: "raw"; event: unknown };

export type ResponsesStreamEvent = {
  type?: string;
  delta?: string;
  text?: string;
  response?: {
    id?: string;
    error?: { message?: string };
    [key: string]: unknown;
  };
  item?: {
    type?: string;
    id?: string;
    status?: string;
    name?: string;
    action?: unknown;
    [key: string]: unknown;
  };
  [key: string]: unknown;
};

export type GeminiStreamChunk = {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
        thought?: boolean;
        functionCall?: { name?: string; args?: unknown };
        executableCode?: { language?: string; code?: string };
        codeExecutionResult?: { outcome?: string; output?: string };
        [key: string]: unknown;
      }>;
    };
    finishReason?: string;
    groundingMetadata?: GeminiGroundingMetadata;
    urlContextMetadata?: GeminiUrlContextMetadata;
    [key: string]: unknown;
  }>;
  usageMetadata?: Record<string, unknown>;
  groundingMetadata?: GeminiGroundingMetadata;
  urlContextMetadata?: GeminiUrlContextMetadata;
  [key: string]: unknown;
};

export type GeminiGroundingMetadata = {
  webSearchQueries?: string[];
  groundingChunks?: unknown[];
  groundingSupports?: unknown[];
  [key: string]: unknown;
};

export type GeminiUrlContextMetadata = {
  urlMetadata?: Array<{
    url?: string;
    urlRetrievalStatus?: string;
    retrievalStatus?: string;
    [key: string]: unknown;
  }>;
  [key: string]: unknown;
};

export type ChatCompletionChunk = {
  choices?: Array<{
    delta?: {
      content?: string;
      reasoning?: string;
      reasoning_content?: string;
      reasoningContent?: string;
      thinking?: string;
      thoughts?: string;
      [key: string]: unknown;
    };
    finish_reason?: string | null;
    [key: string]: unknown;
  }>;
  usage?: UsageLike;
  [key: string]: unknown;
};

export type OperationProfile = {
  label: string;
  estimateMs: number;
  stalledMs: number;
  phases: string[];
};

export type OperationLike = Partial<OperationProfile> & {
  id?: string;
  kind?: string;
  key?: string;
  route?: string;
  detail?: string;
  startedAt?: number;
  stages?: Array<Partial<OperationStage> & { at?: number; phase?: string; name?: string; detail?: string; resultPreview?: string }>;
};

export type OperationSnapshot = OperationProfile & {
  key: string;
  id: string;
  detail: string;
  elapsedMs: number;
  elapsedLabel: string;
  estimateLabel: string;
  percent: number;
  phase: string;
  overEstimate: boolean;
  stale: boolean;
  stageTimeline: {
    latest: (OperationStage & { elapsedMs: number; elapsedLabel: string }) | null;
    stages: Array<OperationStage & { elapsedMs: number; elapsedLabel: string }>;
  };
};
