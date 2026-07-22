// LLM synthesis service for the Copilot.
//
// If LLM_API_KEY is set, calls the Anthropic Messages API with the retrieved
// chunks as grounding context and citations required in the prompt. If no
// key is configured, falls back to an extractive synthesizer so the Copilot
// still returns a real, citation-backed answer built directly from the
// retrieved chunks (just without generative rewriting).

const LLM_API_KEY = process.env.LLM_API_KEY;

function buildPrompt(question, passages) {
  const context = passages
    .map((p, i) => `[Source ${i + 1} — "${p.docTitle}", p.${p.page}]\n${p.text}`)
    .join("\n\n");
  return `You are an industrial knowledge copilot for plant engineers and technicians. Answer the question using ONLY the sources below. Cite sources inline as [Source N]. If the sources don't contain the answer, say so plainly.

SOURCES:
${context}

QUESTION: ${question}

ANSWER:`;
}

function extractiveFallback(question, passages) {
  if (passages.length === 0) {
    return "No relevant passages were found in the ingested documents for this question yet. Try ingesting more documents or rephrasing.";
  }
  const qWords = new Set((question.toLowerCase().match(/[a-z0-9]+/g) || []));
  const lines = passages.map((p, i) => {
    const sentences = p.text.split(/(?<=[.!?])\s+/);
    const best = sentences
      .map((s) => ({
        s,
        score: (s.toLowerCase().match(/[a-z0-9]+/g) || []).filter((w) => qWords.has(w)).length,
      }))
      .sort((a, b) => b.score - a.score)[0];
    return `${best ? best.s.trim() : sentences[0]} [Source ${i + 1}]`;
  });
  return `Based on the ingested documents:\n\n${lines.join("\n\n")}`;
}

export async function synthesizeAnswer(question, passages) {
  if (!LLM_API_KEY) {
    return { answer: extractiveFallback(question, passages), source: "extractive-fallback" };
  }
  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": LLM_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-6",
        max_tokens: 600,
        messages: [{ role: "user", content: buildPrompt(question, passages) }],
      }),
    });
    const data = await res.json();
    const answer = (data.content || []).map((b) => b.text || "").join("\n").trim();
    return { answer: answer || extractiveFallback(question, passages), source: "llm" };
  } catch {
    return { answer: extractiveFallback(question, passages), source: "extractive-fallback" };
  }
}
