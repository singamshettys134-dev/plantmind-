import mongoose from "mongoose";

const { Schema } = mongoose;

const UserSchema = new Schema({
  name: String,
  email: { type: String, unique: true },
  passwordHash: String,
  role: { type: String, enum: ["technician", "engineer", "admin"], default: "engineer" },
  createdAt: { type: Date, default: Date.now },
});

const DocumentSchema = new Schema({
  title: String,
  type: { type: String, enum: ["pnid", "maintenance", "procedure", "inspection", "regulation", "other"], default: "other" },
  status: { type: String, enum: ["queued", "extracting", "embedding", "ready", "failed"], default: "queued" },
  rawText: String,
  pageCount: Number,
  uploadedAt: { type: Date, default: Date.now },
  metadata: Schema.Types.Mixed,
});

const ChunkSchema = new Schema({
  documentId: { type: Schema.Types.ObjectId, ref: "Document" },
  text: String,
  page: Number,
  section: String,
  embedding: [Number],
});

const EntitySchema = new Schema({
  documentId: { type: Schema.Types.ObjectId, ref: "Document" },
  type: { type: String, enum: ["equipment", "date", "regulation", "person", "location"] },
  value: String,
  confidence: Number,
  chunkRefs: [{ type: Schema.Types.ObjectId, ref: "Chunk" }],
});

const ComplianceFlagSchema = new Schema({
  documentId: { type: Schema.Types.ObjectId, ref: "Document" },
  clauseRef: String,
  clauseText: String,
  procedureExcerpt: String,
  verdict: { type: String, enum: ["conform", "deviate", "needs_review"] },
  confidence: Number,
  createdAt: { type: Date, default: Date.now },
});

const QueryLogSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: "User" },
  question: String,
  answer: String,
  citedChunkIds: [{ type: Schema.Types.ObjectId, ref: "Chunk" }],
  latencyMs: Number,
  timestamp: { type: Date, default: Date.now },
});

export const User = mongoose.model("User", UserSchema);
export const Doc = mongoose.model("Document", DocumentSchema);
export const Chunk = mongoose.model("Chunk", ChunkSchema);
export const Entity = mongoose.model("Entity", EntitySchema);
export const ComplianceFlag = mongoose.model("ComplianceFlag", ComplianceFlagSchema);
export const QueryLog = mongoose.model("QueryLog", QueryLogSchema);
