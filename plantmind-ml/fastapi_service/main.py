"""
PlantMind ML microservice.

Serves the two fine-tuned models exported from the Kaggle notebooks
(NER entity extractor + compliance deviation classifier) over the exact
HTTP contract the Node backend's mlService.js already expects:

  POST /extract-entities   { text, documentId } -> { entities: [...] }
  POST /check-compliance   { procedureExcerpt, clauseText } -> { verdict, confidence }
  POST /classify-document  { text } -> { type, confidence }

Point the Node backend's ML_SERVICE_URL at this service's base URL
(e.g. http://localhost:8000) and its heuristic fallbacks stop being used
automatically — no other code changes needed.

Model files (model.onnx, tokenizer files, labels.json) are too large for
git, so they're hosted on Hugging Face. If they're not found locally under
NER_MODEL_DIR / COMPLIANCE_MODEL_DIR, this service downloads them
automatically on first request — so a fresh `git clone` + `uvicorn` run
works with zero manual setup.

Run:
    pip install -r requirements.txt
    uvicorn main:app --host 0.0.0.0 --port 8000
"""

import os
import re
import numpy as np
from fastapi import FastAPI
from pydantic import BaseModel
from transformers import AutoTokenizer
from huggingface_hub import snapshot_download
import onnxruntime as ort
import json

NER_MODEL_DIR = os.environ.get("NER_MODEL_DIR", "./models/ner_onnx")
COMPLIANCE_MODEL_DIR = os.environ.get("COMPLIANCE_MODEL_DIR", "./models/compliance_onnx")

# Hugging Face repo IDs the models are hosted under. Override via env vars
# if you re-upload under a different account/repo name.
NER_HF_REPO = os.environ.get("NER_HF_REPO", "saiyogesh/plantmind-ner-onnx")
COMPLIANCE_HF_REPO = os.environ.get("COMPLIANCE_HF_REPO", "saiyogesh/plantmind-compliance-onnx")

app = FastAPI(title="PlantMind ML Service")

# ---------------------------------------------------------------------------
# Pure logic — kept separate from model I/O so it can be unit-tested without
# needing the actual ONNX files on disk (see test_serving_logic.py).
# ---------------------------------------------------------------------------

def softmax(x, axis=-1):
    x = x - np.max(x, axis=axis, keepdims=True)
    e = np.exp(x)
    return e / np.sum(e, axis=axis, keepdims=True)


def simple_word_tokenize(text):
    """Whitespace + punctuation split, matching the word-level granularity
    the NER model was trained on (see data/generate_datasets.py)."""
    return re.findall(r"\S+", text)


def bio_predictions_to_entities(words, word_ids, pred_label_ids, pred_probs, id2label):
    """
    Reconstruct entity spans from per-subword BIO predictions.

    words: list[str] — the original word-tokenized text
    word_ids: list[int|None] — tokenizer.word_ids() output for this sequence
    pred_label_ids: list[int] — argmax label id per subword position
    pred_probs: list[float] — max softmax probability per subword position
    id2label: dict[int, str]

    Only the FIRST subword of each word carries a meaningful prediction
    (matches training-time labeling, see ner_align.py) so we read exactly
    one label per word, then group consecutive B-X / I-X words into spans.
    """
    word_labels = {}  # word_idx -> (label, prob)
    seen_words = set()
    for wid, lid, prob in zip(word_ids, pred_label_ids, pred_probs):
        if wid is None or wid in seen_words:
            continue
        seen_words.add(wid)
        word_labels[wid] = (id2label[lid], prob)

    entities = []
    current = None
    for wi in range(len(words)):
        label, prob = word_labels.get(wi, ("O", 1.0))
        if label == "O":
            if current:
                entities.append(current)
                current = None
            continue
        prefix, etype = label.split("-", 1)
        etype = etype.lower()
        if prefix == "B" or current is None or current["type"] != etype:
            if current:
                entities.append(current)
            current = {"type": etype, "words": [words[wi]], "probs": [prob]}
        else:  # "I-" continuing the same entity type
            current["words"].append(words[wi])
            current["probs"].append(prob)
    if current:
        entities.append(current)

    return [
        {
            "type": e["type"],
            "value": " ".join(e["words"]),
            "confidence": round(float(np.mean(e["probs"])), 3),
        }
        for e in entities
    ]


# ---------------------------------------------------------------------------
# Model loading (lazy — only fails at request time if models aren't present,
# so the service can still boot and serve /health without them for local dev)
# ---------------------------------------------------------------------------

def download_if_missing(model_dir, repo_id):
    """
    If model_dir doesn't already contain model.onnx, pull the full model
    folder (weights + tokenizer + labels.json) from Hugging Face into it.

    This is what lets a fresh `git clone` + `uvicorn main:app` work out of
    the box — the 500MB+ ONNX files never touch git, they get fetched here
    on first use instead.
    """
    onnx_path = os.path.join(model_dir, "model.onnx")
    if os.path.exists(onnx_path):
        return
    os.makedirs(model_dir, exist_ok=True)
    print(f"[PlantMind ML] {onnx_path} not found locally — downloading {repo_id} from Hugging Face...")
    snapshot_download(repo_id=repo_id, local_dir=model_dir)
    print(f"[PlantMind ML] Download of {repo_id} complete.")


_ner_session, _ner_tokenizer, _ner_meta = None, None, None
_compliance_session, _compliance_tokenizer, _compliance_meta = None, None, None


def get_ner():
    global _ner_session, _ner_tokenizer, _ner_meta
    if _ner_session is None:
        download_if_missing(NER_MODEL_DIR, NER_HF_REPO)
        _ner_tokenizer = AutoTokenizer.from_pretrained(NER_MODEL_DIR)
        _ner_session = ort.InferenceSession(os.path.join(NER_MODEL_DIR, "model.onnx"))
        with open(os.path.join(NER_MODEL_DIR, "labels.json")) as f:
            _ner_meta = json.load(f)
    return _ner_session, _ner_tokenizer, _ner_meta


def get_compliance():
    global _compliance_session, _compliance_tokenizer, _compliance_meta
    if _compliance_session is None:
        download_if_missing(COMPLIANCE_MODEL_DIR, COMPLIANCE_HF_REPO)
        _compliance_tokenizer = AutoTokenizer.from_pretrained(COMPLIANCE_MODEL_DIR)
        _compliance_session = ort.InferenceSession(os.path.join(COMPLIANCE_MODEL_DIR, "model.onnx"))
        with open(os.path.join(COMPLIANCE_MODEL_DIR, "labels.json")) as f:
            _compliance_meta = json.load(f)
    return _compliance_session, _compliance_tokenizer, _compliance_meta


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------

class ExtractRequest(BaseModel):
    text: str
    documentId: str | None = None


class ComplianceRequest(BaseModel):
    procedureExcerpt: str
    clauseText: str


class ClassifyRequest(BaseModel):
    text: str


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/extract-entities")
def extract_entities(req: ExtractRequest):
    session, tokenizer, meta = get_ner()
    id2label = {int(k): v for k, v in meta["id2label"].items()}
    max_len = meta["max_length"]

    words = simple_word_tokenize(req.text)
    if not words:
        return {"entities": []}

    enc = tokenizer([words], is_split_into_words=True, return_tensors="np",
                     padding="max_length", truncation=True, max_length=max_len)
    # ONNX Runtime on this exported graph expects int64 inputs; NumPy on
    # Windows defaults tokenizer output to int32, so cast explicitly.
    input_ids = enc["input_ids"].astype(np.int64)
    attention_mask = enc["attention_mask"].astype(np.int64)
    logits = session.run(["logits"], {"input_ids": input_ids, "attention_mask": attention_mask})[0][0]
    probs = softmax(logits, axis=-1)
    pred_ids = probs.argmax(-1)
    pred_probs = probs.max(-1)
    word_ids = tokenizer([words], is_split_into_words=True, truncation=True,
                          max_length=max_len, padding="max_length").word_ids(0)

    entities = bio_predictions_to_entities(words, word_ids, pred_ids.tolist(), pred_probs.tolist(), id2label)
    return {"entities": entities}


@app.post("/check-compliance")
def check_compliance(req: ComplianceRequest):
    session, tokenizer, meta = get_compliance()
    id2label = {int(k): v for k, v in meta["id2label"].items()}
    max_len = meta["max_length"]

    enc = tokenizer(req.procedureExcerpt, req.clauseText, return_tensors="np",
                     padding="max_length", truncation=True, max_length=max_len)
    # Same int64 cast as extract_entities — required by this ONNX export too.
    input_ids = enc["input_ids"].astype(np.int64)
    attention_mask = enc["attention_mask"].astype(np.int64)
    logits = session.run(["logits"], {
        "input_ids": input_ids, "attention_mask": attention_mask,
    })[0][0]
    probs = softmax(logits, axis=-1)
    pred = int(probs.argmax())
    return {"verdict": id2label[pred], "confidence": round(float(probs[pred]), 3)}


@app.post("/classify-document")
def classify_document(req: ClassifyRequest):
    # No dedicated trained classifier for this one (out of scope for the two
    # models trained on Kaggle) — same lightweight heuristic the Node backend
    # falls back to, kept here so the endpoint still returns something useful
    # if this service is the only thing wired up.
    lower = req.text.lower()
    if any(k in lower for k in ["permit", "isolation", "lockout"]):
        doc_type = "procedure"
    elif any(k in lower for k in ["inspection", "audit finding"]):
        doc_type = "inspection"
    elif any(k in lower for k in ["work order", "maintenance", "corrective"]):
        doc_type = "maintenance"
    elif any(k in lower for k in ["oisd", "factory act", "dgms", "peso"]):
        doc_type = "regulation"
    elif any(k in lower for k in ["p&id", "piping", "instrumentation diagram"]):
        doc_type = "pnid"
    else:
        doc_type = "other"
    return {"type": doc_type, "confidence": 0.55}