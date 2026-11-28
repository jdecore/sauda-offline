# Sauda — held-out comparison (pre-export)

- Base: `unsloth/Qwen3.5-0.8B` 4-bit, thinking disabled, greedy decoding
- Adapter: LoRA r=16 alpha=16, 2 epochs, batch 2 x 4
- Training: 577.3 s on Tesla T4, peak 1.47 GiB

| Metric | Base | Fine-tuned |
|---|---|---|
| JSON valid | 0.0% | 100.0% |
| All fields exact | 0.0% | 93.3% |
| Field micro-F1 | 7.9 | 99.1 |

## Held-out prompt 1

```
老板你好，我要六号长粒，一百吨，陈米1到2年，信用证，收到请回复
```

**Reference**
```json
{"lang": "zh", "buyer_country": "CN", "variety": "IRRI-6", "grade": "aged 1-2y", "quantity": 100, "unit": "MT", "destination_port": null, "incoterm": null, "deadline": null, "payment": "LC", "original_message": "老板你好，我要六号长粒，一百吨，陈米1到2年，信用证，收到请回复"}
```

**Base**
```
{
  "order_id": "ORD-2024-001",
  "customer": "Sauda",
  "product": "六号长粒",
  "quantity": "100 吨",
  "origin": "陈米",
  "storage": "1 到 2 年",
  "term": "信用证",
  "status": "pending",
  "contact": "老板"
}
```

**Fine-tuned**
```
{"lang": "zh", "buyer_country": "CN", "variety": "IRRI-6", "grade": "aged 1-2y", "quantity": 100, "unit": "MT", "destination_port": null, "incoterm": null, "deadline": null, "payment": "LC", "original_message": "老板你好，我要六号长粒，一百吨，陈米1到2年，信用证，收到请回复"}
```

Metrics computed by the notebook at run time; failures are kept, not filtered.
