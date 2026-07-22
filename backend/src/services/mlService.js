// ML microservice client.
//
// Calls the FastAPI service (ML_SERVICE_URL) that hosts the fine-tuned
// entity-extraction and compliance-deviation models. If the service isn't
// reachable (e.g. models not trained/deployed yet), falls back to a
// rule-based heuristic extractor so the rest of the app keeps working.
// Swap in real inference by standing up the FastAPI service — no route
// code needs to change.

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || "http://localhost:8000";

const EQUIPMENT_RE = /\b([A-Z]{2,5}-\d{2,5}[A-Z]?)\b/g;
const REGULATION_RE = /\b(OISD[-\s]?\d{1,4}|Factory Act(?: \d{4})?|DGMS(?: Reg(?:ulation)?)? ?\d*|PESO(?: \d*)?)\b/gi;
const DATE_RE = /\b(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4}|\d{4}-\d{2}-\d{2})\b/g;

async function tryFetchJSON(url, options, timeoutMs = 1500) {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    if (!res.ok) throw new Error(`ML service returned ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(t);
  }
}

function heuristicExtractEntities(text) {
  const entities = [];
  const push = (type, value) => entities.push({ type, value: value.trim(), confidence: 0.62, source: "heuristic-fallback" });

  [...text.matchAll(EQUIPMENT_RE)].forEach((m) => push("equipment", m[1]));
  [...text.matchAll(REGULATION_RE)].forEach((m) => push("regulation", m[1]));
  [...text.matchAll(DATE_RE)].forEach((m) => push("date", m[1]));

  // de-dupe
  const seen = new Set();
  return entities.filter((e) => {
    const k = `${e.type}:${e.value.toLowerCase()}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

export async function extractEntities(text, documentId) {
  try {
    const result = await tryFetchJSON(`${ML_SERVICE_URL}/extract-entities`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, documentId }),
    });
    return { entities: result.entities, source: "trained-model" };
  } catch {
    return { entities: heuristicExtractEntities(text), source: "heuristic-fallback" };
  }
}

function heuristicComplianceCheck(procedureExcerpt, clauseText) {
  const norm = (s) => new Set((s.toLowerCase().match(/[a-z0-9]+/g) || []));
  const a = norm(procedureExcerpt);
  const b = norm(clauseText);
  let overlap = 0;
  for (const w of a) if (b.has(w)) overlap++;
  const score = overlap / Math.max(4, b.size);
  let verdict = "needs_review";
  if (score > 0.45) verdict = "conform";
  else if (score < 0.15) verdict = "deviate";
  return { verdict, confidence: Number(Math.min(0.95, 0.4 + score).toFixed(2)) };
}

export async function checkCompliance(procedureExcerpt, clauseText) {
  try {
    const result = await tryFetchJSON(`${ML_SERVICE_URL}/check-compliance`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ procedureExcerpt, clauseText }),
    });
    return { ...result, source: "trained-model" };
  } catch {
    return { ...heuristicComplianceCheck(procedureExcerpt, clauseText), source: "heuristic-fallback" };
  }
}

export async function classifyDocument(text) {
  try {
    const result = await tryFetchJSON(`${ML_SERVICE_URL}/classify-document`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    return { ...result, source: "trained-model" };
  } catch {
    const lower = text.toLowerCase();
    let type = "other";
    if (/permit|isolation|lockout/.test(lower)) type = "procedure";
    else if (/inspection|audit finding/.test(lower)) type = "inspection";
    else if (/work order|maintenance|corrective/.test(lower)) type = "maintenance";
    else if (/oisd|factory act|dgms|peso/.test(lower)) type = "regulation";
    else if (/p&id|piping|instrumentation diagram/.test(lower)) type = "pnid";
    return { type, confidence: 0.55, source: "heuristic-fallback" };
  }
}
