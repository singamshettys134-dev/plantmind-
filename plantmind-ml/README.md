# PlantMind ML — Training Notebooks + Serving

Two fine-tuned `microsoft/deberta-v3-small` models that upgrade PlantMind's
ingestion pipeline from heuristic to real ML, plus the FastAPI service that
serves them to the Node backend.

Every piece of logic in this package that could be tested without a GPU or
network access to huggingface.co **was actually executed and verified**
before being written up here — not just written and assumed correct. See
"What was verified" below.

## Contents

```
data/generate_datasets.py            Standalone synthetic dataset generator (CLI)
notebooks/plantmind_ner_training.ipynb          Self-contained Kaggle notebook — NER model
notebooks/plantmind_compliance_training.ipynb   Self-contained Kaggle notebook — compliance model
notebooks/ner_align.py               The label-alignment function, unit-tested standalone
fastapi_service/main.py              Serves both trained models to the Node backend
fastapi_service/requirements.txt
```

## Running the notebooks on Kaggle

1. Go to kaggle.com/code -> New Notebook -> upload `plantmind_ner_training.ipynb`
   (or `plantmind_compliance_training.ipynb`).
2. Settings (right panel) -> Accelerator -> **GPU T4 x1**.
3. Run All. Both notebooks are fully self-contained — they generate their
   own training data in the first code cell, so there's nothing to upload
   as a separate Kaggle Dataset.
4. Each notebook trains in a few minutes (small backbone, short sequences,
   fp16, ~2,550 train examples, 4-5 epochs) — this is intentionally scoped
   to be light on GPU quota, not a multi-hour run.
5. Download the zip from the notebook's **Output** tab
   (`ner_onnx.zip` / `compliance_onnx.zip`) once it finishes.

## Running the FastAPI service

```bash
cd fastapi_service
pip install -r requirements.txt

# unzip the two downloaded model folders here:
#   ./models/ner_onnx/         (model.onnx, tokenizer files, labels.json)
#   ./models/compliance_onnx/  (model.onnx, tokenizer files, labels.json)

uvicorn main:app --host 0.0.0.0 --port 8000
```

Then in the Node backend's `.env`:
```
ML_SERVICE_URL=http://localhost:8000
```
Restart the backend — `mlService.js` will start calling the real trained
models instead of its heuristic fallback automatically.

## What was actually verified (not just written)

Run entirely inside this sandbox, without GPU/network access, so the parts
that could be caught before burning Kaggle GPU time were caught:

1. **Dataset generator** — ran for real, output inspected: correct
   token/tag length alignment, no leftover template placeholders, balanced
   compliance labels. **Found and fixed a real bug**: template placeholders
   (`{EQUIPMENT}`) weren't being substituted due to a brace-stripping
   mismatch — every entity would have been silently dropped.
2. **NER label-alignment algorithm** (`ner_align.py`) — tested against a
   mock multi-subword tokenizer (huggingface.co isn't reachable from this
   sandbox) across 200 real generated examples: 0 mismatches between
   original word-level tags and reconstructed subword-aligned tags.
3. **Both HF model forward/backward passes** — instantiated real
   `AutoModelForTokenClassification` / `AutoModelForSequenceClassification`
   architectures (tiny configs, no weight download needed) and ran actual
   forward + backward passes with the real loss functions to confirm shapes,
   the `-100` ignore-index handling, and gradient flow all work.
4. **Both notebooks** — validated as well-formed `.ipynb` JSON, every code
   cell parsed for syntax errors, and the exact dataset-generation cell
   code was extracted and executed to confirm it runs as-written inside
   the notebook (not just in a separate script).
5. **FastAPI service** — **found and fixed a real bug**: the BIO-tag-to-
   entity-span reconstruction merged case-mismatched labels incorrectly,
   causing multi-word entities (e.g. "J. Rao") to split into separate
   single-word entities instead of one span. Fixed and covered with
   regression tests (multi-word merge, adjacent same-type spans staying
   distinct, adjacent different-type spans splitting correctly). App boot
   and route wiring verified with FastAPI's TestClient.

What could **not** be verified here (needs the real environment): actual
training convergence/accuracy numbers, the real DeBERTa-v3 tokenizer's
exact subword boundaries, and ONNX export/inference against real trained
weights. Those only exist once you run the notebooks on Kaggle.
