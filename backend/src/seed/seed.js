import bcrypt from "bcryptjs";
import { db, id } from "../data/store.js";
import { embed } from "../services/embeddingService.js";

const SAMPLE_DOCS = [
  {
    title: "Permit-to-Work Log — Coke Oven Battery, Jan 2026",
    type: "procedure",
    text: `Hot work permit HW-2291 issued for welding repair on line CB-114 near coke oven battery.
    Gas detector readings at issuance: LEL 6%, H2S 0.2ppm. Permit valid 08:00-14:00.
    Confined space entry permit CS-0044 issued for inspection of vessel V-2207 same shift.
    Continuous gas monitoring required for full entry duration per OISD-105. Hole watch assigned: J. Rao.
    Shift changeover at 14:00 handed over to B-shift without formal permit review, noted as deviation.
    Maintenance record MR-7731 logged for gas pressure sensor GS-114A recalibration, overdue by 9 days.`,
  },
  {
    title: "Maintenance Work Order — Compressor Station 3",
    type: "maintenance",
    text: `Work order WO-55210 for compressor unit CMP-303 vibration anomaly detected on 2026-01-14.
    Root cause analysis references prior failure of bearing assembly BRG-303B in 2024, replaced under WO-41190.
    Recommended inspection interval revised to 45 days per OEM manual section 6.2.
    Equipment tag CMP-303 flagged for predictive maintenance monitoring, thermal signature trending upward.
    Pressure vessel PV-303 hydrostatic test last completed 2025-02-01, next due per DGMS Reg 12.3.`,
  },
  {
    title: "Inspection Report — Storage Tank Farm, Q4 2025",
    type: "inspection",
    text: `Annual inspection of tank farm storage vessels ST-901 through ST-908 completed 2025-12-18.
    ST-904 showed corrosion at nozzle N-4 exceeding acceptable thinning threshold, work order raised.
    Fire suppression system inspection found deluge valve DV-902 non-responsive during test, corrective action logged.
    Inspection findings cross-referenced against near-miss report NM-1187 from October 2025 involving similar valve failure.
    Compliance verified against Factory Act 1948 §36A for confined space entry documentation on ST-905.`,
  },
  {
    title: "Regulatory Reference — OISD-105 Fire Prevention Standard",
    type: "regulation",
    text: `OISD-105 §7.2: Hot work permits must not be issued within 15 metres of any location with an active gas leak
    or elevated LEL reading above 10 percent. §4.1: Confined space entry requires continuous gas monitoring and a
    dedicated hole watch present for the full duration of entry. §3.4: Permit-to-work documentation must be
    cross-verified against live SCADA process conditions before authorisation is granted.`,
  },
  {
    title: "Near-Miss Report NM-1187 — Valve Failure During Test",
    type: "inspection",
    text: `Near-miss reported 2025-10-22 at tank farm during scheduled deluge valve test on DV-902.
    Valve failed to actuate within specified response window, backup manual activation required.
    Similar failure pattern identified in historical records for valve model series DV-9xx, three prior incidents in 2023-2024.
    Recommended action: accelerate replacement schedule for all DV-9xx series valves plant-wide.`,
  },
];

export async function seedDemoData() {
  if (db.documents.size > 0) return;

  const demoPassword = await bcrypt.hash("demo1234", 10);
  const demoUser = {
    id: id(),
    name: "Demo Engineer",
    email: "demo@plantmind.ai",
    passwordHash: demoPassword,
    role: "engineer",
    createdAt: new Date(),
  };
  db.users.set(demoUser.id, demoUser);

  for (const sample of SAMPLE_DOCS) {
    const docId = id();
    const document = {
      id: docId,
      title: sample.title,
      type: sample.type,
      status: "ready",
      rawText: sample.text,
      pageCount: 0,
      uploadedAt: new Date(),
      metadata: { classificationConfidence: 0.9, seeded: true },
    };
    db.documents.set(docId, document);

    // chunk + embed
    const chunkSize = 260;
    let start = 0;
    let page = 1;
    const chunks = [];
    while (start < sample.text.length) {
      chunks.push({ text: sample.text.slice(start, start + chunkSize).trim(), page });
      start += chunkSize - 40;
      page += 1;
    }
    document.pageCount = chunks.length;
    for (const c of chunks) {
      if (c.text.length < 20) continue;
      const chunkId = id();
      db.chunks.set(chunkId, { id: chunkId, documentId: docId, text: c.text, page: c.page, embedding: embed(c.text) });
    }

    // entities (heuristic extraction, deterministic for seed data)
    const EQUIPMENT_RE = /\b([A-Z]{2,5}-\d{2,5}[A-Z]?)\b/g;
    const REGULATION_RE = /\b(OISD[-\s]?\d{1,4}(?:\s?§[\d.]+)?|Factory Act(?: \d{4})?(?:\s?§\w+)?|DGMS(?: Reg)? ?[\d.]*)\b/gi;
    const DATE_RE = /\b(\d{4}-\d{2}-\d{2})\b/g;
    const NAME_RE = /\b([A-Z]\. [A-Z][a-z]+)\b/g;

    const seen = new Set();
    const addEntity = (type, value, confidence = 0.88) => {
      const key = `${type}:${value.toLowerCase()}`;
      if (seen.has(key)) return;
      seen.add(key);
      const eId = id();
      db.entities.set(eId, { id: eId, documentId: docId, type, value: value.trim(), confidence, extractionSource: "seed-heuristic" });
    };
    [...sample.text.matchAll(EQUIPMENT_RE)].forEach((m) => addEntity("equipment", m[1]));
    [...sample.text.matchAll(REGULATION_RE)].forEach((m) => addEntity("regulation", m[1]));
    [...sample.text.matchAll(DATE_RE)].forEach((m) => addEntity("date", m[1]));
    [...sample.text.matchAll(NAME_RE)].forEach((m) => addEntity("person", m[1]));
  }

  // a few seeded compliance flags so the dashboard isn't empty on first load
  const docsArr = [...db.documents.values()];
  const seedFlags = [
    { doc: docsArr[0], clauseRef: "OISD-105 §7.2", clauseText: "Hot work permits must not be issued within 15 metres of an active gas leak.", excerpt: "Hot work permit HW-2291 issued... Shift changeover at 14:00 handed over without formal permit review.", verdict: "needs_review", confidence: 0.71 },
    { doc: docsArr[1], clauseRef: "DGMS Reg 12.3", clauseText: "Pressure vessels must undergo hydrostatic testing at intervals not exceeding 24 months.", excerpt: "Pressure vessel PV-303 hydrostatic test last completed 2025-02-01.", verdict: "conform", confidence: 0.84 },
    { doc: docsArr[2], clauseRef: "Factory Act 1948 §36A", clauseText: "No worker shall enter a confined space without a valid entry permit.", excerpt: "Compliance verified against Factory Act 1948 §36A for confined space entry documentation on ST-905.", verdict: "conform", confidence: 0.9 },
    { doc: docsArr[4], clauseRef: "OISD-105 §4.1", clauseText: "Confined space entry requires continuous gas monitoring and a dedicated hole watch.", excerpt: "Valve failed to actuate within specified response window, backup manual activation required.", verdict: "deviate", confidence: 0.66 },
  ];
  for (const f of seedFlags) {
    const flagId = id();
    db.complianceFlags.set(flagId, {
      id: flagId,
      documentId: f.doc.id,
      clauseRef: f.clauseRef,
      clauseText: f.clauseText,
      procedureExcerpt: f.excerpt,
      verdict: f.verdict,
      confidence: f.confidence,
      source: "seed-demo",
      createdAt: new Date(),
    });
  }

  console.log(`[seed] Loaded ${docsArr.length} demo documents, ${db.entities.size} entities, ${db.complianceFlags.size} compliance flags.`);
}
