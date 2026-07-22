import { Router } from "express";
import { db } from "../data/store.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

router.get("/", requireAuth, (req, res) => {
  const documents = [...db.documents.values()];
  const entities = [...db.entities.values()];

  const nodes = [];
  const edges = [];

  documents.forEach((d) => {
    nodes.push({ id: `doc:${d.id}`, label: d.title, kind: "document", type: d.type, status: d.status });
  });

  const entityNodeIds = new Map();
  entities.forEach((e) => {
    const key = `${e.type}:${e.value.toLowerCase()}`;
    if (!entityNodeIds.has(key)) {
      const nodeId = `ent:${key}`;
      entityNodeIds.set(key, nodeId);
      nodes.push({ id: nodeId, label: e.value, kind: "entity", type: e.type });
    }
    edges.push({ source: `doc:${e.documentId}`, target: entityNodeIds.get(key), weight: 1 });
  });

  res.json({ nodes, edges });
});

export default router;
