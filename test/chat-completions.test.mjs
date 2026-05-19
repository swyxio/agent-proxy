import assert from "node:assert/strict";
import test from "node:test";

import { createProviderStageTracker, normalizeChatCompletionChunk } from "../dist/index.js";

test("Chat Completions normalization emits reasoning and first visible token stages", () => {
  const tracker = createProviderStageTracker({
    provider: "featherless",
    model: "Qwen/Qwen3-8B",
    startedAt: 0,
    now: () => 50,
    id: () => "id"
  });
  const events = [...normalizeChatCompletionChunk({
    choices: [{ delta: { reasoning: "think", content: "visible" } }],
    usage: { total_tokens: 99 }
  }, tracker)];

  assert.deepEqual(events.map((event) => event.type), ["stage", "stage", "reasoning", "stage", "delta"]);
  assert.equal(events[0]?.type === "stage" && events[0].stage.label, "Usage metrics received");
  assert.equal(events[1]?.type === "stage" && events[1].stage.label, "Featherless reasoning started");
  assert.equal(events[3]?.type === "stage" && events[3].stage.label, "First response token received");
});
