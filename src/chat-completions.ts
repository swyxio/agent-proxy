import type { ChatCompletionChunk } from "./types.js";
import type { ProviderStageTracker } from "./provider-stage-tracker.js";

const REASONING_KEYS = [
  "reasoning",
  "reasoning_content",
  "reasoningContent",
  "thinking",
  "thoughts"
] as const;

export function reasoningDeltaFromChatCompletionChunk(chunk: ChatCompletionChunk): string {
  const delta = chunk.choices?.[0]?.delta || {};
  for (const key of REASONING_KEYS) {
    const value = delta[key];
    if (typeof value === "string" && value) return value;
  }
  return "";
}

export function contentDeltaFromChatCompletionChunk(chunk: ChatCompletionChunk): string {
  return chunk.choices?.[0]?.delta?.content || "";
}

export function* normalizeChatCompletionChunk(chunk: ChatCompletionChunk, stages: ProviderStageTracker) {
  if (chunk.usage) {
    const stage = stages.usage(chunk.usage);
    if (stage) yield { type: "stage" as const, stage };
  }

  const reasoning = reasoningDeltaFromChatCompletionChunk(chunk);
  if (reasoning) {
    const stage = stages.reasoning(reasoning);
    if (stage) yield { type: "stage" as const, stage };
    yield { type: "reasoning" as const, delta: reasoning };
  }

  const delta = contentDeltaFromChatCompletionChunk(chunk);
  if (delta) {
    const stage = stages.text(delta);
    if (stage) yield { type: "stage" as const, stage };
    yield { type: "delta" as const, delta };
  }

  const finishReason = chunk.choices?.[0]?.finish_reason;
  if (finishReason && finishReason !== "stop") {
    yield {
      type: "stage" as const,
      stage: stages.custom("Provider finish warning", {
        preview: finishReason,
        status: finishReason === "length" ? "completed" : "error"
      })
    };
  }
}
