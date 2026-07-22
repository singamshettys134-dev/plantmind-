import { Router } from "express";
import { db, id } from "../data/store.js";
import { requireAuth } from "../middleware/auth.js";
import { checkCompliance } from "../services/mlService.js";

const router = Router();

// A small seeded corpus of regulatory clauses to check ingested procedure
// text against. In production this would be a proper RAG index over the
// full OISD / Factory Act / DGMS corpus.
const CLAUSES = [
  { ref: "OISD-105 §7.2", text: "Hot work permits must not be issued within 15 metres of any location with an active gas leak or elevated LEL reading above 10%." },
  { ref: "OISD-105 §4.1", text: "Confined space entry requires continuous gas monitoring and a dedicated hole watch present for the full duration of entry." },
  { ref: "Factory Act 1948 §36A", text: "No worker shall be permitted to enter a confined space without a valid entry permit countersigned by the safety officer." },
  { ref: "DGMS Reg 12.3", text: "All pressure vessels must undergo hydrostatic testing at intervals not exceeding 24 months, with records retained for inspection." },
  { ref: "OISD-116 §3.4", text: "Permit-to-work documentation must be cross-verified against live SCADA process conditions before authorisation is granted." },
];

router.get("/clauses", requireAuth, (req, res) => {
  res.json({ clauses: CLAUSES });
});

router.post("/check", requireAuth, async (req, res) => {
  const { documentId, procedureExcerpt, clauseRef } = req.body;
  if (!procedureExcerpt) return res.status(400).json({ error: "procedureExcerpt is required." });

  const clause = CLAUSES.find((c) => c.ref === clauseRef) || CLAUSES[0];
  const result = await checkCompliance(procedureExcerpt, clause.text);

  const flagId = id();
  const flag = {
    id: flagId,
    documentId: documentId || null,
    clauseRef: clause.ref,
    clauseText: clause.text,
    procedureExcerpt,
    verdict: result.verdict,
    confidence: result.confidence,
    source: result.source,
    createdAt: new Date(),
  };
  db.complianceFlags.set(flagId, flag);
  res.status(201).json({ flag });
});

router.get("/", requireAuth, (req, res) => {
  const flags = [...db.complianceFlags.values()].sort((a, b) => b.createdAt - a.createdAt);
  res.json({ flags });
});

export default router;
