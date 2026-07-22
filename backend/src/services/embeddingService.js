// Embedding service.
//
// In production this calls a real embedding model (OpenAI/Anthropic/local
// sentence-transformer). To keep the app fully runnable without external API
// keys during development/demo, we fall back to a deterministic bag-of-words
// hashing embedding — same interface, swap the body of embed() for a real
// API call once you have a key wired up.

const DIM = 128;

function hashToken(token) {
  let h = 0;
  for (let i = 0; i < token.length; i++) {
    h = (h * 31 + token.charCodeAt(i)) >>> 0;
  }
  return h;
}

export function embed(text) {
  const vec = new Array(DIM).fill(0);
  const tokens = text.toLowerCase().match(/[a-z0-9]+/g) || [];
  for (const t of tokens) {
    const h = hashToken(t);
    vec[h % DIM] += 1;
  }
  const norm = Math.sqrt(vec.reduce((s, v) => s + v * v, 0)) || 1;
  return vec.map((v) => v / norm);
}

export function cosineSimilarity(a, b) {
  let dot = 0;
  for (let i = 0; i < a.length; i++) dot += a[i] * b[i];
  return dot; // vectors are already unit-normalized
}
