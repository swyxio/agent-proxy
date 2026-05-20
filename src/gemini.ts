import type { GeminiStreamChunk, OperationStage } from "./types.js";
import type { ProviderStageTracker } from "./provider-stage-tracker.js";
import { compactText } from "./utils.js";

export function* geminiMetadataStages(
  parsed: GeminiStreamChunk = {},
  stages: ProviderStageTracker,
  seen = new Set<string>()
): Generator<OperationStage> {
  const groundingQueries = parsed.groundingMetadata?.webSearchQueries || parsed.candidates?.[0]?.groundingMetadata?.webSearchQueries || [];
  if (groundingQueries.length && !seen.has("grounding")) {
    seen.add("grounding");
    yield stages.custom("Google Search grounding returned", {
      preview: groundingQueries.slice(0, 2).map((query) => `"${compactText(query, 60)}"`).join(", "),
      tool: "google_search",
      status: "completed"
    });
  }

  const groundingChunks = parsed.groundingMetadata?.groundingChunks || parsed.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  if (groundingChunks.length && !seen.has("grounding-chunks")) {
    seen.add("grounding-chunks");
    yield stages.custom("Grounding sources received", {
      preview: `${groundingChunks.length} source${groundingChunks.length === 1 ? "" : "s"}`,
      tool: "google_search",
      status: "completed"
    });
  }

  const urlMetadata = parsed.urlContextMetadata?.urlMetadata || parsed.candidates?.[0]?.urlContextMetadata?.urlMetadata || [];
  if (urlMetadata.length && !seen.has("url-context")) {
    seen.add("url-context");
    const successful = urlMetadata.filter((item) => /success/i.test(String(item.urlRetrievalStatus || item.retrievalStatus || ""))).length;
    yield stages.custom("URL context retrieved", {
      preview: `${successful || urlMetadata.length}/${urlMetadata.length} URL${urlMetadata.length === 1 ? "" : "s"}`,
      tool: "url_context",
      status: "completed"
    });
  }

  const finishReason = parsed.candidates?.[0]?.finishReason;
  if (finishReason && finishReason !== "STOP" && !seen.has(`finish:${finishReason}`)) {
    seen.add(`finish:${finishReason}`);
    yield stages.custom("Gemini finish warning", {
      preview: compactText(finishReason),
      status: finishReason === "MAX_TOKENS" ? "completed" : "error"
    });
  }
}

export function geminiMetadataStage(
  parsed: GeminiStreamChunk = {},
  stages: ProviderStageTracker,
  seen = new Set<string>()
): OperationStage | null {
  for (const stage of geminiMetadataStages(parsed, stages, seen)) {
    return stage;
  }
  return null;
}

export function* normalizeGeminiChunk(
  parsed: GeminiStreamChunk,
  stages: ProviderStageTracker,
  seen = new Set<string>()
) {
  const candidateParts = parsed?.candidates?.[0]?.content?.parts || [];
  for (const part of candidateParts) {
    if (part.functionCall?.name && !seen.has(`function:${part.functionCall.name}`)) {
      seen.add(`function:${part.functionCall.name}`);
      yield { type: "stage" as const, stage: stages.custom("Gemini requested a tool", { preview: part.functionCall.name, tool: "function_call" }) };
    }
    if (part.executableCode?.code && !seen.has("code")) {
      seen.add("code");
      yield { type: "stage" as const, stage: stages.custom("Gemini generated code", { preview: compactText(part.executableCode.language || "code"), tool: "code_execution" }) };
    }
    if (part.codeExecutionResult && !seen.has("code-result")) {
      seen.add("code-result");
      yield { type: "stage" as const, stage: stages.custom("Code execution result received", {
        preview: compactText(part.codeExecutionResult.outcome || ""),
        tool: "code_execution",
        status: "completed"
      }) };
    }
    const delta = part.text || "";
    if (!delta) continue;
    if (part.thought) {
      const stage = stages.reasoning(delta);
      if (stage) yield { type: "stage" as const, stage };
      yield { type: "reasoning" as const, delta };
    } else {
      const stage = stages.text(delta);
      if (stage) yield { type: "stage" as const, stage };
      yield { type: "delta" as const, delta };
    }
  }
  if (parsed.usageMetadata) {
    const stage = stages.usage(parsed.usageMetadata);
    if (stage) yield { type: "stage" as const, stage };
  }
  for (const metadataStage of geminiMetadataStages(parsed, stages, seen)) {
    yield { type: "stage" as const, stage: metadataStage };
  }
}
