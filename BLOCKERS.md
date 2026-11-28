# BLOCKERS

Log every blocker that takes more than 45 minutes, the fallback used, and the time lost.
Rule: >45 min on one blocker -> log here, switch to the fallback, move on.

| Phase | Blocker | Fallback | Status |
| --- | --- | --- | --- |
| 0 | `SPEC.md` is `SPEC.md.txt` and **Appendices A-E are not present** in it | Derived Appendix A/B from `finetune-anywhere/showcase/_template/`, C = LinkedIn draft, D = `brain/notes.md`, E = agent prompt. No phase blocked. | noted |
| 0 | `brain/` outside the repo is a large multi-project workspace (cervello, futtebol, minerba, rust/NSH app...), not Sauda notes | Read `brain/rust/nsh.json` + `App.tsx` as a real NSH 0.5 example; kept Sauda notes in `./brain/notes.md`. | closed |
| - | Missing real Colab / GGUF / phone runs at submission time | **Training + held-out eval real** (run `sauda-20261128-015105`, T4, 577.3 s); **laptop run real** (Ryzen 7 8845HS CPU, 4/4 smoke, 49.3 tok/s, 970 MiB). GGUF present. Phone run still pending. | partially closed (user runs F) |
| 6 | Showcase validator cannot pass: `demo_video` and `model_link` do not exist yet | `before_after` is now real. Keep the two URLs empty and honest; validator fails on exactly those two fields. Fill from Runbooks D/I, then re-run. | open (user) |
| 7 | GGUF download from Colab did not appear in `Downloads` at first | Closed: it was found as `Qwen3.5-0.8B.Q4_K_M (1).gguf`, 547,308,512 bytes, matching `run.json`; hard-linked to `models/Qwen3.5-0.8B.Q4_K_M.gguf` (gitignored). | closed |
