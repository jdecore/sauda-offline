#!/usr/bin/env python3
"""Build notebooks/train_sauda.ipynb and notebooks/eval_sauda.ipynb.

The notebooks are generated from this file so the long code cells stay
readable and reviewable in the repo. Run: python scripts/build_notebooks.py
"""

from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "notebooks"


def md(text: str) -> dict:
    return {"cell_type": "markdown", "metadata": {}, "source": text.splitlines(keepends=True)}


def code(text: str) -> dict:
    return {
        "cell_type": "code",
        "execution_count": None,
        "metadata": {},
        "outputs": [],
        "source": text.splitlines(keepends=True),
    }


def notebook(cells: list[dict], title: str) -> dict:
    return {
        "nbformat": 4,
        "nbformat_minor": 5,
        "metadata": {
            "colab": {"provenance": [], "gpuType": "T4", "name": title},
            "kernelspec": {"name": "python3", "display_name": "Python 3"},
            "language_info": {"name": "python"},
            "accelerator": "GPU",
        },
        "cells": cells,
    }


SCHEMA_KEYS = '["lang","buyer_country","variety","grade","quantity","unit","destination_port","incoterm","deadline","payment","original_message"]'

METRICS_CODE = r'''
import json, re, math

EXTRACT_KEYS = ["lang","buyer_country","variety","grade","quantity","unit",
                "destination_port","incoterm","deadline","payment"]
UNITS = {"ton":"MT","tons":"MT","tonne":"MT","tonnes":"MT","metric ton":"MT","mt":"MT",
         "bag":"bori","bags":"bori","saco":"bori","sacos":"bori","boree":"bori","boriyan":"bori",
         "mann":"maund","maunds":"maund","kilo":"kg","kilos":"kg","kilogram":"kg","kilograms":"kg",
         "container":"container","containers":"container","柜":"container"}
PORTS = {"karachi port":"Karachi","port qasim":"Port Qasim","qasim port":"Port Qasim",
         "puerto de valencia":"Valencia","上海港":"Shanghai"}

def normalize(key, value):
    if value is None:
        return None
    if isinstance(value, (int, float)):
        return round(float(value), 3)
    if not isinstance(value, str):
        return value
    v = value.strip()
    if key == "quantity":
        try:
            return round(float(v.replace(",", "")), 3)
        except ValueError:
            return v.lower()
    if key == "unit":
        return UNITS.get(v.lower(), v)
    if key == "destination_port":
        return PORTS.get(v.lower(), v)
    if key in ("lang", "incoterm", "payment"):
        return v.upper() if key != "lang" else v.lower()
    if key == "deadline":
        m = re.search(r"(\d{4})-(\d{2})-(\d{2})", v)
        return m.group(0) if m else v.lower()
    return v.lower()

def parse_json(text):
    try:
        obj = json.loads(text)
        return obj if isinstance(obj, dict) else None
    except Exception:
        m = re.search(r"\{.*\}", text, re.S)
        if not m:
            return None
        try:
            obj = json.loads(m.group(0))
            return obj if isinstance(obj, dict) else None
        except Exception:
            return None

def score(records, key):
    valid = exact = 0
    tp = fp = fn = 0
    per_field = {k: [0, 0] for k in EXTRACT_KEYS}   # [correct, total]
    for row in records:
        ref = json.loads(row["reference"])
        out = row[key]
        pred = parse_json(out)
        if pred is not None and set(pred) == set(SCHEMA_KEYS):
            valid += 1
        if pred is None:
            pred = {}
        ok_all = True
        for f in EXTRACT_KEYS:
            truth = normalize(f, ref.get(f))
            got = normalize(f, pred.get(f))
            good = got == truth
            per_field[f][1] += 1
            per_field[f][0] += int(good)
            if not good:
                ok_all = False
            if truth is None and got is None:
                pass
            elif truth is None:
                fp += 1
            elif got is None:
                fn += 1
            elif got == truth:
                tp += 1
            else:
                fp += 1
                fn += 1
        exact += int(ok_all)
    n = len(records)
    precision = tp / (tp + fp) if tp + fp else 0.0
    recall = tp / (tp + fn) if tp + fn else 0.0
    f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
    return {
        "json_valid_pct": round(100 * valid / n, 1),
        "all_fields_exact_pct": round(100 * exact / n, 1),
        "field_micro_f1": round(100 * f1, 1),
        "field_accuracy_pct": {f: round(100 * c / t, 1) for f, (c, t) in per_field.items()},
        "n": n,
    }
'''

TRAIN = notebook([
    md("""# Sauda Offline — train Qwen3.5-0.8B to read rice-trade orders

Self-contained Colab notebook for the **Qwen Local Hackathon 2026**.
It fine-tunes `Qwen3.5-0.8B` with LoRA (r=16) on the synthetic Sauda dataset and exports a
**Q4_K_M GGUF** for llama.cpp on a laptop and on Android/Termux.

**Before running:** `Runtime > Change runtime type > T4 GPU` (a free T4 works; an
L4/A100 is fine too), then `Runtime > Run all`.
You will be asked to upload three files from the repo's `data/` folder:
`train.jsonl`, `valid.jsonl`, `eval.jsonl`.

Outputs, in `/content/finetune-runs/sauda-*`:
- `adapter/` — LoRA adapter (upload the zip to the eval notebook)
- `gguf/sauda.Q4_K_M.gguf` — the model you take to the laptop and the phone
- `run.json`, `comparison.json`, `metrics_pre_export.md` — real, measured evidence
- `run-evidence.zip` — small bundle to send back

> Thinking is disabled everywhere (`enable_thinking=False`). No paid API is used.
"""),
    md("## 1. Check the GPU"),
    code("!nvidia-smi"),
    md("""## 2. Install Unsloth

Qwen3.5 needs **transformers v5** (Unsloth refuses to load it on 4.x). This cell
installs `transformers==5.2.0` last, after Unsloth, and keeps `trl==0.22.2`.
If Colab asks to restart the runtime, **restart it**, then continue from the next
cell. Re-running this cell after the restart is safe (same pins); it just repeats
the install.

Takes ~3–5 minutes. If the install prints a dependency-conflict warning about
`vllm`, ignore it: this notebook does not use vLLM."""),
    code("""%pip install sentencepiece protobuf "datasets==4.3.0" "huggingface_hub>=1.3.0" hf_transfer pyyaml
%pip install --no-deps unsloth_zoo bitsandbytes accelerate peft triton unsloth
%pip install "transformers==5.2.0"
%pip install --no-deps trl==0.22.2
!unsloth install-kernels
%pip install --no-deps --upgrade "torchao>=0.16.0"
"""),
    md("## 3. Settings (Sauda defaults)"),
    code(r'''from pathlib import Path
from datetime import datetime, timezone
import subprocess, sys, os, json, hashlib, time, platform, importlib.metadata

PRIMARY_MODEL = "unsloth/Qwen3.5-0.8B"   # try first
FALLBACK_MODEL = "Qwen/Qwen3.5-0.8B"     # official weights

MAX_SEQ_LENGTH = 1024
LORA_R = 16
LORA_ALPHA = 16
LEARNING_RATE = 2e-4
EPOCHS = 2
BATCH_SIZE = 2
GRAD_ACCUM = 4
WARMUP_STEPS = 5
SEED = 3407

RUN_NAME = "sauda-" + datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%S")
OUTPUT = Path("/content/finetune-runs") / RUN_NAME
OUTPUT.mkdir(parents=True, exist_ok=False)
print("Output:", OUTPUT)
print("Python:", platform.python_version())'''),
    md("""## 4. Upload the dataset

Pick **all three** files from your local `sauda-offline/data/` folder:
`train.jsonl`, `valid.jsonl`, `eval.jsonl` (about 0.5 MB total)."""),
    code(r'''from google.colab import files
import pathlib

DATA = pathlib.Path("/content/sauda-data")
DATA.mkdir(parents=True, exist_ok=True)
required = {"train.jsonl", "valid.jsonl", "eval.jsonl"}

# Reuse files already uploaded in this session, otherwise ask once.
if not required.issubset({p.name for p in DATA.glob("*.jsonl")}):
    print("Upload train.jsonl, valid.jsonl and eval.jsonl from sauda-offline/data/")
    uploaded = files.upload()
    for name, blob in uploaded.items():
        if name.endswith(".jsonl"):
            (DATA / name).write_bytes(blob)

missing = required - {p.name for p in DATA.glob("*.jsonl")}
assert not missing, f"Still missing: {sorted(missing)}. Re-run this cell and upload them."
for split in ["train", "valid", "eval"]:
    rows = sum(1 for _ in (DATA / f"{split}.jsonl").open(encoding="utf-8"))
    print(split, rows, "rows")'''),
    md("## 5. Load the base model in 4-bit"),
    code(r'''from unsloth import FastLanguageModel, is_bfloat16_supported
import torch

assert torch.cuda.is_available(), "Select a GPU runtime (T4, L4 or better) and restart."
print("GPU:", torch.cuda.get_device_name(0))
print("VRAM (GiB):", round(torch.cuda.get_device_properties(0).total_memory / 2**30, 2))

model = None
model_id = None
for candidate in [PRIMARY_MODEL, FALLBACK_MODEL]:
    try:
        print("Loading", candidate)
        model, tokenizer = FastLanguageModel.from_pretrained(
            model_name=candidate,
            max_seq_length=MAX_SEQ_LENGTH,
            dtype=None,
            load_in_4bit=True,
        )
        model_id = candidate
        break
    except Exception as exc:
        print("Failed:", candidate, "->", type(exc).__name__, exc)
assert model is not None, "Both model ids failed. Check the Unsloth release notes / model id."
print("Loaded:", model_id)

# Qwen3.5 is exposed through a multimodal Processor in transformers 5. Sauda is
# text-only, so keep its tokenizer: with a Processor, a positional string is read
# as `images=` and load_image() fails with "Incorrect padding".
tokenizer = getattr(tokenizer, "tokenizer", tokenizer)
print("Tokenizer in use:", type(tokenizer).__name__)'''),
    md("## 6. Apply LoRA (r=16, alpha=16)"),
    code(r'''model = FastLanguageModel.get_peft_model(
    model,
    r=LORA_R,
    target_modules=["q_proj", "k_proj", "v_proj", "o_proj",
                    "gate_proj", "up_proj", "down_proj"],
    lora_alpha=LORA_ALPHA,
    lora_dropout=0,
    bias="none",
    use_gradient_checkpointing="unsloth",
    random_state=SEED,
    use_rslora=False,
    loftq_config=None,
)
model.print_trainable_parameters()'''),
    md("""## 7. Pin the chat template to non-thinking mode

`{% set enable_thinking = false %}` is prepended to Qwen's own template so training,
reload and GGUF export all agree; every call also passes `enable_thinking=False`."""),
    code(r'''prefix = "{% set enable_thinking = false %}\n"
assert isinstance(tokenizer.chat_template, str) and "enable_thinking" in tokenizer.chat_template
if not tokenizer.chat_template.startswith(prefix):
    tokenizer.chat_template = prefix + tokenizer.chat_template

preview = [{"role": "user", "content": "salam 500 bori 1121 steam CIF karachi"},
           {"role": "assistant", "content": "{}"}]
print(tokenizer.apply_chat_template(preview, tokenize=False,
      add_generation_prompt=False, enable_thinking=False)[:600])'''),
    md("## 8. Validate the data, then build the HF Datasets"),
    code(r'''import json, re
from datasets import Dataset

SCHEMA_KEYS = ''' + SCHEMA_KEYS + r'''
SYSTEM_MARK = "You are Sauda."

def load_rows(path):
    rows = [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]
    assert rows, f"{path.name} is empty"
    prompts = set()
    for i, row in enumerate(rows, 1):
        msgs = row["messages"]
        assert [m["role"] for m in msgs] == ["system", "user", "assistant"], f"{path.name}:{i} roles"
        assert msgs[0]["content"].startswith(SYSTEM_MARK), f"{path.name}:{i} system prompt"
        obj = json.loads(msgs[2]["content"])
        assert list(obj) == SCHEMA_KEYS, f"{path.name}:{i} keys {list(obj)}"
        assert obj["original_message"] == msgs[1]["content"], f"{path.name}:{i} original_message"
        prompts.add(msgs[1]["content"])
    return rows, prompts

raw, seen = {}, set()
for split in ["train", "valid", "eval"]:
    rows, prompts = load_rows(DATA / f"{split}.jsonl")
    overlap = seen & prompts
    assert not overlap, f"{split}: {len(overlap)} prompts also in another split"
    seen |= prompts
    raw[split] = rows
    print(split, len(rows), "rows")

def render_chat(example):
    text = tokenizer.apply_chat_template(example["messages"], tokenize=False,
                                         add_generation_prompt=False, enable_thinking=False)
    return {"text": text}

train_data = Dataset.from_list(raw["train"]).map(render_chat, remove_columns=["messages"])
valid_data = Dataset.from_list(raw["valid"]).map(render_chat, remove_columns=["messages"])
print("Longest train example (chars):", max(len(t) for t in train_data["text"]))
print(train_data[0]["text"][:700])'''),
    md("""## 9. Capture BASE answers before training (real before/after)

The final assistant message is never part of the input."""),
    code(r'''GENERATION = {"max_new_tokens": 256, "do_sample": False}

def answer(messages):
    text = tokenizer.apply_chat_template(messages, tokenize=False,
                                         add_generation_prompt=True, enable_thinking=False)
    inputs = tokenizer(text=text, return_tensors="pt", add_special_tokens=False).to(model.device)
    with torch.inference_mode():
        out = model.generate(**inputs, **GENERATION, pad_token_id=tokenizer.eos_token_id)
    return tokenizer.decode(out[0, inputs["input_ids"].shape[1]:], skip_special_tokens=True).strip()

FastLanguageModel.for_inference(model)
base_outputs = []
with model.disable_adapter():
    for i, row in enumerate(raw["eval"]):
        base_outputs.append(answer(row["messages"][:-1]))
        if i == 0:
            print("PROMPT:", row["messages"][-2]["content"])
            print("BASE:", base_outputs[0])
FastLanguageModel.for_training(model)
print("Captured", len(base_outputs), "base outputs")'''),
    md("## 10. Train (2 epochs, ~15-25 min on a T4)"),
    code(r'''from trl import SFTConfig, SFTTrainer

trainer = SFTTrainer(
    model=model,
    processing_class=tokenizer,
    train_dataset=train_data,
    eval_dataset=valid_data,
    args=SFTConfig(
        output_dir=str(OUTPUT / "checkpoints"),
        dataset_text_field="text",
        max_length=MAX_SEQ_LENGTH,
        per_device_train_batch_size=BATCH_SIZE,
        gradient_accumulation_steps=GRAD_ACCUM,
        learning_rate=LEARNING_RATE,
        num_train_epochs=EPOCHS,
        warmup_steps=WARMUP_STEPS,
        optim="adamw_8bit",
        fp16=not is_bfloat16_supported(),
        bf16=is_bfloat16_supported(),
        per_device_eval_batch_size=1,
        eval_strategy="epoch",
        save_strategy="epoch",
        save_total_limit=2,
        logging_steps=1,
        seed=SEED,
        report_to="none",
        packing=False,
        padding_free=False,
    ),
)
FastLanguageModel.for_training(model)
torch.cuda.reset_peak_memory_stats()
start = time.monotonic()
result = trainer.train()
train_seconds = time.monotonic() - start
peak_gib = torch.cuda.max_memory_allocated() / 2**30
print("Training seconds:", round(train_seconds, 1))
print("Peak allocated VRAM (GiB):", round(peak_gib, 2))'''),
    md("""## 11. Evaluate all 60 held-out orders (temperature 0)

Reports JSON validity, all-fields-exact and field-level micro-F1 with normalized
numbers/units/case. These are real outputs from this run, not edited."""),
    code(METRICS_CODE),
    code(r'''FastLanguageModel.for_inference(model)
tuned_outputs = [answer(row["messages"][:-1]) for row in raw["eval"]]

records = [{
    "prompt": row["messages"][-2]["content"],
    "reference": row["messages"][-1]["content"],
    "base_output": before,
    "finetuned_output": after,
} for row, before, after in zip(raw["eval"], base_outputs, tuned_outputs)]

base_score = score(records, "base_output")
tuned_score = score(records, "finetuned_output")
print("BASE      ", json.dumps(base_score, ensure_ascii=False))
print("FINE-TUNED", json.dumps(tuned_score, ensure_ascii=False))
print("\nFIRST HELD-OUT PROMPT:\n", records[0]["prompt"])
print("\nREFERENCE:\n", records[0]["reference"])
print("\nBASE:\n", records[0]["base_output"])
print("\nFINE-TUNED:\n", records[0]["finetuned_output"])'''),
    md("## 12. Save adapter + evidence (before GGUF export)"),
    code(r'''model.save_pretrained(str(OUTPUT / "adapter"))
tokenizer.save_pretrained(str(OUTPUT / "adapter"))

report = {
    "run_name": RUN_NAME,
    "model_id": model_id,
    "settings": {
        "max_seq_length": MAX_SEQ_LENGTH, "lora_r": LORA_R, "lora_alpha": LORA_ALPHA,
        "learning_rate": LEARNING_RATE, "epochs": EPOCHS, "batch_size": BATCH_SIZE,
        "grad_accum": GRAD_ACCUM, "warmup_steps": WARMUP_STEPS, "seed": SEED,
        "optim": "adamw_8bit", "enable_thinking": False,
    },
    "gpu": torch.cuda.get_device_name(0),
    "gpu_bytes": torch.cuda.get_device_properties(0).total_memory,
    "python": platform.python_version(),
    "package_versions": {name: importlib.metadata.version(name)
                         for name in ["unsloth", "torch", "transformers", "trl", "peft", "datasets"]},
    "training_seconds": train_seconds,
    "peak_allocated_gpu_bytes": torch.cuda.max_memory_allocated(),
    "train_metrics": result.metrics,
    "split_sizes": {k: len(v) for k, v in raw.items()},
    "data_sha256": {k: hashlib.sha256((DATA / f"{k}.jsonl").read_bytes()).hexdigest() for k in raw},
    "scores": {"base": base_score, "finetuned": tuned_score},
    "export_completed": False,
}
(OUTPUT / "run.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
(OUTPUT / "comparison.json").write_text(json.dumps(records, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
(OUTPUT / "training-log.json").write_text(json.dumps(trainer.state.log_history, indent=2) + "\n")

lines = ["# Sauda — held-out comparison (pre-export)", "",
         f"- Base: `{model_id}` 4-bit, thinking disabled, greedy decoding",
         f"- Adapter: LoRA r={LORA_R} alpha={LORA_ALPHA}, {EPOCHS} epochs, batch {BATCH_SIZE} x {GRAD_ACCUM}",
         f"- Training: {round(train_seconds, 1)} s on {torch.cuda.get_device_name(0)}, peak {round(peak_gib, 2)} GiB",
         "", "| Metric | Base | Fine-tuned |", "|---|---|---|",
         f"| JSON valid | {base_score['json_valid_pct']}% | {tuned_score['json_valid_pct']}% |",
         f"| All fields exact | {base_score['all_fields_exact_pct']}% | {tuned_score['all_fields_exact_pct']}% |",
         f"| Field micro-F1 | {base_score['field_micro_f1']} | {tuned_score['field_micro_f1']} |", "",
         "## Held-out prompt 1", "", "```", records[0]["prompt"], "```",
         "", "**Reference**", "```json", records[0]["reference"], "```",
         "", "**Base**", "```", records[0]["base_output"], "```",
         "", "**Fine-tuned**", "```", records[0]["finetuned_output"], "```", "",
         "Metrics computed by the notebook at run time; failures are kept, not filtered."]
(OUTPUT / "metrics_pre_export.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
print("Saved adapter and evidence to", OUTPUT)'''),
    md("## 13. Export GGUF Q4_K_M"),
    code(r'''gguf_files = []
try:
    export_start = time.monotonic()
    model.save_pretrained_gguf(str(OUTPUT / "gguf"), tokenizer, quantization_method="q4_k_m")
    gguf_files = sorted(p for p in OUTPUT.rglob("*.gguf")
                        if p.is_file() and p.stat().st_size > 0 and "Q4_K_M" in p.name.upper())
    print("Export seconds:", round(time.monotonic() - export_start, 1))
except Exception as exc:
    print("save_pretrained_gguf failed:", type(exc).__name__, exc)

if gguf_files:
    report["export_completed"] = True
    report["gguf_files"] = [{"name": f.name, "path": str(f.relative_to(OUTPUT)),
                             "bytes": f.stat().st_size} for f in gguf_files]
    (OUTPUT / "run.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    for f in gguf_files:
        print(f, round(f.stat().st_size / 1e9, 2), "GB")
else:
    print("No GGUF yet -> run the fallback cell next (merge -> convert -> quantize).")'''),
    md("""## 14. Fallback export: merge -> llama.cpp convert -> quantize

Run this only if cell 13 produced no GGUF. It takes ~5-10 extra minutes."""),
    code(r'''if not gguf_files:
    merged = OUTPUT / "merged_16bit"
    model.save_pretrained_merged(str(merged), tokenizer, save_method="merged_16bit")
    !git clone --depth 1 https://github.com/ggml-org/llama.cpp /content/llama.cpp
    %pip install -q -r /content/llama.cpp/requirements.txt
    !python /content/llama.cpp/convert_hf_to_gguf.py "{merged}" --outfile "{OUTPUT}/sauda-f16.gguf" --outtype f16
    !cmake -S /content/llama.cpp -B /content/llama.cpp/build -DLLAMA_CURL=OFF -DGGML_NATIVE=OFF
    !cmake --build /content/llama.cpp/build --config Release -j 4 --target llama-quantize
    !/content/llama.cpp/build/bin/llama-quantize "{OUTPUT}/sauda-f16.gguf" "{OUTPUT}/sauda.Q4_K_M.gguf" Q4_K_M
    for f in sorted(OUTPUT.glob("*.gguf")):
        print(f.name, round(f.stat().st_size / 1e9, 2), "GB")
else:
    print("Already exported:", [f.name for f in gguf_files])'''),
    md("## 15. Download evidence, adapter and model"),
    code(r'''import shutil, zipfile

adapter_zip = OUTPUT / "sauda-adapter.zip"
with zipfile.ZipFile(adapter_zip, "w", zipfile.ZIP_DEFLATED) as z:
    for p in (OUTPUT / "adapter").rglob("*"):
        if p.is_file():
            z.write(p, arcname=str(p.relative_to(OUTPUT / "adapter")))

evidence = OUTPUT / "run-evidence.zip"
with zipfile.ZipFile(evidence, "w", zipfile.ZIP_DEFLATED) as z:
    for name in ["run.json", "comparison.json", "training-log.json", "metrics_pre_export.md"]:
        z.write(OUTPUT / name, arcname=name)

print("Evidence:", evidence)
print("Adapter zip:", adapter_zip)
for f in sorted(OUTPUT.rglob("*.gguf")):
    print("GGUF:", f, round(f.stat().st_size / 1e9, 2), "GB")

from google.colab import files
DOWNLOAD_GGUF = True
files.download(str(evidence))
files.download(str(adapter_zip))
if DOWNLOAD_GGUF:
    for f in sorted(OUTPUT.rglob("*.gguf")):
        if "Q4_K_M" in f.name.upper() and f.stat().st_size > 0:
            files.download(str(f))'''),
    md("""## 16. Optional: push to Hugging Face

Set `PUSH_TO_HUB = True` and paste a **write** token. Uploads the adapter and the GGUF.
Never commit a token to the repo."""),
    code(r'''PUSH_TO_HUB = False
HF_REPO = "YOUR-USER/sauda-qwen3.5-0.8b-rice-trade"
if PUSH_TO_HUB:
    from huggingface_hub import login
    login()  # paste the token in the prompt
    model.push_to_hub(HF_REPO, token=True)
    tokenizer.push_to_hub(HF_REPO, token=True)
    for f in sorted(OUTPUT.rglob("*.gguf")):
        if "Q4_K_M" in f.name.upper():
            from huggingface_hub import HfApi
            HfApi().upload_file(path_or_fileobj=str(f), path_in_repo=f.name, repo_id=HF_REPO)
    print("Pushed to https://huggingface.co/" + HF_REPO)'''),
    md("""## 17. Next steps (Runbook)

1. **Download** `sauda.Q4_K_M.gguf` and `sauda-adapter.zip` (cell 15).
2. **Hugging Face**: create a public model repo, upload the GGUF + adapter + `data/*.jsonl`.
3. **Laptop**: run `scripts/run_laptop.sh` with the GGUF, then `bash scripts/smoke.sh`.
4. **Phone**: follow `docs/termux-android.md`, then AIRPLANE MODE.
5. **Numbers**: open `eval_sauda.ipynb` on a T4, upload `eval.jsonl` + `sauda-adapter.zip`,
   run all, and copy `results/metrics.md` into the repo.

If training fails: the hackathon accepts quantize + local run + app + benchmarks
(`BLOCKERS.md` in the repo). Do not invent metrics."""),
], "sauda_train")

EVAL = notebook([
    md("""# Sauda Offline — evaluate base vs fine-tuned

Runs the **same 60 held-out orders** through the 4-bit base model and the LoRA adapter,
greedy decoding (temperature 0), and writes `results/metrics.md`.

**You need:** `eval.jsonl` and `sauda-adapter.zip` from the training notebook.
Runtime: T4 GPU. Run all.

If no adapter is uploaded the notebook still runs and reports the **base only** — it never
invents fine-tuned numbers."""),
    md("## 1. GPU + install"),
    code("!nvidia-smi"),
    code("""%pip install sentencepiece protobuf "datasets==4.3.0" "huggingface_hub>=1.3.0" hf_transfer pyyaml
%pip install --no-deps unsloth_zoo bitsandbytes accelerate peft triton unsloth
%pip install "transformers==5.2.0"
%pip install --no-deps trl==0.22.2
!unsloth install-kernels
%pip install --no-deps --upgrade "torchao>=0.16.0"
"""),
    md("## 2. Upload eval.jsonl and the adapter zip"),
    code(r'''from google.colab import files
import pathlib, zipfile

WORK = pathlib.Path("/content/sauda-eval")
WORK.mkdir(parents=True, exist_ok=True)

print("Upload eval.jsonl and sauda-adapter.zip (from the training notebook)")
uploaded = files.upload()
for name, blob in uploaded.items():
    (WORK / name).write_bytes(blob)

EVAL_PATH = WORK / "eval.jsonl"
assert EVAL_PATH.exists(), "eval.jsonl is required."

ADAPTER = WORK / "adapter"
for zip_name in [p for p in WORK.glob("*.zip")]:
    with zipfile.ZipFile(zip_name) as z:
        z.extractall(ADAPTER)
# If the zip had one top-level folder, descend into it.
if not (ADAPTER / "adapter_config.json").exists():
    inner = [p for p in ADAPTER.rglob("adapter_config.json")]
    if inner:
        ADAPTER = inner[0].parent

HAS_ADAPTER = (ADAPTER / "adapter_config.json").exists()
print("eval:", EVAL_PATH, "| adapter:", ADAPTER if HAS_ADAPTER else "MISSING (base-only run)")'''),
    md("## 3. Load the base model and (if present) the adapter"),
    code(r'''from unsloth import FastLanguageModel
import torch

BASE_MODEL = "unsloth/Qwen3.5-0.8B"
FALLBACK = "Qwen/Qwen3.5-0.8B"
MAX_SEQ_LENGTH = 1024

model = None
for candidate in [BASE_MODEL, FALLBACK]:
    try:
        model, tokenizer = FastLanguageModel.from_pretrained(
            model_name=candidate, max_seq_length=MAX_SEQ_LENGTH,
            dtype=None, load_in_4bit=True)
        print("Loaded", candidate)
        break
    except Exception as exc:
        print("Failed", candidate, exc)
assert model is not None

# Same text-tokenizer unwrap as the training notebook: keep positional text from
# being interpreted as an image by the multimodal Processor.
tokenizer = getattr(tokenizer, "tokenizer", tokenizer)
print("Tokenizer in use:", type(tokenizer).__name__)

if HAS_ADAPTER:
    from peft import PeftModel
    model = PeftModel.from_pretrained(model, str(ADAPTER))
    print("Adapter loaded:", ADAPTER)

# Same non-thinking template as training.
prefix = "{% set enable_thinking = false %}\n"
if isinstance(tokenizer.chat_template, str) and "enable_thinking" in tokenizer.chat_template:
    if not tokenizer.chat_template.startswith(prefix):
        tokenizer.chat_template = prefix + tokenizer.chat_template

FastLanguageModel.for_inference(model)'''),
    md("## 4. Score both models on the 60 held-out orders"),
    code(METRICS_CODE),
    code(r'''import json, time

rows = [json.loads(line) for line in EVAL_PATH.read_text(encoding="utf-8").splitlines() if line.strip()]
print(len(rows), "held-out rows")

GENERATION = {"max_new_tokens": 256, "do_sample": False}

def answer(messages):
    text = tokenizer.apply_chat_template(messages, tokenize=False,
                                         add_generation_prompt=True, enable_thinking=False)
    inputs = tokenizer(text=text, return_tensors="pt", add_special_tokens=False).to(model.device)
    with torch.inference_mode():
        out = model.generate(**inputs, **GENERATION, pad_token_id=tokenizer.eos_token_id)
    return tokenizer.decode(out[0, inputs["input_ids"].shape[1]:], skip_special_tokens=True).strip()

start = time.monotonic()
if HAS_ADAPTER:
    base_outputs = []
    with model.disable_adapter():
        for row in rows:
            base_outputs.append(answer(row["messages"][:-1]))
    tuned_outputs = [answer(row["messages"][:-1]) for row in rows]
else:
    base_outputs = [answer(row["messages"][:-1]) for row in rows]
    tuned_outputs = [None] * len(rows)
elapsed = time.monotonic() - start

records = [{
    "prompt": row["messages"][-2]["content"],
    "reference": row["messages"][-1]["content"],
    "base_output": base,
    "finetuned_output": tuned,
    "lang": json.loads(row["messages"][-1]["content"])["lang"],
} for row, base, tuned in zip(rows, base_outputs, tuned_outputs)]

base_score = score(records, "base_output")
tuned_score = score(records, "finetuned_output") if HAS_ADAPTER else None
by_lang = {}
for lang in sorted({r["lang"] for r in records}):
    subset = [r for r in records if r["lang"] == lang]
    by_lang[lang] = {"base": score(subset, "base_output"),
                     "finetuned": score(subset, "finetuned_output") if HAS_ADAPTER else None}

print(json.dumps({"base": base_score, "finetuned": tuned_score}, indent=2, ensure_ascii=False))
print("Seconds:", round(elapsed, 1))'''),
    md("## 5. Write results/metrics.md (copy it into the repo)"),
    code(r'''from pathlib import Path

OUT = Path("/content/sauda-results")
OUT.mkdir(exist_ok=True)
OUT.joinpath("eval_records.json").write_text(
    json.dumps(records, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

lines = ["# Sauda — measured results", "",
         f"- Base model: `{BASE_MODEL}` (4-bit), thinking disabled, greedy decoding (temperature 0)",
         f"- Adapter: {'uploaded LoRA adapter' if HAS_ADAPTER else 'NOT RUN (no adapter uploaded)'}",
         f"- Held-out set: `data/eval.jsonl`, {len(records)} orders, disjoint from train/valid",
         f"- GPU: {torch.cuda.get_device_name(0)}", "",
         "| Metric | Base | Fine-tuned |", "|---|---|---|"]
def fmt(v):
    return "—" if v is None else str(v)
lines.append(f"| JSON valid | {base_score['json_valid_pct']}% | {fmt(tuned_score and tuned_score['json_valid_pct'])} |")
lines.append(f"| All fields exact | {base_score['all_fields_exact_pct']}% | {fmt(tuned_score and tuned_score['all_fields_exact_pct'])} |")
lines.append(f"| Field micro-F1 | {base_score['field_micro_f1']} | {fmt(tuned_score and tuned_score['field_micro_f1'])} |")
lines += ["", "## Per language (field micro-F1)", "", "| Language | Base | Fine-tuned |", "|---|---|---|"]
for lang, s in by_lang.items():
    lines.append(f"| {lang} | {s['base']['field_micro_f1']} | {fmt(s['finetuned'] and s['finetuned']['field_micro_f1'])} |")
lines += ["", "## Field accuracy (fine-tuned)", "", "| Field | Accuracy |", "|---|---|"]
if tuned_score:
    for field, acc in tuned_score["field_accuracy_pct"].items():
        lines.append(f"| {field} | {acc}% |")
lines += ["", "## First held-out example", "", "**Prompt**", "```", records[0]["prompt"], "```",
          "", "**Base**", "```", records[0]["base_output"], "```"]
if HAS_ADAPTER:
    lines += ["", "**Fine-tuned**", "```", records[0]["finetuned_output"], "```"]
lines += ["", "**Reference**", "```json", records[0]["reference"], "```", "",
          "Every output above is real and unedited; failures are included in the percentages."]
metrics_md = "\n".join(lines) + "\n"
(OUT / "metrics.md").write_text(metrics_md, encoding="utf-8")
print(metrics_md)

legacy = Path("/content/finetune-runs")
legacy.mkdir(parents=True, exist_ok=True)
(legacy / "metrics.md").write_text(metrics_md, encoding="utf-8")

from google.colab import files
files.download(str(OUT / "metrics.md"))
files.download(str(OUT / "eval_records.json"))'''),
    md("""## 6. Next

Copy `metrics.md` into the repo as `results/metrics.md`, then update `README.md` and the
showcase entry with those real numbers. If the numbers are modest, say so: the organizer's own
headline was 2/10 -> 7/10 in 80 s on a T4. Honest modest numbers beat inflated ones."""),
], "sauda_eval")


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for name, data in [("train_sauda.ipynb", TRAIN), ("eval_sauda.ipynb", EVAL)]:
        path = OUT / name
        path.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        print("wrote", path)


if __name__ == "__main__":
    main()
