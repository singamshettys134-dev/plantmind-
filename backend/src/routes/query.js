import { Router } from "express";
import { db, id } from "../data/store.js";
import { requireAuth } from "../middleware/auth.js";
import { embed, cosineSimilarity } from "../services/embeddingService.js";
import { synthesizeAnswer } from "../services/llmService.js";

const router = Router();

function retrieve(question, k = 4) {
  const qEmb = embed(question);
  const scored = [...db.chunks.values()].map((c) => ({
    chunk: c,
    score: cosineSimilarity(qEmb, c.embedding),
  }));
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, k).filter((s) => s.score > 0);
}

router.post("/", requireAuth, async (req, res) => {
  const { question } = req.body;
  if (!question || !question.trim()) {
    return res.status(400).json({ error: "question is required." });
  }
  const started = Date.now();
  const top = retrieve(question);

  const passages = top.map(({ chunk }) => {
    const doc = db.documents.get(chunk.documentId);
    return { text: chunk.text, page: chunk.page, docTitle: doc?.title || "Unknown document", docId: chunk.documentId, chunkId: chunk.id };
  });

  const { answer, source } = await synthesizeAnswer(question, passages);
  const latencyMs = Date.now() - started;

  const logId = id();
  db.queryLogs.set(logId, {
    id: logId,
    userId: req.user.id,
    question,
    answer,
    citedChunkIds: passages.map((p) => p.chunkId),
    latencyMs,
    timestamp: new Date(),
  });

  res.json({
    answer,
    source,
    latencyMs,
    citations: passages.map((p, i) => ({
      index: i + 1,
      docId: p.docId,
      docTitle: p.docTitle,
      page: p.page,
      excerpt: p.text.slice(0, 220),
    })),
  });
});

router.get("/history", requireAuth, (req, res) => {
  const logs = [...db.queryLogs.values()]
    .filter((l) => l.userId === req.user.id)
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, 50);
  res.json({ history: logs });
});

export default router;
