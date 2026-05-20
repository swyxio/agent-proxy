import assert from "node:assert/strict";
import test from "node:test";

import { createProviderStageTracker, normalizeGeminiChunk } from "../dist/index.js";

test("Gemini chunk normalization emits reasoning, text, grounding, and usage stages", () => {
  const tracker = createProviderStageTracker({
    provider: "gemini",
    model: "gemini-test",
    startedAt: 0,
    now: () => 100,
    id: () => `id_${Math.random().toString(16).slice(2)}`
  });
  const seen = new Set();
  const events = [...normalizeGeminiChunk({
    candidates: [{
      content: {
        parts: [
          { thought: true, text: "thinking" },
          { text: "hello" }
        ]
      },
      groundingMetadata: {
        webSearchQueries: ["weather today"],
        groundingChunks: [{ web: { uri: "https://example.com" } }]
      },
      urlContextMetadata: {
        urlMetadata: [{ url: "https://example.com", urlRetrievalStatus: "SUCCESS" }]
      }
    }],
    usageMetadata: { totalTokens: 123 }
  }, tracker, seen)];

  assert.deepEqual(events.map((event) => event.type), ["stage", "reasoning", "stage", "delta", "stage", "stage", "stage", "stage"]);
  assert.equal(events[0]?.type === "stage" && events[0].stage.label, "Gemini reasoning started");
  assert.equal(events[2]?.type === "stage" && events[2].stage.label, "First response token received");
  assert.equal(events[4]?.type === "stage" && events[4].stage.label, "Usage metrics received");
  assert.equal(events[5]?.type === "stage" && events[5].stage.label, "Google Search grounding returned");
  assert.equal(events[6]?.type === "stage" && events[6].stage.label, "Grounding sources received");
  assert.equal(events[7]?.type === "stage" && events[7].stage.label, "URL context retrieved");
});
