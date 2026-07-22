"""
Synthetic dataset generator for PlantMind's two fine-tuned models:

1. NER (token classification) — extracts equipment tags, regulation
   references, dates, person names, and locations from industrial text.
2. Compliance classification (sequence-pair classification) — given a
   procedure excerpt + a regulatory clause, predicts conform / deviate /
   needs_review.

Real labeled industrial documents aren't publicly available, so this
generates a large, structurally-realistic synthetic corpus from templates +
controlled vocabulary — the same bootstrapping approach used for the Wraith
ML Core telesales classifier. Deterministic given a seed, so results are
reproducible.

Run:
    python generate_datasets.py --out ./out --ner-size 3000 --compliance-size 3000
"""

import argparse
import json
import random
from pathlib import Path

# ---------------------------------------------------------------------------
# Controlled vocabulary
# ---------------------------------------------------------------------------

EQUIPMENT = [
    "CMP-303", "CMP-114", "ST-901", "ST-904", "ST-908", "GS-114A", "GS-220B",
    "PV-303", "PV-118", "BRG-303B", "DV-902", "DV-905", "V-2207", "V-1140",
    "CB-114", "N-4", "N-7", "HW-2291", "CS-0044", "WO-55210", "WO-41190",
    "MR-7731", "NM-1187",
]

REGULATIONS = [
    "OISD-105 §7.2", "OISD-105 §4.1", "OISD-116 §3.4", "OISD-105 §3.4",
    "Factory Act 1948 §36A", "Factory Act 1948 §41", "DGMS Reg 12.3",
    "DGMS Reg 8.1", "PESO 2016 §14",
]

DATES = [
    "2026-01-14", "2025-12-18", "2025-10-22", "2026-02-01", "2025-02-01",
    "2026-03-09", "2025-11-30", "2026-01-05",
]

FIRST_INITIALS = list("ABJKMNPRS")
LAST_NAMES = ["Rao", "Sharma", "Iyer", "Reddy", "Nair", "Verma", "Singh", "Menon", "Gupta", "Das"]
PERSONS = [f"{i}. {ln}" for i in FIRST_INITIALS for ln in LAST_NAMES]

LOCATIONS = [
    "Tank Farm", "Coke Oven Battery", "Compressor Station 3", "Vessel Bay 2",
    "Storage Yard North", "Control Room B", "Loading Bay 4", "Boiler House",
    "Pipe Rack 7", "Substation 2",
]

# ---------------------------------------------------------------------------
# 1. NER dataset — sentence templates with placeholder slots.
#    Each placeholder expands to one or more *words*; we track word-level
#    BIO tags so the training script only needs to align to subword tokens
#    via tokenizer word_ids(), never re-derive spans from raw text.
# ---------------------------------------------------------------------------

NER_TEMPLATES = [
    "Hot work permit {EQUIPMENT} issued for repair on line {EQUIPMENT} near the {LOCATION} .",
    "Gas detector readings logged at {LOCATION} on {DATE} showed elevated levels .",
    "Confined space entry permit {EQUIPMENT} issued for inspection of vessel {EQUIPMENT} .",
    "Continuous gas monitoring is required per {REGULATION} for the full entry duration .",
    "Shift changeover at {LOCATION} on {DATE} was handed over to the next crew by {PERSON} .",
    "Maintenance record {EQUIPMENT} was logged for sensor {EQUIPMENT} recalibration .",
    "Work order {EQUIPMENT} was raised for compressor unit {EQUIPMENT} at {LOCATION} .",
    "Root cause analysis referenced prior failure of bearing assembly {EQUIPMENT} in {DATE} .",
    "Pressure vessel {EQUIPMENT} hydrostatic test was last completed on {DATE} per {REGULATION} .",
    "Annual inspection of {LOCATION} storage vessels {EQUIPMENT} and {EQUIPMENT} was completed on {DATE} .",
    "Deluge valve {EQUIPMENT} failed to actuate during the test witnessed by {PERSON} .",
    "Compliance was verified against {REGULATION} for confined space documentation at {LOCATION} .",
    "Near-miss report {EQUIPMENT} was filed on {DATE} by {PERSON} regarding valve {EQUIPMENT} .",
    "Inspector {PERSON} flagged corrosion at nozzle {EQUIPMENT} during the {DATE} inspection of {LOCATION} .",
    "Permit {EQUIPMENT} was cross-verified against SCADA conditions per {REGULATION} before authorisation .",
    "Equipment {EQUIPMENT} at {LOCATION} was placed under predictive maintenance monitoring by {PERSON} .",
    "The audit on {DATE} at {LOCATION} referenced regulation {REGULATION} and equipment tag {EQUIPMENT} .",
]

SLOT_TYPE_MAP = {
    "EQUIPMENT": ("equipment", EQUIPMENT),
    "REGULATION": ("regulation", REGULATIONS),
    "DATE": ("date", DATES),
    "PERSON": ("person", PERSONS),
    "LOCATION": ("location", LOCATIONS),
}


def render_ner_example(template, rng):
    """Fill a template's placeholders and produce (tokens, bio_tags)."""
    tokens, tags = [], []
    for piece in template.split(" "):
        key = piece.strip("{}")
        if piece.startswith("{") and piece.endswith("}") and key in SLOT_TYPE_MAP:
            tag_type, vocab = SLOT_TYPE_MAP[key]
            value = rng.choice(vocab)
            words = value.split(" ")
            for i, w in enumerate(words):
                tokens.append(w)
                tags.append(f"B-{tag_type.upper()}" if i == 0 else f"I-{tag_type.upper()}")
        else:
            tokens.append(piece)
            tags.append("O")
    return tokens, tags


def build_ner_dataset(size, seed):
    rng = random.Random(seed)
    examples = []
    for _ in range(size):
        template = rng.choice(NER_TEMPLATES)
        tokens, tags = render_ner_example(template, rng)
        examples.append({"tokens": tokens, "ner_tags": tags})
    return examples


def ner_label_list():
    types = sorted({t for t, _ in SLOT_TYPE_MAP.values()})
    labels = ["O"]
    for t in types:
        labels += [f"B-{t.upper()}", f"I-{t.upper()}"]
    return labels


# ---------------------------------------------------------------------------
# 2. Compliance classification dataset — (procedure_excerpt, clause_text,
#    label) triples. Label in {conform, deviate, needs_review}.
# ---------------------------------------------------------------------------

CLAUSES = [
    {
        "ref": "OISD-105 §7.2",
        "text": "Hot work permits must not be issued within 15 metres of any location with an active "
                "gas leak or elevated LEL reading above 10 percent.",
        "conform": [
            "Hot work permit {EQ} issued at a distance of {SAFE_DIST} metres from the nearest gas "
            "reading point, LEL recorded at {LOW_LEL} percent, well within the safe threshold.",
            "Prior to authorising hot work permit {EQ}, the area was surveyed and no gas leak was "
            "detected within 15 metres; LEL reading confirmed at {LOW_LEL} percent.",
        ],
        "deviate": [
            "Hot work permit {EQ} was issued only {UNSAFE_DIST} metres from an active gas leak, with "
            "LEL reading at {HIGH_LEL} percent at the time of issuance.",
            "Welding work under permit {EQ} proceeded despite an LEL reading of {HIGH_LEL} percent "
            "recorded {UNSAFE_DIST} metres from the work site.",
        ],
        "needs_review": [
            "Hot work permit {EQ} was issued; gas readings for the surrounding area were not logged "
            "in the shift record.",
            "Permit {EQ} references hot work near the process unit; distance to the nearest gas "
            "monitoring point is not stated in the log.",
        ],
    },
    {
        "ref": "OISD-105 §4.1",
        "text": "Confined space entry requires continuous gas monitoring and a dedicated hole watch "
                "present for the full duration of entry.",
        "conform": [
            "Confined space entry into vessel {EQ} was conducted with continuous gas monitoring and "
            "hole watch {PERSON} present for the entire duration.",
            "Entry permit {EQ} confirms a dedicated hole watch was assigned and gas monitoring "
            "remained continuous throughout the inspection.",
        ],
        "deviate": [
            "Entry into vessel {EQ} proceeded without a hole watch present after {PERSON} left the "
            "station midway through the task.",
            "Gas monitoring for confined space entry {EQ} was interrupted for several minutes with no "
            "hole watch covering the gap.",
        ],
        "needs_review": [
            "Confined space entry {EQ} was logged; the record does not specify whether a hole watch "
            "was assigned for the full duration.",
            "Entry permit {EQ} lists the entrant but does not confirm continuous gas monitoring status.",
        ],
    },
    {
        "ref": "Factory Act 1948 §36A",
        "text": "No worker shall be permitted to enter a confined space without a valid entry permit "
                "countersigned by the safety officer.",
        "conform": [
            "Entry permit {EQ} for the confined space was countersigned by the safety officer "
            "{PERSON} prior to worker entry.",
            "All workers entering vessel {EQ} carried a valid entry permit countersigned by "
            "safety officer {PERSON}.",
        ],
        "deviate": [
            "Workers entered confined space {EQ} using a permit that was never countersigned by the "
            "safety officer.",
            "Entry into {EQ} proceeded before safety officer {PERSON} had countersigned the permit.",
        ],
        "needs_review": [
            "A permit for confined space {EQ} exists in the log, but the countersignature field is "
            "left blank.",
            "Entry record for {EQ} does not clearly indicate whether safety officer countersignature "
            "was obtained.",
        ],
    },
    {
        "ref": "DGMS Reg 12.3",
        "text": "All pressure vessels must undergo hydrostatic testing at intervals not exceeding 24 "
                "months, with records retained for inspection.",
        "conform": [
            "Pressure vessel {EQ} was hydrostatically tested {RECENT_MONTHS} months ago, well within "
            "the 24-month interval, with test records retained.",
            "Hydrostatic test records for vessel {EQ} confirm testing was completed {RECENT_MONTHS} "
            "months prior, in line with the required interval.",
        ],
        "deviate": [
            "Pressure vessel {EQ} last underwent hydrostatic testing {OVERDUE_MONTHS} months ago, "
            "exceeding the mandated 24-month interval.",
            "No hydrostatic test record exists for vessel {EQ} within the last {OVERDUE_MONTHS} "
            "months, breaching the retesting requirement.",
        ],
        "needs_review": [
            "A hydrostatic test date is logged for vessel {EQ}, but the retained record does not "
            "state the test outcome.",
            "Vessel {EQ} appears in the testing schedule; the most recent test date is not clearly "
            "recorded.",
        ],
    },
    {
        "ref": "OISD-116 §3.4",
        "text": "Permit-to-work documentation must be cross-verified against live SCADA process "
                "conditions before authorisation is granted.",
        "conform": [
            "Permit {EQ} was cross-verified against live SCADA readings before the safety officer "
            "granted authorisation.",
            "SCADA process conditions were checked and matched against permit {EQ} prior to work "
            "authorisation being issued.",
        ],
        "deviate": [
            "Permit {EQ} was authorised without cross-verification against current SCADA process "
            "conditions.",
            "Work under permit {EQ} began before SCADA readings were checked against the permit "
            "conditions.",
        ],
        "needs_review": [
            "Permit {EQ} was authorised; whether SCADA conditions were checked beforehand is not "
            "documented.",
            "The authorisation log for permit {EQ} does not indicate if a SCADA cross-check occurred.",
        ],
    },
]

LABELS_3 = ["conform", "deviate", "needs_review"]


def build_compliance_dataset(size, seed):
    rng = random.Random(seed)
    examples = []
    per_clause = size // len(CLAUSES)
    for clause in CLAUSES:
        for _ in range(per_clause):
            label = rng.choice(LABELS_3)
            template = rng.choice(clause[label])
            text = template.format(
                EQ=rng.choice(EQUIPMENT),
                PERSON=rng.choice(PERSONS),
                SAFE_DIST=rng.randint(16, 40),
                UNSAFE_DIST=rng.randint(2, 12),
                LOW_LEL=rng.randint(0, 8),
                HIGH_LEL=rng.randint(15, 45),
                RECENT_MONTHS=rng.randint(1, 20),
                OVERDUE_MONTHS=rng.randint(25, 48),
            )
            examples.append({
                "procedure_excerpt": text,
                "clause_ref": clause["ref"],
                "clause_text": clause["text"],
                "label": label,
            })
    rng.shuffle(examples)
    return examples


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

def split(examples, val_frac, seed):
    rng = random.Random(seed + 1)
    shuffled = examples[:]
    rng.shuffle(shuffled)
    n_val = max(1, int(len(shuffled) * val_frac))
    return shuffled[n_val:], shuffled[:n_val]


def write_jsonl(path, rows):
    with open(path, "w") as f:
        for r in rows:
            f.write(json.dumps(r) + "\n")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="./out")
    ap.add_argument("--ner-size", type=int, default=3000)
    ap.add_argument("--compliance-size", type=int, default=3000)
    ap.add_argument("--val-frac", type=float, default=0.15)
    ap.add_argument("--seed", type=int, default=42)
    args = ap.parse_args()

    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)

    ner_examples = build_ner_dataset(args.ner_size, args.seed)
    ner_train, ner_val = split(ner_examples, args.val_frac, args.seed)
    write_jsonl(out / "ner_train.jsonl", ner_train)
    write_jsonl(out / "ner_val.jsonl", ner_val)
    with open(out / "ner_labels.json", "w") as f:
        json.dump(ner_label_list(), f, indent=2)

    comp_examples = build_compliance_dataset(args.compliance_size, args.seed)
    comp_train, comp_val = split(comp_examples, args.val_frac, args.seed)
    write_jsonl(out / "compliance_train.jsonl", comp_train)
    write_jsonl(out / "compliance_val.jsonl", comp_val)
    with open(out / "compliance_labels.json", "w") as f:
        json.dump(LABELS_3, f, indent=2)

    print(f"NER: {len(ner_train)} train / {len(ner_val)} val examples, "
          f"{len(ner_label_list())} labels")
    print(f"Compliance: {len(comp_train)} train / {len(comp_val)} val examples, "
          f"{len(LABELS_3)} labels")
    print(f"Written to {out.resolve()}")


if __name__ == "__main__":
    main()
