import assert from "node:assert/strict";
import test from "node:test";

import { createProviderStageTracker } from "../dist/index.js";

test("provider tracker emits one-shot hosted call milestones", () => {
  let clock = 1000;
  const tracker = createProviderStageTracker({
    provider: "xai",
    model: "grok-4.3",
    startedAt: 1000,
    now: () => clock,
    id: () => `stage_${clock}`
  });

  assert.deepEqual(tracker.submitted(), {
    id: "stage_1000",
    label: "Submitted xAI request",
    atMs: 0,
    preview: "grok-4.3",
    status: "active",
    provider: "xai",
    model: "grok-4.3"
  });
  clock = 1300;
  assert.equal(tracker.connected().label, "xAI stream connected");
  assert.equal(tracker.reasoning("thinking")?.label, "xAI reasoning started");
  assert.equal(tracker.reasoning("still thinking"), null);
  assert.equal(tracker.text("hi")?.label, "First response token received");
  assert.equal(tracker.text(" again"), null);
  assert.equal(tracker.usage({ totalTokens: 42 })?.preview, "42 tokens");
  assert.equal(tracker.done().label, "xAI response complete");
});

test("provider tracker maps Responses semantic events", () => {
  const tracker = createProviderStageTracker({
    provider: "openai",
    model: "gpt-test",
    startedAt: 0,
    now: () => 10,
    id: () => "fixed"
  });

  assert.equal(tracker.fromResponsesEvent({ type: "response.created", response: { id: "resp_1" } })?.label, "OpenAI accepted the request");
  assert.equal(tracker.fromResponsesEvent({ type: "response.in_progress" })?.label, "OpenAI started work");
  assert.equal(tracker.fromResponsesEvent({ type: "response.web_search_call.searching" })?.label, "Searching the web");
  assert.equal(tracker.fromResponsesEvent({ type: "response.output_text.delta", delta: "h" })?.label, "First response token received");
  assert.equal(tracker.fromResponsesEvent({ type: "response.output_text.delta", delta: "i" }), null);
  assert.equal(tracker.fromResponsesEvent({ type: "response.completed" })?.label, "OpenAI response complete");
});
