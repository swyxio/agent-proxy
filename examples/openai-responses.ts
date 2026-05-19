import OpenAI from "openai";
import { createProviderStageTracker } from "@swyxio/llm-progress-events";

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const startedAt = Date.now();
const stages = createProviderStageTracker({
  provider: "openai",
  model: "gpt-5.5",
  startedAt
});

console.log(stages.submitted());

const stream = await client.responses.create({
  model: "gpt-5.5",
  input: "Give a one sentence status update about the AI ecosystem.",
  stream: true,
  store: false
});

for await (const event of stream) {
  const stage = stages.fromResponsesEvent(event);
  if (stage) console.log(stage);
  if (event.type === "response.output_text.delta") process.stdout.write(event.delta);
}
