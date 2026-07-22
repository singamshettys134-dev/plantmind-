import { Router } from "express";
import multer from "multer";
import pdfParse from "pdf-parse/lib/pdf-parse.js";
import { db, id } from "../data/store.js";
import { requireAuth } from "../middleware/auth.js";
import { embed } from "../services/embeddingService.js";
import { extractEntities, classifyDocument } from "../services/mlService.js";

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } });

function chunkText(text, size = 800, overlap = 120) {
  const chunks = [];
  let start = 0;
  let page = 1;
  while (start < text.length) {
    const end = Math.min(start + size, text.length);
    chunks.push({ text: text.slice(start, end).trim(), page });
    start += size - overlap;
    page += 1;
  }
  return chunks.filter((c) => c.text.length > 20);
}

async function runIngestionPipeline(document, rawText) {
  const stages = ["extracting", "embedding", "ready"];
  for (const stage of stages) {
    await new Promise((r) => setTimeout(r, 350));
    document.status = stage;

    if (stage === "extracting") {
      const { type, confidence } = await classifyDocument(rawText);
      document.type = document.metadata.forceType || type;
      document.metadata.classificationConfidence = confidence;

      const { entities, source } = await extractEntities(rawText, document.id);
      for (const e of entities) {
        const entityId = id();
        db.entities.set(entityId, { id: entityId, documentId: document.id, ...e, extractionSource: source });
      }
    }

    if (stage === "embedding") {
      const rawChunks = chunkText(rawText);
      for (const c of rawChunks) {
        const chunkId = id();
        db.chunks.set(chunkId, {
          id: chunkId,
          documentId: document.id,
          text: c.text,
          page: c.page,
          embedding: embed(c.text),
        });
      }
      document.pageCount = rawChunks.length;
    }
  }
}

router.get("/", requireAuth, (req, res) => {
  const docs = [...db.documents.values()].sort((a, b) => b.uploadedAt - a.uploadedAt);
  res.json({ documents: docs });
});

router.get("/:docId", requireAuth, (req, res) => {
  const doc = db.documents.get(req.params.docId);
  if (!doc) return res.status(404).json({ error: "Document not found." });
  const entities = [...db.entities.values()].filter((e) => e.documentId === doc.id);
  const chunkCount = [...db.chunks.values()].filter((c) => c.documentId === doc.id).length;
  res.json({ document: doc, entities, chunkCount });
});

router.post("/", requireAuth, upload.single("file"), async (req, res) => {
  let rawText = req.body.text || "";
  let title = req.body.title || "Untitled document";

  if (req.file) {
    title = req.body.title || req.file.originalname;
    if (req.file.mimetype === "application/pdf") {
      try {
        const parsed = await pdfParse(req.file.buffer);
        rawText = parsed.text;
      } catch {
        return res.status(400).json({ error: "Could not parse this PDF. It may be scanned/image-only — OCR isn't wired up yet." });
      }
    } else {
      rawText = req.file.buffer.toString("utf-8");
    }
  }

  if (!rawText || rawText.trim().length < 20) {
    return res.status(400).json({ error: "No usable text found. Upload a PDF/text file or paste text with the `text` field." });
  }

  const document = {
    id: id(),
    title,
    type: "other",
    status: "queued",
    rawText,
    pageCount: 0,
    uploadedAt: new Date(),
    metadata: { forceType: req.body.type, uploadedBy: req.user.name },
  };
  db.documents.set(document.id, document);

  // Fire the multi-stage pipeline async so the frontend can poll and animate
  // ingestion stage-by-stage instead of blocking on one big request.
  runIngestionPipeline(document, rawText).catch((err) => {
    document.status = "failed";
    document.metadata.error = err.message;
  });

  res.status(202).json({ document });
});

export default router;
