import { createProviderStageTracker, normalizeChatCompletionChunk } from "@swyxio/llm-progress-events";

export async function streamChatToSse(res: { write: (chunk: string) => void }, providerStream: AsyncIterable<unknown>) {
  const stages = createProviderStageTracker({
    provider: "featherless",
    model: "Qwen/Qwen3-8B",
    startedAt: Date.now()
  });

  const writeSse = (event: string, data: unknown) => {
    res.write(`event: ${event}\n`);
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  writeSse("stage", stages.submitted());

  for await (const chunk of providerStream) {
    for (const event of normalizeChatCompletionChunk(chunk as never, stages)) {
      if (event.type === "stage") writeSse("stage", event.stage);
      if (event.type === "reasoning") writeSse("reasoning", { delta: event.delta });
      if (event.type === "delta") writeSse("delta", { delta: event.delta });
    }
  }

  writeSse("stage", stages.done());
}
