"""
Tokenization + BIO label alignment for the NER model.

Extracted into its own file so it can be unit-tested in isolation before
going into the Kaggle notebook — this is the single most bug-prone part of
any token-classification pipeline (subword alignment), so it gets verified
here with real assertions rather than trusted on faith inside a notebook
cell you can't easily debug mid-training-run.
"""


def tokenize_and_align_labels(examples, tokenizer, label2id, max_length=96):
    """
    examples: dict with "tokens" (list[list[str]]) and "ner_tags" (list[list[str]])
    Returns tokenized batch with an added "labels" field, subword-aligned:
      - special tokens ([CLS]/[SEP]/pad) -> -100 (ignored by the loss)
      - first subword of a word -> the word's label id
      - subsequent subwords of the same word -> -100 (only the first
        subword's prediction is scored, standard practice for token
        classification with subword tokenizers)
    """
    tokenized = tokenizer(
        examples["tokens"],
        is_split_into_words=True,
        truncation=True,
        max_length=max_length,
        padding="max_length",
    )

    all_labels = []
    for i, tags in enumerate(examples["ner_tags"]):
        word_ids = tokenized.word_ids(batch_index=i)
        label_ids = []
        previous_word_idx = None
        for word_idx in word_ids:
            if word_idx is None:
                label_ids.append(-100)
            elif word_idx != previous_word_idx:
                label_ids.append(label2id[tags[word_idx]])
            else:
                label_ids.append(-100)
            previous_word_idx = word_idx
        all_labels.append(label_ids)

    tokenized["labels"] = all_labels
    return tokenized
