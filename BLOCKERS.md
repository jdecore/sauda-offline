# BLOCKERS

Log every blocker that takes more than 45 minutes, the fallback used, and the time lost.
Rule: >45 min on one blocker -> log here, switch to the fallback, move on.

| Phase | Blocker | Fallback | Status |
| --- | --- | --- | --- |
| 0 | `SPEC.md` is `SPEC.md.txt` and **Appendices A-E are not present** in it | Derived Appendix A/B from `finetune-anywhere/showcase/_template/`, C = LinkedIn draft, D = `brain/notes.md`, E = agent prompt. No phase blocked. | noted |
| 0 | `brain/` outside the repo is a large multi-project workspace (cervello, futtebol, minerba, rust/NSH app...), not Sauda notes | Read `brain/rust/nsh.json` + `App.tsx` as a real NSH 0.5 example; kept Sauda notes in `./brain/notes.md`. | closed |
| - | Missing real Colab / GGUF / phone runs at submission time | `results/metrics.md` states "not yet measured" and showcase `before_after` stays empty until real captured outputs exist. Never fabricated. | open (user runs C/D/E/F/H) |
| 6 | Showcase validator cannot pass: `demo_video`, `model_link` and real `before_after` do not exist yet | Kept them empty and honest. Verified the entry passes the validator when those five fields are substituted with sample HTTPS URLs/outputs (all other errors: none, `late: false`). Fill from Runbooks D/H/I, then re-run. | open (user) |
