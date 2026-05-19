import assert from "node:assert/strict";
import test from "node:test";

import { operationProgress, operationSnapshot } from "../dist/index.js";

test("operation progress is bounded and phase-aware", () => {
  const progress = operationProgress({
    startedAt: 0,
    now: 15_000,
    estimateMs: 30_000,
    phases: ["A", "B", "C"]
  });
  assert.equal(progress.phase, "B");
  assert.ok(progress.percent > 4 && progress.percent < 96);
});

test("operation snapshot exposes latest explicit stage history", () => {
  const snapshot = operationSnapshot({
    id: "op_1",
    kind: "send",
    startedAt: 1000,
    stages: [
      { id: "a", label: "Submitted request", atMs: 0 },
      { id: "b", label: "First response token received", atMs: 1200, preview: "12 chars" }
    ]
  }, 3000);

  assert.equal(snapshot?.stageTimeline.latest?.label, "First response token received");
  assert.equal(snapshot?.stageTimeline.latest?.elapsedLabel, "1s");
});
