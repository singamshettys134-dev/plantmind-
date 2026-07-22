// In-memory data store.
// Mirrors the Mongoose schemas in src/models so the same route code can be
// pointed at real MongoDB Atlas later (see USE_MONGO in config/db.js) without
// changing the API surface — just swap the calls in routes/*.js for the
// equivalent Mongoose model calls.

import { nanoid } from "nanoid";

export const db = {
  documents: new Map(),
  chunks: new Map(),
  entities: new Map(),
  complianceFlags: new Map(),
  queryLogs: new Map(),
  users: new Map(),
};

export const id = () => nanoid(12);

export function seedIfEmpty(seedFn) {
  if (db.documents.size === 0) seedFn();
}
