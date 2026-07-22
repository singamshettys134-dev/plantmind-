import { Router } from "express";
import { db } from "../data/store.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

router.get("/", requireAuth, (req, res) => {
  const documents = [...db.documents.values()];
  const flags = [...db.complianceFlags.values()];
  const logs = [...db.queryLogs.values()];
  const entities = [...db.entities.values()];

  const byStatus = documents.reduce((acc, d) => ((acc[d.status] = (acc[d.status] || 0) + 1), acc), {});
  const byVerdict = flags.reduce((acc, f) => ((acc[f.verdict] = (acc[f.verdict] || 0) + 1), acc), {});
  const avgLatency = logs.length ? Math.round(logs.reduce((s, l) => s + l.latencyMs, 0) / logs.length) : 0;

  res.json({
    documentCount: documents.length,
    documentsByStatus: byStatus,
    entityCount: entities.length,
    complianceFlagCount: flags.length,
    complianceByVerdict: byVerdict,
    queryCount: logs.length,
    avgLatencyMs: avgLatency,
  });
});

export default router;
