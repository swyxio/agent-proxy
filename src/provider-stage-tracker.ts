import type { OperationStage, ProviderStageTrackerOptions, ResponsesStreamEvent, UsageLike } from "./types.js";
import { compactText, defaultId, providerLabel } from "./utils.js";

export type ProviderStageTracker = ReturnType<typeof createProviderStageTracker>;

export function createProviderStageTracker({
  provider = "provider",
  model = "",
  startedAt = Date.now(),
  now = () => Date.now(),
  id = () => defaultId("provider_stage")
}: ProviderStageTrackerOptions = {}) {
  const label = providerLabel(provider);
  const state = {
    reasoningStarted: false,
    textStarted: false,
    usageReceived: false
  };

  function stage(stageLabel: string, details: Partial<OperationStage> = {}): OperationStage {
    return {
      id: details.id || id(),
      label: compactText(stageLabel, 96),
      atMs: Math.max(0, Math.round(Number(details.atMs ?? now() - startedAt))),
      preview: compactText(details.preview || ""),
      status: compactText(details.status || "active", 32),
      provider,
      model,
      ...(details.tool ? { tool: compactText(details.tool, 64) } : {}),
      ...(details.loopIndex ? { loopIndex: Number(details.loopIndex) } : {}),
      ...(details.attempt ? { attempt: Number(details.attempt) } : {})
    };
  }

  return {
    submitted() {
      return stage(`Submitted ${label} request`, { preview: model, status: "active" });
    },
    connected() {
      return stage(`${label} stream connected`, { preview: model, status: "active" });
    },
    reasoning(delta = "") {
      if (state.reasoningStarted) return null;
      state.reasoningStarted = true;
      return stage(`${label} reasoning started`, {
        preview: delta ? `${compactText(delta, 80).length} chars received` : "thinking tokens streaming",
        status: "active"
      });
    },
    text(delta = "") {
      if (state.textStarted) return null;
      state.textStarted = true;
      return stage("First response token received", {
        preview: delta ? `${String(delta).length} chars` : "reply text streaming",
        status: "active"
      });
    },
    usage(usage: UsageLike = null) {
      if (state.usageReceived) return null;
      state.usageReceived = true;
      const total = usage?.totalTokens ?? usage?.total_tokens;
      return stage("Usage metrics received", {
        preview: total ? `${total} tokens` : "",
        status: "completed"
      });
    },
    done() {
      return stage(`${label} response complete`, {
        preview: model,
        status: "completed"
      });
    },
    custom(stageLabel: string, details: Partial<OperationStage> = {}) {
      return stage(stageLabel, details);
    },
    fromResponsesEvent(event: ResponsesStreamEvent = {}) {
      const type = String(event.type || "");
      if (type === "response.queued") return stage(`${label} queued the request`, { preview: "provider queue", status: "waiting" });
      if (type === "response.created") return stage(`${label} accepted the request`, { preview: event.response?.id || model, status: "active" });
      if (type === "response.in_progress") return stage(`${label} started work`, { preview: "model stream", status: "active" });
      if (type === "response.output_item.added") {
        if (event.item?.type === "web_search_call") return stage("Hosted web search queued", { preview: event.item.status || "", status: "active", tool: "web_search" });
        if (event.item?.type === "x_search_call") return stage("Hosted X search queued", { preview: event.item.status || "", status: "active", tool: "x_search" });
        if (event.item?.type === "code_interpreter_call") return stage("Code interpreter queued", { preview: event.item.status || "", status: "active", tool: "code_interpreter" });
        if (event.item?.type === "function_call") return stage("Function call requested", { preview: event.item.name || "", status: "active", tool: "function_call" });
      }
      if (type === "response.web_search_call.in_progress") return stage("Hosted web search started", { status: "active", tool: "web_search" });
      if (type === "response.web_search_call.searching") return stage("Searching the web", { status: "active", tool: "web_search" });
      if (type === "response.web_search_call.completed") return stage("Hosted web search complete", { status: "completed", tool: "web_search" });
      if (type === "response.reasoning_text.delta" || type === "response.reasoning_summary_text.delta") return this.reasoning(event.delta || "");
      if (type === "response.output_text.delta") return this.text(event.delta || "");
      if (type === "response.output_text.done") return stage("Response text complete", { preview: "all text received", status: "completed" });
      if (type === "response.completed") return this.done();
      if (type === "response.failed") return stage(`${label} response failed`, { preview: event.response?.error?.message || "", status: "error" });
      return null;
    },
    fromOpenAIEvent(event: ResponsesStreamEvent = {}) {
      return this.fromResponsesEvent(event);
    }
  };
}
